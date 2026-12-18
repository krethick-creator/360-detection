import type { DirectionSector, EgoPosition2D, RiskLevel, TrajectoryPoint } from './perception.js';
export interface CollisionThresholds {
    /** EXPERIMENTAL PROTOTYPE THRESHOLDS - NOT CERTIFIED AUTOMOTIVE STANDARDS */
    predictionHorizonSec: number;
    trajectoryStepSec: number;
    cpaDangerRadiusM: number;
    cpaCautionRadiusM: number;
    criticalTtcSec: number;
    highTtcSec: number;
    moderateTtcSec: number;
    staleDataThresholdMs: number;
    minConfidenceThreshold: number;
    safeFollowingTimeGapSec: number;
    /** Extra margin added for position uncertainty */
    uncertaintyMultiplier: number;
}
/**
 * Phase 4 documented local Cartesian frame:
 *  - X axis: Forward direction of the motorcycle (m)
 *  - Y axis: Left direction of the motorcycle (m, = -rightM)
 *  - Z axis: Vertical Up direction (m)
 */
export interface CollisionCartesianVector {
    xM: number;
    yM: number;
    zM: number;
}
export type TrajectoryConflictStatus = 'NONE' | 'PARALLEL_MOVEMENT' | 'SAFE_PASSING' | 'SPATIAL_PATH_INTERSECTION' | 'TIME_ALIGNED_CONFLICT' | 'PROXIMITY_CONFLICT';
export interface ObjectRiskAssessment {
    objectId: string;
    trackingId: string;
    objectType: string;
    sector: DirectionSector;
    distanceM: number;
    closingSpeedMs: number;
    relativeSpeedMs: number;
    relativeHeadingDeg: number;
    relativeAccelerationMs2: number;
    cartesianRelativePosition: CollisionCartesianVector;
    cartesianRelativeVelocity: CollisionCartesianVector;
    ttcSec: number | null;
    cpaDistanceM: number;
    tcpaSec: number | null;
    cpaPoint: EgoPosition2D | null;
    pathIntersection: boolean;
    intersectionStatus: TrajectoryConflictStatus;
    intersectionPoint: EgoPosition2D | null;
    conflictTimeSec: number | null;
    safetyEnvelopeBreached: boolean;
    riskLevel: RiskLevel;
    confidenceScore: number;
    reasons: string[];
}
export interface BlindTurnAssessment {
    curveDetected: boolean;
    curveId: string | null;
    curveName: string | null;
    distanceToCurveM: number | null;
    roadCurvatureRadPerM: number;
    curveDirection: 'LEFT' | 'RIGHT' | 'STRAIGHT';
    curveSeverity: 'NONE' | 'GENTLE' | 'MODERATE' | 'SHARP' | 'HAIRPIN';
    recommendedSafeSpeedKmh: number | null;
    currentApproachSpeedKmh: number | null;
    visibilityStatus: 'UNCERTAIN_NO_VISIBILITY_DATA' | 'V2V_CLEAR_NO_CONFLICT' | 'V2V_CONFLICT_DETECTED' | 'V2V_SEPARATE_LANE_PASS';
    v2vConflictDetected: boolean;
    v2vPeerId: string | null;
    v2vConflictTimeSec: number | null;
    riskLevel: RiskLevel;
    advisoryMessage: string;
}
export interface CollisionPredictionOutput {
    predictionId: string;
    timestamp: number;
    sequenceId: number;
    motorcycleId: string;
    trackingId: string;
    objectClassification: string;
    threatDirection: DirectionSector;
    relativeDistanceM: number;
    relativeVelocity: {
        xForwardMs: number;
        yLeftMs: number;
        speedMs: number;
    };
    closingSpeedMs: number;
    ttcSec: number | null;
    tcpaSec: number | null;
    cpaDistanceM: number;
    predictedTrajectory: TrajectoryPoint[];
    trajectoryIntersectionStatus: TrajectoryConflictStatus;
    conflictPoint: EgoPosition2D | null;
    conflictTimeSec: number | null;
    riskClassification: RiskLevel;
    confidence: number;
    sensorSource: string;
    dataFreshnessOk: boolean;
    explanation: string;
}
export interface CollisionRiskUpdate {
    timestamp: number;
    sequenceId: number;
    overallRisk: RiskLevel;
    primaryThreatId: string | null;
    primaryThreatDirection: DirectionSector | null;
    highestTtcSec: number | null;
    minimumCpaM: number | null;
    sectorRisks: Record<DirectionSector, RiskLevel>;
    hysteresisActive: boolean;
    dataFreshnessOk: boolean;
    sensorConfidence: number;
}
export interface CollisionTrajectoryUpdate {
    timestamp: number;
    sequenceId: number;
    egoTrajectory: TrajectoryPoint[];
    objects: Array<{
        trackingId: string;
        predictedTrajectory: TrajectoryPoint[];
        intersectionStatus: TrajectoryConflictStatus;
        cpaPoint: EgoPosition2D | null;
        conflictPoint: EgoPosition2D | null;
        conflictTimeSec: number | null;
        tcpaSec: number | null;
        cpaDistanceM: number;
        riskLevel: RiskLevel;
    }>;
}
export interface CollisionAssessmentFrame {
    timestamp: number;
    sequenceId: number;
    overallRisk: RiskLevel;
    primaryThreatId: string | null;
    highestTtcSec: number | null;
    minimumCpaM: number | null;
    sensorConfidence: number;
    dataFreshnessOk: boolean;
    staleReason: string | null;
    sectorRisks: Record<DirectionSector, RiskLevel>;
    objectRisks: ObjectRiskAssessment[];
    predictions: CollisionPredictionOutput[];
    blindTurn: BlindTurnAssessment;
    thresholds: CollisionThresholds;
}
export type AlertSeverity = 'INFO' | 'CAUTION' | 'ELEVATED' | 'CRITICAL' | 'UNAVAILABLE';
export interface RiderAlert {
    id: string;
    code: string;
    title: string;
    message: string;
    severity: AlertSeverity;
    direction: DirectionSector | 'SYSTEM';
    ttcSec: number | null;
    distanceM: number | null;
    hapticChannel: 'LEFT' | 'RIGHT' | 'BOTH' | 'NONE';
    audioCue: boolean;
    priority: number;
    timestamp: number;
    source: 'collision_engine' | 'blind_turn' | 'v2v' | 'sensor_monitor';
}
export interface AlertStateSnapshot {
    timestamp: number;
    sequenceId: number;
    activeAlerts: RiderAlert[];
    primaryAlert: RiderAlert | null;
    suppressedCount: number;
}
//# sourceMappingURL=collision.d.ts.map