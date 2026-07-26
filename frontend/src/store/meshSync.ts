// @ts-ignore
import PouchDB from 'pouchdb/dist/pouchdb.js';
import protobuf from 'protobufjs';

const db = new PouchDB('tactical_markers');

export class MeshSync {
    private protoRoot: protobuf.Root | null = null;
    private MarkerType: protobuf.Type | null = null;

    constructor() {
        this.initProto();
    }

    private async initProto() {
        const protoText = `
            syntax = "proto3";
            package tactical;
            message TacticalMarker {
                string id = 1;
                double lat = 2;
                double lon = 3;
                double alt = 4;
                string sidc = 5;
                uint64 timestamp = 6;
            }
        `;
        this.protoRoot = protobuf.parse(protoText).root;
        this.MarkerType = this.protoRoot.lookupType("tactical.TacticalMarker");
    }

    /**
     * Serializes a marker to binary for mesh transmission
     */
    public serializeMarker(marker: any): Uint8Array {
        if (!this.MarkerType) return new Uint8Array();
        const message = this.MarkerType.create(marker);
        return this.MarkerType.encode(message).finish();
    }

    /**
     * Deserializes a binary payload from the mesh
     */
    public deserializeMarker(payload: Uint8Array): any {
        if (!this.MarkerType) return null;
        return this.MarkerType.decode(payload);
    }

    /**
     * Persists a marker to the local offline database
     */
    public async persistMarker(marker: any) {
        try {
            const doc = {
                _id: marker.id,
                ...marker,
                updatedAt: new Date().toISOString()
            };
            
            // Handle existing doc for updates
            try {
                const existing: any = await db.get(marker.id);
                doc['_rev'] = existing._rev;
            } catch (e) {}

            await db.put(doc);
        } catch (err) {
            console.error("DB Persistence Error:", err);
        }
    }

    /**
     * Retrieves all markers from the local store
     */
    public async getAllMarkers(): Promise<any[]> {
        const result = await db.allDocs({ include_docs: true });
        return result.rows.map((r: any) => r.doc);
    }
}

export const meshSync = new MeshSync();
