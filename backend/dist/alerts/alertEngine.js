import crypto from 'node:crypto';
const SEVERITY_PRIORITY = {
    CRITICAL: 100,
    ELEVATED: 75,
    CAUTION: 50,
    UNAVAILABLE: 40,
    INFO: 10,
};
function riskToSeverity(risk) {
    switch (risk) {
        case 'CRITICAL':
            return 'CRITICAL';
        case 'HIGH':
            return 'ELEVATED';
        case 'MODERATE':
            return 'CAUTION';
        case 'UNKNOWN':
            return 'UNAVAILABLE';
        default:
            return 'INFO';
    }
}
function hapticForDirection(dir) {
    if (dir === 'LEFT' || dir === 'FRONT_LEFT' || dir === 'REAR_LEFT')
        return 'LEFT';
    if (dir === 'RIGHT' || dir === 'FRONT_RIGHT' || dir === 'REAR_RIGHT')
        return 'RIGHT';
    if (dir === 'FRONT' || dir === 'REAR')
        return 'BOTH';
    return 'NONE';
}
function buildDirectionalMessage(riskObj) {
    if (riskObj.objectType === 'PEDESTRIAN' && (riskObj.sector === 'FRONT' || riskObj.sector === 'FRONT_LEFT' || riskObj.sector === 'FRONT_RIGHT')) {
        return {
            code: 'PEDESTRIAN_CROSSING',
            title: 'PEDESTRIAN CROSSING',
            message: `Pedestrian ${riskObj.distanceM.toFixed(1)}m ahead${riskObj.ttcSec !== null ? ` • TTC ${riskObj.ttcSec.toFixed(1)}s` : ''}`,
        };
    }
    switch (riskObj.sector) {
        case 'FRONT':
            if (riskObj.reasons.some((r) => r.includes('following gap'))) {
                return {
                    code: 'UNSAFE_FOLLOWING_DISTANCE',
                    title: 'UNSAFE FOLLOWING DISTANCE',
                    message: `${riskObj.objectType} ${riskObj.distanceM.toFixed(1)}m ahead — increase gap`,
                };
            }
            return {
                code: 'FRONT_COLLISION_RISK',
                title: 'FRONT COLLISION RISK',
                message: `${riskObj.objectType} ${riskObj.distanceM.toFixed(1)}m ahead${riskObj.ttcSec !== null ? ` • TTC ${riskObj.ttcSec.toFixed(1)}s` : ''}`,
            };
        case 'REAR':
            return {
                code: 'REAR_COLLISION_RISK',
                title: 'REAR COLLISION RISK',
                message: `Fast approach from rear (${riskObj.distanceM.toFixed(1)}m)${riskObj.ttcSec !== null ? ` • TTC ${riskObj.ttcSec.toFixed(1)}s` : ''}`,
            };
        case 'LEFT':
        case 'FRONT_LEFT':
            return {
                code: 'VEHICLE_APPROACHING_LEFT',
                title: 'VEHICLE APPROACHING FROM LEFT',
                message: `${riskObj.objectType} closing from left (${riskObj.distanceM.toFixed(1)}m)`,
            };
        case 'RIGHT':
        case 'FRONT_RIGHT':
            return {
                code: 'VEHICLE_APPROACHING_RIGHT',
                title: 'VEHICLE APPROACHING FROM RIGHT',
                message: `${riskObj.objectType} closing from right (${riskObj.distanceM.toFixed(1)}m)`,
            };
        case 'REAR_LEFT':
        case 'REAR_RIGHT':
            if (riskObj.reasons.some((r) => r.toLowerCase().includes('blind spot'))) {
                return {
                    code: 'VEHICLE_IN_BLIND_SPOT',
                    title: 'VEHICLE IN BLIND SPOT',
                    message: `${riskObj.objectType} in ${riskObj.sector === 'REAR_LEFT' ? 'left' : 'right'} blind spot (${riskObj.distanceM.toFixed(1)}m)`,
                };
            }
            return {
                code: riskObj.sector === 'REAR_LEFT'
                    ? 'VEHICLE_APPROACHING_LEFT'
                    : 'VEHICLE_APPROACHING_RIGHT',
                title: riskObj.sector === 'REAR_LEFT'
                    ? 'VEHICLE APPROACHING FROM LEFT'
                    : 'VEHICLE APPROACHING FROM RIGHT',
                message: `${riskObj.objectType} closing from ${riskObj.sector.toLowerCase().replace('_', '-')} (${riskObj.distanceM.toFixed(1)}m)`,
            };
    }
}
/**
 * Prioritizes alerts, suppresses duplicates, and applies hysteresis so warnings
 * do not flicker rapidly around threshold boundaries.
 */
export class AlertEngine {
    states = new Map();
    holdDurationMs = 900;
    duplicateCooldownMs = 1800;
    evaluate(params) {
        const candidates = [];
        const { timestamp, sequenceId, collision } = params;
        // 1. Sensor unavailability warnings
        if (!params.cameraAvailable) {
            candidates.push({
                id: 'sys-camera-lost',
                code: 'CAMERA_SIGNAL_LOST',
                title: 'CAMERA SIGNAL LOST',
                message: '360° camera perception feed unavailable — surround risk unknown.',
                severity: 'UNAVAILABLE',
                direction: 'SYSTEM',
                ttcSec: null,
                distanceM: null,
                hapticChannel: 'NONE',
                audioCue: false,
                priority: SEVERITY_PRIORITY.UNAVAILABLE + 5,
                timestamp,
                source: 'sensor_monitor',
            });
        }
        if (!params.gnssAvailable) {
            candidates.push({
                id: 'sys-gnss-lost',
                code: 'GNSS_SIGNAL_LOST',
                title: 'GNSS SIGNAL LOST',
                message: 'Positioning signal unavailable — curve & map intelligence degraded.',
                severity: 'UNAVAILABLE',
                direction: 'SYSTEM',
                ttcSec: null,
                distanceM: null,
                hapticChannel: 'NONE',
                audioCue: false,
                priority: SEVERITY_PRIORITY.UNAVAILABLE + 3,
                timestamp,
                source: 'sensor_monitor',
            });
        }
        if (!params.v2vAvailable) {
            candidates.push({
                id: 'sys-v2v-lost',
                code: 'V2V_CONNECTION_LOST',
                title: 'V2V CONNECTION LOST',
                message: 'Cooperative V2V link offline — hidden vehicles cannot be detected via V2V.',
                severity: 'CAUTION',
                direction: 'SYSTEM',
                ttcSec: null,
                distanceM: null,
                hapticChannel: 'NONE',
                audioCue: false,
                priority: SEVERITY_PRIORITY.CAUTION - 5,
                timestamp,
                source: 'v2v',
            });
        }
        // 2. Object collision threats
        for (const riskObj of collision.objectRisks) {
            if (riskObj.riskLevel === 'LOW' || riskObj.riskLevel === 'UNKNOWN')
                continue;
            const severity = riskToSeverity(riskObj.riskLevel);
            const { code, title, message } = buildDirectionalMessage(riskObj);
            const ttcBonus = riskObj.ttcSec !== null ? Math.max(0, 15 - riskObj.ttcSec * 3) : 0;
            candidates.push({
                id: `${code}-${riskObj.sector}`,
                code,
                title,
                message,
                severity,
                direction: riskObj.sector,
                ttcSec: riskObj.ttcSec,
                distanceM: riskObj.distanceM,
                hapticChannel: hapticForDirection(riskObj.sector),
                audioCue: severity === 'CRITICAL' || severity === 'ELEVATED',
                priority: SEVERITY_PRIORITY[severity] + ttcBonus,
                timestamp,
                source: 'collision_engine',
            });
        }
        // 3. Blind turn & V2V conflict warnings
        if (collision.blindTurn.v2vConflictDetected) {
            candidates.push({
                id: 'v2v-blind-conflict',
                code: 'POTENTIAL_ONCOMING_VEHICLE_CONFLICT',
                title: 'POTENTIAL ONCOMING VEHICLE CONFLICT',
                message: collision.blindTurn.advisoryMessage,
                severity: riskToSeverity(collision.blindTurn.riskLevel),
                direction: 'FRONT',
                ttcSec: collision.blindTurn.v2vConflictTimeSec,
                distanceM: collision.blindTurn.distanceToCurveM,
                hapticChannel: 'BOTH',
                audioCue: true,
                priority: SEVERITY_PRIORITY[riskToSeverity(collision.blindTurn.riskLevel)] + 12,
                timestamp,
                source: 'v2v',
            });
        }
        else if (collision.blindTurn.curveDetected &&
            (collision.blindTurn.riskLevel === 'HIGH' ||
                collision.blindTurn.riskLevel === 'CRITICAL' ||
                (collision.blindTurn.riskLevel === 'MODERATE' &&
                    (collision.blindTurn.curveSeverity === 'SHARP' ||
                        collision.blindTurn.curveSeverity === 'HAIRPIN')))) {
            const curveSeverity = riskToSeverity(collision.blindTurn.riskLevel);
            candidates.push({
                id: `sharp-curve-${collision.blindTurn.curveId ?? 'ahead'}`,
                code: 'SHARP_CURVE_AHEAD',
                title: 'SHARP CURVE AHEAD',
                message: collision.blindTurn.advisoryMessage,
                severity: curveSeverity,
                direction: 'FRONT',
                ttcSec: null,
                distanceM: collision.blindTurn.distanceToCurveM,
                hapticChannel: curveSeverity === 'ELEVATED' || curveSeverity === 'CRITICAL' ? 'BOTH' : 'NONE',
                audioCue: collision.blindTurn.riskLevel === 'HIGH',
                priority: SEVERITY_PRIORITY[curveSeverity] + 2,
                timestamp,
                source: 'blind_turn',
            });
        }
        // Deduplicate by alert code + direction, keeping highest priority
        const dedupedMap = new Map();
        let suppressedCount = 0;
        for (const alert of candidates) {
            const key = `${alert.code}:${alert.direction}`;
            const existing = dedupedMap.get(key);
            if (!existing) {
                dedupedMap.set(key, alert);
            }
            else {
                suppressedCount += 1;
                if (alert.priority > existing.priority) {
                    dedupedMap.set(key, alert);
                }
            }
        }
        // Apply hysteresis & track newly triggered alerts for SQLite logging
        const newlyTriggered = [];
        const activeAlerts = [];
        for (const [key, alert] of dedupedMap.entries()) {
            const prev = this.states.get(key);
            if (!prev || !prev.active) {
                const shouldLog = !prev || timestamp - prev.lastTriggeredAt >= this.duplicateCooldownMs;
                if (shouldLog) {
                    newlyTriggered.push({ ...alert, id: crypto.randomUUID() });
                }
                this.states.set(key, {
                    lastTriggeredAt: timestamp,
                    lastClearedAt: 0,
                    active: true,
                    severity: alert.severity,
                });
            }
            else {
                // Escalation triggers a fresh log event
                if (SEVERITY_PRIORITY[alert.severity] > SEVERITY_PRIORITY[prev.severity] &&
                    timestamp - prev.lastTriggeredAt >= 800) {
                    newlyTriggered.push({ ...alert, id: crypto.randomUUID() });
                    prev.lastTriggeredAt = timestamp;
                }
                prev.severity = alert.severity;
            }
            activeAlerts.push(alert);
        }
        // Hysteresis: clear stale keys only after holdDurationMs
        for (const [key, entry] of this.states.entries()) {
            if (!dedupedMap.has(key) && entry.active) {
                if (entry.lastClearedAt === 0) {
                    entry.lastClearedAt = timestamp;
                }
                else if (timestamp - entry.lastClearedAt >= this.holdDurationMs) {
                    entry.active = false;
                }
            }
        }
        activeAlerts.sort((a, b) => b.priority - a.priority);
        return {
            snapshot: {
                timestamp,
                sequenceId,
                activeAlerts,
                primaryAlert: activeAlerts[0] ?? null,
                suppressedCount,
            },
            newlyTriggered,
        };
    }
    reset() {
        this.states.clear();
    }
}
//# sourceMappingURL=alertEngine.js.map