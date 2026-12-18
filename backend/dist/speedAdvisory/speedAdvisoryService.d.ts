import type { CollisionAssessmentFrame, GnssPosition, RoadConditionAssessmentSnapshot, RoadIntelligenceSnapshot, SpeedActualUpdate, SpeedAdvisorySnapshot, SpeedLimitUpdate, TelemetryFrame, TrafficIntelligenceSnapshot } from '@roadguard/shared';
import { evaluateTrafficIntelligence } from '../trafficIntelligence/trafficIntelligenceService.js';
/**
 * Orchestrates Road Intelligence, Traffic Intelligence, Road Condition Assessment,
 * Speed Advisory Calculation, and hysteresis-stabilized ISA warnings.
 */
export declare class SpeedAdvisoryService {
    private warningStates;
    private readonly holdMs;
    evaluate(params: {
        timestamp: number;
        sequenceId: number;
        telemetry: TelemetryFrame;
        gnss: GnssPosition;
        collision: CollisionAssessmentFrame;
        cameraAvailable: boolean;
        cameraSource: 'simulation' | 'python_ai' | 'unavailable';
        objects: Parameters<typeof evaluateTrafficIntelligence>[0]['objects'];
        v2vPeers: Parameters<typeof evaluateTrafficIntelligence>[0]['v2vPeers'];
        roadInfoAvailable: boolean;
        overrideCurvatureRadPerM?: number;
        sensorAccuracyLevel: number;
        dataAgeMs: number;
        overspeedToleranceKmh: number;
    }): {
        road: RoadIntelligenceSnapshot;
        traffic: TrafficIntelligenceSnapshot;
        condition: RoadConditionAssessmentSnapshot;
        advisory: SpeedAdvisorySnapshot;
        speedActual: SpeedActualUpdate;
        speedLimit: SpeedLimitUpdate;
    };
    private stabilizeWarnings;
    reset(): void;
}
//# sourceMappingURL=speedAdvisoryService.d.ts.map