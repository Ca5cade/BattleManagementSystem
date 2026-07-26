import os
import glob
import json
import numpy as np
from PIL import Image
import faiss
import onnxruntime as ort

MODEL_PATH = "../backend/models/tunisia_vit.onnx"
DATASET_DIR = "./dataset/images"
OUTPUT_INDEX = "../backend/models/tunisia.index"
OUTPUT_MAPPING = "../backend/models/id_to_location.json"

def preprocess_image(image_path: str) -> np.ndarray:
    """Preprocess image for Vision Transformer (ViT-B/16 style)."""
    img = Image.open(image_path).convert("RGB")
    img = img.resize((224, 224))
    img_data = np.array(img).astype(np.float32) / 255.0
    # ImageNet normalization
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    img_data = (img_data - mean) / std
    img_data = np.transpose(img_data, (2, 0, 1))
    return np.expand_dims(img_data, axis=0)

def build_index():
    print(f"Loading ONNX model from {MODEL_PATH}...")
    if not os.path.exists(MODEL_PATH):
        print(f"Error: Model not found at {MODEL_PATH}. Cannot build realistic index.")
        return

    session = ort.InferenceSession(MODEL_PATH)
    input_name = session.get_inputs()[0].name

    # Vision Transformer (ViT-Base) typically outputs a 768-dimensional embedding
    embedding_dim = 768 
    
    # Using L2 distance flat index for maximum accuracy (suitable for edge if N < 1,000,000)
    index = faiss.IndexFlatL2(embedding_dim)
    
    id_to_location = {}
    current_id = 0

    image_files = glob.glob(os.path.join(DATASET_DIR, "*.jpg"))
    if not image_files:
        print(f"No images found in {DATASET_DIR}. Please place geotagged .jpg files there.")
        return

    for img_path in image_files:
        print(f"Processing {img_path}...")
        
        # 1. Feature Extraction
        input_tensor = preprocess_image(img_path)
        outputs = session.run(None, {input_name: input_tensor})
        embedding = outputs[0] # Shape should be (1, 768)
        
        # L2 normalize the embedding to make L2 distance equivalent to Cosine Similarity
        faiss.normalize_L2(embedding)
        
        # 2. Add to FAISS index
        index.add(embedding)
        
        # 3. Dummy EXIF Extraction (Replace with real EXIF parsing logic like piexif or similar)
        # Here we mock lat/lon assuming filename contains it or we generate randomly for demo
        lat, lon = 34.0 + np.random.rand()*2, 9.0 + np.random.rand()*2 
        
        id_to_location[str(current_id)] = {
            "file": os.path.basename(img_path),
            "lat": lat,
            "lon": lon
        }
        current_id += 1

    print("Writing FAISS index...")
    faiss.write_index(index, OUTPUT_INDEX)
    
    print("Writing metadata mapping...")
    with open(OUTPUT_MAPPING, "w") as f:
        json.dump(id_to_location, f, indent=2)
        
    print(f"Successfully indexed {current_id} vectors.")

if __name__ == "__main__":
    os.makedirs(DATASET_DIR, exist_ok=True)
    build_index()
