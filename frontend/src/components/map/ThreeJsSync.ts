import * as THREE from 'three';
import * as Cesium from 'cesium';

export class ThreeJsSync {
    private viewer: Cesium.Viewer;
    private threeScene: THREE.Scene | null = null;
    private threeCamera: THREE.PerspectiveCamera | null = null;
    private threeRenderer: THREE.WebGLRenderer | null = null;
    private buildingGroup: THREE.Group | null = null;
    private is3DBuildingsEnabled: boolean = false;
    private loadedBuildingBboxes: Set<string> = new Set();

    constructor(viewer: Cesium.Viewer, canvasId: string) {
        this.viewer = viewer;
        const threeCanvas = document.getElementById(canvasId) as HTMLCanvasElement | null;
        
        if (threeCanvas) {
            console.log("[ThreeJsSync] Three.js canvas detected. Initializing engine...");
            this.threeScene = new THREE.Scene();
            this.threeCamera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 20000000);
            this.threeRenderer = new THREE.WebGLRenderer({
                canvas: threeCanvas,
                alpha: true,
                antialias: true
            });
            this.threeRenderer.setSize(window.innerWidth, window.innerHeight);
            this.threeRenderer.setPixelRatio(window.devicePixelRatio);
            
            window.addEventListener('resize', () => {
                if (this.threeRenderer && this.threeCamera) {
                    this.threeRenderer.setSize(window.innerWidth, window.innerHeight);
                    this.threeCamera.aspect = window.innerWidth / window.innerHeight;
                    this.threeCamera.updateProjectionMatrix();
                }
            });

            this.buildingGroup = new THREE.Group();
            this.threeScene.add(this.buildingGroup);

            const ambientLight = new THREE.AmbientLight(0xffffff, Math.PI / 2);
            this.threeScene.add(ambientLight);
            const directionalLight = new THREE.DirectionalLight(0xffffff, Math.PI);
            directionalLight.position.set(1, 1, 1);
            this.threeScene.add(directionalLight);

            this.initSync();

            this.viewer.camera.moveEnd.addEventListener(() => {
                this.checkAndLoadBuildings();
            });
        }
    }

    private initSync() {
        let frameCount = 0;
        this.viewer.scene.postRender.addEventListener(() => {
            if (!this.threeRenderer || !this.threeCamera || !this.threeScene) return;

            const cv = this.viewer.camera;
            if (cv.frustum instanceof Cesium.PerspectiveFrustum && typeof cv.frustum.fovy === 'number') {
                this.threeCamera.fov = Cesium.Math.toDegrees(cv.frustum.fovy);
            }
            this.threeCamera.updateProjectionMatrix();

            const matrix = cv.viewMatrix;
            const elements = Cesium.Matrix4.toArray(matrix);
            const threeMatrix = new THREE.Matrix4().fromArray(elements);
            
            if (this.threeCamera) {
                this.threeCamera.matrixWorldInverse.copy(threeMatrix);
                this.threeCamera.matrixWorld.copy(threeMatrix).invert();
            }

            if (this.threeRenderer && this.threeScene && this.threeCamera) {
                this.threeRenderer.render(this.threeScene, this.threeCamera);
                
                if (frameCount % 600 === 0) {
                    // console.log("[ThreeJsSync] Heartbeat - Frame:", frameCount);
                }
                frameCount++;
            }
        });
    }

    public toggle3DBuildings(enabled: boolean) {
        console.log(`[ThreeJsSync] Toggling 3D Buildings: ${enabled}`);
        this.is3DBuildingsEnabled = enabled;
        if (enabled) {
            this.checkAndLoadBuildings();
            
            let timeout: any;
            this.viewer.camera.changed.addEventListener(() => {
                clearTimeout(timeout);
                timeout = setTimeout(() => this.checkAndLoadBuildings(), 500);
            });
        } else {
            if (this.buildingGroup) this.buildingGroup.visible = false;
        }
    }

    private async checkAndLoadBuildings() {
        if (!this.is3DBuildingsEnabled) return;
        
        const height = this.viewer.camera.positionCartographic.height;
        if (height > 50000) {
            if (this.buildingGroup) this.buildingGroup.visible = false;
            return;
        }

        if (this.buildingGroup) this.buildingGroup.visible = true;

        const rect = this.viewer.camera.computeViewRectangle();
        if (!rect) return;

        const precision = 4; 
        const bboxId = `${rect.south.toFixed(precision)}-${rect.west.toFixed(precision)}-${rect.north.toFixed(precision)}-${rect.east.toFixed(precision)}`;
        
        if (this.loadedBuildingBboxes.has(bboxId)) return;
        this.loadedBuildingBboxes.add(bboxId);

        const south = Cesium.Math.toDegrees(rect.south) - 0.03;
        const west = Cesium.Math.toDegrees(rect.west) - 0.03;
        const north = Cesium.Math.toDegrees(rect.north) + 0.03;
        const east = Cesium.Math.toDegrees(rect.east) + 0.03;

        await this.fetch3DBuildings(south, west, north, east);
    }

    private async fetch3DBuildings(south: number, west: number, north: number, east: number) {
        const query = `[out:json][timeout:60];(nwr["building"](${south},${west},${north},${east});nwr["building:part"](${south},${west},${north},${east});nwr["amenity"](${south},${west},${north},${east});nwr["shop"](${south},${west},${north},${east});nwr["office"](${south},${west},${north},${east});nwr["historic"](${south},${west},${north},${east});nwr["leisure"](${south},${west},${north},${east});nwr["aeroway"="terminal"](${south},${west},${north},${east}););out body geom;`;
        
        const servers = [
            "https://overpass-api.de/api/interpreter",
            "https://overpass.kumi.systems/api/interpreter",
            "https://overpass.n.osmsurround.org/api/interpreter"
        ];

        let success = false;
        for (const server of servers) {
            if (success) break;
            try {
                const response = await fetch(server, {
                    method: "POST",
                    body: "data=" + encodeURIComponent(query),
                    headers: { "Content-Type": "application/x-www-form-urlencoded" },
                });
                
                if (!response.ok) throw new Error(`Server ${server} returned ${response.status}`);
                
                const data = await response.json();
                if (data.elements && data.elements.length > 0) {
                    this.render3DBuildings(data.elements);
                    success = true;
                }
            } catch (error) {
                console.warn(`[ThreeJsSync] Failed to fetch from ${server}:`, error);
            }
        }
    }

    private async render3DBuildings(elements: any[]) {
        elements.forEach((el: any) => {
            try {
                const id = 'building-' + el.id;
                if (this.viewer.entities.getById(id)) return;
                let positions: Cesium.Cartesian3[] = [];
                
                if (el.geometry) {
                    positions = el.geometry.map((pt: any) => Cesium.Cartesian3.fromDegrees(pt.lon, pt.lat));
                    this.renderSingleBuilding(id, positions, el.tags);
                } else if (el.members) {
                    el.members.forEach((m: any, idx: number) => {
                        if (m.geometry) {
                            const memberPos = m.geometry.map((pt: any) => Cesium.Cartesian3.fromDegrees(pt.lon, pt.lat));
                            this.renderSingleBuilding(`${id}-part-${idx}`, memberPos, el.tags);
                        }
                    });
                }
            } catch (err) { }
        });
    }

    private renderSingleBuilding(id: string, positions: Cesium.Cartesian3[], tags: any) {
        if (positions.length < 3) return;

        const isLanduse = tags.landuse || tags.leisure || tags.area === 'yes' || tags.amenity === 'school' || tags.amenity === 'university';
        const isExplicitBuilding = tags.building && tags.building !== 'yes' && tags.building !== 'apartments';
        
        const dist = Cesium.Cartesian3.distance(positions[0], positions[Math.floor(positions.length / 2)]);
        
        if (isLanduse && !isExplicitBuilding) {
            if (dist > 50) return;
        }

        if (dist > 150 && !isExplicitBuilding) return;

        let height = parseFloat(tags.height || "10");
        if (tags["building:levels"]) {
            height = parseFloat(tags["building:levels"]) * 3.5;
        }
        if (isNaN(height)) height = 10;

        const finalColor = Cesium.Color.fromCssColorString('#ffffff').withAlpha(0.8); 

        this.viewer.entities.add({
            id: id,
            polygon: {
                hierarchy: new Cesium.PolygonHierarchy(positions),
                extrudedHeight: height,
                material: finalColor,
                outline: true,
                outlineColor: Cesium.Color.BLACK,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                extrudedHeightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
            },
            name: tags.name || "Building",
            description: `Type: ${tags.building || 'Structure'}\nName: ${tags.name || 'N/A'}`
        });
    }
}
