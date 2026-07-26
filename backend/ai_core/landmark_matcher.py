import os
import io
import logging
from pathlib import Path
from typing import Optional

logger = logging.getLogger("bms_landmark_matcher")

_torch = None
_pd = None
_Image = None
_CLIPProcessor = None
_CLIPModel = None
_np = None

def _lazy_imports():
    global _torch, _pd, _Image, _CLIPProcessor, _CLIPModel, _np
    if _torch is not None:
        return True
    try:
        import torch
        import pandas as pd
        import numpy as np
        from PIL import Image
        from transformers import CLIPProcessor, CLIPModel
        
        _torch = torch
        _pd = pd
        _np = np
        _Image = Image
        _CLIPProcessor = CLIPProcessor
        _CLIPModel = CLIPModel
        return True
    except ImportError as e:
        logger.error(f"LandmarkMatcher dependencies not installed: {e}")
        return False

class LandmarkMatcherEngine:
    """
    Uses GeoNames POI database and CLIP semantic text-image similarity 
    to pinpoint the exact landmark in a photo.
    """
    
    def __init__(self):
        self.base_dir = Path(__file__).resolve().parents[1]
        self.models_dir = self.base_dir.parent / "models"
        
        self.pois_df = None
        self.model = None
        self.processor = None
        self.device = "cpu"
        self.ready = False
        
    def load(self) -> bool:
        if not _lazy_imports():
            return False
            
        self.device = "cuda" if _torch.cuda.is_available() else "cpu"
        logger.info(f"[LandmarkMatcher] Device: {self.device}")
        
        txt_path = self.models_dir / "TN.txt"
        if not txt_path.exists():
            logger.error(f"[!!] LandmarkMatcher: GeoNames database TN.txt missing at {txt_path}")
            return False
            
        try:
            columns = [
                "geonameid", "name", "asciiname", "alternatenames", "latitude", "longitude",
                "feature_class", "feature_code", "country_code", "cc2", "admin1", "admin2",
                "admin3", "admin4", "population", "elevation", "dem", "timezone", "modification"
            ]
            geonames_df = _pd.read_csv(txt_path, sep="\t", header=None, names=columns, low_memory=False)
            self.pois_df = geonames_df[geonames_df['feature_class'].isin(['S', 'L'])].copy()
            logger.info(f"[OK] LandmarkMatcher: Loaded {len(self.pois_df)} POIs from GeoNames")
        except Exception as e:
            logger.error(f"Failed to load GeoNames DB: {e}")
            return False
            
        clip_weights_path = self.models_dir / "tunisia_clip_finetuned.pth"
        if not clip_weights_path.exists():
            logger.error(f"[!!] LandmarkMatcher: CLIP weights missing at {clip_weights_path}")
            return False
            
        try:
            logger.info("[*] LandmarkMatcher: Loading full CLIPModel for semantic matching...")
            self.model = _CLIPModel.from_pretrained("geolocal/StreetCLIP")
            state_dict = _torch.load(str(clip_weights_path), map_location="cpu", weights_only=True)
            self.model.load_state_dict(state_dict, strict=False)
            self.model = self.model.to(self.device).eval()
            
            self.processor = _CLIPProcessor.from_pretrained("geolocal/StreetCLIP")
            logger.info("[OK] LandmarkMatcher: CLIP semantic engine loaded")
        except Exception as e:
            logger.error(f"Failed to load CLIPModel: {e}")
            return False
            
        self.ready = True
        return True
        
    def predict(self, image_bytes: bytes, predicted_city: str, ml_lat: float, ml_lng: float) -> Optional[dict]:
        """
        Pinpoints the landmark by running semantic search against all POIs within 15km of the ML coordinates.
        """
        if not self.ready:
            if not self.load():
                return None
                
        try:
            image = _Image.open(io.BytesIO(image_bytes)).convert("RGB")
        except Exception as e:
            logger.error(f"Failed to open image for landmark matching: {e}")
            return None
            
        # Geographic Radius Filtering (Haversine formula)
        # Vectorized calculation for performance
        R = 6371.0
        lat1 = _np.radians(ml_lat)
        lon1 = _np.radians(ml_lng)
        lat2 = _np.radians(self.pois_df['latitude'].values)
        lon2 = _np.radians(self.pois_df['longitude'].values)
        
        dlat = lat2 - lat1
        dlon = lon2 - lon1
        a = _np.sin(dlat/2)**2 + _np.cos(lat1) * _np.cos(lat2) * _np.sin(dlon/2)**2
        c = 2 * _np.arctan2(_np.sqrt(a), _np.sqrt(1-a))
        distances = R * c
        
        # Filter POIs within 15km
        local_pois_mask = distances <= 15.0
        city_pois = self.pois_df[local_pois_mask].copy()
        
        if len(city_pois) == 0:
            logger.warning(f"No POIs found within 15km of {ml_lat}, {ml_lng}. Semantic matcher skipping.")
            return None
            
        # Keep only local distances aligned with filtered df
        local_distances = distances[local_pois_mask]
        if len(city_pois) > 2000:
            # Sort by distance to keep the closest ones
            sort_idx = _np.argsort(local_distances.values)[:2000] if hasattr(local_distances, 'values') else _np.argsort(local_distances)[:2000]
            city_pois = city_pois.iloc[sort_idx].reset_index(drop=True)
            local_distances = local_distances.values[sort_idx] if hasattr(local_distances, 'values') else local_distances[sort_idx]
        else:
            local_distances = local_distances.values if hasattr(local_distances, 'values') else local_distances

        # Pre-compute proximity scores: 1.0 at distance=0, ~0.0 at distance=15km
        proximity_scores = _np.exp(-local_distances / 3.0)  # e^(-d/3) gives 0.37 at 3km, 0.13 at 6km

        # Use asciiname for ASCII-safe prompts (avoids CP1252 encoding errors on Windows)
        landmark_names = city_pois['asciiname'].fillna(city_pois['name']).tolist()
        landmark_coords = city_pois[['latitude', 'longitude']].values.tolist()
        prompts = [f"a photo of {name} in {predicted_city}" for name in landmark_names]
        
        import torch.nn.functional as F
        try:
            with _torch.inference_mode():
                # Use explicit feature extraction to handle strict=False weight loading
                def _extract_image_features(inputs):
                    vision_out = self.model.vision_model(pixel_values=inputs["pixel_values"])
                    # pooler_output is the CLS token embedding
                    projected = self.model.visual_projection(vision_out.pooler_output)
                    return F.normalize(projected, dim=-1)

                def _extract_text_features(inputs):
                    text_out = self.model.text_model(
                        input_ids=inputs["input_ids"],
                        attention_mask=inputs["attention_mask"]
                    )
                    # pooler_output is already the EOS token embedding in CLIPTextModel
                    projected = self.model.text_projection(text_out.pooler_output)
                    return F.normalize(projected, dim=-1)

                # Encode image once
                inputs_img = self.processor(images=image, return_tensors="pt").to(self.device)
                image_features = _extract_image_features(inputs_img)

                # Process text in batches of 500 to prevent OOM
                batch_size = 500
                best_match_idx = -1
                best_score = -1.0
                all_clip_scores = []

                for i in range(0, len(prompts), batch_size):
                    batch_prompts = prompts[i:i+batch_size]
                    inputs_text = self.processor(
                        text=batch_prompts, padding=True, truncation=True, return_tensors="pt"
                    ).to(self.device)
                    text_features = _extract_text_features(inputs_text)
                    similarities = (image_features @ text_features.T).squeeze(0)
                    all_clip_scores.extend(similarities.cpu().tolist())

            # Combine CLIP similarity (60%) with proximity score (40%)
            all_clip_scores = _np.array(all_clip_scores)
            # Normalize CLIP scores to [0, 1]
            clip_min, clip_max = all_clip_scores.min(), all_clip_scores.max()
            if clip_max > clip_min:
                norm_clip = (all_clip_scores - clip_min) / (clip_max - clip_min)
            else:
                norm_clip = all_clip_scores
            combined_scores = 0.6 * norm_clip + 0.4 * proximity_scores
            best_match_idx = int(_np.argmax(combined_scores))
            best_score = float(all_clip_scores[best_match_idx])
            logger.info(f"Top match: {landmark_names[best_match_idx]} | clip={all_clip_scores[best_match_idx]:.3f} prox={proximity_scores[best_match_idx]:.3f} combined={combined_scores[best_match_idx]:.3f}")

            best_landmark = landmark_names[best_match_idx]
            lat, lng = landmark_coords[best_match_idx]
            
            return {
                "landmark": best_landmark,
                "lat": lat,
                "lng": lng,
                "confidence": best_score
            }
        except Exception as e:
            logger.error(f"Landmark matching inference error: {e}")
            return None

    def predict_from_pois(self, image_bytes: bytes, pois_list: list, ml_lat: float, ml_lng: float, pure_vision: bool = False) -> Optional[dict]:
        """
        Pinpoints the landmark by running semantic search against a provided list of POIs (e.g. from Overpass).
        pois_list: list of dicts with 'name', 'lat', 'lng'
        """
        if not self.ready:
            if not self.load():
                return None
                
        if not pois_list:
            return None

        try:
            image = _Image.open(io.BytesIO(image_bytes)).convert("RGB")
        except Exception as e:
            logger.error(f"Failed to open image for landmark matching: {e}")
            return None
            
        # Create DataFrame from pois_list
        pois_df = _pd.DataFrame(pois_list)
        
        # Geographic Radius Filtering (Haversine formula)
        R = 6371.0
        lat1 = _np.radians(ml_lat)
        lon1 = _np.radians(ml_lng)
        lat2 = _np.radians(pois_df['lat'].values)
        lon2 = _np.radians(pois_df['lng'].values)
        
        dlat = lat2 - lat1
        dlon = lon2 - lon1
        a = _np.sin(dlat/2)**2 + _np.cos(lat1) * _np.cos(lat2) * _np.sin(dlon/2)**2
        c = 2 * _np.arctan2(_np.sqrt(a), _np.sqrt(1-a))
        distances = R * c
        
        # We don't filter out by distance here since Overpass already used a radius,
        # but we do use distance for proximity scoring.
        local_distances = distances

        proximity_scores = _np.exp(-local_distances / 3.0)

        landmark_names = pois_df['name'].tolist()
        landmark_coords = pois_df[['lat', 'lng']].values.tolist()
        
        # Using generic 'Tunisia' or empty city name as prompts since we don't have predicted_city
        prompts = [f"a photo of {name} in Tunisia" for name in landmark_names]
        
        import torch.nn.functional as F
        try:
            with _torch.inference_mode():
                # Use explicit feature extraction to handle strict=False weight loading
                def _extract_image_features(inputs):
                    vision_out = self.model.vision_model(pixel_values=inputs["pixel_values"])
                    projected = self.model.visual_projection(vision_out.pooler_output)
                    return F.normalize(projected, dim=-1)

                def _extract_text_features(inputs):
                    text_out = self.model.text_model(
                        input_ids=inputs["input_ids"],
                        attention_mask=inputs["attention_mask"]
                    )
                    projected = self.model.text_projection(text_out.pooler_output)
                    return F.normalize(projected, dim=-1)

                # Encode image once
                inputs_img = self.processor(images=image, return_tensors="pt").to(self.device)
                image_features = _extract_image_features(inputs_img)

                # Process text in batches of 500
                batch_size = 500
                best_match_idx = -1
                best_score = -1.0
                all_clip_scores = []

                for i in range(0, len(prompts), batch_size):
                    batch_prompts = prompts[i:i+batch_size]
                    inputs_text = self.processor(
                        text=batch_prompts, padding=True, truncation=True, return_tensors="pt"
                    ).to(self.device)
                    text_features = _extract_text_features(inputs_text)
                    similarities = (image_features @ text_features.T).squeeze(0)
                    all_clip_scores.extend(similarities.cpu().tolist())

            # Combine CLIP similarity (60%) with proximity score (40%)
            all_clip_scores = _np.array(all_clip_scores)
            clip_min, clip_max = all_clip_scores.min(), all_clip_scores.max()
            if clip_max > clip_min:
                norm_clip = (all_clip_scores - clip_min) / (clip_max - clip_min)
            else:
                norm_clip = all_clip_scores
            if pure_vision:
                combined_scores = norm_clip
            else:
                combined_scores = 0.6 * norm_clip + 0.4 * proximity_scores
            best_match_idx = int(_np.argmax(combined_scores))
            best_score = float(all_clip_scores[best_match_idx])
            logger.info(f"Overpass Top match: {landmark_names[best_match_idx]} | clip={all_clip_scores[best_match_idx]:.3f} prox={proximity_scores[best_match_idx]:.3f} combined={combined_scores[best_match_idx]:.3f}")

            best_landmark = landmark_names[best_match_idx]
            lat, lng = landmark_coords[best_match_idx]
            
            return {
                "landmark": best_landmark,
                "lat": lat,
                "lng": lng,
                "confidence": best_score
            }
        except Exception as e:
            logger.error(f"Landmark matching inference error: {e}")
            return None

landmark_matcher = LandmarkMatcherEngine()
