export type DirectionSector = 'FRONT' | 'FRONT_LEFT' | 'LEFT' | 'REAR_LEFT' | 'REAR' | 'REAR_RIGHT' | 'RIGHT' | 'FRONT_RIGHT';
export type DetectedObjectType = 'MOTORCYCLE' | 'CAR' | 'TRUCK' | 'BUS' | 'AUTO_RICKSHAW' | 'BICYCLE' | 'PEDESTRIAN' | 'STATIONARY_OBSTACLE';
export type RiskLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL' | 'UNKNOWN';
export interface EgoPosition2D {
    /** +forwardM is ahead of the motorcycle, -forwardM is behind */
    forwardM: number;
    /** +rightM is to the rider's right, -rightM is to the rider's left */
    rightM: number;
}
export interface LocalEnu2D {
    eastM: number;
    northM: number;
}
export interface TrajectoryPoint {
    tSec: number;
    forwardM: number;
    rightM: number;
    eastM: number;
    northM: number;
    /** 1-sigma positional uncertainty radius (metres) growing over prediction horizon */
    uncertaintyRadiusM?: number;
}
export interface DetectedObject {
    id: string;
    trackingId: string;
    type: DetectedObjectType;
    sector: DirectionSector;
    relativePosition: EgoPosition2D;
    worldLocalPosition: LocalEnu2D;
    distanceM: number;
    /** 0 = Front, 90 = Right, 180 = Rear, 270 = Left */
    bearingDeg: number;
    /** Relative velocity in ego frame (m/s) */
    relativeVelocity: {
        vForwardMs: number;
        vRightMs: number;
        closingSpeedMs: number;
    };
    /** Object ground speed (m/s) and heading (deg clockwise from North) */
    absoluteSpeedMs: number;
    headingDeg: number;
    accelerationMs2: number;
    confidence: number;
    predictedMovementDirectionDeg?: number;
    predictedTrajectory: TrajectoryPoint[];
    riskLevel: RiskLevel;
    ttcSec: number | null;
    cpaDistanceM: number | null;
    tcpaSec: number | null;
    conflictPoint: EgoPosition2D | null;
    source: 'simulation' | 'python_ai' | 'v2v' | 'fused';
    timestamp: number;
    dataAgeMs?: number;
    isStale?: boolean;
}
export interface ObjectsSnapshot {
    timestamp: number;
    sequenceId: number;
    cameraAvailable: boolean;
    cameraSource: 'simulation' | 'python_ai' | 'unavailable';
    objects: DetectedObject[];
    egoPredictedTrajectory: TrajectoryPoint[];
}
//# sourceMappingURL=perception.d.ts.map