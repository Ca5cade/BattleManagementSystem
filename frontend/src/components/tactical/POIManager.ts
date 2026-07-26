import * as Cesium from 'cesium';

export class POIManager {
    private viewer: Cesium.Viewer;

    constructor(viewer: Cesium.Viewer) {
        this.viewer = viewer;
        this.initializePOIs();
    }

    private initializePOIs() {
        const localUrl = 'http://localhost:8080/landmarks.json';
        
        fetch(localUrl)
            .then(res => {
                if (!res.ok) throw new Error("Offline cache missing");
                return res.json();
            })
            .then(data => {
               this.processPOIResponse(data);
            })

            .catch(() => {
                let fetchTimeout: number;
                this.viewer.camera.moveEnd.addEventListener(() => {
                    const height = this.viewer.camera.positionCartographic.height;
                    if (height > 35000) return;
                    
                    const rect = this.viewer.camera.computeViewRectangle();
                    if (!rect) return;
                    
                    clearTimeout(fetchTimeout);
                    fetchTimeout = window.setTimeout(() => {
                        const south = Cesium.Math.toDegrees(rect.south);
                        const west = Cesium.Math.toDegrees(rect.west);
                        const north = Cesium.Math.toDegrees(rect.north);
                        const east = Cesium.Math.toDegrees(rect.east);
                        
                        const query = `
                        [out:json][timeout:15];
                        (
                          node["amenity"~"place_of_worship|hospital|police|fire_station|school|university|pharmacy|fuel|bank|atm|townhall"](${south},${west},${north},${east});
                          node["historic"](${south},${west},${north},${east});
                          node["tourism"~"landmark|hotel"](${south},${west},${north},${east});
                          node["shop"="supermarket"](${south},${west},${north},${east});
                        );
                        out body;`;
                        
                        fetch('https://overpass-api.de/api/interpreter', {
                            method: 'POST',
                            body: query
                        })
                        .then(r => r.json())
                        .then(data => this.processPOIResponse(data))
                        .catch(() => {});

                    }, 1000);
                });
            });
    }

    private processPOIResponse(data: any) {
        if (!data.elements) return;
        
        data.elements.forEach((el: any) => {
            const id = 'poi-' + el.id;
            if (this.viewer.entities.getById(id)) return;
            
            const name = el.tags?.['name:en'] || el.tags?.['name:fr'] || el.tags?.['name:es'] || el.tags?.name;
            if (!name) return;
            
            let color = Cesium.Color.WHITE;
            let icon = '📍';
            
            const tags = el.tags || {};
            const amenity = tags.amenity;
            const tourism = tags.tourism;
            const shop = tags.shop;
            const historic = tags.historic;

            if (amenity === "place_of_worship") { color = Cesium.Color.CYAN; icon = '🕌'; }
            else if (amenity === "hospital" || amenity === "pharmacy") { color = Cesium.Color.RED; icon = '🏥'; }
            else if (amenity === "police") { color = Cesium.Color.DEEPSKYBLUE; icon = '👮'; }
            else if (amenity === "fire_station") { color = Cesium.Color.ORANGERED; icon = '🚒'; }
            else if (amenity === "school" || amenity === "university") { color = Cesium.Color.GOLD; icon = '🏫'; }
            else if (amenity === "fuel") { color = Cesium.Color.VIOLET; icon = '⛽'; }
            else if (amenity === "bank" || amenity === "atm") { color = Cesium.Color.LIME; icon = '💰'; }
            else if (shop === "supermarket") { color = Cesium.Color.SPRINGGREEN; icon = '🍱'; }
            else if (tourism === "hotel") { color = Cesium.Color.LIGHTSTEELBLUE; icon = '🏨'; }
            else if (historic || tourism === "landmark") { color = Cesium.Color.ORANGE; icon = '🏛️'; }
            
            this.viewer.entities.add({
                id: id,
                position: Cesium.Cartesian3.fromDegrees(el.lon, el.lat, 0),
                label: {
                    text: icon + ' ' + name,
                    font: '16px Outfit, sans-serif',
                    fillColor: color,
                    style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                    outlineColor: Cesium.Color.BLACK,
                    outlineWidth: 3,
                    verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
                    heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                    pixelOffset: new Cesium.Cartesian2(0, -10),
                    disableDepthTestDistance: Number.POSITIVE_INFINITY,
                    scaleByDistance: new Cesium.NearFarScalar(1.0e2, 1.5, 3.5e4, 0.0) 
                }
            });
        });
    }

    public toggleLandmarks(enabled: boolean) {
        const entities = this.viewer.entities.values;
        for (let i = 0; i < entities.length; i++) {
            if (entities[i].id && typeof entities[i].id === 'string' && entities[i].id.startsWith('poi-')) {
                entities[i].show = enabled;
            }
        }
    }
}
