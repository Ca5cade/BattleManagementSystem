import * as Cesium from 'cesium';
import { LayerManager } from '../map/LayerManager';
import { POIManager } from '../tactical/POIManager';
import { AnalysisTools } from '../tools/AnalysisTools';
import { ThreeJsSync } from '../map/ThreeJsSync';
import { MapEngine } from '../map/MapEngine';
import { SoundEngine } from './SoundEngine';

export class UIController {
    private mapEngine: MapEngine;
    private layerManager: LayerManager;
    private poiManager: POIManager;
    private analysisTools: AnalysisTools;
    private threeJsSync: ThreeJsSync;
    private pushLog: (msg: string) => void;

    private nvgEnabled = false;
    private gridEnabled = false;
    private heatmapEnabled = false;
    private threeDEnabled = false;
    private marineEnabled = false;
    private landmarksEnabled = true;

    private activeMode: 'NONE' | 'LOS' | 'RULER' | 'ROUTE' | 'GEOFENCE' | 'POLYGON' | 'MARKER' | 'AREA' = 'NONE';
    private selectionRect: Cesium.Entity | null = null;
    private currentMousePos: Cesium.Cartesian3 | null = null;
    private clickCount = 0;
    private originPos: any = null;

    constructor(
        mapEngine: MapEngine,
        layerManager: LayerManager,
        poiManager: POIManager,
        analysisTools: AnalysisTools,
        threeJsSync: ThreeJsSync,
        pushLog: (msg: string) => void
    ) {
        this.mapEngine = mapEngine;
        this.layerManager = layerManager;
        this.poiManager = poiManager;
        this.analysisTools = analysisTools;
        this.threeJsSync = threeJsSync;
        this.pushLog = pushLog;

        this.bindEvents();
    }

    private bindEvents() {
        const landmarksBtn = document.getElementById('landmarks-toggle') as HTMLButtonElement;
        const marineBtn = document.getElementById('marine-toggle') as HTMLButtonElement;
        const nvgBtn = document.getElementById('nvg-toggle') as HTMLButtonElement;
        const gridBtn = document.getElementById('grid-toggle') as HTMLButtonElement;
        const heatmapBtn = document.getElementById('heatmap-toggle') as HTMLButtonElement;
        const losBtn = document.getElementById('los-mode') as HTMLButtonElement;
        const rulerBtn = document.getElementById('ruler-mode') as HTMLButtonElement;
        const routeBtn = document.getElementById('route-mode') as HTMLButtonElement;
        const threeDToggle = document.getElementById('three-d-toggle') as HTMLButtonElement;
        const geofenceBtn = document.getElementById('geofence-tool');
        const polygonBtn = document.getElementById('draw-polygon-btn');
        const markerTool = document.getElementById('marker-tool');
        const losTool = document.getElementById('los-tool');
        const rulerTool = document.getElementById('ruler-tool');
        const areaTool = document.getElementById('area-tool');
        const compass = document.getElementById('compass');

        const intelPanel = document.getElementById('intel-panel');
        const intelCloseBtn = document.getElementById('intel-close-btn');

        if (intelCloseBtn) {
            intelCloseBtn.addEventListener('click', () => {
                SoundEngine.playClick();
                if (intelPanel) intelPanel.style.display = 'none';
            });
            intelCloseBtn.addEventListener('mouseenter', () => SoundEngine.playHover());
        }

        // SFX Interactions Setup
        const playClickSound = () => SoundEngine.playClick();
        const playHoverSound = () => SoundEngine.playHover();

        const setupSFX = () => {
            document.querySelectorAll('.btn-tactical, .tool-icon, .close-btn').forEach((btn) => {
                // Remove existing to avoid double binding if called multiple times
                btn.removeEventListener('click', playClickSound);
                btn.removeEventListener('mouseenter', playHoverSound);
                
                btn.addEventListener('click', playClickSound);
                btn.addEventListener('mouseenter', playHoverSound);
            });
        };
        setupSFX();
        // Run setupSFX periodically or after dynamic DOM changes to capture dynamic elements too
        setInterval(setupSFX, 2000);

        // Hum toggle setup
        const humToggleBtn = document.getElementById('hum-toggle-btn');
        if (humToggleBtn) {
            humToggleBtn.addEventListener('click', () => {
                if (SoundEngine.isHummingActive()) {
                    SoundEngine.stopHum();
                    humToggleBtn.innerText = 'ENABLE';
                    humToggleBtn.classList.remove('active');
                    this.pushLog('SYS: Atmospheric audio hum deactivated.');
                } else {
                    SoundEngine.startHum();
                    humToggleBtn.innerText = 'ACTIVE';
                    humToggleBtn.classList.add('active');
                    this.pushLog('SYS: Atmospheric audio hum activated (55Hz carrier wave).');
                }
            });
        }

        // Live Telemetry diagnostics simulation loop
        const diagLoad = document.getElementById('diag-load');
        const diagRtt = document.getElementById('diag-rtt');
        if (diagLoad && diagRtt) {
            setInterval(() => {
                const load = 12 + Math.floor(Math.random() * 9);
                const rtt = 36 + Math.floor(Math.random() * 11);
                diagLoad.innerText = `${load}%`;
                diagRtt.innerText = `${rtt}ms`;
            }, 3000);
        }
        
        if (landmarksBtn) {
            landmarksBtn.addEventListener('click', () => {
                this.landmarksEnabled = !this.landmarksEnabled;
                this.poiManager.toggleLandmarks(this.landmarksEnabled);
                landmarksBtn.innerText = `[${this.landmarksEnabled ? 'ON' : 'OFF'}] LANDMARKS`;
                this.pushLog(`HUD: Landmarks ${this.landmarksEnabled ? 'ENABLED' : 'DISABLED'}`);
            });
        }

        if (marineBtn) {
            marineBtn.addEventListener('click', () => {
                this.marineEnabled = !this.marineEnabled;
                marineBtn.innerText = `[${this.marineEnabled ? 'ON' : 'OFF'}] MARINE TRAFFIC`;
                this.pushLog(`HUD: Marine AIS Layer ${this.marineEnabled ? 'ACTIVE' : 'INACTIVE'}`);
            });
        }

        if (nvgBtn) {
            nvgBtn.addEventListener('click', () => {
                this.nvgEnabled = !this.nvgEnabled;
                this.layerManager.setNightVision(this.nvgEnabled);
                nvgBtn.innerText = `[${this.nvgEnabled ? 'ON' : 'OFF'}] NIGHT VISION`;
                this.pushLog(`HUD: NVG ${this.nvgEnabled ? 'ENABLED' : 'DISABLED'}`);
            });
        }

        if (gridBtn) {
            gridBtn.addEventListener('click', () => {
                this.gridEnabled = !this.gridEnabled;
                this.layerManager.toggleGrid(this.gridEnabled);
                gridBtn.innerText = `[${this.gridEnabled ? 'ON' : 'OFF'}] PRECISE GRID`;
                this.pushLog(`HUD: Precise grid ${this.gridEnabled ? 'ENABLED' : 'DISABLED'}`);
            });
        }

        if (heatmapBtn) {
            heatmapBtn.addEventListener('click', () => {
                this.heatmapEnabled = !this.heatmapEnabled;
                this.layerManager.toggleHeatmap(this.heatmapEnabled);
                heatmapBtn.innerText = `[${this.heatmapEnabled ? 'ON' : 'OFF'}] TACTICAL HEATMAP`;
                this.pushLog(`HUD: Combat Intensity Heatmap ${this.heatmapEnabled ? 'SYNCHRONIZED' : 'CLEARED'}`);
            });
        }

        if (threeDToggle) {
            threeDToggle.addEventListener('click', () => {
                this.threeDEnabled = !this.threeDEnabled;
                this.threeJsSync.toggle3DBuildings(this.threeDEnabled);
                threeDToggle.innerText = `[${this.threeDEnabled ? 'ON' : 'OFF'}] 3D BUILDINGS`;
                threeDToggle.style.backgroundColor = this.threeDEnabled ? 'rgba(0, 255, 204, 0.2)' : '';
                this.pushLog(`HUD: 3D Tactical Representation ${this.threeDEnabled ? 'ACTIVE' : 'INACTIVE'}`);
            });
        }

        if (compass) {
            this.mapEngine.getViewer().scene.postRender.addEventListener(() => {
                const heading = this.mapEngine.getViewer().camera.heading;
                compass.style.transform = `rotate(${-Cesium.Math.toDegrees(heading)}deg)`;
            });

            compass.addEventListener('click', () => {
                this.mapEngine.resetNorth();
                this.pushLog("NAV: Camera heading reset to TRUE NORTH.");
            });
        }

        const handler = new Cesium.ScreenSpaceEventHandler(this.mapEngine.getViewer().scene.canvas);

        if (losBtn) {
            losBtn.addEventListener('click', () => {
                this.activeMode = this.activeMode === 'LOS' ? 'NONE' : 'LOS';
                this.clickCount = 0;
                this.updateModeUI();
            });
        }

        if (rulerBtn) {
            rulerBtn.addEventListener('click', () => {
                this.activeMode = this.activeMode === 'RULER' ? 'NONE' : 'RULER';
                this.clickCount = 0;
                this.updateModeUI();
            });
        }

        if (routeBtn) {
            routeBtn.addEventListener('click', () => {
                this.activeMode = this.activeMode === 'ROUTE' ? 'NONE' : 'ROUTE';
                this.clickCount = 0;
                this.updateModeUI();
                if (this.activeMode === 'ROUTE') this.pushLog('ROUTE: Select START point on terrain.');
            });
        }

        if (geofenceBtn) {
            geofenceBtn.addEventListener('click', () => {
                this.activeMode = this.activeMode === 'GEOFENCE' ? 'NONE' : 'GEOFENCE';
                this.clickCount = 0;
                this.updateModeUI();
                if (this.activeMode === 'GEOFENCE') this.pushLog('GEOFENCE: Select CENTER point for restricted zone.');
            });
        }

        handler.setInputAction((movement: any) => {
            console.log('LEFT_DOWN triggered, activeMode:', this.activeMode);
            if (this.activeMode !== 'AREA') return;
            
            const cartesian = this.mapEngine.pickLocation(movement.position);
            console.log('LEFT_DOWN cartesian:', cartesian);
            if (!cartesian) return;

            this.originPos = cartesian;
            this.currentMousePos = cartesian; // Initialize currentMousePos
            this.clickCount = 1;
            
            this.mapEngine.getViewer().scene.screenSpaceCameraController.enableRotate = false;
            this.mapEngine.getViewer().scene.screenSpaceCameraController.enableTranslate = false;

            if (this.selectionRect) {
                this.mapEngine.getViewer().entities.remove(this.selectionRect);
                this.selectionRect = null;
            }
            
            this.selectionRect = this.mapEngine.getViewer().entities.add({
                show: false, // Initially hidden
                rectangle: {
                    coordinates: new Cesium.CallbackProperty(() => {
                        if (!this.originPos || !this.currentMousePos) {
                            return Cesium.Rectangle.fromDegrees(0,0,0.0001,0.0001);
                        }
                        const dist = Cesium.Cartesian3.distance(this.originPos, this.currentMousePos);
                        if (dist < 5.0) {
                            return Cesium.Rectangle.fromDegrees(0,0,0.0001,0.0001);
                        }
                        return Cesium.Rectangle.fromCartesianArray([this.originPos, this.currentMousePos]);
                    }, false),
                    material: Cesium.Color.CYAN.withAlpha(0.1),
                    outline: true,
                    outlineColor: Cesium.Color.CYAN
                }
            });
        }, Cesium.ScreenSpaceEventType.LEFT_DOWN);

        handler.setInputAction((movement: any) => {
            if (this.activeMode !== 'AREA' || this.clickCount === 0) return;
            const cartesian = this.mapEngine.pickLocation(movement.endPosition);
            if (cartesian) {
                this.currentMousePos = cartesian;
                if (this.selectionRect && this.originPos) {
                    const dist = Cesium.Cartesian3.distance(this.originPos, this.currentMousePos);
                    this.selectionRect.show = dist > 5.0;
                }
            }
        }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

        handler.setInputAction(async () => {
            console.log('LEFT_UP triggered, activeMode:', this.activeMode, 'clickCount:', this.clickCount);
            if (this.activeMode === 'AREA' && this.clickCount === 1) {
                this.mapEngine.getViewer().scene.screenSpaceCameraController.enableRotate = true;
                this.mapEngine.getViewer().scene.screenSpaceCameraController.enableTranslate = true;
                
                let dist = 0;
                if (this.originPos && this.currentMousePos) {
                    dist = Cesium.Cartesian3.distance(this.originPos, this.currentMousePos);
                }

                if (dist > 5.0 && this.currentMousePos && this.originPos) {
                    const rect = Cesium.Rectangle.fromCartesianArray([this.originPos, this.currentMousePos]);
                    
                    // Freeze the rectangle coordinates so it stops following the mouse
                    if (this.selectionRect && this.selectionRect.rectangle) {
                        this.selectionRect.show = true;
                        this.selectionRect.rectangle.coordinates = new Cesium.ConstantProperty(rect);
                    }

                    const south = Cesium.Math.toDegrees(rect.south);
                    const west = Cesium.Math.toDegrees(rect.west);
                    const north = Cesium.Math.toDegrees(rect.north);
                    const east = Cesium.Math.toDegrees(rect.east);
                    const center = Cesium.Rectangle.center(rect);
                    const centerLat = Cesium.Math.toDegrees(center.latitude);
                    const centerLon = Cesium.Math.toDegrees(center.longitude);

                    // High-accuracy geodesic area using authalic sphere model
                    const R = 6371.008; // Earth authalic radius in km
                    let deltaLon = rect.east - rect.west;
                    if (deltaLon < 0) deltaLon += 2 * Math.PI;
                    const areaKm2 = R * R * deltaLon * Math.abs(Math.sin(rect.north) - Math.sin(rect.south));

                    // Dynamic geodesic dimensions (width & height)
                    const widthM = deltaLon * R * 1000 * Math.cos(center.latitude);
                    const heightM = Math.abs(rect.north - rect.south) * R * 1000;
                    const formatDim = (m: number) => {
                        return m < 1000 ? `${m.toFixed(0)}m` : `${(m / 1000).toFixed(2)}km`;
                    };
                    const dimsString = `${formatDim(widthM)} × ${formatDim(heightM)}`;
                    
                    await this.triggerAreaScan(south, west, north, east, centerLat, centerLon, areaKm2, dimsString);
                } else {
                    // Selection too small, cancel
                    if (this.selectionRect) {
                        this.mapEngine.getViewer().entities.remove(this.selectionRect);
                        this.selectionRect = null;
                    }
                }

                this.activeMode = 'NONE';
                this.clickCount = 0;
                this.updateModeUI();
                
                if (this.selectionRect) {
                    const sr = this.selectionRect;
                    setTimeout(() => {
                        this.mapEngine.getViewer().entities.remove(sr);
                        if (this.selectionRect === sr) this.selectionRect = null;
                    }, 5000);
                }
            }
        }, Cesium.ScreenSpaceEventType.LEFT_UP);

        if (markerTool) {
            markerTool.addEventListener('click', () => {
                this.activeMode = this.activeMode === 'MARKER' ? 'NONE' : 'MARKER';
                this.clickCount = 0;
                this.updateModeUI();
                if (this.activeMode === 'MARKER') this.pushLog('MARKER: Select location to drop tactical point.');
            });
        }

        if (losTool) {
            losTool.addEventListener('click', () => {
                this.activeMode = this.activeMode === 'LOS' ? 'NONE' : 'LOS';
                this.clickCount = 0;
                this.updateModeUI();
            });
        }

        if (rulerTool) {
            rulerTool.addEventListener('click', () => {
                this.activeMode = this.activeMode === 'RULER' ? 'NONE' : 'RULER';
                this.clickCount = 0;
                this.updateModeUI();
            });
        }

        if (areaTool) {
            areaTool.addEventListener('click', () => {
                this.activeMode = this.activeMode === 'AREA' ? 'NONE' : 'AREA';
                this.clickCount = 0;
                this.updateModeUI();
                if (this.activeMode === 'AREA') this.pushLog('AREA: Drag mouse to select intelligence zone.');
            });
        }

        if (polygonBtn) {
            polygonBtn.addEventListener('click', () => {
                this.activeMode = this.activeMode === 'POLYGON' ? 'NONE' : 'POLYGON';
                this.clickCount = 0;
                this.updateModeUI();
                this.pushLog('WHITEBOARD: Polygon tool active (Mock).');
            });
        }

        // ─── Right-Click Context Menu (Rename / Delete) ──────────────────
        handler.setInputAction((movement: any) => {
            const pickedObject = this.mapEngine.getViewer().scene.pick(movement.position);
            if (!Cesium.defined(pickedObject) || !pickedObject.id) return;
            const entity = pickedObject.id;
            const props = entity.properties;
            const isMarker   = props && props.hasProperty && props.hasProperty('isTacticalMarker');
            const isGeofence = props && props.hasProperty && props.hasProperty('isGeofence');
            if (isMarker || isGeofence) {
                this.showEntityContextMenu(movement.position, entity, isMarker ? 'marker' : 'geofence');
            }
        }, Cesium.ScreenSpaceEventType.RIGHT_CLICK);

        handler.setInputAction((movement: any) => {
            if (this.activeMode === 'NONE') return;

            const cartesian = this.mapEngine.pickLocation(movement.position);
            if (!cartesian) return;

            if (this.clickCount === 0) {
                this.originPos = cartesian;

                if (this.activeMode === 'GEOFENCE') {
                    const carto = Cesium.Cartographic.fromCartesian(cartesian);
                    const lat = Cesium.Math.toDegrees(carto.latitude);
                    const lon = Cesium.Math.toDegrees(carto.longitude);
                    const fenceName = prompt('Name this geofence:', 'ZONE-ALPHA') || 'ZONE-ALPHA';
                    const radiusInput = prompt('Radius in km:', '2');
                    const radiusKm = Math.max(0.1, parseFloat(radiusInput || '2') || 2);
                    this.analysisTools.deployGeofence(lat, lon, radiusKm, fenceName.toUpperCase());
                    
                    this.pushLog(`GEOFENCE: ${fenceName.toUpperCase()} armed — r=${radiusKm}km at ${lat.toFixed(4)}, ${lon.toFixed(4)}`);
                    this.activeMode = 'NONE';
                    this.updateModeUI();
                    return;
                }

                if (this.activeMode === 'MARKER') {
                    const carto = Cesium.Cartographic.fromCartesian(cartesian);
                    const lat = Cesium.Math.toDegrees(carto.latitude);
                    const lon = Cesium.Math.toDegrees(carto.longitude);
                    
                    const markerName = prompt("Enter marker name:", "POINT") || "POINT";
                    const markerLabel = markerName.toUpperCase();
                    
                    this.mapEngine.getViewer().entities.add({
                        position: cartesian,
                        point: { pixelSize: 10, color: Cesium.Color.CYAN, outlineColor: Cesium.Color.BLACK, outlineWidth: 2, heightReference: Cesium.HeightReference.CLAMP_TO_GROUND },
                        label: { text: markerLabel, font: '10px monospace', fillColor: Cesium.Color.CYAN, pixelOffset: new Cesium.Cartesian2(0, -15), showBackground: true, backgroundColor: Cesium.Color.BLACK },
                        properties: { isTacticalMarker: true }
                    });
                    this.pushLog(`MARKER: ${markerLabel} dropped at ${lat.toFixed(4)}, ${lon.toFixed(4)}`);
                    this.activeMode = 'NONE';
                    this.updateModeUI();
                    return;
                }

                this.clickCount = 1;
                if (this.activeMode === 'LOS' && losBtn) losBtn.innerText = 'SELECT TARGET...';
                if (this.activeMode === 'RULER' && rulerBtn) rulerBtn.innerText = 'SELECT END...';
                if (this.activeMode === 'ROUTE' && routeBtn) routeBtn.innerText = 'SELECT DEST...';
            } else {
                if (this.activeMode === 'LOS') {
                    this.analysisTools.analyzeLOS(this.originPos, cartesian);
                } else if (this.activeMode === 'RULER') {
                    this.analysisTools.addMeasurement(this.originPos, cartesian);
                } else if (this.activeMode === 'ROUTE') {
                    if (routeBtn) routeBtn.innerText = 'COMPUTING...';
                    this.pushLog('ROUTE: Computing optimal road path...');
                    const routeInfoPanel = document.getElementById('route-info-panel');
                    this.analysisTools.computeRoute(this.originPos, cartesian).then(info => {
                        if (info && routeInfoPanel) {
                            routeInfoPanel.style.display = 'block';
                            const distEl = document.getElementById('route-distance');
                            const durEl = document.getElementById('route-duration');
                            const wpEl = document.getElementById('route-waypoints');
                            if (distEl) distEl.innerText = `${info.distance.toFixed(2)} km`;
                            if (durEl) {
                                const hrs = Math.floor(info.duration / 60);
                                const mins = Math.round(info.duration % 60);
                                durEl.innerText = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
                            }
                            if (wpEl) wpEl.innerText = `${info.waypoints}`;
                            SoundEngine.playSuccess();
                            this.pushLog(`ROUTE: Path found — ${info.distance.toFixed(1)}km, ETA ${Math.round(info.duration)}min`);
                        } else {
                            SoundEngine.playAlert();
                        }
                    }).catch(() => {
                        SoundEngine.playAlert();
                    });
                }
                this.activeMode = 'NONE';
                this.clickCount = 0;
                this.updateModeUI();
            }
        }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

        const routeClearBtn = document.getElementById('route-clear');
        if (routeClearBtn) {
            routeClearBtn.addEventListener('click', () => {
                this.analysisTools.clearRoute();
                const rip = document.getElementById('route-info-panel');
                if (rip) rip.style.display = 'none';
                this.pushLog('ROUTE: Movement path cleared.');
            });
        }
    }

    private showEntityContextMenu(screenPos: Cesium.Cartesian2, entity: Cesium.Entity, type: 'marker' | 'geofence') {
        // Remove any existing context menu
        const existing = document.getElementById('entity-ctx-menu');
        if (existing) existing.remove();

        const menu = document.createElement('div');
        menu.id = 'entity-ctx-menu';
        menu.style.cssText = `
            position: fixed;
            left: ${screenPos.x}px;
            top: ${screenPos.y}px;
            background: rgba(5,15,25,0.96);
            border: 1px solid rgba(0,255,204,0.35);
            border-radius: 6px;
            padding: 4px 0;
            min-width: 150px;
            z-index: 99999;
            box-shadow: 0 4px 20px rgba(0,0,0,0.7);
            font-family: monospace;
            font-size: 11px;
        `;

        const typeLabel = type === 'marker' ? '📍 MARKER' : '⬡ GEOFENCE';
        const currentName = entity.label ? (entity.label.text as any).getValue() : (entity.name || '');

        const header = document.createElement('div');
        header.style.cssText = 'padding: 6px 12px; color: rgba(0,255,204,0.6); border-bottom: 1px solid rgba(0,255,204,0.15); user-select: none;';
        header.textContent = typeLabel;
        menu.appendChild(header);

        const makeBtn = (icon: string, label: string, onClick: () => void) => {
            const btn = document.createElement('div');
            btn.style.cssText = 'padding: 7px 12px; color: #e0f0ff; cursor: pointer; display: flex; gap: 8px; align-items: center;';
            btn.innerHTML = `<span style="opacity:0.7">${icon}</span>${label}`;
            btn.onmouseenter = () => btn.style.background = 'rgba(0,255,204,0.1)';
            btn.onmouseleave = () => btn.style.background = 'transparent';
            btn.onclick = () => { menu.remove(); onClick(); };
            menu.appendChild(btn);
        };

        makeBtn('✏️', 'Rename', () => {
            const newName = prompt(`Rename ${type}:`, currentName);
            if (newName && newName.trim()) {
                const upper = newName.trim().toUpperCase();
                if (entity.label) {
                    entity.label.text = upper as any;
                }
                entity.name = upper;
                this.pushLog(`${type.toUpperCase()}: Renamed to "${upper}"`);
            }
        });

        if (type === 'geofence') {
            // Show current radius if stored
            const currentRadiusKm: number = entity.properties && entity.properties.hasProperty('radiusKm')
                ? entity.properties.getValue(Cesium.JulianDate.now()).radiusKm
                : (entity.ellipse ? (entity.ellipse.semiMajorAxis as any).getValue() / 1000 : 2);

            makeBtn('⭕', `Edit Radius (${currentRadiusKm}km)`, () => {
                const newRadiusInput = prompt('New radius in km:', String(currentRadiusKm));
                const newRadius = Math.max(0.1, parseFloat(newRadiusInput || String(currentRadiusKm)) || currentRadiusKm);
                if (entity.ellipse) {
                    entity.ellipse.semiMinorAxis = new Cesium.ConstantProperty(newRadius * 1000);
                    entity.ellipse.semiMajorAxis = new Cesium.ConstantProperty(newRadius * 1000);
                }
                // Update stored radius
                if (entity.properties) {
                    entity.properties.addProperty('radiusKm', newRadius);
                }
                this.pushLog(`GEOFENCE: ${currentName} radius updated to ${newRadius}km`);
            });
        }

        makeBtn('🗑️', 'Delete', () => {
            const confirmed = confirm(`Delete ${type} "${currentName}"?`);
            if (confirmed) {
                this.mapEngine.getViewer().entities.remove(entity);
                this.pushLog(`${type.toUpperCase()}: Deleted "${currentName}"`);
            }
        });

        document.body.appendChild(menu);

        // Close menu when clicking anywhere else
        const closeMenu = (e: MouseEvent) => {
            if (!menu.contains(e.target as Node)) {
                menu.remove();
                document.removeEventListener('mousedown', closeMenu);
            }
        };
        setTimeout(() => document.addEventListener('mousedown', closeMenu), 0);
    }

    private updateModeUI() {
        const losBtn = document.getElementById('los-mode') as HTMLButtonElement;
        const rulerBtn = document.getElementById('ruler-mode') as HTMLButtonElement;
        const routeBtn = document.getElementById('route-mode') as HTMLButtonElement;

        const losTool = document.getElementById('los-tool');
        const rulerTool = document.getElementById('ruler-tool');
        const markerTool = document.getElementById('marker-tool');
        const areaTool = document.getElementById('area-tool');
        const geofenceTool = document.getElementById('geofence-tool');
        const polygonTool = document.getElementById('draw-polygon-btn');

        const tools = [losTool, rulerTool, markerTool, areaTool, geofenceTool, polygonTool];
        tools.forEach(t => t?.classList.remove('active'));

        if (this.activeMode === 'LOS') losTool?.classList.add('active');
        if (this.activeMode === 'RULER') rulerTool?.classList.add('active');
        if (this.activeMode === 'MARKER') markerTool?.classList.add('active');
        if (this.activeMode === 'AREA') areaTool?.classList.add('active');
        if (this.activeMode === 'GEOFENCE') geofenceTool?.classList.add('active');
        if (this.activeMode === 'POLYGON') polygonTool?.classList.add('active');

        if (losBtn) losBtn.innerText = this.activeMode === 'LOS' ? 'SELECT ORIGIN...' : '[READY] LOS ANALYSIS';
        if (rulerBtn) rulerBtn.innerText = this.activeMode === 'RULER' ? 'SELECT START...' : '[READY] RULER TOOL';
        if (routeBtn) routeBtn.innerText = this.activeMode === 'ROUTE' ? 'SELECT ORIGIN...' : '[READY] MOVEMENT PLANNER';

        if (this.activeMode !== 'NONE') {
            this.pushLog(`MODE: ${this.activeMode} active. Select points on terrain.`);
        }
    }

    /**
     * Public method to trigger an area intelligence scan from coordinates.
     * Can be called by both the manual drag interaction and the agent bridge.
     */
    public async triggerAreaScan(
        south: number, west: number, north: number, east: number,
        centerLat: number, centerLon: number,
        areaKm2: number, dimsString: string
    ): Promise<void> {
        const intelPanel = document.getElementById('intel-panel');
        if (!intelPanel) return;

        intelPanel.style.display = 'flex';
        const latEl = document.getElementById('intel-lat');
        const lonEl = document.getElementById('intel-lon');
        const dimsEl = document.getElementById('intel-dims');
        const areaEl = document.getElementById('intel-area');
        const elevEl = document.getElementById('intel-elev');
        const densityEl = document.getElementById('intel-density');
        const locationEl = document.getElementById('intel-location-name');
        const structuresEl = document.getElementById('intel-structures');
        const roadsEl = document.getElementById('intel-roads');
        const waterEl = document.getElementById('intel-water');
        const landmarksList = document.getElementById('intel-landmarks');

        if (latEl) latEl.innerText = centerLat.toFixed(5);
        if (lonEl) lonEl.innerText = centerLon.toFixed(5);
        if (areaEl) areaEl.innerText = areaKm2 < 1 ? `${(areaKm2 * 1000000).toFixed(0)} m²` : `${areaKm2.toFixed(2)} km²`;
        if (dimsEl) dimsEl.innerText = dimsString;
        if (elevEl) elevEl.innerText = 'Scanning...';
        if (densityEl) densityEl.innerText = '...';
        if (locationEl) locationEl.innerText = 'Resolving location...';
        if (structuresEl) structuresEl.innerText = '...';
        if (roadsEl) roadsEl.innerText = '...';
        if (waterEl) waterEl.innerText = '...';
        if (landmarksList) landmarksList.innerHTML = '<div class="intel-loading">⏳ Scanning area...</div>';

        SoundEngine.playSuccess();
        this.pushLog('INTEL: Scanning area for intelligence data...');

        // Terrain elevation
        const centerCarto = Cesium.Cartographic.fromDegrees(centerLon, centerLat);
        let terrain = this.mapEngine.getViewer().scene.globe.getHeight(centerCarto);
        if (terrain === undefined || terrain === 0) {
            try {
                const sampled = await Cesium.sampleTerrainMostDetailed(
                    this.mapEngine.getViewer().terrainProvider, [centerCarto]
                );
                if (sampled && sampled[0] && sampled[0].height !== undefined) {
                    terrain = sampled[0].height;
                }
            } catch (e) {
                console.warn('[Intel] Terrain sampling fallback failed:', e);
            }
        }
        if (elevEl) {
            if (terrain !== undefined) {
                let rounded = Math.round(terrain);
                if (Object.is(rounded, -0) || rounded === 0) rounded = 0;
                elevEl.innerText = `${rounded} m`;
            } else {
                elevEl.innerText = '0 m';
            }
        }

        // Reverse geocode
        fetch(`https://nominatim.openstreetmap.org/reverse?lat=${centerLat}&lon=${centerLon}&format=json&zoom=12&accept-language=en`)
            .then(r => r.json())
            .then(geo => {
                const parts: string[] = [];
                if (geo.address?.town || geo.address?.city || geo.address?.village) parts.push(geo.address.town || geo.address.city || geo.address.village);
                if (geo.address?.state) parts.push(geo.address.state);
                if (geo.address?.country) parts.push(geo.address.country);
                if (locationEl) locationEl.innerText = parts.length > 0 ? parts.join(', ') : (geo.display_name || 'Unknown Location');
            })
            .catch(() => { if (locationEl) locationEl.innerText = 'Location unavailable'; });

        // Overpass query
        const query = `
[out:json][timeout:25];
(
  node["amenity"~"place_of_worship|hospital|clinic|pharmacy|police|fire_station|school|university|fuel|bank|atm|townhall|marketplace|restaurant|cafe"](${south},${west},${north},${east});
  node["shop"~"supermarket|convenience|mall"](${south},${west},${north},${east});
  node["historic"](${south},${west},${north},${east});
  node["tourism"~"hotel|museum|attraction"](${south},${west},${north},${east});
  node["military"](${south},${west},${north},${east});
  node["aeroway"~"aerodrome|helipad"](${south},${west},${north},${east});
  way["amenity"="place_of_worship"](${south},${west},${north},${east});
  way["building"](${south},${west},${north},${east});
  way["highway"~"motorway|trunk|primary|secondary|tertiary|residential|service|unclassified"](${south},${west},${north},${east});
  way["natural"="water"](${south},${west},${north},${east});
  relation["natural"="water"](${south},${west},${north},${east});
  way["waterway"~"riverbank|dock|canal"](${south},${west},${north},${east});
  way["landuse"~"reservoir|basin"](${south},${west},${north},${east});
);
out tags center;`;

        fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: query })
            .then(r => r.json())
            .then(data => {
                if (!data.elements || !landmarksList) return;
                const poiElements: any[] = [];
                let buildingCount = 0, roadCount = 0, waterCount = 0;
                const roadTypes: Record<string, number> = {};
                const buildingTypes: Record<string, number> = {};
                const waterTypes: Record<string, number> = {};

                data.elements.forEach((el: any) => {
                    const tags = el.tags || {};
                    if (tags.building) { buildingCount++; const bType = tags.building === 'yes' ? 'structures' : tags.building; buildingTypes[bType] = (buildingTypes[bType] || 0) + 1; }
                    if (tags.highway) { roadCount++; roadTypes[tags.highway] = (roadTypes[tags.highway] || 0) + 1; }
                    if (tags.natural === 'water' || tags.waterway || tags.landuse === 'reservoir' || tags.landuse === 'basin') {
                        waterCount++;
                        let wType = tags.water || (tags.natural === 'water' ? 'lake' : tags.waterway || tags.landuse || 'water');
                        waterTypes[wType] = (waterTypes[wType] || 0) + 1;
                    }
                    if (tags.amenity || tags.shop || tags.historic || tags.tourism || tags.military || tags.aeroway) poiElements.push(el);
                });

                const top = (rec: Record<string, number>, fallback: string) => Object.entries(rec).sort((a,b) => b[1]-a[1])[0]?.[0] || fallback;
                if (structuresEl) structuresEl.innerText = buildingCount > 0 ? `${buildingCount} (${top(buildingTypes,'urban') === 'structures' ? 'urban' : top(buildingTypes,'urban')})` : '0';
                if (roadsEl) roadsEl.innerText = roadCount > 0 ? `${roadCount} (${top(roadTypes,'road')})` : '0';
                if (waterEl) waterEl.innerText = waterCount > 0 ? `${waterCount} (${top(waterTypes,'water')})` : 'None';

                const bldgsPerKm2 = areaKm2 > 0 ? buildingCount / areaKm2 : 0;
                const poisPerKm2 = areaKm2 > 0 ? poiElements.length / areaKm2 : 0;
                let densityLabel = 'SPARSE';
                if (bldgsPerKm2 > 500 || poisPerKm2 > 100) densityLabel = 'HIGH DENSE';
                else if (bldgsPerKm2 > 150 || poisPerKm2 > 40) densityLabel = 'URBAN';
                else if (bldgsPerKm2 > 50 || poisPerKm2 > 15) densityLabel = 'MODERATE';
                else if (bldgsPerKm2 > 10 || poisPerKm2 > 5) densityLabel = 'LOW DENSITY';
                if (densityEl) densityEl.innerText = `${densityLabel} (${bldgsPerKm2.toFixed(0)}/km²)`;

                const categories: Record<string, {icon: string, items: string[]}> = {
                    'RELIGIOUS': {icon:'🕌',items:[]}, 'MEDICAL': {icon:'🏥',items:[]}, 'SECURITY': {icon:'👮',items:[]},
                    'EDUCATION': {icon:'🏫',items:[]}, 'COMMERCIAL': {icon:'🛒',items:[]}, 'FUEL & ENERGY': {icon:'⛽',items:[]},
                    'FINANCIAL': {icon:'💰',items:[]}, 'HOSPITALITY': {icon:'🏨',items:[]}, 'HISTORICAL': {icon:'🏛️',items:[]},
                    'MILITARY': {icon:'⚔️',items:[]}, 'AVIATION': {icon:'✈️',items:[]}, 'GOVERNMENT': {icon:'🏢',items:[]},
                    'OTHER': {icon:'📍',items:[]}
                };
                poiElements.forEach((el: any) => {
                    const tags = el.tags || {};
                    const name = tags['name:en'] || tags['name:fr'] || tags.name || tags.amenity || tags.shop || 'Unnamed';
                    const { amenity, shop, tourism, historic, military, aeroway } = tags;
                    if (amenity === 'place_of_worship') categories['RELIGIOUS'].items.push(name);
                    else if (['hospital','clinic','pharmacy'].includes(amenity)) categories['MEDICAL'].items.push(name);
                    else if (['police','fire_station'].includes(amenity)) categories['SECURITY'].items.push(name);
                    else if (['school','university'].includes(amenity)) categories['EDUCATION'].items.push(name);
                    else if (['marketplace','restaurant','cafe'].includes(amenity) || shop) categories['COMMERCIAL'].items.push(name);
                    else if (amenity === 'fuel') categories['FUEL & ENERGY'].items.push(name);
                    else if (['bank','atm'].includes(amenity)) categories['FINANCIAL'].items.push(name);
                    else if (amenity === 'townhall') categories['GOVERNMENT'].items.push(name);
                    else if (tourism === 'hotel') categories['HOSPITALITY'].items.push(name);
                    else if (tourism === 'museum' || tourism === 'attraction' || historic) categories['HISTORICAL'].items.push(name);
                    else if (military) categories['MILITARY'].items.push(name);
                    else if (aeroway) categories['AVIATION'].items.push(name);
                    else categories['OTHER'].items.push(name);
                });

                let html = ''; let totalPOIs = 0;
                for (const [catName, catData] of Object.entries(categories)) {
                    if (!catData.items.length) continue;
                    totalPOIs += catData.items.length;
                    const itemsHtml = catData.items.map(n => `<div class="landmark-item">${n}</div>`).join('');
                    html += `<div class="landmark-category" data-category="${catName}">
                        <div class="landmark-cat-header" style="cursor:pointer;user-select:none;display:flex;justify-content:space-between;align-items:center;padding:6px 10px;">
                            <div class="landmark-cat-name">${catData.icon} ${catName} <span class="chevron" style="margin-left:4px;font-size:0.55rem;color:var(--text-dim);">▸</span></div>
                            <div class="landmark-cat-count">${catData.items.length}</div>
                        </div>
                        <div class="landmark-cat-items" style="display:none;padding:4px 10px 5px;border-top:1px solid rgba(0,255,204,0.06);">${itemsHtml}</div>
                    </div>`;
                }
                if (totalPOIs === 0) html = '<div class="intel-no-data">No significant landmarks detected in this area.</div>';
                landmarksList.innerHTML = html;

                setTimeout(() => {
                    landmarksList.querySelectorAll('.landmark-cat-header').forEach((header: any) => {
                        header.addEventListener('click', () => {
                            SoundEngine.playClick();
                            const categoryDiv = header.closest('.landmark-category');
                            const itemsDiv = categoryDiv.querySelector('.landmark-cat-items');
                            const chevron = categoryDiv.querySelector('.chevron');
                            const isOpen = itemsDiv.style.display !== 'none';
                            itemsDiv.style.display = isOpen ? 'none' : 'block';
                            if (chevron) chevron.innerText = isOpen ? '▸' : '▾';
                            header.style.background = isOpen ? 'transparent' : 'rgba(0,255,204,0.05)';
                        });
                    });
                }, 50);

                const totalEl = document.getElementById('intel-total');
                if (totalEl) totalEl.innerText = `${totalPOIs}`;
                SoundEngine.playSuccess();
                this.pushLog(`INTEL: ${totalPOIs} landmarks identified across ${Object.values(categories).filter(c => c.items.length > 0).length} categories.`);
            })
            .catch(err => {
                console.error('[Intel] Overpass query failed:', err);
                if (landmarksList) landmarksList.innerHTML = '<div class="intel-no-data">⚠️ Data source temporarily unavailable.</div>';
                SoundEngine.playAlert();
                this.pushLog('INTEL: WARNING — Area scan failed. Retry later.');
            });
    }
}

