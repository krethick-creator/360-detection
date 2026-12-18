import { type CollisionAssessmentFrame, type GnssPosition, type RoadConditionAssessmentSnapshot, type RoadIntelligenceSnapshot, type TelemetryFrame, type TrafficIntelligenceSnapshot } from '@roadguard/shared';
export interface RoadConditionInput {
    timestamp: number;
    sequenceId: number;
    telemetry: TelemetryFrame;
    gnss: GnssPosition;
    road: RoadIntelligenceSnapshot;
    traffic: TrafficIntelligenceSnapshot;
    collision: CollisionAssessmentFrame;
    sensorAccuracyLevel: number;
}
/**
 * Evaluates road curvature, approach speed, traffic conditions, vehicle proximity,
 * collision conflicts, sensor uncertainty, and GNSS accuracy.
 */
export declare function assessRoadConditions(input: RoadConditionInput): RoadConditionAssessmentSnapshot;
//# sourceMappingURL=roadConditionAssessmentService.d.ts.map