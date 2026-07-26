import * as Cesium from 'cesium';

export interface RoverTelemetry {
    lat: number;
    lon: number;
    speed: number;         // km/h
    battery: number;       // percent
    signalStrength: number; // percent
    status: 'ACTIVE' | 'STANDBY' | 'OFFLINE' | 'CHARGING';
}

export class RoverManager {
    private viewer: Cesium.Viewer;
    private roverEntity: Cesium.Entity | null = null;
    private popupEl: HTMLElement | null = null;
    private handler: Cesium.ScreenSpaceEventHandler | null = null;
    private telemetryInterval: ReturnType<typeof setInterval> | null = null;

    private telemetry: RoverTelemetry = {
        lat: 35.73413858983744,
        lon: 10.575779120238373,
        speed: 0,
        battery: 87,
        signalStrength: 94,
        status: 'ACTIVE',
    };

    constructor(viewer: Cesium.Viewer) {
        this.viewer = viewer;
        this._injectStyles();
        this._createPopupDOM();
        this._placeRoverMarker();
        this._setupClickHandler();
        this._startTelemetrySimulation();
    }

    // ──────────────────────────────────────────────────────────────────────────
    // Marker placement
    // ──────────────────────────────────────────────────────────────────────────
    private _placeRoverMarker() {
        const { lat, lon } = this.telemetry;

        this.roverEntity = this.viewer.entities.add({
            id: 'rover-unit-alpha',
            position: Cesium.Cartesian3.fromDegrees(lon, lat, 0),
            billboard: {
                image: this._buildRoverSVG(),
                width: 42,
                height: 42,
                verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
                scaleByDistance: new Cesium.NearFarScalar(1.0e2, 1.2, 8.0e4, 0.5),
                pixelOffset: new Cesium.Cartesian2(0, 0),
            },
            label: {
                text: '🤖 ROVER',
                font: 'bold 13px "JetBrains Mono", monospace',
                fillColor: Cesium.Color.fromCssColorString('#00ffcc'),
                style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                outlineColor: Cesium.Color.BLACK,
                outlineWidth: 4,
                verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                pixelOffset: new Cesium.Cartesian2(0, -50),
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
                scaleByDistance: new Cesium.NearFarScalar(1.0e2, 1.2, 6.0e4, 0.0),
                showBackground: true,
                backgroundColor: Cesium.Color.fromCssColorString('rgba(0,0,0,0.7)'),
                backgroundPadding: new Cesium.Cartesian2(6, 4),
            },
        });
    }

    // ──────────────────────────────────────────────────────────────────────────
    // SVG icon for the rover
    // ──────────────────────────────────────────────────────────────────────────
    private _buildRoverSVG(): string {
        const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="84" height="84" viewBox="0 0 84 84">
  <defs>
    <radialGradient id="g1" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#00ffcc" stop-opacity="0.3"/>
      <stop offset="100%" stop-color="#00ffcc" stop-opacity="0"/>
    </radialGradient>
    <filter id="glow">
      <feGaussianBlur stdDeviation="2.5" result="coloredBlur"/>
      <feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <!-- Ping ring -->
  <circle cx="42" cy="42" r="38" fill="url(#g1)" opacity="0.6"/>
  <!-- Body -->
  <rect x="20" y="30" width="44" height="26" rx="4" fill="#0a1628" stroke="#00ffcc" stroke-width="2" filter="url(#glow)"/>
  <!-- Wheels -->
  <circle cx="23" cy="56" r="6" fill="#1a2a4a" stroke="#00ffcc" stroke-width="1.5"/>
  <circle cx="42" cy="58" r="6" fill="#1a2a4a" stroke="#00ffcc" stroke-width="1.5"/>
  <circle cx="61" cy="56" r="6" fill="#1a2a4a" stroke="#00ffcc" stroke-width="1.5"/>
  <!-- Antenna -->
  <line x1="42" y1="30" x2="42" y2="18" stroke="#00ffcc" stroke-width="1.5"/>
  <circle cx="42" cy="16" r="3" fill="#00ffcc" filter="url(#glow)"/>
  <!-- Camera lens -->
  <circle cx="55" cy="43" r="5" fill="#0a1628" stroke="#00d4ff" stroke-width="1.5"/>
  <circle cx="55" cy="43" r="2" fill="#00d4ff"/>
  <!-- Status LED -->
  <circle cx="27" cy="38" r="3" fill="#00ff88"/>
  <!-- Grid lines on body -->
  <line x1="20" y1="43" x2="64" y2="43" stroke="#00ffcc" stroke-width="0.5" opacity="0.3"/>
  <!-- ROVER text -->
  <text x="32" y="40" font-family="monospace" font-size="7" fill="#00ffcc" opacity="0.8">RVR</text>
</svg>`;
        return 'data:image/svg+xml;base64,' + btoa(svg);
    }

    // ──────────────────────────────────────────────────────────────────────────
    // Click handler
    // ──────────────────────────────────────────────────────────────────────────
    private _setupClickHandler() {
        this.handler = new Cesium.ScreenSpaceEventHandler(this.viewer.canvas);
        this.handler.setInputAction((click: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
            const picked = this.viewer.scene.pick(click.position);
            if (Cesium.defined(picked) && picked.id === this.roverEntity) {
                // Convert to screen coords
                const pos2d = Cesium.SceneTransforms.worldToWindowCoordinates(
                    this.viewer.scene,
                    this.roverEntity!.position!.getValue(Cesium.JulianDate.now()) as Cesium.Cartesian3
                );
                this._openPopup(pos2d);
            } else {
                this._closePopup();
            }
        }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
    }

    // ──────────────────────────────────────────────────────────────────────────
    // Popup DOM
    // ──────────────────────────────────────────────────────────────────────────
    private _createPopupDOM() {
        const el = document.createElement('div');
        el.id = 'rover-popup';
        el.className = 'rover-popup';
        el.style.display = 'none';
        el.innerHTML = `
        <div class="rp-header">
          <div class="rp-title-row">
            <div class="rp-indicator"></div>
            <span class="rp-title">ROVER</span>
            <span class="rp-status-badge" id="rp-status">ACTIVE</span>
          </div>
          <button class="rp-close" id="rp-close-btn">&times;</button>
        </div>

        <div class="rp-section-label">⟁ GEOSPATIAL DATA</div>
        <div class="rp-grid rp-grid-2">
          <div class="rp-cell">
            <div class="rp-cell-label">LATITUDE</div>
            <div class="rp-cell-value" id="rp-lat">35.7341386°N</div>
          </div>
          <div class="rp-cell">
            <div class="rp-cell-label">LONGITUDE</div>
            <div class="rp-cell-value" id="rp-lon">10.5757791°E</div>
          </div>
        </div>

        <div class="rp-section-label">⟁ TELEMETRY</div>
        <div class="rp-grid rp-grid-2">
          <div class="rp-cell">
            <div class="rp-cell-label">SPEED</div>
            <div class="rp-cell-value rp-highlight" id="rp-speed">0.0 km/h</div>
          </div>
          <div class="rp-cell">
            <div class="rp-cell-label">STATUS</div>
            <div class="rp-cell-value rp-good" id="rp-status-val">ACTIVE</div>
          </div>
          <div class="rp-cell">
            <div class="rp-cell-label">BATTERY</div>
            <div class="rp-cell-value" id="rp-battery">87%</div>
            <div class="rp-bar"><div class="rp-bar-fill rp-bar-battery" id="rp-battery-bar" style="width:87%"></div></div>
          </div>
          <div class="rp-cell">
            <div class="rp-cell-label">SIGNAL</div>
            <div class="rp-cell-value rp-good" id="rp-signal">94%</div>
            <div class="rp-bar"><div class="rp-bar-fill rp-bar-signal" id="rp-signal-bar" style="width:94%"></div></div>
          </div>
        </div>

        <div class="rp-section-label">📷 CAMERA FLUX // CAM-01</div>
        <div class="rp-camera-feed" id="rp-camera-feed">
          <div class="rp-camera-overlay">
            <div class="rp-cam-corner tl"></div>
            <div class="rp-cam-corner tr"></div>
            <div class="rp-cam-corner bl"></div>
            <div class="rp-cam-corner br"></div>
            <div class="rp-cam-crosshair">
              <div class="rp-cam-ch-h"></div>
              <div class="rp-cam-ch-v"></div>
            </div>
            <div class="rp-cam-scanline"></div>
            <div class="rp-cam-info-bar">
              <span>REC ●</span>
              <span id="rp-cam-time">00:00:00Z</span>
              <span>CAM-01</span>
            </div>
            <div class="rp-cam-noise"></div>
            <div class="rp-cam-no-signal">
              <div class="rp-cam-ns-icon">📡</div>
              <div class="rp-cam-ns-text">AWAITING FEED</div>
              <div class="rp-cam-ns-sub">Connect video source to activate stream</div>
            </div>
          </div>
        </div>

        <div class="rp-footer">
          <span class="rp-footer-item" id="rp-coord-mgrs">MSAKEN // TN</span>
          <span class="rp-footer-sep">|</span>
          <span class="rp-footer-item">ENCRYPTION: AES-256</span>
          <span class="rp-footer-sep">|</span>
          <span class="rp-footer-item rp-blink">● LIVE</span>
        </div>
        `;

        document.body.appendChild(el);
        this.popupEl = el;

        document.getElementById('rp-close-btn')?.addEventListener('click', () => this._closePopup());
    }

    private _openPopup(_pos2d: Cesium.Cartesian2 | undefined) {
        if (!this.popupEl) return;
        this._updatePopupValues();

        // Always centered on screen
        this.popupEl.style.left = '50%';
        this.popupEl.style.top = '50%';
        this.popupEl.style.transform = 'translate(-50%, -50%)';
        this.popupEl.style.display = 'block';
        // Trigger animation
        requestAnimationFrame(() => {
            this.popupEl!.classList.add('rp-visible');
        });

        // Live camera clock
        this._startCamClock();
    }

    private _closePopup() {
        if (!this.popupEl) return;
        this.popupEl.classList.remove('rp-visible');
        setTimeout(() => {
            if (this.popupEl) this.popupEl.style.display = 'none';
        }, 300);
    }

    private _camClockInterval: ReturnType<typeof setInterval> | null = null;
    private _startCamClock() {
        if (this._camClockInterval) clearInterval(this._camClockInterval);
        const el = document.getElementById('rp-cam-time');
        if (!el) return;
        const tick = () => {
            const now = new Date();
            el.textContent = now.toISOString().split('T')[1].split('.')[0] + 'Z';
        };
        tick();
        this._camClockInterval = setInterval(tick, 1000);
    }

    // ──────────────────────────────────────────────────────────────────────────
    // Telemetry simulation
    // ──────────────────────────────────────────────────────────────────────────
    private _startTelemetrySimulation() {
        this.telemetryInterval = setInterval(() => {
            // Drift battery and signal slightly for realism; speed stays 0
            this.telemetry.battery = Math.max(0, Math.min(100, this.telemetry.battery - 0.003));
            this.telemetry.signalStrength = Math.max(0, Math.min(100, this.telemetry.signalStrength + (Math.random() - 0.5) * 1.5));

            if (this.popupEl && this.popupEl.style.display !== 'none') {
                this._updatePopupValues();
            }
        }, 1000);
    }

    private _updatePopupValues() {
        const t = this.telemetry;
        const fmt7 = (n: number) => n.toFixed(7);

        const set = (id: string, val: string) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        };
        const setStyle = (id: string, prop: string, val: string) => {
            const el = document.getElementById(id) as HTMLElement | null;
            if (el) (el.style as any)[prop] = val;
        };

        set('rp-lat', fmt7(t.lat) + '°N');
        set('rp-lon', fmt7(t.lon) + '°E');
        set('rp-speed', '0.0 km/h');
        set('rp-battery', Math.round(t.battery) + '%');
        set('rp-signal', Math.round(t.signalStrength) + '%');
        set('rp-status', t.status);
        set('rp-status-val', t.status);

        setStyle('rp-battery-bar', 'width', Math.round(t.battery) + '%');
        setStyle('rp-signal-bar', 'width', Math.round(t.signalStrength) + '%');

        // Color battery bar
        const battEl = document.getElementById('rp-battery-bar');
        if (battEl) {
            battEl.style.background = t.battery > 50 ? '#00ffcc' : t.battery > 20 ? '#ffaa00' : '#ff4444';
        }
    }

    // ──────────────────────────────────────────────────────────────────────────
    // Styles injection
    // ──────────────────────────────────────────────────────────────────────────
    private _injectStyles() {
        if (document.getElementById('rover-popup-styles')) return;
        const style = document.createElement('style');
        style.id = 'rover-popup-styles';
        style.textContent = `
/* ===== ROVER POPUP ===== */
.rover-popup {
    position: fixed;
    z-index: 9999;
    width: 700px;
    background: linear-gradient(135deg, rgba(4,12,24,0.97) 0%, rgba(6,18,36,0.97) 100%);
    border: 1px solid rgba(0,255,204,0.35);
    border-radius: 8px;
    box-shadow: 0 0 40px rgba(0,255,204,0.12), 0 0 0 1px rgba(0,255,204,0.08) inset;
    font-family: 'JetBrains Mono', 'Courier New', monospace;
    color: #a0c8cc;
    font-size: 0.7rem;
    letter-spacing: 0.04em;
    opacity: 0;
    transform: translateY(8px) scale(0.98);
    transition: opacity 0.25s ease, transform 0.25s ease;
    pointer-events: all;
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    overflow: hidden;
}
.rover-popup.rp-visible {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
}

/* Header */
.rp-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 16px 12px;
    border-bottom: 1px solid rgba(0,255,204,0.12);
    background: rgba(0,255,204,0.04);
}
.rp-title-row { display: flex; align-items: center; gap: 10px; }
.rp-indicator {
    width: 10px; height: 10px; border-radius: 50%;
    background: #00ff88;
    box-shadow: 0 0 10px #00ff88;
    animation: rp-pulse 1.2s ease-in-out infinite;
}
.rp-title { color: #00ffcc; font-weight: bold; font-size: 0.9rem; letter-spacing: 3px; }
.rp-status-badge {
    background: rgba(0,255,136,0.12);
    border: 1px solid rgba(0,255,136,0.4);
    color: #00ff88;
    padding: 2px 8px;
    border-radius: 2px;
    font-size: 0.7rem;
    letter-spacing: 1px;
}
.rp-close {
    background: none; border: 1px solid rgba(255,80,80,0.3);
    color: rgba(255,80,80,0.7); cursor: pointer;
    width: 26px; height: 26px; border-radius: 2px;
    font-size: 1.1rem; line-height: 1; display: flex; align-items: center; justify-content: center;
    transition: all 0.15s;
}
.rp-close:hover { background: rgba(255,80,80,0.15); color: #ff5555; }

/* Section label */
.rp-section-label {
    padding: 8px 16px 4px;
    font-size: 0.7rem;
    letter-spacing: 2px;
    color: rgba(0,255,204,0.5);
    border-bottom: 1px solid rgba(0,255,204,0.06);
    text-transform: uppercase;
}

/* Grid cells */
.rp-grid { display: grid; gap: 8px; padding: 12px 16px; }
.rp-grid-2 { grid-template-columns: 1fr 1fr; }
.rp-grid-3 { grid-template-columns: 1fr 1fr 1fr; }
.rp-span-2 { grid-column: span 2; }

.rp-cell {
    background: rgba(0,255,204,0.03);
    border: 1px solid rgba(0,255,204,0.08);
    border-radius: 4px;
    padding: 10px 12px;
}
.rp-cell-label {
    font-size: 0.62rem;
    color: rgba(0,255,204,0.4);
    letter-spacing: 1px;
    margin-bottom: 4px;
    text-transform: uppercase;
}
.rp-cell-value {
    font-size: 0.95rem;
    color: #c8e8ec;
    font-weight: bold;
    letter-spacing: 0.5px;
}
.rp-highlight { color: #00ffcc; }
.rp-good { color: #00ff88; }

/* Mini progress bars */
.rp-bar {
    height: 2px;
    background: rgba(0,255,204,0.1);
    border-radius: 1px;
    margin-top: 4px;
    overflow: hidden;
}
.rp-bar-fill {
    height: 100%;
    border-radius: 1px;
    transition: width 0.5s ease;
}
.rp-bar-battery { background: #00ffcc; }
.rp-bar-signal  { background: #00d4ff; }

/* Camera Feed */
.rp-camera-feed {
    margin: 6px 16px 10px;
    height: 200px;
    background: #000407;
    border: 1px solid rgba(0,212,255,0.25);
    border-radius: 4px;
    position: relative;
    overflow: hidden;
}
.rp-camera-overlay {
    position: absolute; inset: 0;
    display: flex; align-items: center; justify-content: center;
}

/* HUD corners */
.rp-cam-corner {
    position: absolute;
    width: 14px; height: 14px;
    border-color: rgba(0,212,255,0.7);
    border-style: solid;
}
.rp-cam-corner.tl { top:6px; left:6px;  border-width: 2px 0 0 2px; }
.rp-cam-corner.tr { top:6px; right:6px; border-width: 2px 2px 0 0; }
.rp-cam-corner.bl { bottom:6px; left:6px;  border-width: 0 0 2px 2px; }
.rp-cam-corner.br { bottom:6px; right:6px; border-width: 0 2px 2px 0; }

/* Crosshair */
.rp-cam-crosshair {
    position: absolute;
    width: 40px; height: 40px;
    opacity: 0.4;
}
.rp-cam-ch-h { position: absolute; top:50%; left:0; right:0; height:1px; background:#00d4ff; transform: translateY(-50%); }
.rp-cam-ch-v { position: absolute; left:50%; top:0; bottom:0; width:1px; background:#00d4ff; transform: translateX(-50%); }

/* Scanline animation */
.rp-cam-scanline {
    position: absolute;
    left:0; right:0;
    height: 2px;
    background: linear-gradient(90deg, transparent, rgba(0,212,255,0.3), transparent);
    animation: rp-scan 3s linear infinite;
}
@keyframes rp-scan {
    0%   { top: 0%; }
    100% { top: 100%; }
}

/* Camera info bar */
.rp-cam-info-bar {
    position: absolute;
    bottom: 8px; left: 10px; right: 10px;
    display: flex; justify-content: space-between;
    font-size: 0.65rem;
    color: rgba(0,212,255,0.6);
    letter-spacing: 1px;
}
.rp-cam-info-bar span:first-child { color: #ff4444; animation: rp-blink 1s steps(1) infinite; }

/* No signal overlay */
.rp-cam-no-signal {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    opacity: 0.6;
}
.rp-cam-ns-icon { font-size: 3rem; }
.rp-cam-ns-text {
    font-size: 0.8rem;
    color: rgba(0,212,255,0.8);
    letter-spacing: 3px;
}
.rp-cam-ns-sub { font-size: 0.62rem; color: rgba(0,212,255,0.4); letter-spacing: 1px; }

/* Noise texture */
.rp-cam-noise {
    position: absolute; inset: 0;
    background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.03'/%3E%3C/svg%3E");
    background-size: cover;
    mix-blend-mode: overlay;
    pointer-events: none;
}

/* Footer */
.rp-footer {
    padding: 8px 16px;
    border-top: 1px solid rgba(0,255,204,0.08);
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.62rem;
    color: rgba(0,255,204,0.35);
    letter-spacing: 1px;
}
.rp-footer-sep { color: rgba(0,255,204,0.15); }
.rp-blink { color: #ff4444; animation: rp-blink 1s steps(1) infinite; }

/* Keyframes */
@keyframes rp-pulse {
    0%,100% { opacity:1; transform:scale(1); }
    50%      { opacity:0.5; transform:scale(0.85); }
}
@keyframes rp-blink {
    0%,100% { opacity:1; }
    50%      { opacity:0; }
}
        `;
        document.head.appendChild(style);
    }

    // ──────────────────────────────────────────────────────────────────────────
    // Cleanup
    // ──────────────────────────────────────────────────────────────────────────
    public destroy() {
        if (this.handler) this.handler.destroy();
        if (this.telemetryInterval) clearInterval(this.telemetryInterval);
        if (this._camClockInterval) clearInterval(this._camClockInterval);
        if (this.roverEntity) this.viewer.entities.remove(this.roverEntity);
        if (this.popupEl) this.popupEl.remove();
    }
}
