import type { AlertStateSnapshot, CollisionAssessmentFrame, RiderAlert } from '@roadguard/shared';
/**
 * Prioritizes alerts, suppresses duplicates, and applies hysteresis so warnings
 * do not flicker rapidly around threshold boundaries.
 */
export declare class AlertEngine {
    private states;
    private readonly holdDurationMs;
    private readonly duplicateCooldownMs;
    evaluate(params: {
        timestamp: number;
        sequenceId: number;
        collision: CollisionAssessmentFrame;
        cameraAvailable: boolean;
        gnssAvailable: boolean;
        v2vAvailable: boolean;
    }): {
        snapshot: AlertStateSnapshot;
        newlyTriggered: RiderAlert[];
    };
    reset(): void;
}
//# sourceMappingURL=alertEngine.d.ts.map