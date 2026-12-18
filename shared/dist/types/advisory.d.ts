import type { RiskLevel } from './perception.js';
export type RoadGeometryType = 'STRAIGHT' | 'CURVED' | 'SHARP_CURVE' | 'HAIRPIN' | 'INTERSECTION' | 'UNKNOWN';
export type TrafficDensityLevel = 'LIGHT' | 'MODERATE' | 'HEAVY' | 'CONGESTED' | 'UNKNOWN';
export type SpeedAdvisoryStatus = 'VALID' | 'UNKNOWN' | 'UNAVAILABLE';
export interface RoadSegmentSummary {
    segmentIndex: number;
    distanceAheadM: number;
    geometryType: RoadGeometryType;
    curvatureRadPerM: number;
    curveName: string | null;
    legalSpeedLimitKmh: number | null;
    isIntersection: boolean;
}
export interface RoadIntelligenceSnapshot {
    timestamp: number;
    sequenceId: number;
    roadInfoAvailable: boolean;
    source: 'offline_osm_corridor' | 'osm_live_adapter' | 'unavailable';
    mapMatched: boolean;
    currentSegment: RoadSegmentSummary | null;
    upcomingSegments: RoadSegmentSummary[];
    legalSpeedLimitKmh: number | null;
    legalLimitSource: string;
    geometryType: RoadGeometryType;
    curvatureRadPerM: number;
    distanceToNextCurveM: number | null;
    distanceToNextIntersectionM: number | null;
    visibilityVerified: false;
    confidence: number;
    dataFreshnessOk: boolean;
}
export interface TrafficIntelligenceSnapshot {
    timestamp: number;
    sequenceId: number;
    trafficInfoAvailable: boolean;
    source: 'simulation_perception' | 'camera_fusion' | 'external_api' | 'unavailable';
    isSimulatedData: boolean;
    densityLevel: TrafficDensityLevel;
    densityScore: number;
    nearbyVehicleCount: number;
    averageNearbySpeedKmh: number | null;
    congestionIndex: number;
    dominantApproachDirection: string | null;
    conflictDetected: boolean;
    dataAgeMs: number;
    dataFreshnessOk: boolean;
    confidence: number;
    notes: string[];
}
export interface RoadConditionAssessmentSnapshot {
    timestamp: number;
    sequenceId: number;
    roadCurvatureRadPerM: number;
    approachSpeedKmh: number | null;
    trafficDensity: TrafficDensityLevel;
    nearestVehicleDistanceM: number | null;
    collisionRisk: RiskLevel;
    gnssAccuracyM: number | null;
    gpsAccuracySufficient: boolean;
    sensorReliability: number;
    overallConditionLabel: 'OPTIMAL' | 'CAUTION' | 'DEMANDING' | 'DEGRADED' | 'UNKNOWN';
    factors: string[];
}
export interface SpeedAdvisoryThresholds {
    /** EXPERIMENTAL PROTOTYPE THRESHOLDS - NOT VALIDATED SAFE SPEEDS */
    conservativeLateralAccelMs2: number;
    intersectionSpeedCapKmh: number;
    intersectionLookaheadM: number;
    curveLookaheadM: number;
    moderateTrafficFactor: number;
    heavyTrafficFactor: number;
    congestedTrafficFactor: number;
    maxAcceptableGnssAccuracyM: number;
    staleDataThresholdMs: number;
    minConfidenceThreshold: number;
}
export interface SpeedAdvisoryConstraints {
    legalLimitCapKmh: number | null;
    roadGeometryCapKmh: number | null;
    curveApproachCapKmh: number | null;
    intersectionCapKmh: number | null;
    trafficCapKmh: number | null;
    collisionRiskCapKmh: number | null;
    limitingFactor: 'LEGAL_LIMIT' | 'CURVE_GEOMETRY' | 'INTERSECTION' | 'TRAFFIC_DENSITY' | 'COLLISION_RISK' | 'INSUFFICIENT_DATA';
}
export type IsaWarningCode = 'REDUCE_SPEED_SHARP_CURVE' | 'SPEED_ABOVE_ROAD_ADVISORY' | 'TRAFFIC_DENSITY_INCREASING' | 'INTERSECTION_APPROACHING' | 'COLLISION_RISK_DETECTED' | 'SPEED_ADVISORY_UNAVAILABLE' | 'GPS_ACCURACY_INSUFFICIENT';
export interface IsaWarning {
    id: string;
    code: IsaWarningCode;
    title: string;
    message: string;
    severity: 'INFO' | 'CAUTION' | 'ELEVATED' | 'CRITICAL' | 'UNAVAILABLE';
    timestamp: number;
}
export interface SpeedActualUpdate {
    timestamp: number;
    sequenceId: number;
    actualSpeedKmh: number | null;
    source: 'simulation' | 'gps_gnss' | 'hardware' | 'unavailable';
    confidence: number;
    dataFreshnessOk: boolean;
}
export interface SpeedLimitUpdate {
    timestamp: number;
    sequenceId: number;
    legalSpeedLimitKmh: number | null;
    available: boolean;
    source: string;
    confidence: number;
    dataFreshnessOk: boolean;
}
export interface SpeedAdvisorySnapshot {
    timestamp: number;
    sequenceId: number;
    actualSpeedKmh: number | null;
    legalSpeedLimitKmh: number | null;
    recommendedSpeedKmh: number | null;
    speedDeltaKmh: number | null;
    status: SpeedAdvisoryStatus;
    confidence: number;
    dataFreshnessOk: boolean;
    source: string;
    primaryReason: string;
    reasons: string[];
    constraints: SpeedAdvisoryConstraints;
    thresholds: SpeedAdvisoryThresholds;
    warnings: IsaWarning[];
    disclaimer: string;
}
//# sourceMappingURL=advisory.d.ts.map