import {
  DEFAULT_COLLISION_THRESHOLDS,
  type CollisionCartesianVector,
  type CollisionPredictionOutput,
  type CollisionAssessmentFrame,
  type CollisionThresholds,
  type DetectedObject,
  type DirectionSector,
  type EgoPosition2D,
  type LocalEnu2D,
  type ObjectRiskAssessment,
  type RiskLevel,
  type TrajectoryConflictStatus,
  type TrajectoryPoint,
  type BlindTurnAssessment,
} from '@roadguard/shared';

export interface CollisionPredictionInput {
  timestamp: number;
  sequenceId: number;
  motorcycleId?: string;
  egoSpeedMs: number;
  egoAccelerationMs2: number;
  egoHeadingDeg: number;
  egoEnuM: LocalEnu2D;
  roadCurvatureRadPerM: number;
  gnssAccuracyM: number | null;
  cameraAvailable: boolean;
  dataAgeMs: number;
  objects: DetectedObject[];
  blindTurn: BlindTurnAssessment;
  thresholds?: CollisionThresholds;
}

const OBJECT_HALF_WIDTH_M: Record<string, number> = {
  CAR: 1.05,
  TRUCK: 1.35,
  BUS: 1.4,
  AUTO_RICKSHAW: 0.78,
  MOTORCYCLE: 0.5,
  BICYCLE: 0.45,
  PEDESTRIAN: 0.42,
  STATIONARY_OBSTACLE: 0.85,
};

const MOTORCYCLE_SAFETY_HALF_WIDTH_M = 0.55;
const EARTH_RADIUS_M = 6378137;

export const RISK_ORDER: Record<RiskLevel, number> = {
  UNKNOWN: 0,
  LOW: 1,
  MODERATE: 2,
  HIGH: 3,
  CRITICAL: 4,
};

export function maxRisk(a: RiskLevel, b: RiskLevel): RiskLevel {
  return RISK_ORDER[a] >= RISK_ORDER[b] ? a : b;
}

/**
 * COORDINATE TRANSFORMATIONS (Documented SI Units: m, m/s, m/s^2, s)
 * -------------------------------------------------------------------
 * Internal Phase 4 Local Cartesian Frame:
 *   +X: Forward along ego motorcycle heading (metres)
 *   +Y: Left perpendicular to ego motorcycle heading (metres)
 *   +Z: Vertical Up (metres)
 *
 * Bridges seamlessly with radar display coordinates { forwardM, rightM } where
 *   X = forwardM, Y = -rightM.
 */
export function forwardRightToCartesian(
  pos: EgoPosition2D,
  zM = 0
): CollisionCartesianVector {
  return {
    xM: pos.forwardM,
    yM: -pos.rightM,
    zM,
  };
}

export function cartesianToForwardRight(vec: CollisionCartesianVector): EgoPosition2D {
  return {
    forwardM: vec.xM,
    rightM: -vec.yM,
  };
}

export function velocityForwardRightToCartesian(
  vForwardMs: number,
  vRightMs: number,
  vzMs = 0
): CollisionCartesianVector {
  return {
    xM: vForwardMs,
    yM: -vRightMs,
    zM: vzMs,
  };
}

/**
 * Converts WGS-84 GNSS coordinates (deg) into a local tangent-plane ENU (eastM, northM)
 * frame centred on (originLatDeg, originLonDeg).
 */
export function gnssToLocalEnu(
  latDeg: number,
  lonDeg: number,
  originLatDeg: number,
  originLonDeg: number
): LocalEnu2D {
  const latRad = (latDeg * Math.PI) / 180;
  const originLatRad = (originLatDeg * Math.PI) / 180;
  const dLatRad = latRad - originLatRad;
  const dLonRad = ((lonDeg - originLonDeg) * Math.PI) / 180;
  const eastM = EARTH_RADIUS_M * Math.cos(originLatRad) * dLonRad;
  const northM = EARTH_RADIUS_M * dLatRad;
  return {
    eastM: Number(eastM.toFixed(3)),
    northM: Number(northM.toFixed(3)),
  };
}

/**
 * Rotates a local ENU displacement vector (deltaEastM, deltaNorthM) into the ego
 * motorcycle local Cartesian frame (X = forward, Y = left) using egoHeadingDeg
 * (0 deg = North, clockwise).
 */
export function enuToEgoCartesian(
  deltaEastM: number,
  deltaNorthM: number,
  egoHeadingDeg: number,
  zM = 0
): CollisionCartesianVector {
  const hRad = (egoHeadingDeg * Math.PI) / 180;
  const xM = deltaNorthM * Math.cos(hRad) + deltaEastM * Math.sin(hRad);
  // Rightward projection is deltaEast*cos(h) - deltaNorth*sin(h); Left (+Y) is negative Right.
  const yM = deltaNorthM * Math.sin(hRad) - deltaEastM * Math.cos(hRad);
  return { xM, yM, zM };
}

/**
 * Classifies 8-direction sector purely geometrically from ego Cartesian (X=fwd, Y=left).
 */
export function classifySectorFromCartesian(xForwardM: number, yLeftM: number): DirectionSector {
  const rightM = -yLeftM;
  const angleRad = Math.atan2(rightM, xForwardM); // 0 = Front, +pi/2 = Right, -pi/2 = Left
  const bearingDeg = ((angleRad * 180) / Math.PI + 360) % 360;
  if (bearingDeg >= 337.5 || bearingDeg < 22.5) return 'FRONT';
  if (bearingDeg < 67.5) return 'FRONT_RIGHT';
  if (bearingDeg < 112.5) return 'RIGHT';
  if (bearingDeg < 157.5) return 'REAR_RIGHT';
  if (bearingDeg < 202.5) return 'REAR';
  if (bearingDeg < 247.5) return 'REAR_LEFT';
  if (bearingDeg < 292.5) return 'LEFT';
  return 'FRONT_LEFT';
}

function normalizeSignedAngleDeg(deg: number): number {
  let d = ((deg % 360) + 360) % 360;
  if (d > 180) d -= 360;
  return d;
}

export function predictEgoTrajectory(
  input: Pick<
    CollisionPredictionInput,
    | 'egoSpeedMs'
    | 'egoAccelerationMs2'
    | 'egoHeadingDeg'
    | 'egoEnuM'
    | 'roadCurvatureRadPerM'
    | 'gnssAccuracyM'
  >,
  thresholds: CollisionThresholds = DEFAULT_COLLISION_THRESHOLDS
): TrajectoryPoint[] {
  const points: TrajectoryPoint[] = [];
  const steps = Math.max(1, Math.round(thresholds.predictionHorizonSec / thresholds.trajectoryStepSec));
  let forwardM = 0;
  let rightM = 0;
  let eastM = input.egoEnuM.eastM;
  let northM = input.egoEnuM.northM;
  let headingRad = (input.egoHeadingDeg * Math.PI) / 180;
  let relHeadingRad = 0;
  let v = Math.max(0, input.egoSpeedMs);
  const dt = thresholds.trajectoryStepSec;
  const baseUncertaintyM = Math.max(0.25, Math.min(4.0, (input.gnssAccuracyM ?? 1.2) * 0.45));

  for (let i = 0; i <= steps; i++) {
    const tSec = Number((i * dt).toFixed(2));
    const uncertaintyRadiusM = Number(
      ((baseUncertaintyM + 0.35 * tSec + 0.08 * tSec * tSec) * thresholds.uncertaintyMultiplier).toFixed(2)
    );
    points.push({
      tSec,
      forwardM: Number(forwardM.toFixed(2)),
      rightM: Number(rightM.toFixed(2)),
      eastM: Number(eastM.toFixed(2)),
      northM: Number(northM.toFixed(2)),
      uncertaintyRadiusM,
    });

    const ds = Math.max(0, v * dt + 0.5 * input.egoAccelerationMs2 * dt * dt);
    const dYaw = input.roadCurvatureRadPerM * ds;
    relHeadingRad += dYaw;
    headingRad += dYaw;
    forwardM += ds * Math.cos(relHeadingRad);
    rightM += ds * Math.sin(relHeadingRad);
    eastM += ds * Math.sin(headingRad);
    northM += ds * Math.cos(headingRad);
    v = Math.max(0, v + input.egoAccelerationMs2 * dt);
  }
  return points;
}

export function predictRelativeTrajectory(
  obj: DetectedObject,
  input: Pick<
    CollisionPredictionInput,
    'egoSpeedMs' | 'egoAccelerationMs2' | 'egoHeadingDeg' | 'egoEnuM' | 'roadCurvatureRadPerM'
  >,
  thresholds: CollisionThresholds = DEFAULT_COLLISION_THRESHOLDS
): TrajectoryPoint[] {
  const points: TrajectoryPoint[] = [];
  const steps = Math.max(1, Math.round(thresholds.predictionHorizonSec / thresholds.trajectoryStepSec));
  const dt = thresholds.trajectoryStepSec;

  // Phase 4 Cartesian coordinates: X = forward, Y = left
  let xM = obj.relativePosition.forwardM;
  let yM = -obj.relativePosition.rightM;
  let vxMs = obj.relativeVelocity.vForwardMs;
  let vyMs = -obj.relativeVelocity.vRightMs;
  let eastM = obj.worldLocalPosition.eastM;
  let northM = obj.worldLocalPosition.northM;

  const objHeadingRad = (obj.headingDeg * Math.PI) / 180;
  const relHeadingRad = ((obj.headingDeg - input.egoHeadingDeg) * Math.PI) / 180;
  let objSpeed = Math.max(0, obj.absoluteSpeedMs);

  // Relative longitudinal & lateral acceleration components in Cartesian ego frame
  const clampedObjAccel = Math.max(-8, Math.min(6, obj.accelerationMs2));
  const axObj = clampedObjAccel * Math.cos(relHeadingRad);
  const ayObj = -clampedObjAccel * Math.sin(relHeadingRad);
  const axRelBase = axObj - input.egoAccelerationMs2;
  const ayRelBase = ayObj;

  const baseUncM = Math.max(0.3, (1 - Math.max(0.1, obj.confidence)) * 1.6);

  for (let i = 0; i <= steps; i++) {
    const tSec = Number((i * dt).toFixed(2));
    const uncertaintyRadiusM = Number(
      ((baseUncM + 0.42 * tSec + 0.1 * tSec * tSec) * thresholds.uncertaintyMultiplier).toFixed(2)
    );
    points.push({
      tSec,
      forwardM: Number(xM.toFixed(2)),
      rightM: Number((-yM).toFixed(2)),
      eastM: Number(eastM.toFixed(2)),
      northM: Number(northM.toFixed(2)),
      uncertaintyRadiusM,
    });

    const damping = Math.exp(-0.35 * tSec);
    const axStep = axRelBase * damping;
    const ayStep = ayRelBase * damping;

    // Update ego-relative Cartesian position (including yaw drift from road curvature)
    const egoYawRate = input.roadCurvatureRadPerM * input.egoSpeedMs;
    const dxCurved = vxMs * dt + 0.5 * axStep * dt * dt + yM * egoYawRate * dt;
    const dyCurved = vyMs * dt + 0.5 * ayStep * dt * dt - xM * egoYawRate * dt;

    xM += dxCurved;
    yM += dyCurved;
    vxMs += axStep * dt;
    vyMs += ayStep * dt;

    // Propagate world local ENU coordinates using object's own heading & damped acceleration
    const objStepAccel = clampedObjAccel * damping;
    const dsObj = Math.max(0, objSpeed * dt + 0.5 * objStepAccel * dt * dt);
    eastM += dsObj * Math.sin(objHeadingRad);
    northM += dsObj * Math.cos(objHeadingRad);
    objSpeed = Math.max(0, objSpeed + objStepAccel * dt);
  }
  return points;
}

export function assessObjectCollisionRisk(
  obj: DetectedObject,
  input: CollisionPredictionInput,
  thresholds: CollisionThresholds = DEFAULT_COLLISION_THRESHOLDS,
  egoTrajectory?: TrajectoryPoint[]
): { assessment: ObjectRiskAssessment; trajectory: TrajectoryPoint[] } {
  const trajectory = predictRelativeTrajectory(obj, input, thresholds);
  const egoTraj = egoTrajectory ?? predictEgoTrajectory(input, thresholds);
  const reasons: string[] = [];

  // Phase 4 Cartesian vectors: X = forward, Y = left, Z = vertical
  const rVec = forwardRightToCartesian(obj.relativePosition, 0);
  const vVec = velocityForwardRightToCartesian(
    obj.relativeVelocity.vForwardMs,
    obj.relativeVelocity.vRightMs,
    0
  );

  const rx = rVec.xM;
  const ry = rVec.yM;
  const vx = vVec.xM;
  const vy = vVec.yM;

  const rMag = Math.hypot(rx, ry);
  const vMag = Math.hypot(vx, vy);
  const rDotV = rx * vx + ry * vy;
  const vDotV = vx * vx + vy * vy;

  const invalidNumbers =
    !Number.isFinite(rx) ||
    !Number.isFinite(ry) ||
    !Number.isFinite(vx) ||
    !Number.isFinite(vy) ||
    !Number.isFinite(rMag);

  const closingSpeedMs = rMag > 0.01 ? -rDotV / rMag : 0;
  const relativeHeadingDeg = Number(normalizeSignedAngleDeg(obj.headingDeg - input.egoHeadingDeg).toFixed(1));
  const relativeAccelerationMs2 = Number((obj.accelerationMs2 - input.egoAccelerationMs2).toFixed(2));
  const computedSector = rMag > 0.2 ? classifySectorFromCartesian(rx, ry) : obj.sector;

  const halfWidthObj = OBJECT_HALF_WIDTH_M[obj.type] ?? 0.9;
  const combinedSafetyRadiusM = MOTORCYCLE_SAFETY_HALF_WIDTH_M + halfWidthObj;

  // Sensor freshness / confidence / validity checks -> fail safely to UNKNOWN
  const ageMs = obj.dataAgeMs ?? input.dataAgeMs;
  const sensorDegraded =
    invalidNumbers ||
    !input.cameraAvailable ||
    Boolean(obj.isStale) ||
    ageMs > thresholds.staleDataThresholdMs ||
    obj.confidence < thresholds.minConfidenceThreshold;

  if (sensorDegraded) {
    reasons.push(
      invalidNumbers
        ? 'Invalid non-finite object kinematics; classification UNKNOWN.'
        : !input.cameraAvailable
        ? 'Camera signal unavailable; risk classification UNKNOWN.'
        : obj.confidence < thresholds.minConfidenceThreshold
        ? `Detection confidence ${(obj.confidence * 100).toFixed(0)}% below minimum threshold.`
        : `Sensor data stale (${Math.round(ageMs)} ms > ${thresholds.staleDataThresholdMs} ms).`
    );

    return {
      trajectory,
      assessment: {
        objectId: obj.id,
        trackingId: obj.trackingId,
        objectType: obj.type,
        sector: computedSector,
        distanceM: Number((Number.isFinite(rMag) ? rMag : obj.distanceM).toFixed(2)),
        closingSpeedMs: Number((Number.isFinite(closingSpeedMs) ? closingSpeedMs : 0).toFixed(2)),
        relativeSpeedMs: Number((Number.isFinite(vMag) ? vMag : 0).toFixed(2)),
        relativeHeadingDeg,
        relativeAccelerationMs2,
        cartesianRelativePosition: rVec,
        cartesianRelativeVelocity: vVec,
        ttcSec: null,
        cpaDistanceM: Number((Number.isFinite(rMag) ? rMag : 0).toFixed(2)),
        tcpaSec: null,
        cpaPoint: null,
        pathIntersection: false,
        intersectionStatus: 'NONE',
        intersectionPoint: null,
        conflictTimeSec: null,
        safetyEnvelopeBreached: false,
        riskLevel: 'UNKNOWN',
        confidenceScore: Number(Math.max(0, Math.min(1, obj.confidence * 0.5)).toFixed(2)),
        reasons,
      },
    };
  }

  // Closest Point of Approach (CPA): t_CPA = -(r . v) / (v . v)
  let rawTcpaSec: number | null = null;
  let tcpaSec: number | null = null;
  let cpaDistanceM = rMag;
  let cpaPoint: EgoPosition2D | null = null;

  if (vDotV > 1e-4) {
    rawTcpaSec = -rDotV / vDotV;
    if (rawTcpaSec >= 0 && rawTcpaSec <= thresholds.predictionHorizonSec * 1.5) {
      const clampedT = Math.min(rawTcpaSec, thresholds.predictionHorizonSec);
      const cpaX = rx + vx * clampedT;
      const cpaY = ry + vy * clampedT;
      cpaDistanceM = Math.hypot(cpaX, cpaY);
      tcpaSec = Number(rawTcpaSec.toFixed(2));
      cpaPoint = {
        forwardM: Number(cpaX.toFixed(2)),
        rightM: Number((-cpaY).toFixed(2)),
      };
    } else if (rawTcpaSec < 0) {
      // Moving apart: closest approach already passed; current separation is minimum future distance
      tcpaSec = null;
      cpaDistanceM = rMag;
      cpaPoint = {
        forwardM: Number(rx.toFixed(2)),
        rightM: Number((-ry).toFixed(2)),
      };
    } else {
      // Beyond horizon
      tcpaSec = null;
      const endX = rx + vx * thresholds.predictionHorizonSec;
      const endY = ry + vy * thresholds.predictionHorizonSec;
      cpaDistanceM = Math.min(rMag, Math.hypot(endX, endY));
      cpaPoint = {
        forwardM: Number(endX.toFixed(2)),
        rightM: Number((-endY).toFixed(2)),
      };
    }
  } else {
    // Zero relative velocity: distance stays constant
    tcpaSec = null;
    cpaDistanceM = rMag;
    cpaPoint = {
      forwardM: Number(rx.toFixed(2)),
      rightM: Number((-ry).toFixed(2)),
    };
  }

  // Synchronous trajectory overlap check (Time-Aligned Conflict in ego frame)
  let syncMinDistM = Infinity;
  let conflictPoint: EgoPosition2D | null = null;
  let conflictTimeSec: number | null = null;
  let timeAlignedConflict = false;
  let earliestEntryTimeSec: number | null = null;

  for (let i = 0; i < trajectory.length; i++) {
    const pt = trajectory[i];
    const egoPt = egoTraj[Math.min(i, egoTraj.length - 1)];
    const d = Math.hypot(pt.forwardM, pt.rightM);
    // Allow modest uncertainty buffer scaled with horizon growth, bounded so safe lanes stay clear
    const uncertaintyBufferM = Math.min(
      0.75,
      ((pt.uncertaintyRadiusM ?? 0.4) + (egoPt?.uncertaintyRadiusM ?? 0.3)) * 0.2
    );
    const dynamicEnvelopeM = combinedSafetyRadiusM + 0.3 + uncertaintyBufferM;

    if (d < syncMinDistM) {
      syncMinDistM = d;
      if (d <= dynamicEnvelopeM || d <= thresholds.cpaCautionRadiusM) {
        conflictPoint = { forwardM: pt.forwardM, rightM: pt.rightM };
        conflictTimeSec = pt.tSec;
      }
    }
    if (d <= combinedSafetyRadiusM + 0.45) {
      timeAlignedConflict = true;
      if (earliestEntryTimeSec === null) {
        earliestEntryTimeSec = pt.tSec;
      }
    }
  }

  // Asynchronous spatial-only path intersection check (World ENU coordinates)
  let spatialCrossingAnyTime = false;
  let spatialMinWorldDistM = Infinity;
  let spatialCrossPointEgo: EgoPosition2D | null = null;
  let spatialDeltaTimeSec = 0;

  for (let i = 1; i < egoTraj.length; i++) {
    for (let j = 1; j < trajectory.length; j++) {
      const dtAsync = Math.abs(egoTraj[i].tSec - trajectory[j].tSec);
      if (dtAsync <= 0.65) continue; // Synchronous overlaps already covered above
      const worldD = Math.hypot(
        egoTraj[i].eastM - trajectory[j].eastM,
        egoTraj[i].northM - trajectory[j].northM
      );
      if (worldD < spatialMinWorldDistM) {
        spatialMinWorldDistM = worldD;
        spatialDeltaTimeSec = dtAsync;
        spatialCrossPointEgo = {
          forwardM: egoTraj[i].forwardM,
          rightM: egoTraj[i].rightM,
        };
      }
    }
  }
  if (
    spatialMinWorldDistM <= combinedSafetyRadiusM + 0.6 &&
    !timeAlignedConflict &&
    cpaDistanceM > combinedSafetyRadiusM + 0.85
  ) {
    spatialCrossingAnyTime = true;
  }

  // Compute TTC: valid only when approaching/closing meaningfully AND trajectories/envelopes actually conflict
  let ttcSec: number | null = null;
  const effectiveDistanceM = Math.max(0.1, rMag - combinedSafetyRadiusM);

  // If longitudinal acceleration significantly changes closing rate along line-of-sight, solve 1D quadratic TTC
  const radialUx = rMag > 0.01 ? rx / rMag : 1;
  const radialUy = rMag > 0.01 ? ry / rMag : 0;
  const clampedObjAccel = Math.max(-8, Math.min(6, obj.accelerationMs2));
  const relHeadingRad = (relativeHeadingDeg * Math.PI) / 180;
  const axRelBase = clampedObjAccel * Math.cos(relHeadingRad) - input.egoAccelerationMs2;
  const ayRelBase = -clampedObjAccel * Math.sin(relHeadingRad);
  const radialAccelClosing = -(axRelBase * radialUx + ayRelBase * radialUy);

  if (closingSpeedMs > 0.4 && (timeAlignedConflict || cpaDistanceM <= thresholds.cpaDangerRadiusM)) {
    // Base constant-velocity TTC
    const linearTtc = effectiveDistanceM / closingSpeedMs;
    if (Math.abs(radialAccelClosing) > 0.35 && linearTtc < thresholds.predictionHorizonSec * 1.5) {
      // s = u*t + 0.5*a*t^2  =>  0.5*a*t^2 + u*t - s = 0
      const halfA = 0.5 * radialAccelClosing;
      const disc = closingSpeedMs * closingSpeedMs + 4 * halfA * effectiveDistanceM;
      if (disc >= 0) {
        const root1 = (-closingSpeedMs + Math.sqrt(disc)) / (2 * halfA);
        const root2 = (-closingSpeedMs - Math.sqrt(disc)) / (2 * halfA);
        const posRoots = [root1, root2].filter((t) => Number.isFinite(t) && t > 0);
        ttcSec = posRoots.length > 0 ? Math.min(...posRoots) : linearTtc;
      } else {
        ttcSec = linearTtc;
      }
    } else {
      ttcSec = linearTtc;
    }

    if (earliestEntryTimeSec !== null && earliestEntryTimeSec > 0 && ttcSec > thresholds.predictionHorizonSec) {
      ttcSec = earliestEntryTimeSec;
    }
    if (ttcSec > 30) {
      ttcSec = null;
    }
  } else if (earliestEntryTimeSec !== null && earliestEntryTimeSec > 0 && closingSpeedMs > 0.25) {
    ttcSec = earliestEntryTimeSec;
  }

  // Classify TrajectoryConflictStatus distinctly per Phase 4 Section 7
  const isParallelHeading =
    Math.abs(Math.sin((relativeHeadingDeg * Math.PI) / 180)) < 0.24 &&
    Math.cos((relativeHeadingDeg * Math.PI) / 180) > 0.9;
  const safetyEnvelopeBreached = rMag <= combinedSafetyRadiusM + 0.7;

  let intersectionStatus: TrajectoryConflictStatus = 'NONE';
  if (safetyEnvelopeBreached && rMag <= combinedSafetyRadiusM + 0.4) {
    intersectionStatus = 'PROXIMITY_CONFLICT';
  } else if (timeAlignedConflict || (cpaDistanceM <= combinedSafetyRadiusM + 0.35 && closingSpeedMs > 0.4)) {
    intersectionStatus = 'TIME_ALIGNED_CONFLICT';
  } else if (spatialCrossingAnyTime) {
    intersectionStatus = 'SPATIAL_PATH_INTERSECTION';
  } else if (isParallelHeading && vMag <= 2.2 && cpaDistanceM >= combinedSafetyRadiusM + 0.4) {
    intersectionStatus = 'PARALLEL_MOVEMENT';
  } else if (
    (closingSpeedMs > 0.5 || vMag > 2.5) &&
    cpaDistanceM >= combinedSafetyRadiusM + 1.0 &&
    !timeAlignedConflict
  ) {
    intersectionStatus = 'SAFE_PASSING';
  }

  const pathIntersection =
    intersectionStatus === 'TIME_ALIGNED_CONFLICT' ||
    intersectionStatus === 'PROXIMITY_CONFLICT';

  // Forward / Rear dynamic following gap evaluation (time gap check)
  const lateralOffsetM = Math.abs(obj.relativePosition.rightM);
  const inSameLaneLongitudinal =
    lateralOffsetM < combinedSafetyRadiusM + 0.4 &&
    (computedSector === 'FRONT' || computedSector === 'REAR');

  let unsafeFollowingGap = false;
  if (inSameLaneLongitudinal && input.egoSpeedMs > 4 && obj.relativePosition.forwardM > 0) {
    const timeGapSec = obj.relativePosition.forwardM / input.egoSpeedMs;
    if (timeGapSec < thresholds.safeFollowingTimeGapSec && closingSpeedMs > -0.5) {
      unsafeFollowingGap = true;
    }
  }

  // Risk assessment from calculated metrics (never hardcoded by scenario name)
  let riskLevel: RiskLevel = 'LOW';

  if (
    safetyEnvelopeBreached &&
    (closingSpeedMs > 1.5 || rMag < combinedSafetyRadiusM + 0.25)
  ) {
    riskLevel = 'CRITICAL';
    reasons.push(`Safety envelope breached at ${rMag.toFixed(1)} m.`);
  } else if (
    pathIntersection &&
    ttcSec !== null &&
    ttcSec <= thresholds.criticalTtcSec &&
    cpaDistanceM <= thresholds.cpaDangerRadiusM
  ) {
    riskLevel = 'CRITICAL';
    reasons.push(
      `Time-aligned conflict: TTC ${ttcSec.toFixed(2)}s <= ${thresholds.criticalTtcSec}s, CPA ${cpaDistanceM.toFixed(2)}m.`
    );
  } else if (
    pathIntersection &&
    ((ttcSec !== null && ttcSec <= thresholds.highTtcSec) ||
      (tcpaSec !== null &&
        tcpaSec <= thresholds.highTtcSec &&
        cpaDistanceM <= thresholds.cpaDangerRadiusM))
  ) {
    riskLevel = 'HIGH';
    reasons.push(
      `Elevated trajectory conflict (TTC ${ttcSec !== null ? ttcSec.toFixed(2) + 's' : 'N/A'}, CPA ${cpaDistanceM.toFixed(2)}m).`
    );
  } else if (
    (pathIntersection && ttcSec !== null && ttcSec <= thresholds.moderateTtcSec) ||
    (unsafeFollowingGap && closingSpeedMs >= 0.5) ||
    (cpaDistanceM <= thresholds.cpaCautionRadiusM &&
      tcpaSec !== null &&
      tcpaSec <= thresholds.predictionHorizonSec &&
      closingSpeedMs > 1.2 &&
      !spatialCrossingAnyTime)
  ) {
    riskLevel = 'MODERATE';
    reasons.push(
      unsafeFollowingGap
        ? `Unsafe following gap at ${(obj.relativePosition.forwardM / Math.max(1, input.egoSpeedMs)).toFixed(1)}s.`
        : `Moderate proximity risk (CPA ${cpaDistanceM.toFixed(2)}m in ${tcpaSec?.toFixed(1) ?? 'N/A'}s).`
    );
  } else if (spatialCrossingAnyTime) {
    reasons.push(
      `Spatial paths cross with safe temporal separation (${spatialDeltaTimeSec.toFixed(1)}s apart); no collision conflict.`
    );
  } else if (intersectionStatus === 'PARALLEL_MOVEMENT') {
    reasons.push(`Parallel movement in adjacent lane (CPA ${cpaDistanceM.toFixed(1)}m).`);
  } else if (intersectionStatus === 'SAFE_PASSING') {
    reasons.push(`Safe passing clearance maintained (CPA ${cpaDistanceM.toFixed(1)}m).`);
  } else if (closingSpeedMs <= 0) {
    reasons.push('Objects moving apart or zero closing rate.');
  } else {
    reasons.push(`Nominal clearance (CPA ${cpaDistanceM.toFixed(1)}m).`);
  }

  // Account for GNSS uncertainty reducing overall confidence
  const gnssFactor =
    input.gnssAccuracyM === null
      ? 0.72
      : input.gnssAccuracyM > 12
      ? 0.78
      : input.gnssAccuracyM > 5
      ? 0.9
      : 1.0;
  const ageFactor = Math.max(0.55, 1 - ageMs / (thresholds.staleDataThresholdMs * 2));
  const confidenceScore = Number(
    Math.min(1, Math.max(0.1, obj.confidence * gnssFactor * ageFactor)).toFixed(2)
  );

  return {
    trajectory,
    assessment: {
      objectId: obj.id,
      trackingId: obj.trackingId,
      objectType: obj.type,
      sector: computedSector,
      distanceM: Number(rMag.toFixed(2)),
      closingSpeedMs: Number(closingSpeedMs.toFixed(2)),
      relativeSpeedMs: Number(vMag.toFixed(2)),
      relativeHeadingDeg,
      relativeAccelerationMs2,
      cartesianRelativePosition: {
        xM: Number(rx.toFixed(2)),
        yM: Number(ry.toFixed(2)),
        zM: 0,
      },
      cartesianRelativeVelocity: {
        xM: Number(vx.toFixed(2)),
        yM: Number(vy.toFixed(2)),
        zM: 0,
      },
      ttcSec: ttcSec !== null ? Number(ttcSec.toFixed(2)) : null,
      cpaDistanceM: Number(cpaDistanceM.toFixed(2)),
      tcpaSec,
      cpaPoint,
      pathIntersection,
      intersectionStatus,
      intersectionPoint: conflictPoint ?? (spatialCrossingAnyTime ? spatialCrossPointEgo : null),
      conflictTimeSec,
      safetyEnvelopeBreached,
      riskLevel,
      confidenceScore,
      reasons,
    },
  };
}

export function runCollisionPrediction(
  input: CollisionPredictionInput,
  thresholds: CollisionThresholds = input.thresholds ?? DEFAULT_COLLISION_THRESHOLDS
): {
  frame: CollisionAssessmentFrame;
  enrichedObjects: DetectedObject[];
  egoTrajectory: TrajectoryPoint[];
  objectTrajectories: Map<string, TrajectoryPoint[]>;
} {
  const egoTrajectory = predictEgoTrajectory(input, thresholds);
  const objectTrajectories = new Map<string, TrajectoryPoint[]>();
  const objectRisks: ObjectRiskAssessment[] = [];

  const sectorRisks: Record<DirectionSector, RiskLevel> = {
    FRONT: input.cameraAvailable ? 'LOW' : 'UNKNOWN',
    FRONT_RIGHT: input.cameraAvailable ? 'LOW' : 'UNKNOWN',
    RIGHT: input.cameraAvailable ? 'LOW' : 'UNKNOWN',
    REAR_RIGHT: input.cameraAvailable ? 'LOW' : 'UNKNOWN',
    REAR: input.cameraAvailable ? 'LOW' : 'UNKNOWN',
    REAR_LEFT: input.cameraAvailable ? 'LOW' : 'UNKNOWN',
    LEFT: input.cameraAvailable ? 'LOW' : 'UNKNOWN',
    FRONT_LEFT: input.cameraAvailable ? 'LOW' : 'UNKNOWN',
  };

  let highestTtcSec: number | null = null;
  let minimumCpaM: number | null = null;
  let primaryThreatId: string | null = null;
  let primaryThreatScore = -1;

  for (const obj of input.objects) {
    const { assessment, trajectory } = assessObjectCollisionRisk(
      obj,
      input,
      thresholds,
      egoTrajectory
    );
    objectTrajectories.set(obj.trackingId, trajectory);
    objectRisks.push(assessment);

    sectorRisks[assessment.sector] = maxRisk(sectorRisks[assessment.sector], assessment.riskLevel);

    if (
      assessment.riskLevel !== 'UNKNOWN' &&
      (minimumCpaM === null || assessment.cpaDistanceM < minimumCpaM)
    ) {
      minimumCpaM = assessment.cpaDistanceM;
    }

    if (
      assessment.ttcSec !== null &&
      (highestTtcSec === null || assessment.ttcSec < highestTtcSec)
    ) {
      highestTtcSec = assessment.ttcSec;
    }

    const urgency =
      RISK_ORDER[assessment.riskLevel] * 100 -
      (assessment.ttcSec ?? 20) * 3 -
      assessment.cpaDistanceM * 0.5;
    if (RISK_ORDER[assessment.riskLevel] >= RISK_ORDER.MODERATE && urgency > primaryThreatScore) {
      primaryThreatScore = urgency;
      primaryThreatId = assessment.trackingId;
    }
  }

  let overallRisk: RiskLevel = 'LOW';
  const staleByAge = input.dataAgeMs > thresholds.staleDataThresholdMs;
  const dataFreshnessOk = input.cameraAvailable && !staleByAge;
  let staleReason: string | null = null;

  if (!input.cameraAvailable) {
    staleReason = 'Perception camera feed offline — collision prediction unavailable';
    overallRisk = 'UNKNOWN';
  } else if (staleByAge) {
    staleReason = `Perception latency ${Math.round(input.dataAgeMs)} ms exceeds ${thresholds.staleDataThresholdMs} ms freshness limit`;
    overallRisk = 'UNKNOWN';
  } else {
    for (const r of objectRisks) {
      overallRisk = maxRisk(overallRisk, r.riskLevel);
    }
    if (input.blindTurn.riskLevel !== 'UNKNOWN') {
      overallRisk = maxRisk(overallRisk, input.blindTurn.riskLevel);
    }
    if (
      objectRisks.length > 0 &&
      objectRisks.every((r) => r.riskLevel === 'UNKNOWN')
    ) {
      overallRisk = 'UNKNOWN';
    }
  }

  const sensorConfidence = !dataFreshnessOk
    ? 0
    : objectRisks.length > 0
    ? Number(
        (
          objectRisks.reduce((sum, o) => sum + o.confidenceScore, 0) / objectRisks.length
        ).toFixed(2)
      )
    : Number(
        (input.gnssAccuracyM !== null && input.gnssAccuracyM < 2.5 ? 0.94 : 0.82).toFixed(2)
      );

  const predictions: CollisionPredictionOutput[] = objectRisks.map((assessment) => {
    const srcObj = input.objects.find((o) => o.trackingId === assessment.trackingId);
    return {
      predictionId: `pred-${input.sequenceId}-${assessment.trackingId}`,
      timestamp: input.timestamp,
      sequenceId: input.sequenceId,
      motorcycleId: input.motorcycleId ?? 'ego-motorcycle',
      trackingId: assessment.trackingId,
      objectClassification: assessment.objectType,
      threatDirection: assessment.sector,
      relativeDistanceM: assessment.distanceM,
      relativeVelocity: {
        xForwardMs: assessment.cartesianRelativeVelocity.xM,
        yLeftMs: assessment.cartesianRelativeVelocity.yM,
        speedMs: assessment.relativeSpeedMs,
      },
      closingSpeedMs: assessment.closingSpeedMs,
      ttcSec: assessment.ttcSec,
      tcpaSec: assessment.tcpaSec,
      cpaDistanceM: assessment.cpaDistanceM,
      predictedTrajectory: objectTrajectories.get(assessment.trackingId) ?? [],
      trajectoryIntersectionStatus: assessment.intersectionStatus,
      conflictPoint: assessment.intersectionPoint,
      conflictTimeSec: assessment.conflictTimeSec,
      riskClassification: assessment.riskLevel,
      confidence: assessment.confidenceScore,
      sensorSource: srcObj?.source ?? 'simulation',
      dataFreshnessOk,
      explanation: assessment.reasons.join(' '),
    };
  });

  const enrichedObjects: DetectedObject[] = input.objects.map((obj) => {
    const assessment = objectRisks.find((r) => r.trackingId === obj.trackingId);
    const trajectory = objectTrajectories.get(obj.trackingId) ?? obj.predictedTrajectory;
    return {
      ...obj,
      sector: assessment?.sector ?? obj.sector,
      predictedTrajectory: trajectory,
      riskLevel: assessment?.riskLevel ?? obj.riskLevel,
      ttcSec: assessment?.ttcSec ?? null,
      cpaDistanceM: assessment?.cpaDistanceM ?? null,
      tcpaSec: assessment?.tcpaSec ?? null,
      conflictPoint: assessment?.intersectionPoint ?? null,
    };
  });

  const frame: CollisionAssessmentFrame = {
    timestamp: input.timestamp,
    sequenceId: input.sequenceId,
    overallRisk,
    primaryThreatId,
    highestTtcSec,
    minimumCpaM,
    sensorConfidence,
    dataFreshnessOk,
    staleReason,
    sectorRisks,
    objectRisks,
    predictions,
    blindTurn: input.blindTurn,
    thresholds,
  };

  return {
    frame,
    enrichedObjects,
    egoTrajectory,
    objectTrajectories,
  };
}
