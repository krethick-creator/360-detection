import { type BlindTurnAssessment, type GnssPosition, type V2VBeacon, type V2VConflictAnalysis } from '@roadguard/shared';
export interface BlindTurnInput {
    gnss: GnssPosition;
    egoSpeedMs: number;
    overrideCurvatureRadPerM?: number;
    v2vAvailable: boolean;
    v2vPeers: V2VBeacon[];
    egoLaneOffsetM?: number;
}
export declare function analyzeV2VPeers(egoEnu: {
    eastM: number;
    northM: number;
}, egoSpeedMs: number, egoHeadingDeg: number, egoLaneOffsetM: number, inCurveZone: boolean, peers: V2VBeacon[]): V2VConflictAnalysis[];
export declare function evaluateBlindTurnRisk(input: BlindTurnInput): {
    assessment: BlindTurnAssessment;
    v2vConflicts: V2VConflictAnalysis[];
};
//# sourceMappingURL=blindTurnEngine.d.ts.map