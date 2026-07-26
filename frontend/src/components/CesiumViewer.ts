import * as Cesium from 'cesium';
import { MapEngine } from './map/MapEngine';
import { LayerManager } from './map/LayerManager';
import { ThreeJsSync } from './map/ThreeJsSync';
import { EntityManager } from './tactical/EntityManager';
import { POIManager } from './tactical/POIManager';
import { RoverManager } from './tactical/RoverManager';
import { AnalysisTools } from './tools/AnalysisTools';
import { UIController } from './ui/UIController';

export class TacticalMap {
    public mapEngine: MapEngine;
    public layerManager: LayerManager;
    public threeJsSync: ThreeJsSync;
    public entityManager: EntityManager;
    public poiManager: POIManager;
    public roverManager: RoverManager;
    public analysisTools: AnalysisTools;
    public uiController!: UIController;

    constructor(containerId: string, pushLog: (msg: string) => void) {
        this.mapEngine = new MapEngine(containerId);
        const viewer = this.mapEngine.getViewer();

        this.layerManager = new LayerManager(viewer);
        this.threeJsSync = new ThreeJsSync(viewer, 'three-canvas');
        this.entityManager = new EntityManager(viewer);
        this.poiManager = new POIManager(viewer);
        this.roverManager = new RoverManager(viewer);
        this.analysisTools = new AnalysisTools(viewer);

        this.uiController = new UIController(
            this.mapEngine,
            this.layerManager,
            this.poiManager,
            this.analysisTools,
            this.threeJsSync,
            pushLog
        );
    }

    public addTacticalEntity(id: string, lat: number, lon: number, alt: number, sidc: string, history?: {lat: number, lon: number}[]) {
        this.entityManager.addTacticalEntity(id, lat, lon, alt, sidc, history);
    }

    public flyTo(lat: number, lon: number, altitude: number = 50000) {
        this.mapEngine.flyTo(lat, lon, altitude);
    }

    // --- Delegation Methods ---

    public setNightVision(enabled: boolean) {
        this.layerManager.setNightVision(enabled);
    }

    public toggleGrid(enabled: boolean) {
        this.layerManager.toggleGrid(enabled);
    }

    public toggleHeatmap(enabled: boolean) {
        this.layerManager.toggleHeatmap(enabled);
    }

    public toggleLandmarks(enabled: boolean) {
        this.poiManager.toggleLandmarks(enabled);
    }

    public async computeRoute(start: Cesium.Cartesian3, end: Cesium.Cartesian3) {
        return this.analysisTools.computeRoute(start, end);
    }

    public deployCBRNPlume(lat: number, lon: number, windDir: number, windSpeed: number, radius?: number) {
        return this.analysisTools.deployCBRNPlume(lat, lon, windDir, windSpeed, radius);
    }

    public deployGeofence(lat: number, lon: number, radiusKm: number, name: string = 'ZONE') {
        return this.analysisTools.deployGeofence(lat, lon, radiusKm, name);
    }

    public analyzeLOS(observerPos: Cesium.Cartesian3, targetPos: Cesium.Cartesian3) {
        return this.analysisTools.analyzeLOS(observerPos, targetPos);
    }

    public addMeasurement(p1: Cesium.Cartesian3, p2: Cesium.Cartesian3) {
        return this.analysisTools.addMeasurement(p1, p2);
    }

    public clearAllAnalysis() {
        this.analysisTools.clearAllAnalysis();
    }
    
    public getViewer() {
        return this.mapEngine.getViewer();
    }
}
