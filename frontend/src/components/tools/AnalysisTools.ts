import * as Cesium from 'cesium';

export class AnalysisTools {
    private viewer: Cesium.Viewer;

    constructor(viewer: Cesium.Viewer) {
        this.viewer = viewer;
    }

    public analyzeLOS(observerPos: Cesium.Cartesian3, targetPos: Cesium.Cartesian3) {
        this.viewer.entities.removeById('los-ray');

        const ray = new Cesium.Ray(observerPos, Cesium.Cartesian3.normalize(
            Cesium.Cartesian3.subtract(targetPos, observerPos, new Cesium.Cartesian3()),
            new Cesium.Cartesian3()
        ));
        const intersection = this.viewer.scene.globe.pick(ray, this.viewer.scene);

        let color = Cesium.Color.LIME;
        let finalPos = targetPos;

        if (intersection) {
            const distanceToTarget = Cesium.Cartesian3.distance(observerPos, targetPos);
            const distanceToInter = Cesium.Cartesian3.distance(observerPos, intersection);
            
            if (distanceToInter < distanceToTarget) {
                color = Cesium.Color.RED;
                finalPos = intersection;
            }
        }

        this.viewer.entities.add({
            id: 'los-ray',
            polyline: {
                positions: [observerPos, finalPos],
                width: 3,
                material: color,
                depthFailMaterial: color.withAlpha(0.2)
            }
        });
    }

    public addMeasurement(p1: Cesium.Cartesian3, p2: Cesium.Cartesian3) {
        this.viewer.entities.removeById('measurement-ruler');
        this.viewer.entities.removeById('measurement-label');

        const distance = Cesium.Cartesian3.distance(p1, p2);
        const midPoint = Cesium.Cartesian3.midpoint(p1, p2, new Cesium.Cartesian3());
        
        this.viewer.entities.add({
            id: 'measurement-ruler',
            polyline: {
                positions: [p1, p2],
                width: 2,
                material: new Cesium.PolylineDashMaterialProperty({
                    color: Cesium.Color.fromCssColorString('#00ffcc'),
                    dashLength: 16
                })
            }
        });

        this.viewer.entities.add({
            id: 'measurement-label',
            position: midPoint,
            label: {
                text: `DIST: ${(distance / 1000).toFixed(2)} km`,
                font: '10px JetBrains Mono, monospace',
                fillColor: Cesium.Color.WHITE,
                outlineColor: Cesium.Color.BLACK,
                outlineWidth: 2,
                style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                showBackground: true,
                backgroundColor: Cesium.Color.fromCssColorString('rgba(15, 23, 42, 0.9)'),
                pixelOffset: new Cesium.Cartesian2(0, -20)
            }
        });
    }

    public async computeRoute(startCartesian: Cesium.Cartesian3, endCartesian: Cesium.Cartesian3): Promise<{distance: number, duration: number, waypoints: number} | null> {
        this.clearRoute();

        const startCarto = Cesium.Cartographic.fromCartesian(startCartesian);
        const endCarto = Cesium.Cartographic.fromCartesian(endCartesian);

        const startLon = Cesium.Math.toDegrees(startCarto.longitude);
        const startLat = Cesium.Math.toDegrees(startCarto.latitude);
        const endLon = Cesium.Math.toDegrees(endCarto.longitude);
        const endLat = Cesium.Math.toDegrees(endCarto.latitude);

        this.viewer.entities.add({
            id: 'route-start',
            position: Cesium.Cartesian3.fromDegrees(startLon, startLat),
            point: {
                pixelSize: 14,
                color: Cesium.Color.LIME,
                outlineColor: Cesium.Color.BLACK,
                outlineWidth: 3,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                disableDepthTestDistance: Number.POSITIVE_INFINITY
            },
            label: {
                text: 'START',
                font: 'bold 11px Outfit, sans-serif',
                fillColor: Cesium.Color.LIME,
                outlineColor: Cesium.Color.BLACK,
                outlineWidth: 2,
                style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                pixelOffset: new Cesium.Cartesian2(0, -20),
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
                showBackground: true,
                backgroundColor: Cesium.Color.fromCssColorString('rgba(15, 23, 42, 0.85)')
            }
        });

        this.viewer.entities.add({
            id: 'route-end',
            position: Cesium.Cartesian3.fromDegrees(endLon, endLat),
            point: {
                pixelSize: 14,
                color: Cesium.Color.RED,
                outlineColor: Cesium.Color.BLACK,
                outlineWidth: 3,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                disableDepthTestDistance: Number.POSITIVE_INFINITY
            },
            label: {
                text: 'DEST',
                font: 'bold 11px Outfit, sans-serif',
                fillColor: Cesium.Color.RED,
                outlineColor: Cesium.Color.BLACK,
                outlineWidth: 2,
                style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                pixelOffset: new Cesium.Cartesian2(0, -20),
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
                showBackground: true,
                backgroundColor: Cesium.Color.fromCssColorString('rgba(15, 23, 42, 0.85)')
            }
        });

        try {
            const url = `https://router.project-osrm.org/route/v1/driving/${startLon},${startLat};${endLon},${endLat}?overview=full&geometries=geojson&steps=true`;
            
            const response = await fetch(url);
            if (!response.ok) throw new Error('OSRM routing failed');
            
            const data = await response.json();
            if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
                throw new Error('No route found');
            }

            const route = data.routes[0];
            const coords = route.geometry.coordinates;
            const distanceKm = route.distance / 1000;
            const durationMin = route.duration / 60;
            const waypointCount = coords.length;

            const positions = coords.map((c: number[]) => Cesium.Cartesian3.fromDegrees(c[0], c[1]));

            this.viewer.entities.add({
                id: 'route-line',
                polyline: {
                    positions: positions,
                    width: 5,
                    material: new Cesium.PolylineGlowMaterialProperty({
                        glowPower: 0.25,
                        color: Cesium.Color.fromCssColorString('#00ffcc')
                    }),
                    clampToGround: true
                }
            });

            this.viewer.entities.add({
                id: 'route-line-shadow',
                polyline: {
                    positions: positions,
                    width: 8,
                    material: Cesium.Color.BLACK.withAlpha(0.4),
                    clampToGround: true
                }
            });

            if (route.legs && route.legs[0] && route.legs[0].steps) {
                let stepIdx = 0;
                route.legs[0].steps.forEach((step: any) => {
                    if (step.maneuver && step.maneuver.location && stepIdx % 3 === 0) {
                        const loc = step.maneuver.location;
                        this.viewer.entities.add({
                            id: `route-step-${stepIdx}`,
                            position: Cesium.Cartesian3.fromDegrees(loc[0], loc[1]),
                            point: {
                                pixelSize: 6,
                                color: Cesium.Color.fromCssColorString('#00ffcc').withAlpha(0.8),
                                outlineColor: Cesium.Color.BLACK,
                                outlineWidth: 1,
                                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                                disableDepthTestDistance: Number.POSITIVE_INFINITY
                            }
                        });
                    }
                    stepIdx++;
                });
            }

            return { distance: distanceKm, duration: durationMin, waypoints: waypointCount };
        } catch (err) {
            console.error('[Route Planner] OSRM Error:', err);
            
            this.viewer.entities.add({
                id: 'route-line',
                polyline: {
                    positions: [
                        Cesium.Cartesian3.fromDegrees(startLon, startLat),
                        Cesium.Cartesian3.fromDegrees(endLon, endLat)
                    ],
                    width: 4,
                    material: new Cesium.PolylineDashMaterialProperty({
                        color: Cesium.Color.ORANGE,
                        dashLength: 16
                    }),
                    clampToGround: true
                }
            });
            
            const straightDist = Cesium.Cartesian3.distance(startCartesian, endCartesian) / 1000;
            return { distance: straightDist, duration: straightDist / 60 * 60, waypoints: 2 };
        }
    }

    public deployCBRNPlume(lat: number, lon: number, windDir: number, windSpeed: number, radius: number = 500) {
        this.clearPlumes();
        
        const plumeId = `plume-${Date.now()}`;
        const center = Cesium.Cartesian3.fromDegrees(lon, lat);
        
        // Impact Point
        this.viewer.entities.add({
            id: `${plumeId}-impact`,
            position: center,
            point: {
                pixelSize: Math.max(10, radius / 50),
                color: Cesium.Color.YELLOW,
                outlineColor: Cesium.Color.BLACK,
                outlineWidth: 2,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
            }
        });

        // Plume Fan - simple representation
        // Spread angle depends on wind speed (higher speed = narrower plume)
        const spreadAngle = Math.max(20, 90 - (windSpeed * 0.5));
        const length = windSpeed * 200; // km/h to meters approximation for visual
        
        const bearingRad = Cesium.Math.toRadians(windDir);
        const halfSpread = Cesium.Math.toRadians(spreadAngle / 2);
        
        const coords: Cesium.Cartesian3[] = [center];
        const segments = 10;
        
        for (let i = 0; i <= segments; i++) {
            const angle = (bearingRad - halfSpread) + (halfSpread * 2 * (i / segments));
            const endLon = lon + (length / 111320) * Math.sin(angle);
            const endLat = lat + (length / 110540) * Math.cos(angle);
            coords.push(Cesium.Cartesian3.fromDegrees(endLon, endLat));
        }
        
        this.viewer.entities.add({
            id: plumeId,
            polygon: {
                hierarchy: new Cesium.PolygonHierarchy(coords),
                material: new Cesium.ColorMaterialProperty(Cesium.Color.YELLOW.withAlpha(0.3)),
                outline: true,
                outlineColor: Cesium.Color.YELLOW,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
            }
        });

        return { plumeId, impact: [lat, lon], spread: spreadAngle, range_m: length };
    }

    public deployGeofence(lat: number, lon: number, radiusKm: number, name: string = 'ZONE') {
        const id = `geofence-${Date.now()}`;
        this.viewer.entities.add({
            id: id,
            name: name,
            position: Cesium.Cartesian3.fromDegrees(lon, lat),
            ellipse: {
                semiMinorAxis: radiusKm * 1000,
                semiMajorAxis: radiusKm * 1000,
                material: Cesium.Color.CYAN.withAlpha(0.1),
                outline: true,
                outlineColor: Cesium.Color.CYAN,
                outlineWidth: 2,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
            },
            label: {
                text: name,
                font: '10px monospace',
                fillColor: Cesium.Color.CYAN,
                showBackground: true,
                backgroundColor: Cesium.Color.BLACK,
                pixelOffset: new Cesium.Cartesian2(0, -20),
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
            },
            properties: new Cesium.PropertyBag({ isGeofence: true, radiusKm })
        });
        return { id, lat, lon, radiusKm };
    }


    public clearPlumes() {
        const toRemove = this.viewer.entities.values.filter(e => 
            e.id && typeof e.id === 'string' && (e.id.startsWith('plume-'))
        );
        toRemove.forEach(e => this.viewer.entities.remove(e));
    }

    public clearAllAnalysis() {
        this.clearRoute();
        this.clearPlumes();
        this.viewer.entities.removeById('los-ray');
        this.viewer.entities.removeById('measurement-ruler');
        this.viewer.entities.removeById('measurement-label');
        
        const toRemove = this.viewer.entities.values.filter(e => 
            e.id && typeof e.id === 'string' && (e.id.startsWith('geofence-') || e.id.startsWith('viewshed-'))
        );
        toRemove.forEach(e => this.viewer.entities.remove(e));
    }

    public clearRoute() {
        const ids = ['route-start', 'route-end', 'route-line', 'route-line-shadow'];
        ids.forEach(id => {
            const e = this.viewer.entities.getById(id);
            if (e) this.viewer.entities.remove(e);
        });
        const allEntities = this.viewer.entities.values.slice();
        allEntities.forEach(e => {
            if (e.id && typeof e.id === 'string' && e.id.startsWith('route-step-')) {
                this.viewer.entities.remove(e);
            }
        });
    }
}
