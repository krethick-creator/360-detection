import {
  bearingToSector,
  type DetectedObject,
  type DetectedObjectType,
  type DirectionSector,
  type EgoPosition2D,
  type LocalEnu2D,
} from '@roadguard/shared';

/**
 * Converts ego-body coordinates (forwardM, rightM) into local metric ENU coordinates (eastM, northM).
 * Ego heading is clockwise from North (0 = North, 90 = East).
 */
export function egoToWorldEnu(
  egoPos: EgoPosition2D,
  egoOriginEnu: LocalEnu2D,
  egoHeadingDeg: number
): LocalEnu2D {
  const rad = (egoHeadingDeg * Math.PI) / 180;
  const sinH = Math.sin(rad);
  const cosH = Math.cos(rad);
  return {
    eastM: Number((egoOriginEnu.eastM + egoPos.forwardM * sinH + egoPos.rightM * cosH).toFixed(2)),
    northM: Number((egoOriginEnu.northM + egoPos.forwardM * cosH - egoPos.rightM * sinH).toFixed(2)),
  };
}

/**
 * Converts local metric ENU coordinates (eastM, northM) into ego-body coordinates (forwardM, rightM).
 */
export function worldEnuToEgo(
  worldPos: LocalEnu2D,
  egoOriginEnu: LocalEnu2D,
  egoHeadingDeg: number
): EgoPosition2D {
  const dx = worldPos.eastM - egoOriginEnu.eastM;
  const dy = worldPos.northM - egoOriginEnu.northM;
  const rad = (egoHeadingDeg * Math.PI) / 180;
  const sinH = Math.sin(rad);
  const cosH = Math.cos(rad);
  return {
    forwardM: Number((dx * sinH + dy * cosH).toFixed(2)),
    rightM: Number((dx * cosH - dy * sinH).toFixed(2)),
  };
}

/**
 * Geometrically derives Euclidean distance, bearing (0=Front, 90=Right, 180=Rear, 270=Left),
 * and 8-direction sector purely from relative ego coordinates.
 */
export function classifyRelativeGeometry(pos: EgoPosition2D): {
  distanceM: number;
  bearingDeg: number;
  sector: DirectionSector;
} {
  const distanceM = Number(Math.hypot(pos.forwardM, pos.rightM).toFixed(2));
  const bearingDeg = Number(
    (((Math.atan2(pos.rightM, pos.forwardM) * 180) / Math.PI + 360) % 360).toFixed(1)
  );
  const sector = bearingToSector(bearingDeg);
  return { distanceM, bearingDeg, sector };
}

/**
 * Computes relative velocity components, closing speed (+ when approaching, - when separating),
 * and predicted movement direction in degrees relative to ego forward axis.
 */
export function computeRelativeVelocityMetrics(
  pos: EgoPosition2D,
  vForwardMs: number,
  vRightMs: number
): {
  vForwardMs: number;
  vRightMs: number;
  closingSpeedMs: number;
  predictedMovementDirectionDeg: number;
} {
  const dist = Math.hypot(pos.forwardM, pos.rightM);
  const closingSpeedMs =
    dist > 0.01 ? -(pos.forwardM * vForwardMs + pos.rightM * vRightMs) / dist : 0;
  const predictedMovementDirectionDeg = Number(
    (((Math.atan2(vRightMs, vForwardMs) * 180) / Math.PI + 360) % 360).toFixed(1)
  );
  return {
    vForwardMs: Number(vForwardMs.toFixed(2)),
    vRightMs: Number(vRightMs.toFixed(2)),
    closingSpeedMs: Number(closingSpeedMs.toFixed(2)),
    predictedMovementDirectionDeg,
  };
}

export function evaluateSensorFreshness(
  sampleTimestampMs: number,
  nowMs: number,
  thresholdMs = 1500
): { dataAgeMs: number; isStale: boolean } {
  const dataAgeMs = Math.max(0, nowMs - sampleTimestampMs);
  return {
    dataAgeMs,
    isStale: dataAgeMs > thresholdMs,
  };
}

export interface TrackObservationInput {
  key: string;
  preferredTrackingId?: string;
  type: DetectedObjectType;
  relativePosition: EgoPosition2D;
  worldLocalPosition: LocalEnu2D;
  relVxMs: number;
  relVyMs: number;
  absoluteSpeedMs: number;
  headingDeg: number;
  accelerationMs2: number;
  confidence: number;
  source: DetectedObject['source'];
  timestamp: number;
  dataAgeMs: number;
  isStale: boolean;
}

interface InternalTrackState {
  id: string;
  trackingId: string;
  lastSeenMs: number;
  object: DetectedObject;
}

/**
 * Maintains stable tracking IDs for active surrounding objects, filters low-confidence
 * noise if configured, and expires objects that are no longer observed after `expirationMs`.
 */
export class ObjectTrackManager {
  private tracks = new Map<string, InternalTrackState>();
  private nextCounter = 1;
  private readonly expirationMs: number;
  private readonly minConfidence: number;

  constructor(options?: { expirationMs?: number; minConfidence?: number }) {
    this.expirationMs = options?.expirationMs ?? 1500;
    this.minConfidence = options?.minConfidence ?? 0.1;
  }

  update(observations: TrackObservationInput[], nowMs: number): DetectedObject[] {
    const activeKeys = new Set<string>();

    for (const obs of observations) {
      if (obs.confidence < this.minConfidence) continue;
      activeKeys.add(obs.key);

      let existing = this.tracks.get(obs.key);
      if (!existing) {
        const trackingId =
          obs.preferredTrackingId ?? `TRK-${String(this.nextCounter++).padStart(3, '0')}`;
        existing = {
          id: obs.key,
          trackingId,
          lastSeenMs: nowMs,
          object: {} as DetectedObject,
        };
        this.tracks.set(obs.key, existing);
      } else {
        existing.lastSeenMs = nowMs;
      }

      const geom = classifyRelativeGeometry(obs.relativePosition);
      const vel = computeRelativeVelocityMetrics(
        obs.relativePosition,
        obs.relVxMs,
        obs.relVyMs
      );

      existing.object = {
        id: existing.id,
        trackingId: existing.trackingId,
        type: obs.type,
        sector: geom.sector,
        relativePosition: {
          forwardM: Number(obs.relativePosition.forwardM.toFixed(2)),
          rightM: Number(obs.relativePosition.rightM.toFixed(2)),
        },
        worldLocalPosition: obs.worldLocalPosition,
        distanceM: geom.distanceM,
        bearingDeg: geom.bearingDeg,
        relativeVelocity: {
          vForwardMs: vel.vForwardMs,
          vRightMs: vel.vRightMs,
          closingSpeedMs: vel.closingSpeedMs,
        },
        absoluteSpeedMs: Number(obs.absoluteSpeedMs.toFixed(2)),
        headingDeg: Number((((obs.headingDeg % 360) + 360) % 360).toFixed(1)),
        accelerationMs2: Number(obs.accelerationMs2.toFixed(2)),
        confidence: Number(obs.confidence.toFixed(2)),
        predictedMovementDirectionDeg: vel.predictedMovementDirectionDeg,
        predictedTrajectory: [],
        riskLevel: 'LOW',
        ttcSec: null,
        cpaDistanceM: null,
        tcpaSec: null,
        conflictPoint: null,
        source: obs.source,
        timestamp: obs.timestamp,
        dataAgeMs: obs.dataAgeMs,
        isStale: obs.isStale,
      };
    }

    // Expire tracks absent beyond TTL
    for (const [key, track] of this.tracks.entries()) {
      if (!activeKeys.has(key) && nowMs - track.lastSeenMs > this.expirationMs) {
        this.tracks.delete(key);
      }
    }

    // Return active tracks (only those currently seen or within short hold window)
    const result: DetectedObject[] = [];
    for (const track of this.tracks.values()) {
      if (nowMs - track.lastSeenMs <= this.expirationMs) {
        result.push(track.object);
      }
    }
    return result;
  }

  getActiveTrackCount(): number {
    return this.tracks.size;
  }

  reset(): void {
    this.tracks.clear();
  }
}
