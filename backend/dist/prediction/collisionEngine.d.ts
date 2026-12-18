import { type CollisionCartesianVector, type CollisionAssessmentFrame, type CollisionThresholds, type DetectedObject, type DirectionSector, type EgoPosition2D, type LocalEnu2D, type ObjectRiskAssessment, type RiskLevel, type TrajectoryPoint, type BlindTurnAssessment } from '@roadguard/shared';
export interface CollisionPredictionInput {
    timestamp: number;
    sequenceId: number;
    motorcycleId?: string;
    egoSpeedMs: number;
    egoAccelerationMs2: number;
    egoHeadingDeg: number;
    egoEnuM: LocalEnu2D;
    roadCurvatureRadPerM: number;
    gnssAccuracyM: number | null;
    cameraAvailable: boolean;
    dataAgeMs: number;
    objects: DetectedObject[];
    blindTurn: BlindTurnAssessment;
    thresholds?: CollisionThresholds;
}
export declare const RISK_ORDER: Record<RiskLevel, number>;
export declare function maxRisk(a: RiskLevel, b: RiskLevel): RiskLevel;
/**
 * COORDINATE TRANSFORMATIONS (Documented SI Units: m, m/s, m/s^2, s)
 * -------------------------------------------------------------------
 * Internal Phase 4 Local Cartesian Frame:
 *   +X: Forward along ego motorcycle heading (metres)
 *   +Y: Left perpendicular to ego motorcycle heading (metres)
 *   +Z: Vertical Up (metres)
 *
 * Bridges seamlessly with radar display coordinates { forwardM, rightM } where
 *   X = forwardM, Y = -rightM.
 */
export declare function forwardRightToCartesian(pos: EgoPosition2D, zM?: number): CollisionCartesianVector;
export declare function cartesianToForwardRight(vec: CollisionCartesianVector): EgoPosition2D;
export declare function velocityForwardRightToCartesian(vForwardMs: number, vRightMs: number, vzMs?: number): CollisionCartesianVector;
/**
 * Converts WGS-84 GNSS coordinates (deg) into a local tangent-plane ENU (eastM, northM)
 * frame centred on (originLatDeg, originLonDeg).
 */
export declare function gnssToLocalEnu(latDeg: number, lonDeg: number, originLatDeg: number, originLonDeg: number): LocalEnu2D;
/**
 * Rotates a local ENU displacement vector (deltaEastM, deltaNorthM) into the ego
 * motorcycle local Cartesian frame (X = forward, Y = left) using egoHeadingDeg
 * (0 deg = North, clockwise).
 */
export declare function enuToEgoCartesian(deltaEastM: number, deltaNorthM: number, egoHeadingDeg: number, zM?: number): CollisionCartesianVector;
/**
 * Classifies 8-direction sector purely geometrically from ego Cartesian (X=fwd, Y=left).
 */
export declare function classifySectorFromCartesian(xForwardM: number, yLeftM: number): DirectionSector;
export declare function predictEgoTrajectory(input: Pick<CollisionPredictionInput, 'egoSpeedMs' | 'egoAccelerationMs2' | 'egoHeadingDeg' | 'egoEnuM' | 'roadCurvatureRadPerM' | 'gnssAccuracyM'>, thresholds?: CollisionThresholds): TrajectoryPoint[];
export declare function predictRelativeTrajectory(obj: DetectedObject, input: Pick<CollisionPredictionInput, 'egoSpeedMs' | 'egoAccelerationMs2' | 'egoHeadingDeg' | 'egoEnuM' | 'roadCurvatureRadPerM'>, thresholds?: CollisionThresholds): TrajectoryPoint[];
export declare function assessObjectCollisionRisk(obj: DetectedObject, input: CollisionPredictionInput, thresholds?: CollisionThresholds, egoTrajectory?: TrajectoryPoint[]): {
    assessment: ObjectRiskAssessment;
    trajectory: TrajectoryPoint[];
};
export declare function runCollisionPrediction(input: CollisionPredictionInput, thresholds?: CollisionThresholds): {
    frame: CollisionAssessmentFrame;
    enrichedObjects: DetectedObject[];
    egoTrajectory: TrajectoryPoint[];
    objectTrajectories: Map<string, TrajectoryPoint[]>;
};
//# sourceMappingURL=collisionEngine.d.ts.map