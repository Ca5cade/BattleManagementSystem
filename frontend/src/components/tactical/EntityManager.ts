import * as Cesium from 'cesium';
import ms from 'milsymbol';
import * as turf from '@turf/turf';

export class EntityManager {
    private viewer: Cesium.Viewer;
    private tacticalSrc: Cesium.CustomDataSource;

    constructor(viewer: Cesium.Viewer) {
        this.viewer = viewer;
        this.tacticalSrc = new Cesium.CustomDataSource('TacticalUnits');
        this.viewer.dataSources.add(this.tacticalSrc);
        
        this.tacticalSrc.clustering.enabled = true;
        this.tacticalSrc.clustering.pixelRange = 45;
        this.tacticalSrc.clustering.minimumClusterSize = 3;

        this.tacticalSrc.clustering.clusterEvent.addEventListener((clusteredEntities: any[], cluster: any) => {
            cluster.label.show = true;
            cluster.label.text = `[ ${clusteredEntities.length} ]`;
            cluster.label.font = 'bold 14px Outfit, sans-serif';
            cluster.label.fillColor = Cesium.Color.WHITE;
            cluster.label.outlineColor = Cesium.Color.BLACK;
            cluster.label.outlineWidth = 2;
            cluster.label.style = Cesium.LabelStyle.FILL_AND_OUTLINE;
            cluster.label.pixelOffset = new Cesium.Cartesian2(0, 0);
            
            cluster.billboard.show = true;
            cluster.billboard.id = cluster.label.id;
            cluster.billboard.verticalOrigin = Cesium.VerticalOrigin.CENTER;
            cluster.billboard.image = this.createClusterIcon();
        });
    }

    private createClusterIcon(): string {
        const canvas = document.createElement('canvas');
        canvas.width = 46; canvas.height = 46;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.beginPath(); ctx.arc(23, 23, 18, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#00ffcc'; ctx.lineWidth = 2; ctx.stroke();
        }
        return canvas.toDataURL();
    }

    public addTacticalEntity(id: string, lat: number, lon: number, alt: number, sidc: string, history?: {lat: number, lon: number}[]) {
        const existing = this.tacticalSrc.entities.getById(id);
        if (existing) this.tacticalSrc.entities.remove(existing);

        const pathId = `${id}-path`;
        const existingPath = this.tacticalSrc.entities.getById(pathId);
        if (existingPath) this.tacticalSrc.entities.remove(existingPath);

        if (history && history.length > 0) {
            const positions = history.map(p => Cesium.Cartesian3.fromDegrees(p.lon, p.lat, alt));
            positions.push(Cesium.Cartesian3.fromDegrees(lon, lat, alt));
            
            let strokeColor = sidc.startsWith('SH') ? Cesium.Color.RED : Cesium.Color.fromCssColorString('#00ffcc');
            
            this.tacticalSrc.entities.add({
                id: pathId,
                polyline: {
                    positions: positions,
                    width: 4,
                    material: new Cesium.PolylineDashMaterialProperty({
                        color: strokeColor.withAlpha(0.6),
                        dashLength: 16.0
                    }),
                    clampToGround: true
                }
            });
        }

        if (sidc.startsWith('SH')) {
            const point = turf.point([lon, lat]);
            const buffer = turf.buffer(point, 5, { units: 'kilometers' });
            
            if (buffer && buffer.geometry && buffer.geometry.type === 'Polygon') {
                const coords = buffer.geometry.coordinates[0].map(c => Cesium.Cartesian3.fromDegrees(c[0] as number, c[1] as number));
                this.viewer.entities.add({
                    id: `${id}-threat`,
                    polygon: {
                        hierarchy: new Cesium.PolygonHierarchy(coords),
                        material: Cesium.Color.RED.withAlpha(0.15),
                        outline: true,
                        outlineColor: Cesium.Color.RED,
                        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
                    }
                });
            }
        }

        const symbol = new ms.Symbol(sidc, {
            size: 35,
            frame: true,
            fill: true,
            strokeWidth: 6,
            colorMode: 'Light',
        });

        this.tacticalSrc.entities.add({
            id: id,
            name: id,
            position: Cesium.Cartesian3.fromDegrees(lon, lat, alt),
            billboard: {
                image: symbol.asCanvas().toDataURL(),
                verticalOrigin: Cesium.VerticalOrigin.CENTER,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                scale: 1.0,
                disableDepthTestDistance: Number.POSITIVE_INFINITY
            },
            label: {
                text: id,
                font: '12px Outfit, sans-serif',
                fillColor: Cesium.Color.fromCssColorString('#00ffcc'),
                outlineColor: Cesium.Color.BLACK,
                outlineWidth: 2,
                style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                verticalOrigin: Cesium.VerticalOrigin.TOP,
                pixelOffset: new Cesium.Cartesian2(0, 25),
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
                showBackground: true,
                backgroundColor: Cesium.Color.fromCssColorString('rgba(15, 23, 42, 0.8)')
            }
        });
    }

    public getCustomDataSource(): Cesium.CustomDataSource {
        return this.tacticalSrc;
    }
}
