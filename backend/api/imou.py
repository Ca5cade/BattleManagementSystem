import asyncio
import hashlib
import time
import uuid
import aiohttp
import logging
from datetime import datetime

logger = logging.getLogger("bms_api.imou")

# ── Configuration ─────────────────────────────────────────────────────────────
IMOU_APP_ID     = "lc2f9fe256d5984b5d"
IMOU_APP_SECRET = "fa3e9a3736124c3583821b174adf09"
IMOU_DEVICE_ID  = "95DB9BHPCG01AD8"   # from Open Platform console
IMOU_DEV_CODE   = "Iris2026"          # current device password (used for bindDevice)
IMOU_API_BASE   = "https://openapi-sg.easy4ip.com/openapi"  # Singapore

# ── go2rtc (local WebRTC media server) ───────────────────────────────────────
GO2RTC_RTSP_PUSH  = "rtsp://129.151.233.254:8554/imou"  # ffmpeg pushes here

# PTZ Operations mapping
IMOU_PTZ_OPS = {"UP": "0", "DOWN": "1", "LEFT": "2", "RIGHT": "3", "STOP": "10"}

# Shared state
imou_access_token = None
imou_stream_fetched = 0.0
_ffmpeg_proc = None
_imou_loop_task = None


def _imou_sign(ts: int, nonce: str) -> str:
    raw = f"time:{ts},nonce:{nonce},appSecret:{IMOU_APP_SECRET}"
    return hashlib.md5(raw.encode('utf-8')).hexdigest()


async def _imou_call(session, method: str, params: dict) -> dict:
    ts     = int(time.time())
    nonce  = str(uuid.uuid4())
    req_id = str(uuid.uuid4())
    body = {
        "system": {
            "ver":   "1.0",
            "appId": IMOU_APP_ID,
            "sign":  _imou_sign(ts, nonce),
            "time":  ts,
            "nonce": nonce,
        },
        "id":     req_id,
        "params": params,
    }
    url = f"{IMOU_API_BASE}/{method}"
    timeout = aiohttp.ClientTimeout(total=10)
    async with session.post(url, json=body, timeout=timeout) as r:
        data = await r.json(content_type=None)
    result = data.get("result", {})
    code   = result.get("code", "-1")
    if code != "0":
        msg = result.get("msg", "")
        raise RuntimeError(f"Imou {method} code={code}: {msg}")
    return result.get("data", {})


async def imou_ptz(operation: str):
    """Sends PTZ movement commands to the Imou Cloud."""
    global imou_access_token
    if not imou_access_token:
        logger.warning("[Imou] PTZ request ignored: No access token yet.")
        return
    
    op_code = IMOU_PTZ_OPS.get(operation.upper())
    if op_code is None:
        logger.warning(f"[Imou] Invalid PTZ operation: {operation}")
        return
    try:
        async with aiohttp.ClientSession() as s:
            await _imou_call(s, "controlMovePTZ", {
                "token":     imou_access_token,
                "deviceId":  IMOU_DEVICE_ID,
                "channelId": "0",
                "operation": op_code,
                "duration":  "1000",
            })
        logger.info(f"[Imou] PTZ: {operation}")
    except Exception as e:
        logger.error(f"[Imou] PTZ error: {e}")


async def _start_imou_ffmpeg(hls_url: str):
    """Launch ffmpeg to pull Imou HLS and push to go2rtc's RTSP server."""
    global _ffmpeg_proc
    
    if _ffmpeg_proc:
        try:
            _ffmpeg_proc.terminate()
            await asyncio.wait_for(_ffmpeg_proc.wait(), timeout=5)
        except Exception:
            pass
        _ffmpeg_proc = None

    cmd = [
        "ffmpeg", "-y",
        "-reconnect", "1",
        "-reconnect_streamed", "1",
        "-reconnect_delay_max", "10",
        "-fflags", "nobuffer+discardcorrupt",
        "-flags", "low_delay",
        "-tls_verify", "0",
        "-i", hls_url,
        "-c:v", "copy",
        "-c:a", "copy",
        "-flush_packets", "1",
        "-f", "rtsp",
        "-rtsp_transport", "tcp",
        GO2RTC_RTSP_PUSH,
    ]
    
    _ffmpeg_proc = await asyncio.create_subprocess_exec(
        *cmd,
        stdout=asyncio.subprocess.DEVNULL,
        stderr=asyncio.subprocess.DEVNULL,
    )
    logger.info(f"[Imou] ffmpeg started PID={_ffmpeg_proc.pid}")


async def _imou_refresh_loop():
    """Background task to maintain token, bindings, and active video stream."""
    global imou_access_token, imou_stream_fetched, _ffmpeg_proc
    
    token_fetched  = 0.0
    TOKEN_TTL  = 82800   # refresh token every 23 h
    STREAM_TTL = 600     # refresh stream URL every 10 min

    async with aiohttp.ClientSession() as session:
        while True:
            try:
                now = time.time()

                # 1. Get / refresh access token
                if now - token_fetched >= TOKEN_TTL:
                    data = await _imou_call(session, "accessToken", {})
                    imou_access_token = data["accessToken"]
                    token_fetched  = now
                    imou_stream_fetched = 0.0  # force stream refresh after new token
                    logger.info("[Imou] Access token OK")

                # 2. Ensure live address exists
                if imou_stream_fetched == 0.0:
                    try:
                        await _imou_call(session, "bindDeviceLive", {
                            "token":     imou_access_token,
                            "deviceId":  IMOU_DEVICE_ID,
                            "channelId": "0",
                            "streamId":  1,
                        })
                        logger.info("[Imou] bindDeviceLive OK")
                    except Exception as e:
                        logger.debug(f"[Imou] bindDeviceLive: {e} (may already exist)")

                # 3. Get / refresh stream source and (re)start ffmpeg
                if now - imou_stream_fetched >= STREAM_TTL:
                    data = await _imou_call(session, "getLiveStreamInfo", {
                            "token":     imou_access_token,
                            "deviceId":  IMOU_DEVICE_ID,
                            "channelId": "0",
                        })
                    streams = data.get("streams", [])
                    rtsp_url = None
                    hls_url  = None
                    
                    for target_id in (0, 1):
                        for s in streams:
                            if s.get("streamId") == target_id:
                                if not rtsp_url and s.get("rtsp", "").startswith("rtsp"):
                                    rtsp_url = s["rtsp"]
                                if not hls_url and s.get("hls", "").startswith("https"):
                                    hls_url = s["hls"]
                        if rtsp_url or hls_url:
                            break

                    feed_url = rtsp_url or hls_url
                    if feed_url:
                        await _start_imou_ffmpeg(feed_url)
                        imou_stream_fetched = now
                        proto = "RTSP" if rtsp_url else "HLS"
                        logger.info(f"[Imou] ffmpeg feeding go2rtc ({proto})")

            except Exception as e:
                logger.error(f"[Imou] Refresh error: {e}")
                imou_stream_fetched = 0.0  # force full retry on any error
                await asyncio.sleep(30)
                continue

            # Watchdog: restart ffmpeg if it died unexpectedly
            if _ffmpeg_proc and _ffmpeg_proc.returncode is not None:
                logger.warning(f"[Imou] ffmpeg died (code={_ffmpeg_proc.returncode}), restarting...")
                imou_stream_fetched = 0.0

            await asyncio.sleep(30)


def start_imou_service():
    """Starts the background refresh loop."""
    global _imou_loop_task
    if _imou_loop_task is None:
        _imou_loop_task = asyncio.create_task(_imou_refresh_loop())
        logger.info("[Imou] Service started in background.")

async def stop_imou_service():
    """Stops the background refresh loop and cleans up ffmpeg."""
    global _imou_loop_task, _ffmpeg_proc
    if _imou_loop_task:
        _imou_loop_task.cancel()
        _imou_loop_task = None
    
    if _ffmpeg_proc:
        try:
            _ffmpeg_proc.terminate()
            await asyncio.wait_for(_ffmpeg_proc.wait(), timeout=5)
        except Exception:
            pass
        _ffmpeg_proc = None
    logger.info("[Imou] Service stopped.")
