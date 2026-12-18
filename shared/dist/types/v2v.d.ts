export interface V2VBeacon {
    vehicleId: string;
    vehicleLabel: string;
    vehicleType: 'MOTORCYCLE' | 'CAR' | 'TRUCK';
    latitude: number;
    longitude: number;
    speedMs: number;
    headingDeg: number;
    accelerationMs2: number;
    positionAccuracyM: number;
    laneOffsetM: number;
    timestamp: number;
    sequenceId: number;
    source: 'simulated_peer' | 'browser_session';
}
export interface V2VConflictAnalysis {
    peerId: string;
    peerLabel: string;
    distanceM: number;
    sameCurveZone: boolean;
    oppositeDirection: boolean;
    separateLanes: boolean;
    pathsConflict: boolean;
    estimatedConflictTimeSec: number | null;
    estimatedCpaM: number;
    advisory: string;
}
export interface V2VSnapshot {
    timestamp: number;
    sequenceId: number;
    connected: boolean;
    egoVehicleId: string;
    peers: V2VBeacon[];
    conflicts: V2VConflictAnalysis[];
}
//# sourceMappingURL=v2v.d.ts.map