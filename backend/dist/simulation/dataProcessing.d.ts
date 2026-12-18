import { type DetectedObject, type DetectedObjectType, type DirectionSector, type EgoPosition2D, type LocalEnu2D } from '@roadguard/shared';
/**
 * Converts ego-body coordinates (forwardM, rightM) into local metric ENU coordinates (eastM, northM).
 * Ego heading is clockwise from North (0 = North, 90 = East).
 */
export declare function egoToWorldEnu(egoPos: EgoPosition2D, egoOriginEnu: LocalEnu2D, egoHeadingDeg: number): LocalEnu2D;
/**
 * Converts local metric ENU coordinates (eastM, northM) into ego-body coordinates (forwardM, rightM).
 */
export declare function worldEnuToEgo(worldPos: LocalEnu2D, egoOriginEnu: LocalEnu2D, egoHeadingDeg: number): EgoPosition2D;
/**
 * Geometrically derives Euclidean distance, bearing (0=Front, 90=Right, 180=Rear, 270=Left),
 * and 8-direction sector purely from relative ego coordinates.
 */
export declare function classifyRelativeGeometry(pos: EgoPosition2D): {
    distanceM: number;
    bearingDeg: number;
    sector: DirectionSector;
};
/**
 * Computes relative velocity components, closing speed (+ when approaching, - when separating),
 * and predicted movement direction in degrees relative to ego forward axis.
 */
export declare function computeRelativeVelocityMetrics(pos: EgoPosition2D, vForwardMs: number, vRightMs: number): {
    vForwardMs: number;
    vRightMs: number;
    closingSpeedMs: number;
    predictedMovementDirectionDeg: number;
};
export declare function evaluateSensorFreshness(sampleTimestampMs: number, nowMs: number, thresholdMs?: number): {
    dataAgeMs: number;
    isStale: boolean;
};
export interface TrackObservationInput {
    key: string;
    preferredTrackingId?: string;
    type: DetectedObjectType;
    relativePosition: EgoPosition2D;
    worldLocalPosition: LocalEnu2D;
    relVxMs: number;
    relVyMs: number;
    absoluteSpeedMs: number;
    headingDeg: number;
    accelerationMs2: number;
    confidence: number;
    source: DetectedObject['source'];
    timestamp: number;
    dataAgeMs: number;
    isStale: boolean;
}
/**
 * Maintains stable tracking IDs for active surrounding objects, filters low-confidence
 * noise if configured, and expires objects that are no longer observed after `expirationMs`.
 */
export declare class ObjectTrackManager {
    private tracks;
    private nextCounter;
    private readonly expirationMs;
    private readonly minConfidence;
    constructor(options?: {
        expirationMs?: number;
        minConfidence?: number;
    });
    update(observations: TrackObservationInput[], nowMs: number): DetectedObject[];
    getActiveTrackCount(): number;
    reset(): void;
}
//# sourceMappingURL=dataProcessing.d.ts.map