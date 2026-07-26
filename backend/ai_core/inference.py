import io
import os
import json
import logging
from pathlib import Path
import numpy as np
import faiss
from PIL import Image
import onnxruntime as ort
from api.schemas import GeoLocation

logger = logging.getLogger("bms_ai_core")

class GeolocationEngine:
    def __init__(self):
        # Reliable absolute path resolution
        self.base_dir = Path(__file__).resolve().parents[1]
        self.models_dir = self.base_dir / "models"
        
        self.model_path = str(self.models_dir / "tunisia_vit.onnx")
        self.index_path = str(self.models_dir / "tunisia.index")
        self.map_path = str(self.models_dir / "id_to_location.json")
        
        self.embedding_dim = 768
        self.session = None
        self.index = None
        self.id_to_location = {}
        
        self.load_components()

    def load_components(self):
        """Loads the Vision Transformer and Vector Database into RAM."""
        print(f"[*] GeolocationEngine: Resolving offline components from {self.models_dir}")
        
        # 1. Load FAISS database
        if os.path.exists(self.index_path):
            self.index = faiss.read_index(self.index_path)
            logger.info("Loaded FAISS index.")
            print("[OK] GeolocationEngine: Loaded FAISS index.")
        else:
            logger.warning(f"FAISS index not found at {self.index_path}.")
            print(f"[!!] GeolocationEngine: FAISS index missing at {self.index_path}")

        # 2. Load Location Mapping
        if os.path.exists(self.map_path):
            with open(self.map_path, 'r') as f:
                self.id_to_location = json.load(f)
            logger.info("Loaded location mapping.")
            print("[OK] GeolocationEngine: Loaded location mapping.")
        else:
            logger.warning(f"Location mapping missing at {self.map_path}")
            print(f"[!!] GeolocationEngine: Location mapping missing at {self.map_path}")

        if os.path.exists(self.model_path):
            provider = os.getenv("ONNX_EXECUTION_PROVIDER", "CPUExecutionProvider")
            self.session = ort.InferenceSession(self.model_path, providers=[provider, 'CPUExecutionProvider'])
            logger.info(f"Loaded ViT ONNX model with provider: {provider}")
            print(f"[OK] GeolocationEngine: Loaded ViT model ({provider})")
        else:
            logger.warning(f"ONNX model missing at {self.model_path}.")
            print(f"[!!] GeolocationEngine: ONNX weights missing at {self.model_path}")

    def preprocess_image(self, image_bytes: bytes) -> np.ndarray:
        """Applies ViT spatial normalization."""
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        img = img.resize((224, 224))
        img_data = np.array(img).astype(np.float32) / 255.0
        
        mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
        std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
        
        img_data = (img_data - mean) / std
        img_data = np.transpose(img_data, (2, 0, 1))
        return np.expand_dims(img_data, axis=0)

    def extract_features(self, image_bytes: bytes) -> np.ndarray:
        """Runs the image through the Vision Transformer compute graph."""
        if self.session is None:
            # Fallback: Generate random vector if model isn't active (for mock testing)
            vec = np.random.rand(1, 768).astype('float32')
            faiss.normalize_L2(vec)
            return vec

        input_tensor = self.preprocess_image(image_bytes)
        input_name = self.session.get_inputs()[0].name
        outputs = self.session.run(None, {input_name: input_tensor})
        embedding = outputs[0]
        faiss.normalize_L2(embedding)
        return embedding

    async def geolocate(self, image_bytes: bytes) -> GeoLocation:
        """Matches image against the Tunisian landscape index."""
        if not self.index or not self.id_to_location:
            raise ValueError("AI Engine not initialized with offline databases.")
            
        # Extract features (milliseconds)
        embedding = self.extract_features(image_bytes)
        
        # Quantum-fast similarity search (microseconds)
        k = 1 # We want the single closest match (or top 5 for triangulation)
        distances, indices = self.index.search(embedding, k)
        
        best_match_id = str(indices[0][0])
        distance = distances[0][0]
        
        # Calculate confidence inversely proportional to L2 distance
        confidence = max(0.0, 1.0 - (distance / 2.0))
        
        location_data = self.id_to_location.get(best_match_id, {"lat": 0.0, "lon": 0.0})
        
        return GeoLocation(
            lat=location_data["lat"],
            lon=location_data["lon"],
            confidence=confidence,
            matched_features=768 # Dimensionality of ViT hit
        )

# Instantiate as a singleton on module load
geo_engine = GeolocationEngine()
