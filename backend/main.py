import asyncio
import json
import io
import os
import sys
import tempfile
import subprocess

# Force UTF-8 for Windows console to prevent charmap errors on Arabic POIs
sys.stdout.reconfigure(encoding='utf-8')

import logging
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, UploadFile, File, Form, HTTPException
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from dotenv import load_dotenv

# Load .env file at startup
load_dotenv(os.path.join(os.getcwd(), "..", ".env"))

from api.routes import router
from api.websocket import manager
from api.mesh import mesh_node
from ai_core.agent_router import agent
from api.imou import start_imou_service, stop_imou_service

logger = logging.getLogger("bms_api")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Setup Reticulum Mesh on startup
    mesh_node.start()
    manager.bind_mesh(mesh_node)
    
    # Start Imou camera service
    start_imou_service()
    
    yield
    
    # Cleanup on shutdown
    await stop_imou_service()

app = FastAPI(title="Command BMS API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # For dev, limit in prod
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api/v1")

@app.get("/")
def read_root():
    return {"status": "Command AI Core is Running.", "mesh": "Active", "agent": "SPECTRE Ready"}



# ─── Backend TTS using Kokoro-82M (local ONNX, offline-capable) ──────────────
_kokoro_model = None  # Lazy-loaded singleton

def _get_kokoro():
    """Lazy-load the Kokoro model once and cache it."""
    global _kokoro_model
    if _kokoro_model is None:
        try:
            from kokoro_onnx import Kokoro
            import os
            model_dir = os.path.join(os.path.dirname(__file__), "models", "kokoro")
            os.makedirs(model_dir, exist_ok=True)
            model_path = os.path.join(model_dir, "kokoro-v1.0.onnx")
            voices_path = os.path.join(model_dir, "voices-v1.0.bin")
            # kokoro-onnx auto-downloads kokoro-v1.0.onnx + voices.json on first call if not found
            _kokoro_model = Kokoro(model_path, voices_path)
            logger.info("[TTS] Kokoro-82M model loaded successfully.")
        except Exception as e:
            logger.error(f"[TTS] Failed to load Kokoro model: {e}")
            _kokoro_model = None
    return _kokoro_model

@app.post("/api/tts")
async def text_to_speech(text: str = Form(...), lang: str = Form("en")):
    """
    Converts text to natural speech using Kokoro-82M (local ONNX).
    Falls back to Microsoft Edge TTS if Kokoro is unavailable.
    Returns a WAV audio stream. Supports 'en' and 'fr' languages.
    """
    from fastapi.responses import StreamingResponse
    import io

    # Kokoro voice selection
    # EN: af_heart = warm female, sounds great for SPECTRE
    # FR: ff_siwis = French female (the only quality FR voice in Kokoro-82M)
    kokoro_voice = "ff_siwis" if lang == "fr" else "af_heart"
    kokoro_lang  = "fr-fr" if lang == "fr" else "en-us"

    # ── Try Kokoro first ──────────────────────────────────────────────────────
    try:
        import asyncio
        kokoro = _get_kokoro()
        if kokoro is not None:
            # Kokoro is synchronous — run in thread pool to avoid blocking the event loop
            loop = asyncio.get_event_loop()
            samples, sample_rate = await loop.run_in_executor(
                None,
                lambda: kokoro.create(text, voice=kokoro_voice, speed=1.0, lang=kokoro_lang)
            )
            # Encode PCM float32 → WAV bytes
            import soundfile as sf
            import numpy as np
            wav_buffer = io.BytesIO()
            sf.write(wav_buffer, np.array(samples), sample_rate, format="WAV", subtype="PCM_16")
            wav_buffer.seek(0)
            logger.info(f"[TTS] Kokoro synthesized {len(text)} chars ({lang}) using voice '{kokoro_voice}'")
            return StreamingResponse(wav_buffer, media_type="audio/wav")
    except Exception as e:
        logger.warning(f"[TTS] Kokoro failed ({e}), falling back to Edge TTS.")

    # ── Fallback: Microsoft Edge TTS ─────────────────────────────────────────
    try:
        import edge_tts
        edge_voice = "fr-FR-DeniseNeural" if lang == "fr" else "en-US-AriaNeural"
        communicate = edge_tts.Communicate(text, edge_voice)
        audio_buffer = io.BytesIO()
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_buffer.write(chunk["data"])
        audio_buffer.seek(0)
        if audio_buffer.getbuffer().nbytes == 0:
            raise ValueError("Edge TTS returned empty audio")
        logger.info(f"[TTS] Edge TTS fallback used for lang={lang}")
        return StreamingResponse(audio_buffer, media_type="audio/mpeg")
    except Exception as e:
        logger.error(f"[TTS] Both Kokoro and Edge TTS failed: {e}")
        raise HTTPException(status_code=500, detail=f"TTS error: {e}")



# ─── Backend STT Transcription (HTTP-safe, works on any network) ─────────────
@app.post("/api/transcribe")
async def transcribe_audio(audio: UploadFile = File(...), lang: str = Form("en-GB")):
    """
    Accept a WebM/OGG/WAV audio blob from the frontend PTT button,
    transcribe it using Google Speech Recognition, and return the text.
    Works over plain HTTP — no HTTPS required (unlike browser SpeechRecognition API).
    """
    try:
        import speech_recognition as sr
    except ImportError:
        raise HTTPException(status_code=500, detail="SpeechRecognition not installed. Run: pip install SpeechRecognition")

    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio file")

    recognizer = sr.Recognizer()

    # Determine file extension
    suffix = ".webm"
    if audio.filename:
        ext = os.path.splitext(audio.filename)[1].lower()
        if ext in [".wav", ".ogg", ".webm", ".mp3", ".flac"]:
            suffix = ext

    tmp_path = None
    wav_path = None

    try:
        # Write incoming audio to a temp file
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp_in:
            tmp_in.write(audio_bytes)
            tmp_path = tmp_in.name

        wav_path = tmp_path.rsplit(".", 1)[0] + ".wav"

        # Convert to 16kHz mono WAV using ffmpeg (handles WebM/OGG from MediaRecorder)
        ffmpeg_result = subprocess.run(
            ["ffmpeg", "-y", "-i", tmp_path, "-ar", "16000", "-ac", "1", "-f", "wav", wav_path],
            capture_output=True, timeout=15
        )

        target = wav_path if ffmpeg_result.returncode == 0 and os.path.exists(wav_path) else tmp_path

        with sr.AudioFile(target) as source:
            audio_data = recognizer.record(source)

        transcript = recognizer.recognize_google(audio_data, language=lang)
        
        # Hardcoded fixes for English recognition of Tunisian POIs
        import re
        fixes_phrase = [
            # Longer phrases first (more specific, must match before shorter sub-parts)
            ("a digital bank shoes",       "attijari bank sousse"),
            ("a digital bank sousse",       "attijari bank sousse"),
            ("a digital bank",              "attijari bank"),
            ("a teacher bank",              "attijari bank"),
            ("at the cherry bank",          "attijari bank"),
            ("bank of tunisia",             "banque de tunisie"),
            ("zeus porter",                 "sousse port"),
            ("zeus port",                   "sousse port"),
        ]
        fixes_word = [
            # Whole-word replacements (short words that appear in normal speech)
            ("sus",        "sousse"),
            ("shoes",      "sousse"),
            ("seuss",      "sousse"),
            ("facebook",   "sfax"),
            ("sport",      "sfax"),
            ("sports",     "sfax"),
            ("fax",        "sfax"),
            ("monastery",  "monastir"),
            ("monster",    "monastir"),
            ("chinese",    "tunis"),
            ("tennis",     "tunis"),
            ("tunes",      "tunis"),
        ]
        for wrong, correct in fixes_phrase:
            transcript = re.sub(re.escape(wrong), correct, transcript, flags=re.IGNORECASE)
        for wrong, correct in fixes_word:
            transcript = re.sub(rf'\b{re.escape(wrong)}\b', correct, transcript, flags=re.IGNORECASE)

        logger.info(f"[Transcribe] Result: {transcript!r}")
        return JSONResponse({"transcript": transcript, "success": True})

    except sr.UnknownValueError:
        return JSONResponse({"transcript": "", "success": False, "error": "no_speech"})
    except sr.RequestError as e:
        return JSONResponse({"transcript": "", "success": False, "error": f"stt_api_error: {e}"})
    except FileNotFoundError:
        # ffmpeg not installed — try direct WAV reading if the upload is already WAV
        try:
            with sr.AudioFile(tmp_path) as source:
                audio_data = recognizer.record(source)
            transcript = recognizer.recognize_google(audio_data, language=lang)
            
            # Hardcoded fixes for English recognition of Tunisian POIs
            import re
            fixes_phrase = [
                ("a digital bank shoes",       "attijari bank sousse"),
                ("a digital bank sousse",       "attijari bank sousse"),
                ("a digital bank",              "attijari bank"),
                ("a teacher bank",              "attijari bank"),
                ("at the cherry bank",          "attijari bank"),
                ("bank of tunisia",             "banque de tunisie"),
                ("zeus porter",                 "sousse port"),
                ("zeus port",                   "sousse port"),
            ]
            fixes_word = [
                ("sus",        "sousse"),
                ("shoes",      "sousse"),
                ("seuss",      "sousse"),
                ("facebook",   "sfax"),
                ("sport",      "sfax"),
                ("sports",     "sfax"),
                ("fax",        "sfax"),
                ("monastery",  "monastir"),
                ("monster",    "monastir"),
                ("chinese",    "tunis"),
                ("tennis",     "tunis"),
                ("tunes",      "tunis"),
            ]
            for wrong, correct in fixes_phrase:
                transcript = re.sub(re.escape(wrong), correct, transcript, flags=re.IGNORECASE)
            for wrong, correct in fixes_word:
                transcript = re.sub(rf'\b{re.escape(wrong)}\b', correct, transcript, flags=re.IGNORECASE)
                    
            return JSONResponse({"transcript": transcript, "success": True})
        except Exception as inner_e:
            return JSONResponse({"transcript": "", "success": False, "error": f"ffmpeg_missing: {inner_e}"})
    except Exception as e:
        logger.error(f"[Transcribe] Error: {e}")
        return JSONResponse({"transcript": "", "success": False, "error": str(e)})
    finally:
        for p in [tmp_path, wav_path]:
            if p:
                try:
                    os.unlink(p)
                except Exception:
                    pass


@app.websocket("/ws/crdt")
async def websocket_crdt(websocket: WebSocket):
    """
    Yjs WebSocket endpoint. Receives CRDT binary updates from the frontend,
    broadcasts to other local frontends via ConnectionManager, and sends to Mesh.
    """
    await manager.connect(websocket)
    try:
        while True:
            # Yjs communicates primarily via binary payloads
            data = await websocket.receive_bytes()
            await manager.broadcast_bytes(data, sender=websocket)
    except WebSocketDisconnect:
        manager.disconnect(websocket)


@app.websocket("/ws/agent")
async def websocket_agent(websocket: WebSocket):
    """
    SPECTRE Agent WebSocket endpoint.
    Handles:
      - {"type": "chat", "message": "..."} → Agent processes and returns tool calls + text
      - {"type": "tool_results", "results": [...]} → Agent summarizes tool execution
      - {"type": "state_update", "state": {...}} → Frontend pushes battlespace state
    """
    await websocket.accept()
    logger.info("[Agent] Operator connected to SPECTRE.")
    
    # Per-session abort flag
    import asyncio
    abort_event = asyncio.Event()
    
    # Send welcome message
    await websocket.send_json({
        "type": "agent_response",
        "text": "BMS is online",
        "tool_calls": []
    })
    
    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type", "")
            logger.debug(f"[Agent] Received message: {msg_type}")
            
            if msg_type == "abort":
                abort_event.set()
                logger.info("[Agent] Operator aborted current request.")
                # Reset for next message
                abort_event.clear()
                continue
            
            if msg_type == "photo":
                # Process photo through city classifier + Ollama
                image_b64 = data.get("image", "")
                if not image_b64:
                    await websocket.send_json({
                        "type": "photo_result",
                        "error": True,
                        "text": "No image data received."
                    })
                    continue
                
                # Send thinking indicator + periodic keepalives so connection stays alive
                await websocket.send_json({"type": "agent_thinking"})
                
                # Keepalive task: resend 'agent_thinking' every 4s while processing
                processing_done = asyncio.Event()
                async def send_keepalives():
                    while not processing_done.is_set():
                        await asyncio.sleep(4)
                        if not processing_done.is_set():
                            try:
                                await websocket.send_json({"type": "agent_thinking"})
                            except Exception:
                                break
                keepalive_task = asyncio.create_task(send_keepalives())
                
                try:
                    # Process through classifier + Ollama
                    result = await agent.process_photo(image_b64)
                finally:
                    processing_done.set()
                    keepalive_task.cancel()
                
                # Strip internal flags before sending
                result.pop("draw_zone", None)
                result.pop("exact_exif", None)
                
                # Attach fly_to + draw_zone tool calls
                if not result.get("error") and result.get("lat"):
                    result["tool_calls"] = [
                        {
                            "name": "fly_to",
                            "arguments": {
                                "lat": result["lat"],
                                "lon": result["lng"],
                                "altitude": 5000
                            }
                        },
                        {
                            "name": "draw_zone",
                            "arguments": {
                                "lat": result["lat"],
                                "lon": result["lng"],
                                "radius_km": 1.5,
                                "label": f"📍 {result.get('city', 'Zone')}"
                            }
                        }
                    ]
                    result["draw_zone"] = True
                
                await websocket.send_json(result)
            
            elif msg_type == "chat":
                try:
                    # Process user message through the agent
                    user_msg = data.get("message", "")
                    logger.debug(f"[Agent] Processing chat: {user_msg[:50]}...")
                    if not user_msg.strip():
                        continue
                    
                    # Send thinking indicator
                    await websocket.send_json({"type": "agent_thinking"})
                    
                    # Process through ReAct loop (pass lang so agent can respond in French if needed)
                    lang = data.get("lang", "en")
                    response = await agent.process_message(user_msg, lang=lang)
                    
                    # Handle server-side tool execution (search_location, measure_distance, predict_vector)
                    server_tools = []
                    client_tools = []
                    for tc in response.get("tool_calls", []):
                        tool_name = tc.get("name")
                        tc_args = tc.get("arguments", tc.get("parameters", {}))
                        
                        if tool_name == "search_location":
                            result = await agent.handle_geocode(tc_args.get("query", ""))
                            server_tools.append({"tool": "search_location", "result": result})
                            if result.get("lat") and not result.get("error"):
                                client_tools.append({
                                    "name": "fly_to",
                                    "arguments": {"lat": result["lat"], "lon": result["lon"], "altitude": 2000}
                                })
                        elif tool_name == "measure_distance":
                            from math import radians, sin, cos, sqrt, atan2
                            R = 6371.0
                            try:
                                lat1, lon1, lat2, lon2 = radians(tc_args["lat1"]), radians(tc_args["lon1"]), radians(tc_args["lat2"]), radians(tc_args["lon2"])
                                dlat, dlon = lat2 - lat1, lon2 - lon1
                                a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
                                dist = R * 2 * atan2(sqrt(a), sqrt(1-a))
                                server_tools.append({"tool": "measure_distance", "result": {"distance_km": round(dist, 2)}})
                            except KeyError:
                                server_tools.append({"tool": "measure_distance", "result": {"error": "Missing coordinates"}})
                        elif tool_name == "predict_vector":
                            res = await agent.handle_predict_vector(tc_args.get("unit_id", ""), tc_args.get("horizon_mins", 10))
                            server_tools.append({"tool": "predict_vector", "result": res})
                            # Also forward to client so it can draw the visual path
                            client_tools.append(tc) 
                        elif tool_name == "intel_report":
                            report = await agent.handle_intel_report(tc_args)
                            server_tools.append({"tool": "intel_report", "result": report})
                            # Forward to client to show visual popup/draw bounding box
                            client_tools.append(tc)
                        elif tool_name == "set_monitor_objective":
                            agent.active_objectives.append(tc_args)
                            server_tools.append({"tool": "set_monitor_objective", "result": {"status": "objective_active"}})
                        else:
                            client_tools.append(tc)
                    
                    # If we resolved server tools, get a follow-up from the agent
                    if server_tools:
                        followup = await agent.process_tool_results(server_tools)
                        if followup.get("text"):
                            response["text"] = (response.get("text", "") + " " + followup["text"]).strip()
                    
                    # Don't send if operator aborted while we were processing
                    if abort_event.is_set():
                        abort_event.clear()
                        logger.info("[Agent] Response discarded due to abort.")
                    else:
                        response["tool_calls"] = client_tools
                        await websocket.send_json(response)
                except Exception as inner_e:
                    logger.error(f"[Agent] Error processing chat message: {inner_e}")
                    if not abort_event.is_set():
                        await websocket.send_json({
                            "type": "agent_response",
                            "text": "Uplink degraded. Unable to process request. Please retry.",
                            "tool_calls": [],
                            "error": True
                        })
                
            elif msg_type == "tool_results":
                try:
                    # Frontend executed tools and reports back
                    results = data.get("results", [])
                    followup = await agent.process_tool_results(results)
                    await websocket.send_json(followup)
                except Exception as inner_e:
                    logger.error(f"[Agent] Error processing tool results: {inner_e}")
                    
            elif msg_type == "state_update":
                # Frontend pushes current battlespace state for context
                agent.update_battlespace(data.get("state", {}))
                
    except WebSocketDisconnect:
        logger.info("[Agent] Operator disconnected from SPECTRE.")
    except Exception as e:
        logger.error(f"[Agent] WebSocket error: {e}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
