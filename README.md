# BMS — Battlefield Management System 🛡️🛰️

**BMS** is a next-generation, tactical Battlefield Management System combining **AI-driven Geolocation**, **3D Tactical Visualization & Map3D Building Export (CesiumJS & Three.js)**, **Mesh Network Synchronization (Reticulum/LoRa)**, and **Local Offline Tile Services**.

---

## 🏗️ System Architecture & Subsystems

```
                                  ╔═══════════════════════════╗
                                  ║   Command Dashboard (3D)  ║
                                  ║  Frontend (Cesium/Map3D)  ║
                                  ╚═════════════╤═════════════╝
                                                │ WebSocket / HTTP
                                                ▼
 ╔═════════════════════════╗       ╔═══════════════════════════╗       ╔═══════════════════════════╗
 ║  Offline Tile Server    ║◄═════┤    FastAPI AI Backend     ├══════►║   Reticulum Mesh Gateway  ║
 ║  (Satellite & Terrain)  ║       ║  (Vision, Agent & TTS)    ║       ║       (LoRa Relay)        ║
 ╚═════════════════════════╝       ╚═══════════════════════════╝       ╚═══════════════════════════╝
```

---

## 📂 Directory Structure

```
d:\BMS\
├── backend/                      # Python FastAPI Backend & AI Engines
│   ├── ai_core/                  # Vision geolocation (StreetCLIP/ViT), NLP Router (Qwen/Ollama), TTS (Kokoro)
│   ├── api/                      # REST endpoints, WebSockets, camera streaming & mesh integration
│   ├── models/                   # Local ONNX weights & Kokoro voice binaries
│   ├── scripts/                  # Helper utilities (ffmpeg streaming, weight setup)
│   └── tests/                    # Consolidated test suites & diagnostic scripts
│
├── frontend/                     # Tactical Command Operations Dashboard
│   ├── src/
│   │   ├── components/           # Cesium 3D viewer, Tactical Layer Manager, UI Controller, Sound Engine
│   │   ├── map3d/                # Integrated Map3D 3D building viewer, Leaflet map selector & GLB exporter
│   │   ├── store/                # CRDT state & Mesh / Marine sync stores
│   │   ├── schemas/              # Tactical protobuf schemas & data definitions
│   │   ├── style/                # Tactical dark-mode CSS styling
│   │   └── i18n/                 # Multi-language localization manager
│   └── tests/                    # Frontend test & scratch scripts
│
├── data_pipeline/                # GIS & Data Ingestion Pipeline
│   ├── build_faiss_index.py      # Vector index builder for landmark matching
│   ├── fetch_landmarks.py        # OpenStreetMap landmark parser
│   ├── process_terrain.py        # HGT / SRTM elevation processor
│   ├── seed_tiles.py             # Offline tile downloader
│   └── srtm_to_quantized_mesh.sh # Cesium 3D terrain mesh builder
│
├── infrastructure/               # Tactical Network & Hardware Services
│   ├── hardware/                 # ESP32 drivers, wheel controllers & UDP relays
│   ├── reticulum/                # Mesh network gateway (RNS / LoRa)
│   └── tileserver/               # Offline satellite & terrain tile provider
│
├── models/                       # Machine Learning Models & Datasets
│   ├── tunisia_clip_finetuned.pth # Fine-tuned vision backbone (~1.2GB)
│   ├── tunisia_classifier.pth     # City classification head (~5MB)
│   ├── id_to_city.json            # Class index → City name mapping
│   ├── city_coords.json           # City coordinates (lat/lng)
│   ├── scripts/                   # Model training & loss curve plotting scripts
│   └── test_samples/              # Geolocation test images
│
├── .env                          # System configuration & environment variables
├── .gitignore                    # Git rules for build outputs and caches
├── README.md                     # Root project documentation
├── start_dev.ps1                 # One-click PowerShell launcher script
└── start_dev.bat                 # One-click Windows Batch launcher script
```

---

## ⚡ Quickstart & Local Development

### 1. Configure Environment
Verify `.env` settings at the project root:
```env
FRONTEND_PORT=5173
API_PORT=8000
TILESERVER_PORT=8080
```

### 2. Launch All Services
Run the unified dev launcher script (PowerShell or Batch):

**PowerShell:**
```powershell
.\start_dev.ps1
```

**Batch / CMD:**
```cmd
start_dev.bat
```

This starts:
- **FastAPI AI Backend**: [http://localhost:8000](http://localhost:8000) (Docs: [http://localhost:8000/docs](http://localhost:8000/docs))
- **Offline Tile Server**: [http://localhost:8080](http://localhost:8080)
- **Frontend Dashboard**: [http://localhost:5173](http://localhost:5173)

---

## 🌐 Network & Port Mapping

| Service | Port | Description |
| :--- | :--- | :--- |
| **Frontend** | `5173` | Tactical Operations Dashboard (Cesium 3D + Map3D) |
| **Backend API** | `8000` | FastAPI REST & WebSocket Server |
| **Tile Server** | `8080` | Offline TMS Satellite & Terrain Tile Service |
| **Reticulum Mesh** | `4242` | RNS Mesh Node Gateway |
