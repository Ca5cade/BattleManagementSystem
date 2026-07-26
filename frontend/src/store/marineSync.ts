export interface Ship {
    mmsi: string;
    name: string;
    type: 'Cargo' | 'Tanker' | 'Passenger' | 'Fishing' | 'Tug' | 'Patrol';
    lat: number;
    lon: number;
    heading: number;
    speed: number;
}

export class MarineSync {
    private ships: Ship[] = [
        { mmsi: '2471111', name: 'MSC SOUSSE', type: 'Cargo', lat: 35.83, lon: 10.65, heading: 45, speed: 12 },
        { mmsi: '2472222', name: 'PETROL ONE', type: 'Tanker', lat: 35.85, lon: 10.68, heading: 180, speed: 10 },
        { mmsi: '2473333', name: 'TUNIS EXPRESS', type: 'Passenger', lat: 35.81, lon: 10.63, heading: 90, speed: 22 },
        { mmsi: '2474444', name: 'BLUE FIN', type: 'Fishing', lat: 35.88, lon: 10.70, heading: 320, speed: 5 },
        { mmsi: '2475555', name: 'PORT GUARD', type: 'Patrol', lat: 35.82, lon: 10.64, heading: 270, speed: 15 },
        { mmsi: '2476666', name: 'OCEAN TUG', type: 'Tug', lat: 35.825, lon: 10.645, heading: 0, speed: 4 }
    ];

    constructor() {}

    public getShips(): Ship[] {
        this.updatePositions();
        return this.ships;
    }

    private updatePositions() {
        const delta = 0.0001;
        this.ships.forEach(ship => {
            const rad = (ship.heading * Math.PI) / 180;
            const step = (ship.speed / 3600) * delta * 10; // scaled for visibility
            ship.lat += Math.cos(rad) * step;
            ship.lon += Math.sin(rad) * step;
            
            // Randomly wiggle heading
            ship.heading += (Math.random() - 0.5) * 0.5;
        });
    }
}
