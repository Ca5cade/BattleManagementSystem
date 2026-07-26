import os
import json
import numpy as np
import faiss

MODEL_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../models"))
OUTPUT_INDEX = os.path.join(MODEL_DIR, "tunisia.index")
OUTPUT_MAPPING = os.path.join(MODEL_DIR, "id_to_location.json")

def generate_mocks():
    """Generates dummy FAISS index and mappings for local backend testing."""
    os.makedirs(MODEL_DIR, exist_ok=True)
    
    print("Generating mock FAISS index with 10 dummy locations...")
    embedding_dim = 768 # ViT-Base
    index = faiss.IndexFlatL2(embedding_dim)
    
    # 10 random 768-D vectors
    dummy_vectors = np.random.rand(10, embedding_dim).astype('float32')
    faiss.normalize_L2(dummy_vectors)
    index.add(dummy_vectors)
    
    faiss.write_index(index, OUTPUT_INDEX)
    
    # Generate mock coordinates around the Atlas Mountains (e.g. Medjerda mountains)
    id_to_location = {}
    base_lat, base_lon = 36.5, 8.5
    for i in range(10):
        id_to_location[str(i)] = {
            "file": f"mock_img_{i}.jpg",
            "lat": base_lat + (np.random.rand() - 0.5) * 0.1,
            "lon": base_lon + (np.random.rand() - 0.5) * 0.1
        }
        
    with open(OUTPUT_MAPPING, "w") as f:
        json.dump(id_to_location, f, indent=2)
        
    print(f"Mock generated successfully at {MODEL_DIR}")
    print("Note: ONNX model skipping creation as it requires PyTorch. Using fake logic in inference.py when ONNX is missing.")

if __name__ == "__main__":
    generate_mocks()
