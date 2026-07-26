from pydantic import BaseModel
from typing import Optional

class CoTMessage(BaseModel):
    id: str
    type: str # SIDC code
    lat: float
    lon: float
    alt: Optional[float] = 0.0
    timestamp: str

class GeoLocation(BaseModel):
    lat: float
    lon: float
    confidence: float
    matched_features: int
