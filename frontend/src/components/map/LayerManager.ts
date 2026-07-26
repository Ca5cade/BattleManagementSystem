import * as Cesium from 'cesium';

export class LayerManager {
    private viewer: Cesium.Viewer;
    private nightVisionStage: Cesium.PostProcessStage | null = null;
    private gridLayer: Cesium.ImageryLayer | null = null;
    private heatmapLayer: Cesium.ImageryLayer | null = null;

    constructor(viewer: Cesium.Viewer) {
        this.viewer = viewer;
        this.initBaseLayers();
        this.initTerrain();
        this.initNightVision();
    }

    private initBaseLayers() {
        Cesium.TileMapServiceImageryProvider.fromUrl(
            Cesium.buildModuleUrl('Assets/Textures/NaturalEarthII')
        ).then((baseProvider) => {
            if (this.viewer && !this.viewer.isDestroyed()) {
                this.viewer.imageryLayers.add(new Cesium.ImageryLayer(baseProvider));

                const addOnlineFallbackLayers = () => {
                    Cesium.ArcGisMapServerImageryProvider.fromUrl(
                        'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer', {
                            enablePickFeatures: false
                        }
                    ).then((arcgisProvider) => {
                        if (this.viewer && !this.viewer.isDestroyed()) {
                            this.viewer.imageryLayers.add(new Cesium.ImageryLayer(arcgisProvider));
                            this.addOfflineLabelsLayer();
                        }
                    }).catch(() => {
                        this.addOfflineLabelsLayer();
                    });
                };

                try {
                    const localSatellite = new Cesium.UrlTemplateImageryProvider({
                        url: 'http://localhost:8080/satellite/{z}/{x}/{y}.png',
                        maximumLevel: 19,
                        credit: 'Command Offline Cache',
                        tileWidth: 256,
                        tileHeight: 256,
                        hasAlphaChannel: false
                    });
                    const highResLayer = new Cesium.ImageryLayer(localSatellite as any, {
                        contrast: 1.1,
                        brightness: 1.0
                    });
                    this.viewer.imageryLayers.add(highResLayer);
                    
                    addOnlineFallbackLayers();
                } catch (e) {
                    addOnlineFallbackLayers();
                }
            }
        });
    }

    private addOfflineLabelsLayer() {
        try {
            const localLabels = new Cesium.UrlTemplateImageryProvider({
                url: 'http://localhost:8080/labels/{z}/{x}/{y}.png',
                maximumLevel: 14,
                credit: 'Command Offline Labels',
                hasAlphaChannel: true
            });
            const labelLayer = new Cesium.ImageryLayer(localLabels as any);
            this.viewer.imageryLayers.add(labelLayer);
            
            this.viewer.scene.preRender.addEventListener(() => {
                const height = this.viewer.camera.positionCartographic.height;
                if (height < 25000) {
                    labelLayer.alpha = Math.max(0.0, (height - 5000) / 20000);
                } else {
                    labelLayer.alpha = 1.0;
                }
            });
        } catch (e) {}
    }

    private async initTerrain() {
        try {
            const localTerrain = await Cesium.CesiumTerrainProvider.fromUrl('http://localhost:8080/terrain', {
                requestWaterMask: true,
                requestVertexNormals: true
            });
            if (this.viewer && !this.viewer.isDestroyed()) {
                this.viewer.terrainProvider = localTerrain as any;
            }
        } catch (e) {
            console.warn("[Offline Server] Terrain unavailable at localhost:8080. Using Online Cesium World Terrain.");
            try {
                const onlineTerrain = await Cesium.createWorldTerrainAsync({
                    requestWaterMask: false,
                    requestVertexNormals: true
                });
                if (this.viewer && !this.viewer.isDestroyed()) {
                    this.viewer.terrainProvider = onlineTerrain as any;
                }
            } catch (e2) {}
        }
    }

    private initNightVision() {
        const nightVisionShader = `
            uniform sampler2D colorTexture;
            in vec2 v_textureCoordinates;
            out vec4 fragColor;
            
            float rand(vec2 co) {
                return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
            }

            void main() {
                vec4 color = texture(colorTexture, v_textureCoordinates);
                
                float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));
                vec3 nightColor = vec3(0.1, 0.95, 0.2) * (gray * 1.5);
                
                float noise = rand(v_textureCoordinates + fract(czm_frameNumber * 0.01)) * 0.15;
                nightColor += noise;
                
                float scanline = sin(v_textureCoordinates.y * 1000.0) * 0.04;
                nightColor -= scanline;
                
                float dist = distance(v_textureCoordinates, vec2(0.5, 0.5));
                nightColor *= (1.0 - dist * 0.5);

                fragColor = vec4(nightColor, 1.0);
            }
        `;

        this.nightVisionStage = new Cesium.PostProcessStage({
            fragmentShader: nightVisionShader
        });
        this.nightVisionStage.enabled = false;
        this.viewer.scene.postProcessStages.add(this.nightVisionStage);
    }

    public setNightVision(enabled: boolean) {
        if (this.nightVisionStage) {
            this.nightVisionStage.enabled = enabled;
        }
    }

    public toggleGrid(enabled: boolean) {
        if (enabled && !this.gridLayer) {
            this.gridLayer = this.viewer.imageryLayers.addImageryProvider(new Cesium.GridImageryProvider({}));
        } else if (!enabled && this.gridLayer) {
            this.viewer.imageryLayers.remove(this.gridLayer);
            this.gridLayer = null;
        }
    }

    public toggleHeatmap(enabled: boolean) {
        if (enabled) {
            const canvas = document.createElement('canvas');
            canvas.width = 1024;
            canvas.height = 512;
            const ctx = canvas.getContext('2d');
            
            if (ctx) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                
                this.viewer.entities.values.forEach(e => {
                    if (e.position) {
                        const cartesian = e.position.getValue(this.viewer.clock.currentTime);
                        if (cartesian) {
                            const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
                            const x = (Cesium.Math.toDegrees(cartographic.longitude) + 180) / 360 * canvas.width;
                            const y = (90 - Cesium.Math.toDegrees(cartographic.latitude)) / 180 * canvas.height;
                            
                            const grad = ctx.createRadialGradient(x, y, 0, x, y, 20);
                            grad.addColorStop(0, 'rgba(255, 0, 0, 0.6)');
                            grad.addColorStop(1, 'rgba(255, 0, 0, 0)');
                            ctx.fillStyle = grad;
                            ctx.fillRect(x - 20, y - 20, 40, 40);
                        }
                    }
                });

                this.heatmapLayer = this.viewer.imageryLayers.addImageryProvider(new Cesium.SingleTileImageryProvider({
                    url: canvas.toDataURL(),
                    rectangle: Cesium.Rectangle.MAX_VALUE
                }));
            }
        } else if (this.heatmapLayer) {
            this.viewer.imageryLayers.remove(this.heatmapLayer);
            this.heatmapLayer = null;
        }
    }
}
