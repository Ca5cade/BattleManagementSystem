import cv2
import subprocess
import numpy as np
import threading
import time
from flask import Flask, Response, request, jsonify
from flask_cors import CORS
import requests
from requests.auth import HTTPDigestAuth

app = Flask(__name__)
CORS(app)

URL = "rtsp://admin:Iris2026@192.168.1.216:554/cam/realmonitor?channel=1&subtype=0"

OUT_W = 1280
OUT_H = 720
CHANNELS = 3
FRAME_SIZE = OUT_W * OUT_H * CHANNELS

TRANSPORT = "udp"

# Protocol detection
is_rtsp = URL.lower().startswith("rtsp://")
print(f"[*] Detected protocol: {'RTSP' if is_rtsp else 'Other (checking RTMP...)'}")

# Base flags for low latency
base_flags = [
    '-fflags', 'nobuffer',
    '-flags', 'low_delay',
    '-probesize', '32',
    '-analyzeduration', '0',
]

# RTSP specific flags
rtsp_flags = ['-rtsp_transport', TRANSPORT] if is_rtsp else []

command_gpu = [
    'ffmpeg',
    *base_flags,
    *rtsp_flags,
    '-hwaccel', 'cuda',
    '-c:v', 'h264_cuvid',
    '-i', URL,
    '-f', 'rawvideo',
    '-pix_fmt', 'bgr24',
    '-an', '-sn',
    '-'
]

command_cpu = [
    'ffmpeg',
    *base_flags,
    *rtsp_flags,
    '-i', URL,
    '-f', 'rawvideo',
    '-pix_fmt', 'bgr24',
    '-an', '-sn',
    '-'
]

def try_pipeline(cmd, label):
    """Try to start an FFmpeg pipeline, return the process or None."""
    print(f"[*] Trying {label} pipeline...")
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, bufsize=10**8)
    time.sleep(1.5)
    if proc.poll() is not None:
        print(f"[!] {label} pipeline failed to start.")
        return None
    print(f"[OK] {label} pipeline started successfully!")
    return proc

process = try_pipeline(command_gpu, "NVIDIA GPU")
if process is None:
    process = try_pipeline(command_cpu, "CPU Fallback")
    if process is None:
        print("[FATAL] All pipelines failed.")
        exit(1)

latest_frame = None
lock = threading.Lock()
running = True

def reader():
    global latest_frame, running
    while running:
        raw = process.stdout.read(FRAME_SIZE)
        if len(raw) != FRAME_SIZE:
            print(f"[Reader Error] Incomplete frame: expected {FRAME_SIZE} bytes, got {len(raw)}")
            running = False
            break
        frame = np.frombuffer(raw, dtype=np.uint8).reshape((OUT_H, OUT_W, CHANNELS))
        with lock:
            latest_frame = frame

t = threading.Thread(target=reader, daemon=True)
t.start()

print("Waiting for first frame...")
while latest_frame is None and running:
    time.sleep(0.01)

if not running:
    print("[FATAL] No frames received.")
    exit(1)

print("LIVE! Starting Flask server on port 5000...")

def generate_frames():
    global latest_frame
    while running:
        with lock:
            frame = latest_frame
        
        if frame is not None:
            ret, buffer = cv2.imencode('.jpg', frame)
            if ret:
                yield (b'--frame\r\n'
                       b'Content-Type: image/jpeg\r\n\r\n' + buffer.tobytes() + b'\r\n')
        time.sleep(0.03)

@app.route('/video_feed')
def video_feed():
    print("[Flask] New client connected to /video_feed")
    return Response(generate_frames(), mimetype='multipart/x-mixed-replace; boundary=frame')

# PTZ Control
CAMERA_IP = "192.168.1.216"
CAMERA_USER = "admin"
CAMERA_PASS = "Iris2026"

def send_ptz(direction):
    code_map = {'up': 'Up', 'down': 'Down', 'left': 'Left', 'right': 'Right'}
    code = code_map.get(direction)
    if not code: return
    speed = 4
    try:
        start_url = f"http://{CAMERA_IP}/cgi-bin/ptz.cgi?action=start&channel=0&code={code}&arg1=0&arg2={speed}&arg3=0"
        requests.get(start_url, auth=HTTPDigestAuth(CAMERA_USER, CAMERA_PASS), timeout=1)
        time.sleep(0.2)
        stop_url = f"http://{CAMERA_IP}/cgi-bin/ptz.cgi?action=stop&channel=0&code={code}&arg1=0&arg2=0&arg3=0"
        requests.get(stop_url, auth=HTTPDigestAuth(CAMERA_USER, CAMERA_PASS), timeout=1)
    except Exception as e:
        print(f"[PTZ Error] {e}")

@app.route('/control', methods=['POST'])
def control():
    data = request.json
    direction = data.get('direction')
    if direction in ['up', 'down', 'left', 'right']:
        print(f"[UGV Control] Move camera: {direction}")
        threading.Thread(target=send_ptz, args=(direction,)).start()
        return jsonify({"status": "ok"})
    return jsonify({"error": "invalid direction"}), 400

if __name__ == '__main__':
    try:
        app.run(host='0.0.0.0', port=5000, threaded=True, debug=False, use_reloader=False)
    finally:
        running = False
        process.terminate()
