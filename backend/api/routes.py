from fastapi import APIRouter, File, UploadFile, HTTPException
from pydantic import BaseModel
from typing import List
from .schemas import CoTMessage, GeoLocation
from .imou import imou_ptz
from ai_core.inference import geo_engine

router = APIRouter()

class PTZCommand(BaseModel):
    direction: str


@router.post("/cot/send", response_model=dict)
async def send_cot_message(msg: CoTMessage):
    """
    Receives Cursor on Target (CoT) messages from the frontend 
    and forwards to the Reticulum mesh gateway.
    """
    # TODO: Serialize and forward to Reticulum
    return {"status": "Message queued for mesh network"}

@router.post("/ai/geolocate", response_model=GeoLocation)
async def perform_geolocation(image: UploadFile = File(...)):
    """
    Accepts an operator image, processes it via ViT/ONNX, 
    and searches the FAISS index to return a Lat/Lon.
    """
    try:
        contents = await image.read()
        location = await geo_engine.geolocate(contents)
        return location
    except ValueError as ve:
        # Include diagnostic info in the 503 response
        detail = f"{str(ve)} (Audited Paths: {geo_engine.index_path}, {geo_engine.map_path})"
        raise HTTPException(status_code=503, detail=detail)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/camera/ptz")
async def control_ptz(cmd: PTZCommand):
    """
    Sends a PTZ command (UP, DOWN, LEFT, RIGHT, STOP) to the Imou camera.
    """
    await imou_ptz(cmd.direction)
    return {"status": "ok", "command": cmd.direction}
