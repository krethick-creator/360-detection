import { type CollisionAssessmentFrame, type RoadConditionAssessmentSnapshot, type RoadIntelligenceSnapshot, type SpeedAdvisorySnapshot, type SpeedAdvisoryThresholds, type TelemetryFrame, type TrafficIntelligenceSnapshot } from '@roadguard/shared';
export interface SpeedAdvisoryInput {
    timestamp: number;
    sequenceId: number;
    telemetry: TelemetryFrame;
    road: RoadIntelligenceSnapshot;
    traffic: TrafficIntelligenceSnapshot;
    condition: RoadConditionAssessmentSnapshot;
    collision: CollisionAssessmentFrame;
    thresholds?: Partial<SpeedAdvisoryThresholds>;
}
/**
 * Pure mathematical Intelligent Speed Advisory (ISA) engine in TypeScript.
 * Evaluates separate constraints for legal limit, road geometry/curves,
 * intersections, traffic density, collision risk, and sensor reliability.
 *
 * - Never exceeds a reliably established legal speed limit.
 * - Returns UNKNOWN (recommendedSpeedKmh = null) when reliable data is insufficient.
 */
export declare function calculateSpeedAdvisory(input: SpeedAdvisoryInput): SpeedAdvisorySnapshot;
//# sourceMappingURL=speedAdvisoryEngine.d.ts.map