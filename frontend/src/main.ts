import { TacticalMap } from './components/CesiumViewer';
import { meshStore } from './store/crdtStore';
import { meshSync } from './store/meshSync';
import { AgentBridge } from './components/AgentBridge';
import { AgentPanel } from './components/AgentPanel';
import './style/Dashboard.css';
import { registerSW } from 'virtual:pwa-register';
import { SoundEngine } from './components/ui/SoundEngine';
import { LangManager } from './i18n/LanguageManager';

// Init language immediately (reads localStorage, applies to DOM)
LangManager.init();

const startModule = () => {
    const container = document.getElementById('cesiumContainer');
    if (!container) return;

    const initApp = async () => {
        const logs = document.getElementById('log-container') as HTMLDivElement;
        const zuluClock = document.getElementById('zulu-clock') as HTMLSpanElement;

        const pushLog = (msg: string) => {
            const time = new Date().toISOString().split('T')[1].split('.')[0];
            const html = `<span class="text-dim">[${time}]</span> ${msg}`;

            if (logs) {
                const entry = document.createElement('div');
                entry.innerHTML = html;
                logs.prepend(entry);
            }
            console.log(msg);
        };

        // Home Page 3D Spline Interactive Controller
        const launchBtn = document.getElementById('launch-console-btn');
        const homePage = document.getElementById('home-page');
        if (launchBtn && homePage) {
            launchBtn.addEventListener('mouseenter', () => {
                SoundEngine.playHover();
            });

            launchBtn.addEventListener('click', () => {
                SoundEngine.playSuccess();
                homePage.classList.add('fade-out');
                pushLog("SYS_INIT: Bootstrapping Tactical Battlespace Console...");
                
                // Hide overlay after animation finishes
                setTimeout(() => {
                    homePage.style.display = 'none';
                }, 800);
            });
        }

        try {
            console.log("[Command] Starting tactical subsystem...");
            
            await new Promise(r => setTimeout(r, 1000));

            const map = new TacticalMap('cesiumContainer', pushLog);
            pushLog("Tactical kernels online. Map synchronization complete.");

            const bridge = new AgentBridge(map, pushLog);
            new AgentPanel(bridge, pushLog);
            pushLog("SPECTRE: Agentic AI co-pilot initialized. Press Ctrl+K to command.");

            window.addEventListener('offline', () => {
                const statusContainer = document.getElementById('network-status-container');
                const statusText = document.getElementById('network-status');
                if (statusContainer && statusText) {
                    statusContainer.classList.add('state-offline');
                    statusText.innerText = "OFFLINE - CACHE MODE";
                    pushLog("SYS_WARN: Connection Lost. Operating from local persistent CACHE.");
                }
            });

            window.addEventListener('online', () => {
                const statusContainer = document.getElementById('network-status-container');
                const statusText = document.getElementById('network-status');
                if (statusContainer && statusText) {
                    statusContainer.classList.remove('state-offline');
                    statusText.innerText = "COMMAND BMS // OPS-RUNNING";
                    pushLog("SYS_INFO: Connection Restored. Re-syncing mesh...");
                }
            });

            registerSW({
                onNeedRefresh() {
                    pushLog("SYS_UPDATE: New tactical UI updates available.");
                },
                onOfflineReady() {
                    pushLog("SYS_CACHE: Core assets cached. Offline mode armed.");
                },
            });

            setInterval(() => {
                const now = new Date();
                zuluClock.innerText = now.getUTCHours().toString().padStart(2, '0') + ":" + 
                                     now.getUTCMinutes().toString().padStart(2, '0') + ":" + 
                                     now.getUTCSeconds().toString().padStart(2, '0') + "Z";
            }, 1000);

            pushLog("System kernels initialized. Tactical map active.");
            
            meshStore.loadPersistedMarkers((marker) => {
                map.addTacticalEntity(marker.id, marker.lat, marker.lon, marker.alt, marker.sidc, marker.history);
            });

            meshStore.onMarkerAdded((marker) => {
                map.addTacticalEntity(marker.id, marker.lat, marker.lon, marker.alt, marker.sidc, marker.history);
                pushLog(`MESH_UPDATE: ${marker.id} synchronized.`);
                
                const binary = meshSync.serializeMarker(marker);
                const jsonSize = JSON.stringify(marker).length;
                const binSize = binary.length;
                console.log(`[Mesh Optimization] ID: ${marker.id} | JSON: ${jsonSize}B | Protobuf: ${binSize}B | Savings: ${(((jsonSize - binSize) / jsonSize) * 100).toFixed(0)}%`);

                if (marker.id.startsWith('tgt-')) {
                    map.flyTo(marker.lat, marker.lon);
                    pushLog(`PRIORITY_MATCH: Target data acquired.`);
                }
            });

        } catch (err: any) {
            console.error("[Command] Init Failure:", err);
            if (typeof pushLog === 'function') {
                pushLog(`ERR: Subsystem failure. ${err.message || 'Check Console'}`);
            }
        }
    };

    initApp();
};

startModule();
