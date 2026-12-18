import { type DetectedObject, type TrafficIntelligenceSnapshot, type V2VBeacon } from '@roadguard/shared';
export interface TrafficIntelligenceInput {
    timestamp: number;
    sequenceId: number;
    cameraAvailable: boolean;
    cameraSource: 'simulation' | 'python_ai' | 'unavailable';
    objects: DetectedObject[];
    v2vPeers: V2VBeacon[];
    dataAgeMs: number;
    staleThresholdMs?: number;
}
/**
 * Estimates traffic density, congestion, nearby vehicle speed, and potential conflicts
 * from camera/simulated perception and optional V2V peers.
 * Never claims real-time external traffic detection when running on simulated data.
 */
export declare function evaluateTrafficIntelligence(input: TrafficIntelligenceInput): TrafficIntelligenceSnapshot;
//# sourceMappingURL=trafficIntelligenceService.d.ts.map