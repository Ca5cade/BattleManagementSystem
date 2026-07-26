import * as Cesium from 'cesium';

export class MapEngine {
    private viewer: Cesium.Viewer;

    constructor(containerId: string) {
        this.viewer = new Cesium.Viewer(containerId, {
            baseLayerPicker: false,
            geocoder: false,
            animation: false,
            timeline: false,
            infoBox: false,
            homeButton: false,
            sceneModePicker: false,
            navigationHelpButton: false,
            fullscreenButton: false,
            selectionIndicator: false,
            requestRenderMode: false,
            maximumRenderTimeChange: Infinity,
            useBrowserRecommendedResolution: false,
            baseLayer: false,
            orderIndependentTranslucency: true
        });

        // @ts-ignore
        this.viewer.scene.copyGlobeDepth = true;
        this.viewer.scene.globe.depthTestAgainstTerrain = true;

        this.viewer.resolutionScale = 1.0;
        this.viewer.scene.postProcessStages.fxaa.enabled = true;

        this.viewer.scene.globe.maximumScreenSpaceError = 1.33;
        this.viewer.scene.globe.tileCacheSize = 500;
        
        // @ts-ignore
        if (this.viewer.scene.context && this.viewer.scene.context.msaaSupported) {
            this.viewer.scene.msaaSamples = 4;
        }

        this.viewer.scene.globe.enableLighting = true;
        this.viewer.scene.preRender.addEventListener((scene) => {
            const camDir = scene.camera.directionWC;
            const right = scene.camera.rightWC;
            const up = scene.camera.upWC;
            
            let lightDir = new Cesium.Cartesian3();
            Cesium.Cartesian3.multiplyByScalar(camDir, 0.8, lightDir);
            Cesium.Cartesian3.add(lightDir, Cesium.Cartesian3.multiplyByScalar(right, 0.4, new Cesium.Cartesian3()), lightDir);
            Cesium.Cartesian3.add(lightDir, Cesium.Cartesian3.multiplyByScalar(up, -0.4, new Cesium.Cartesian3()), lightDir);
            Cesium.Cartesian3.normalize(lightDir, lightDir);

            scene.light = new Cesium.DirectionalLight({ direction: lightDir });
        });
        
        this.viewer.scene.fog.enabled = false;
        this.viewer.scene.globe.showGroundAtmosphere = false;
        if (this.viewer.scene.skyAtmosphere) {
            this.viewer.scene.skyAtmosphere.show = true;
        }
        this.viewer.scene.globe.showWaterEffect = false;
        
        if (this.viewer.cesiumWidget.creditContainer) {
            (this.viewer.cesiumWidget.creditContainer as HTMLElement).style.display = 'none';
        }

        setTimeout(() => {
            if (this.viewer && !this.viewer.isDestroyed()) {
                const startPos = Cesium.Cartesian3.fromDegrees(15.0, 38.0, 11500000.0);
                this.viewer.camera.flyTo({
                    destination: startPos,
                    orientation: {
                        heading: Cesium.Math.toRadians(0.0),
                        pitch: Cesium.Math.toRadians(-90.0),
                        roll: 0.0
                    },
                    duration: 2.0
                });
            }
        }, 1000);
    }

    public getViewer(): Cesium.Viewer {
        return this.viewer;
    }

    public pickLocation(windowPosition: Cesium.Cartesian2): Cesium.Cartesian3 | null {
        let cartesian: Cesium.Cartesian3 | undefined = this.viewer.scene.pickPosition(windowPosition);
        if (!Cesium.defined(cartesian)) {
            cartesian = this.viewer.camera.pickEllipsoid(windowPosition, this.viewer.scene.globe.ellipsoid);
        }
        return cartesian || null;
    }

    public resetNorth() {
        this.viewer.camera.flyTo({
            destination: this.viewer.camera.position,
            orientation: {
                heading: Cesium.Math.toRadians(0),
                pitch: this.viewer.camera.pitch,
                roll: this.viewer.camera.roll
            }
        });
    }

    public flyTo(lat: number, lon: number, height: number = 50000) {
        this.viewer.camera.flyTo({
            destination: Cesium.Cartesian3.fromDegrees(lon, lat, height),
            duration: 4.5,
            maximumHeight: 15000000,
            orientation: {
                heading: Cesium.Math.toRadians(0.0),
                pitch: Cesium.Math.toRadians(-90.0),
                roll: 0.0
            }
        });
    }
}
