"""
City Classifier — Tunisia CLIP + Classifier Photo Geolocation
==============================================================
Loads the fine-tuned StreetCLIP vision backbone + classification head
to predict which Tunisian city a photo was taken in.

Uses 10-crop Test-Time Augmentation (TTA) for robust predictions.
Returns top-3 predictions with city coordinates.
"""
import os
import io
import json
import logging
from pathlib import Path
from typing import Optional

logger = logging.getLogger("bms_city_classifier")

# Defer heavy imports to avoid crash if torch not installed
_torch = None
_nn = None
_transforms = None
_Image = None
_CLIPVisionModelWithProjection = None

def _lazy_imports():
    """Lazy-load heavy ML dependencies only when needed."""
    global _torch, _nn, _transforms, _Image, _CLIPVisionModelWithProjection
    if _torch is not None:
        return True
    try:
        import torch
        from torch import nn
        from torchvision import transforms
        from PIL import Image
        from transformers import CLIPVisionModelWithProjection
        _torch = torch
        _nn = nn
        _transforms = transforms
        _Image = Image
        _CLIPVisionModelWithProjection = CLIPVisionModelWithProjection
        return True
    except ImportError as e:
        logger.error(f"City classifier dependencies not installed: {e}")
        logger.error("Install with: pip install torch torchvision transformers")
        return False


# ---------------------------------------------------------------------------
# Model wrapper (mirrors test_model.py)
# ---------------------------------------------------------------------------
class CLIPWrapper:
    """Wraps CLIPVisionModelWithProjection to extract image embeddings."""
    def __init__(self, model):
        self.model = model
        self.model.eval()

    def __call__(self, pixel_values):
        return self.model(pixel_values=pixel_values).image_embeds

    def to(self, device):
        self.model = self.model.to(device)
        return self

    def eval(self):
        self.model.eval()
        return self


# ---------------------------------------------------------------------------
# Main Classifier Engine
# ---------------------------------------------------------------------------
class CityClassifierEngine:
    """
    Loads the Tunisia CLIP + Classifier models and predicts cities from photos.
    
    Models expected at:
      - models/tunisia_clip_finetuned.pth  (~1.2GB CLIP backbone)
      - models/tunisia_classifier.pth      (~5MB classification head)
      - models/id_to_city.json             (class index → city name)
      - models/city_coords.json            (city name → lat/lng)
    """
    
    MODEL_NAME = "geolocal/StreetCLIP"
    IMAGE_SIZE = 336
    
    def __init__(self):
        self.base_dir = Path(__file__).resolve().parents[1]  # backend/
        self.models_dir = self.base_dir.parent / "models"     # d:/BMS/models/
        
        self.clip_model = None
        self.classifier = None
        self.id_to_city = {}
        self.city_coords = {}
        self.device = "cpu"
        self.tta_transform = None
        self.ready = False
        
    def load(self) -> bool:
        """Load all model components. Returns True if successful."""
        if not _lazy_imports():
            logger.error("Cannot load city classifier — missing dependencies.")
            return False
        
        self.device = "cuda" if _torch.cuda.is_available() else "cpu"
        logger.info(f"[CityClassifier] Device: {self.device}")
        print(f"[CityClassifier] Using device: {self.device}")
        
        # Build TTA transform
        normalize = _transforms.Normalize(
            mean=[0.48145466, 0.4578275, 0.40821073],
            std=[0.26862954, 0.26130258, 0.27577711]
        )
        self.tta_transform = _transforms.Compose([
            _transforms.Resize(self.IMAGE_SIZE, interpolation=_transforms.InterpolationMode.BICUBIC),
            _transforms.CenterCrop(self.IMAGE_SIZE),
            _transforms.ToTensor(),
            normalize
        ])
        
        # Load id_to_city mapping
        id_city_path = self.models_dir / "id_to_city.json"
        if not id_city_path.exists():
            logger.error(f"id_to_city.json not found at {id_city_path}")
            print(f"[!!] CityClassifier: id_to_city.json missing at {id_city_path}")
            return False
        
        with open(id_city_path, "r", encoding="utf-8") as f:
            self.id_to_city = json.load(f)
        print(f"[OK] CityClassifier: Loaded {len(self.id_to_city)} city classes")
        
        # Load city coordinates
        coords_path = self.models_dir / "city_coords.json"
        if coords_path.exists():
            with open(coords_path, "r", encoding="utf-8") as f:
                self.city_coords = json.load(f)
            print(f"[OK] CityClassifier: Loaded coordinates for {len(self.city_coords)} cities")
        
        num_classes = len(self.id_to_city)
        
        # Load CLIP vision backbone
        clip_weights_path = self.models_dir / "tunisia_clip_finetuned.pth"
        if not clip_weights_path.exists():
            logger.error(f"CLIP weights not found at {clip_weights_path}")
            print(f"[!!] CityClassifier: CLIP weights missing at {clip_weights_path}")
            return False
        
        try:
            print("[*] CityClassifier: Loading StreetCLIP backbone...")
            base_clip = _CLIPVisionModelWithProjection.from_pretrained(self.MODEL_NAME)
            base_clip.load_state_dict(
                _torch.load(str(clip_weights_path), map_location="cpu", weights_only=True)
            )
            self.clip_model = CLIPWrapper(base_clip).to(self.device).eval()
            print("[OK] CityClassifier: CLIP backbone loaded")
        except Exception as e:
            logger.error(f"Failed to load CLIP model: {e}")
            print(f"[!!] CityClassifier: CLIP load error: {e}")
            return False
        
        # Load classifier head
        classifier_path = self.models_dir / "tunisia_classifier.pth"
        if not classifier_path.exists():
            logger.error(f"Classifier weights not found at {classifier_path}")
            print(f"[!!] CityClassifier: Classifier missing at {classifier_path}")
            return False
        
        try:
            self.classifier = _nn.Sequential(
                _nn.Linear(768, 1024),
                _nn.BatchNorm1d(1024),
                _nn.GELU(),
                _nn.Dropout(0.3),
                _nn.Linear(1024, 512),
                _nn.BatchNorm1d(512),
                _nn.GELU(),
                _nn.Dropout(0.3),
                _nn.Linear(512, num_classes)
            ).to(self.device)
            
            self.classifier.load_state_dict(
                _torch.load(str(classifier_path), map_location="cpu", weights_only=True)
            )
            self.classifier.eval()
            print("[OK] CityClassifier: Classification head loaded")
        except Exception as e:
            logger.error(f"Failed to load classifier: {e}")
            print(f"[!!] CityClassifier: Classifier load error: {e}")
            return False
        
        self.ready = True
        print(f"[OK] CityClassifier: READY — {num_classes} cities, device={self.device}")
        return True
    
    def predict(self, image_bytes: bytes) -> Optional[dict]:
        """
        Predict which Tunisian city a photo is from.
        
        Args:
            image_bytes: Raw image file bytes (JPEG/PNG)
            
        Returns:
            {
                "city": "Sousse",
                "confidence": 0.94,
                "lat": 35.788,
                "lng": 10.583,
                "top3": [
                    {"city": "Sousse", "confidence": 0.94, "lat": ..., "lng": ...},
                    {"city": "Monastir", "confidence": 0.03, ...},
                    {"city": "Msaken", "confidence": 0.02, ...}
                ]
            }
        """
        if not self.ready:
            # Try loading on first predict
            if not self.load():
                return None
        
        try:
            image = _Image.open(io.BytesIO(image_bytes)).convert("RGB")
        except Exception as e:
            logger.error(f"Failed to open image: {e}")
            return None
        
        with _torch.inference_mode():
            # Single Center Crop inference (10x faster than TenCrop on CPU)
            pixel_values = self.tta_transform(image).unsqueeze(0).to(self.device)  # (1, C, H, W)
            
            if self.device == "cuda":
                with _torch.amp.autocast("cuda"):
                    feats = self.clip_model(pixel_values)
                    logits = self.classifier(feats)
            else:
                feats = self.clip_model(pixel_values)
                logits = self.classifier(feats)
            
            probs = _torch.softmax(logits, dim=-1)  # (1, num_classes)
            avg_probs = probs.squeeze(0)
        
        # Get top 3 predictions
        top3_probs, top3_classes = _torch.topk(avg_probs, 3)
        
        results = []
        for i in range(3):
            city = self.id_to_city.get(str(top3_classes[i].item()), "Unknown")
            prob = top3_probs[i].item()
            coords = self.city_coords.get(city, {})
            results.append({
                "city": city.replace("_", " "),
                "confidence": round(prob, 4),
                "lat": coords.get("lat", 0.0),
                "lng": coords.get("lng", 0.0)
            })
        
        top = results[0]
        return {
            "city": top["city"],
            "confidence": top["confidence"],
            "lat": top["lat"],
            "lng": top["lng"],
            "top3": results
        }


# Singleton — lazy-loaded (won't crash if torch is missing)
city_classifier = CityClassifierEngine()
