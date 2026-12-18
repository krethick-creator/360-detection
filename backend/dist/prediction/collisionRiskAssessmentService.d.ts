import { type CollisionAssessmentFrame, type CollisionRiskUpdate, type CollisionThresholds, type CollisionTrajectoryUpdate, type DetectedObject, type TrajectoryPoint } from '@roadguard/shared';
import { type CollisionPredictionInput } from './collisionEngine.js';
export interface CollisionServiceOptions {
    /** Hold elevated risk briefly to prevent rapid classification flicker across noisy frames */
    hysteresisHoldMs?: number;
    /** Number of consecutive calmer readings required to downgrade an elevated risk */
    downgradeFramesRequired?: number;
}
/**
 * Stateful Phase 4 Collision Risk Assessment Service
 * --------------------------------------------------
 * Wraps the pure mathematical prediction engine with:
 * - Out-of-order / duplicate sequence filtering
 * - Per-object & overall risk hysteresis to eliminate flicker at threshold boundaries
 * - Standardized Phase 4 outputs (predictions, risk summary, trajectory summary)
 */
export declare class CollisionRiskAssessmentService {
    private readonly holdMs;
    private readonly downgradeFramesRequired;
    private readonly hysteresisMap;
    private lastSequenceId;
    private lastTimestamp;
    constructor(options?: CollisionServiceOptions);
    reset(): void;
    evaluate(input: CollisionPredictionInput, thresholds?: CollisionThresholds): {
        accepted: boolean;
        frame: CollisionAssessmentFrame;
        enrichedObjects: DetectedObject[];
        egoTrajectory: TrajectoryPoint[];
        objectTrajectories: Map<string, TrajectoryPoint[]>;
        riskUpdate: CollisionRiskUpdate;
        trajectoryUpdate: CollisionTrajectoryUpdate;
    };
}
//# sourceMappingURL=collisionRiskAssessmentService.d.ts.map