import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

import { meshSync } from './meshSync';

export interface TacticalMarker {
    id: string;
    sidc: string;
    lat: number;
    lon: number;
    alt: number;
    history?: { lat: number, lon: number }[];
}

export class CRDTStore {
    doc: Y.Doc;
    provider: WebsocketProvider;
    markers: Y.Map<any>;

    constructor() {
        this.doc = new Y.Doc();
        
        // y-websocket connects to url: ws://localhost:8000/ws/crdt
        this.provider = new WebsocketProvider('ws://localhost:8000', 'ws/crdt', this.doc, {
            connect: true
        });

        this.markers = this.doc.getMap('tactical_markers');

        this.provider.on('status', (event: { status: string }) => {
            console.log(`[Reticulum Mesh] Link status: ${event.status}`);
        });
    }

    public async addMarker(marker: TacticalMarker) {
        const existing = this.markers.get(marker.id) as TacticalMarker;
        if (existing) {
            marker.history = existing.history || [];
            // Auto-append breadcrumbs if position changed
            if (existing.lat !== marker.lat || existing.lon !== marker.lon) {
                marker.history.push({ lat: existing.lat, lon: existing.lon });
                if (marker.history.length > 20) marker.history.shift(); // Keep last 20
            }
        }
        this.markers.set(marker.id, marker);
        await meshSync.persistMarker(marker);
    }

    public async loadPersistedMarkers(callback: (marker: TacticalMarker) => void) {
        const persisted = await meshSync.getAllMarkers();
        persisted.forEach(m => {
            if (m.id) callback(m as TacticalMarker);
        });
    }

    public onMarkerAdded(callback: (marker: TacticalMarker) => void) {
        this.markers.observe(async (event: Y.YMapEvent<any>) => {
            for (const [key, change] of event.changes.keys) {
                if (change.action === 'add' || change.action === 'update') {
                    const data = this.markers.get(key) as TacticalMarker;
                    if (data) {
                        await meshSync.persistMarker(data);
                        callback(data);
                    }
                }
            }
        });
    }
}

// Export singleton instance for app state
export const meshStore = new CRDTStore();
