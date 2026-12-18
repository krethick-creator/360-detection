import { DEFAULT_COLLISION_THRESHOLDS, } from '@roadguard/shared';
import { maxRisk, RISK_ORDER, runCollisionPrediction, } from './collisionEngine.js';
/**
 * Stateful Phase 4 Collision Risk Assessment Service
 * --------------------------------------------------
 * Wraps the pure mathematical prediction engine with:
 * - Out-of-order / duplicate sequence filtering
 * - Per-object & overall risk hysteresis to eliminate flicker at threshold boundaries
 * - Standardized Phase 4 outputs (predictions, risk summary, trajectory summary)
 */
export class CollisionRiskAssessmentService {
    holdMs;
    downgradeFramesRequired;
    hysteresisMap = new Map();
    lastSequenceId = -1;
    lastTimestamp = 0;
    constructor(options = {}) {
        this.holdMs = options.hysteresisHoldMs ?? 900;
        this.downgradeFramesRequired = options.downgradeFramesRequired ?? 3;
    }
    reset() {
        this.hysteresisMap.clear();
        this.lastSequenceId = -1;
        this.lastTimestamp = 0;
    }
    evaluate(input, thresholds = input.thresholds ?? DEFAULT_COLLISION_THRESHOLDS) {
        const outOfOrder = input.sequenceId < this.lastSequenceId &&
            input.timestamp <= this.lastTimestamp;
        this.lastSequenceId = Math.max(this.lastSequenceId, input.sequenceId);
        this.lastTimestamp = Math.max(this.lastTimestamp, input.timestamp);
        const { frame, enrichedObjects, egoTrajectory, objectTrajectories } = runCollisionPrediction(input, thresholds);
        let hysteresisActive = false;
        // Never hold stale / unknown frames with prior active risk (fail-safe UNKNOWN)
        if (!frame.dataFreshnessOk || frame.overallRisk === 'UNKNOWN') {
            this.hysteresisMap.clear();
        }
        else {
            const now = input.timestamp;
            const activeIds = new Set();
            const sectorRisks = {
                FRONT: 'LOW',
                FRONT_RIGHT: 'LOW',
                RIGHT: 'LOW',
                REAR_RIGHT: 'LOW',
                REAR: 'LOW',
                REAR_LEFT: 'LOW',
                LEFT: 'LOW',
                FRONT_LEFT: 'LOW',
            };
            for (const risk of frame.objectRisks) {
                activeIds.add(risk.trackingId);
                const rawRisk = risk.riskLevel;
                if (rawRisk === 'UNKNOWN')
                    continue;
                const prev = this.hysteresisMap.get(risk.trackingId);
                let stabilizedRisk = rawRisk;
                if (!prev) {
                    if (RISK_ORDER[rawRisk] >= RISK_ORDER.MODERATE) {
                        this.hysteresisMap.set(risk.trackingId, {
                            heldRisk: rawRisk,
                            lastElevatedAtMs: now,
                            consecutiveLowerCount: 0,
                        });
                    }
                }
                else if (RISK_ORDER[rawRisk] >= RISK_ORDER[prev.heldRisk]) {
                    prev.heldRisk = rawRisk;
                    prev.lastElevatedAtMs = now;
                    prev.consecutiveLowerCount = 0;
                }
                else {
                    // Raw risk dropped below held level: apply temporal + count hysteresis
                    prev.consecutiveLowerCount += 1;
                    const withinHoldWindow = now - prev.lastElevatedAtMs < this.holdMs;
                    const belowRequiredFrames = prev.consecutiveLowerCount < this.downgradeFramesRequired;
                    if (withinHoldWindow && belowRequiredFrames) {
                        stabilizedRisk = prev.heldRisk;
                        hysteresisActive = true;
                        risk.reasons.push(`Hysteresis holding ${prev.heldRisk} (${prev.consecutiveLowerCount}/${this.downgradeFramesRequired} calmer frames).`);
                    }
                    else {
                        if (RISK_ORDER[rawRisk] >= RISK_ORDER.MODERATE) {
                            prev.heldRisk = rawRisk;
                            prev.lastElevatedAtMs = now;
                            prev.consecutiveLowerCount = 0;
                        }
                        else {
                            this.hysteresisMap.delete(risk.trackingId);
                        }
                    }
                }
                risk.riskLevel = stabilizedRisk;
                sectorRisks[risk.sector] = maxRisk(sectorRisks[risk.sector], stabilizedRisk);
            }
            // Clean expired tracking IDs
            for (const trackedKey of this.hysteresisMap.keys()) {
                if (!activeIds.has(trackedKey)) {
                    this.hysteresisMap.delete(trackedKey);
                }
            }
            // Sync prediction outputs and frame summary with stabilized risks
            let overallStabilized = 'LOW';
            for (const risk of frame.objectRisks) {
                overallStabilized = maxRisk(overallStabilized, risk.riskLevel);
            }
            if (frame.blindTurn.riskLevel !== 'UNKNOWN') {
                overallStabilized = maxRisk(overallStabilized, frame.blindTurn.riskLevel);
            }
            frame.overallRisk = overallStabilized;
            frame.sectorRisks = sectorRisks;
            const byTracking = new Map(frame.objectRisks.map((o) => [o.trackingId, o]));
            frame.predictions = frame.predictions.map((p) => {
                const synced = byTracking.get(p.trackingId);
                return synced
                    ? {
                        ...p,
                        riskClassification: synced.riskLevel,
                        explanation: synced.reasons.join(' '),
                    }
                    : p;
            });
            for (const obj of enrichedObjects) {
                const synced = byTracking.get(obj.trackingId);
                if (synced) {
                    obj.riskLevel = synced.riskLevel;
                }
            }
        }
        const primaryAssessment = frame.primaryThreatId
            ? frame.objectRisks.find((o) => o.trackingId === frame.primaryThreatId) ?? null
            : null;
        const riskUpdate = {
            timestamp: frame.timestamp,
            sequenceId: frame.sequenceId,
            overallRisk: frame.overallRisk,
            primaryThreatId: frame.primaryThreatId,
            primaryThreatDirection: primaryAssessment?.sector ?? null,
            highestTtcSec: frame.highestTtcSec,
            minimumCpaM: frame.minimumCpaM,
            sectorRisks: frame.sectorRisks,
            hysteresisActive,
            dataFreshnessOk: frame.dataFreshnessOk,
            sensorConfidence: frame.sensorConfidence,
        };
        const trajectoryUpdate = {
            timestamp: frame.timestamp,
            sequenceId: frame.sequenceId,
            egoTrajectory,
            objects: frame.objectRisks.map((o) => ({
                trackingId: o.trackingId,
                predictedTrajectory: objectTrajectories.get(o.trackingId) ?? [],
                intersectionStatus: o.intersectionStatus,
                cpaPoint: o.cpaPoint,
                conflictPoint: o.intersectionPoint,
                conflictTimeSec: o.conflictTimeSec,
                tcpaSec: o.tcpaSec,
                cpaDistanceM: o.cpaDistanceM,
                riskLevel: o.riskLevel,
            })),
        };
        return {
            accepted: !outOfOrder,
            frame,
            enrichedObjects,
            egoTrajectory,
            objectTrajectories,
            riskUpdate,
            trajectoryUpdate,
        };
    }
}
//# sourceMappingURL=collisionRiskAssessmentService.js.map