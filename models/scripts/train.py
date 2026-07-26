import os
import pandas as pd
import torch
import numpy as np
import json

from PIL import Image
from torchvision import transforms
from tqdm import tqdm

from sklearn.model_selection import train_test_split
from torch.utils.data import Dataset, DataLoader, WeightedRandomSampler
from torch import nn

# pyrefly: ignore [missing-import]
from transformers import CLIPVisionModelWithProjection

# ==========================================
# CONFIGURATION
# ==========================================
DATASET_DIR = "/kaggle/working/dataset/tunisia_dataset_512"
CSV_PATH = f"{DATASET_DIR}/metadata.csv"
MODEL_NAME = "geolocal/StreetCLIP"
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

IMAGE_SIZE = 336
BATCH_SIZE = 64
NUM_WORKERS = 4
EPOCHS = 10
LR_BACKBONE = 5e-6       # Lower LR for pretrained CLIP layers
LR_HEAD = 5e-4           # Higher LR for the new classifier head
LABEL_SMOOTHING = 0.1
GRAD_CLIP = 1.0
SEED = 42

# ==========================================
# DATASET AND TRANSFORMS
# ==========================================
train_transforms = transforms.Compose([
    transforms.RandomResizedCrop(IMAGE_SIZE, scale=(0.75, 1.0)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomRotation(degrees=10),
    transforms.ColorJitter(brightness=0.3, contrast=0.3, saturation=0.2, hue=0.1),
    transforms.RandomGrayscale(p=0.1),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.48145466, 0.4578275, 0.40821073],
                         std=[0.26862954, 0.26130258, 0.27577711]),
    transforms.RandomErasing(p=0.25, scale=(0.02, 0.15))
])

val_transforms = transforms.Compose([
    transforms.Resize(IMAGE_SIZE, interpolation=transforms.InterpolationMode.BICUBIC),
    transforms.CenterCrop(IMAGE_SIZE),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.48145466, 0.4578275, 0.40821073],
                         std=[0.26862954, 0.26130258, 0.27577711])
])


class GeoDataset(Dataset):
    def __init__(self, df, dataset_dir, transform=None):
        self.df = df.reset_index(drop=True)
        self.dataset_dir = dataset_dir
        self.transform = transform

    def __len__(self):
        return len(self.df)

    def __getitem__(self, idx):
        row = self.df.iloc[idx]
        path = os.path.join(self.dataset_dir, row.image_path)
        image = Image.open(path).convert("RGB")

        if self.transform:
            pixel_values = self.transform(image)
        else:
            pixel_values = val_transforms(image)

        label = torch.tensor(row.label, dtype=torch.long)
        return pixel_values, label


# ==========================================
# FOCAL LOSS
# ==========================================
class FocalLoss(nn.Module):
    """
    Focal Loss focuses training on hard-to-classify examples by down-weighting
    easy ones, which directly addresses the Sousse over-prediction bias.
    """
    def __init__(self, gamma=2.0, label_smoothing=0.0, num_classes=None):
        super().__init__()
        self.gamma = gamma
        self.label_smoothing = label_smoothing
        self.num_classes = num_classes

    def forward(self, logits, targets):
        # Compute raw cross entropy to get actual probability of target class (p_t)
        ce_loss_raw = torch.nn.functional.cross_entropy(logits, targets, reduction='none')
        probs = torch.exp(-ce_loss_raw)
        focal_weight = (1.0 - probs) ** self.gamma

        # Apply label smoothing manually to calculate final loss
        if self.label_smoothing > 0 and self.num_classes:
            with torch.no_grad():
                smooth_targets = torch.full_like(logits, self.label_smoothing / (self.num_classes - 1))
                smooth_targets.scatter_(1, targets.unsqueeze(1), 1.0 - self.label_smoothing)
            log_probs = torch.nn.functional.log_softmax(logits, dim=-1)
            loss = -(smooth_targets * log_probs).sum(dim=-1)
        else:
            loss = ce_loss_raw

        return (focal_weight * loss).mean()


# ==========================================
# MODEL WRAPPER
# ==========================================
class CLIPWrapper(nn.Module):
    def __init__(self, model):
        super().__init__()
        self.model = model

    def forward(self, pixel_values):
        return self.model(pixel_values=pixel_values).image_embeds


# ==========================================
# MAIN ROUTINE
# ==========================================
def main():
    torch.manual_seed(SEED)
    np.random.seed(SEED)

    print("Loading data...")
    df = pd.read_csv(CSV_PATH)

    # Clean data
    df = df[df["city"].notna()].copy()
    df = df.drop_duplicates(subset=["image_path"]).copy()
    df["city"] = df["city"].astype(str).str.strip()
    df = df[df["city"] != ""]

    # Mappings
    cities = sorted([str(c) for c in df["city"].unique()])
    city_to_id = {city: idx for idx, city in enumerate(cities)}
    id_to_city = {idx: city for city, idx in city_to_id.items()}
    df["label"] = df["city"].map(city_to_id).astype(int)

    NUM_CLASSES = len(cities)
    print(f"Total images after cleaning: {len(df)}")
    print(f"Total classes: {NUM_CLASSES}")

    # Class distribution report
    class_counts = df["label"].value_counts().sort_index()
    print("\nClass distribution (top 5 largest / smallest):")
    print(f"  Most common: {class_counts.nlargest(5).to_dict()}")
    print(f"  Least common: {class_counts.nsmallest(5).to_dict()}\n")

    # Split
    train_df, val_df = train_test_split(
        df, test_size=0.1, stratify=df["label"], random_state=SEED
    )

    # ---- Class-Balanced WeightedRandomSampler ----
    # Gives every city an equal probability of being sampled per epoch,
    # regardless of how many images it has in the dataset.
    train_labels = train_df["label"].values
    class_sample_counts = np.bincount(train_labels, minlength=NUM_CLASSES)
    class_weights = 1.0 / np.where(class_sample_counts > 0, class_sample_counts, 1)
    sample_weights = torch.tensor(class_weights[train_labels], dtype=torch.float)
    sampler = WeightedRandomSampler(sample_weights, num_samples=len(sample_weights), replacement=True)

    # DataLoaders
    train_loader = DataLoader(
        GeoDataset(train_df, DATASET_DIR, transform=train_transforms),
        batch_size=BATCH_SIZE, sampler=sampler, num_workers=NUM_WORKERS, pin_memory=True
    )
    val_loader = DataLoader(
        GeoDataset(val_df, DATASET_DIR, transform=val_transforms),
        batch_size=BATCH_SIZE, shuffle=False, num_workers=NUM_WORKERS, pin_memory=True
    )

    # Models
    print("Initializing models...")
    base_clip_model = CLIPVisionModelWithProjection.from_pretrained(MODEL_NAME)
    clip_model = nn.DataParallel(CLIPWrapper(base_clip_model)).to(DEVICE)

    classifier = nn.Sequential(
        nn.Linear(768, 1024),
        nn.BatchNorm1d(1024),
        nn.GELU(),
        nn.Dropout(0.3),

        nn.Linear(1024, 512),
        nn.BatchNorm1d(512),
        nn.GELU(),
        nn.Dropout(0.3),

        nn.Linear(512, NUM_CLASSES)
    ).to(DEVICE)
    classifier = nn.DataParallel(classifier)

    # Freeze all, then unfreeze last 8 transformer layers + projection
    for p in base_clip_model.parameters():
        p.requires_grad = False
    for p in base_clip_model.vision_model.encoder.layers[-8:].parameters():
        p.requires_grad = True
    for p in base_clip_model.visual_projection.parameters():
        p.requires_grad = True

    # ---- Differential Learning Rates ----
    # Head gets 10x higher LR than the pretrained backbone.
    backbone_params = list(filter(lambda p: p.requires_grad, base_clip_model.parameters()))
    head_params = list(classifier.parameters())

    optimizer = torch.optim.AdamW([
        {"params": backbone_params, "lr": LR_BACKBONE},
        {"params": head_params,     "lr": LR_HEAD},
    ], weight_decay=1e-4)

    # ---- Cosine Annealing Scheduler ----
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS, eta_min=1e-8)

    # ---- Focal Loss with Label Smoothing ----
    loss_fn = FocalLoss(gamma=2.0, label_smoothing=LABEL_SMOOTHING, num_classes=NUM_CLASSES)

    scaler = torch.amp.GradScaler('cuda')

    # Best model tracking
    best_val_acc = 0.0
    os.makedirs("/kaggle/working/models", exist_ok=True)

    print("Starting training...")
    for epoch in range(EPOCHS):
        clip_model.train()
        classifier.train()
        total_loss = 0
        loop = tqdm(train_loader, desc=f"Epoch {epoch+1}/{EPOCHS}")

        for pixel_values, labels in loop:
            pixel_values, labels = pixel_values.to(DEVICE), labels.to(DEVICE)
            optimizer.zero_grad()

            with torch.amp.autocast('cuda'):
                feats = clip_model(pixel_values)
                logits = classifier(feats)
                loss = loss_fn(logits, labels)

            scaler.scale(loss).backward()

            # Gradient clipping for training stability
            scaler.unscale_(optimizer)
            torch.nn.utils.clip_grad_norm_(backbone_params + head_params, max_norm=GRAD_CLIP)

            scaler.step(optimizer)
            scaler.update()

            total_loss += loss.item()
            loop.set_postfix(loss=loss.item())

        avg_loss = total_loss / len(train_loader)
        current_lr_backbone = scheduler.get_last_lr()[0]
        scheduler.step()
        print(f"Epoch {epoch+1} | Loss: {avg_loss:.4f} | Backbone LR: {current_lr_backbone:.2e}")

        # Validation
        clip_model.eval()
        classifier.eval()
        correct, total = 0, 0
        top5_correct = 0

        with torch.no_grad():
            for pixel_values, labels in val_loader:
                pixel_values, labels = pixel_values.to(DEVICE), labels.to(DEVICE)
                with torch.amp.autocast('cuda'):
                    feats = clip_model(pixel_values)
                    logits = classifier(feats)
                preds = logits.argmax(1)
                correct += (preds == labels).sum().item()
                total += labels.size(0)

                # Top-5 accuracy
                top5_preds = logits.topk(5, dim=-1).indices
                top5_correct += sum(labels[i].item() in top5_preds[i].tolist() for i in range(len(labels)))

        val_acc = correct / total
        top5_acc = top5_correct / total
        print(f"Epoch {epoch+1} | Val Acc (Top-1): {val_acc:.4f} | Val Acc (Top-5): {top5_acc:.4f}")

        # Save best model
        if val_acc > best_val_acc:
            best_val_acc = val_acc
            print(f"  --> New best! Saving model (acc={best_val_acc:.4f})...")

            with open("/kaggle/working/models/id_to_city.json", "w", encoding="utf-8") as f:
                json.dump(id_to_city, f, indent=4)

            torch.save(base_clip_model.state_dict(), "/kaggle/working/models/tunisia_clip_finetuned.pth")
            torch.save(classifier.module.state_dict(), "/kaggle/working/models/tunisia_classifier.pth")

    print(f"\nTraining complete! Best val accuracy: {best_val_acc:.4f}")
    print("Best model saved to /kaggle/working/models/")


if __name__ == "__main__":
    main()