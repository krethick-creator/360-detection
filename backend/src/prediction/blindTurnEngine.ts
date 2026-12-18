import {
  OFFLINE_DEMO_ROUTE,
  latLonToEnu,
  type BlindTurnAssessment,
  type GnssPosition,
  type RiskLevel,
  type RouteWaypoint,
  type V2VBeacon,
  type V2VConflictAnalysis,
} from '@roadguard/shared';

export interface BlindTurnInput {
  gnss: GnssPosition;
  egoSpeedMs: number;
  overrideCurvatureRadPerM?: number;
  v2vAvailable: boolean;
  v2vPeers: V2VBeacon[];
  egoLaneOffsetM?: number;
}

function classifyCurvature(curvatureRadPerM: number): {
  severity: BlindTurnAssessment['curveSeverity'];
  recommendedSafeSpeedKmh: number | null;
} {
  if (curvatureRadPerM < 0.004) {
    return { severity: 'NONE', recommendedSafeSpeedKmh: null };
  }
  // Experimental comfort-lateral-accel advisory: a_lat_comfort = 3.6 m/s^2 (~0.37g)
  // NOT a certified tyre grip or friction standard.
  const vSafeMs = Math.sqrt(3.6 / curvatureRadPerM);
  const recommendedSafeSpeedKmh = Math.max(20, Math.min(90, Math.round(vSafeMs * 3.6)));

  if (curvatureRadPerM >= 0.025) return { severity: 'HAIRPIN', recommendedSafeSpeedKmh };
  if (curvatureRadPerM >= 0.014) return { severity: 'SHARP', recommendedSafeSpeedKmh };
  if (curvatureRadPerM >= 0.008) return { severity: 'MODERATE', recommendedSafeSpeedKmh };
  return { severity: 'GENTLE', recommendedSafeSpeedKmh };
}

function findUpcomingCurve(
  egoEnu: { eastM: number; northM: number },
  route: RouteWaypoint[]
): { waypoint: RouteWaypoint; distanceM: number } | null {
  if (route.length === 0) return null;
  let closestIdx = 0;
  let closestDist = Infinity;
  for (let i = 0; i < route.length; i++) {
    const d = Math.hypot(route[i].eastM - egoEnu.eastM, route[i].northM - egoEnu.northM);
    if (d < closestDist) {
      closestDist = d;
      closestIdx = i;
    }
  }

  let accumDist = 0;
  for (let step = 0; step < 4; step++) {
    const idx = (closestIdx + step) % route.length;
    const nextIdx = (idx + 1) % route.length;
    if ((route[idx].curvatureRadPerM >= 0.008 || route[idx].curveId) && accumDist <= 140) {
      return { waypoint: route[idx], distanceM: Math.round(accumDist) };
    }
    accumDist += Math.hypot(
      route[nextIdx].eastM - route[idx].eastM,
      route[nextIdx].northM - route[idx].northM
    );
  }
  return null;
}

export function analyzeV2VPeers(
  egoEnu: { eastM: number; northM: number },
  egoSpeedMs: number,
  egoHeadingDeg: number,
  egoLaneOffsetM: number,
  inCurveZone: boolean,
  peers: V2VBeacon[]
): V2VConflictAnalysis[] {
  const egoHeadRad = (egoHeadingDeg * Math.PI) / 180;
  const egoVx = egoSpeedMs * Math.sin(egoHeadRad);
  const egoVy = egoSpeedMs * Math.cos(egoHeadRad);

  return peers.map((peer) => {
    const peerEnu = latLonToEnu(peer.latitude, peer.longitude);
    const dx = peerEnu.eastM - egoEnu.eastM;
    const dy = peerEnu.northM - egoEnu.northM;
    const distanceM = Math.hypot(dx, dy);

    const peerHeadRad = (peer.headingDeg * Math.PI) / 180;
    const peerVx = peer.speedMs * Math.sin(peerHeadRad);
    const peerVy = peer.speedMs * Math.cos(peerHeadRad);

    const relVx = peerVx - egoVx;
    const relVy = peerVy - egoVy;
    const relVSq = relVx * relVx + relVy * relVy;

    const headingDiff = Math.abs(((peer.headingDeg - egoHeadingDeg + 540) % 360) - 180);
    const oppositeDirection = headingDiff > 125;

    let tcpa = 0;
    if (relVSq > 0.1) {
      tcpa = Math.max(0, Math.min(8.0, -(dx * relVx + dy * relVy) / relVSq));
    }
    const cpaM = Math.hypot(dx + relVx * tcpa, dy + relVy * tcpa);

    // Separate lanes check: if opposite direction vehicles maintain distinct lane offsets
    // and CPA separation >= 2.5m (accounting for position accuracy), it's a safe pass!
    const laneDiff = Math.abs(peer.laneOffsetM - egoLaneOffsetM);
    const separateLanes =
      oppositeDirection && laneDiff >= 2.5 && cpaM >= 2.4;

    const closing = dx * relVx + dy * relVy < -0.5;
    const pathsConflict =
      closing &&
      !separateLanes &&
      cpaM < 2.6 + Math.min(1.5, peer.positionAccuracyM * 0.25) &&
      tcpa > 0 &&
      tcpa <= 6.5;

    let advisory = 'Peer clear';
    if (pathsConflict) {
      advisory = `Potential oncoming V2V conflict in ${tcpa.toFixed(1)}s (CPA ${cpaM.toFixed(1)}m)`;
    } else if (separateLanes && oppositeDirection && distanceM < 120) {
      advisory = `Oncoming V2V peer in separate lane (safe lateral pass ~${cpaM.toFixed(1)}m)`;
    }

    return {
      peerId: peer.vehicleId,
      peerLabel: peer.vehicleLabel,
      distanceM: Number(distanceM.toFixed(1)),
      sameCurveZone: inCurveZone && distanceM < 160,
      oppositeDirection,
      separateLanes,
      pathsConflict,
      estimatedConflictTimeSec: pathsConflict ? Number(tcpa.toFixed(2)) : null,
      estimatedCpaM: Number(cpaM.toFixed(2)),
      advisory,
    };
  });
}

export function evaluateBlindTurnRisk(input: BlindTurnInput): {
  assessment: BlindTurnAssessment;
  v2vConflicts: V2VConflictAnalysis[];
} {
  const approachSpeedKmh = Math.round(input.egoSpeedMs * 3.6);
  const egoEnu = input.gnss.localEnuM ?? { eastM: 0, northM: 0 };
  const egoHeadingDeg = input.gnss.headingDeg ?? 0;

  const upcoming =
    input.gnss.fixQuality !== 'UNAVAILABLE'
      ? findUpcomingCurve(egoEnu, OFFLINE_DEMO_ROUTE)
      : null;

  const curvature = Math.max(
    input.overrideCurvatureRadPerM ?? 0,
    upcoming?.waypoint.curvatureRadPerM ?? 0
  );

  const { severity, recommendedSafeSpeedKmh } = classifyCurvature(curvature);
  const curveDetected = severity !== 'NONE';
  const distanceToCurveM = upcoming ? upcoming.distanceM : curveDetected ? 35 : null;

  const v2vConflicts = input.v2vAvailable
    ? analyzeV2VPeers(
        egoEnu,
        input.egoSpeedMs,
        egoHeadingDeg,
        input.egoLaneOffsetM ?? -1.6,
        curveDetected,
        input.v2vPeers
      )
    : [];

  const activeConflict = v2vConflicts.find((c) => c.pathsConflict) ?? null;
  const safeSeparatePass =
    !activeConflict && v2vConflicts.some((c) => c.separateLanes && c.oppositeDirection && c.distanceM < 120);

  let visibilityStatus: BlindTurnAssessment['visibilityStatus'] =
    'UNCERTAIN_NO_VISIBILITY_DATA';
  if (input.v2vAvailable && input.v2vPeers.length > 0) {
    if (activeConflict) {
      visibilityStatus = 'V2V_CONFLICT_DETECTED';
    } else if (safeSeparatePass) {
      visibilityStatus = 'V2V_SEPARATE_LANE_PASS';
    } else {
      visibilityStatus = 'V2V_CLEAR_NO_CONFLICT';
    }
  }

  let riskLevel: RiskLevel = 'LOW';
  let advisoryMessage = 'Road geometry nominal.';

  if (activeConflict) {
    riskLevel =
      activeConflict.estimatedConflictTimeSec !== null &&
      activeConflict.estimatedConflictTimeSec <= 2.5
        ? 'CRITICAL'
        : 'HIGH';
    advisoryMessage = `POTENTIAL ONCOMING VEHICLE CONFLICT (${activeConflict.peerLabel}) in ${activeConflict.estimatedConflictTimeSec?.toFixed(1) ?? '?'}s.`;
  } else if (curveDetected) {
    const overRecommended =
      recommendedSafeSpeedKmh !== null && approachSpeedKmh > recommendedSafeSpeedKmh + 8;

    if (severity === 'HAIRPIN' || (severity === 'SHARP' && overRecommended)) {
      riskLevel = overRecommended ? 'HIGH' : 'MODERATE';
      advisoryMessage = input.v2vAvailable
        ? `${severity} curve ahead${recommendedSafeSpeedKmh ? ` (advisory ≤ ${recommendedSafeSpeedKmh} km/h)` : ''}. Visibility unverified beyond bend.`
        : `${severity} curve ahead — V2V unavailable, visibility uncertain; ride with caution.`;
    } else if (overRecommended || severity === 'SHARP' || severity === 'MODERATE') {
      riskLevel = 'MODERATE';
      advisoryMessage = safeSeparatePass
        ? `Curve ahead; V2V confirms oncoming vehicle in separate lane (safe pass).`
        : `${severity} curve ahead — visibility unverified without external sensors.`;
    } else {
      riskLevel = 'LOW';
      advisoryMessage = safeSeparatePass
        ? `Gentle curve; V2V peer passing cleanly in separate lane.`
        : `Gentle curve ahead.`;
    }
  }

  return {
    assessment: {
      curveDetected,
      curveId: upcoming?.waypoint.curveId ?? (curveDetected ? 'manual-curve' : null),
      curveName: upcoming?.waypoint.curveName ?? (curveDetected ? 'Curved Road Segment' : null),
      distanceToCurveM,
      roadCurvatureRadPerM: Number(curvature.toFixed(4)),
      curveDirection: curveDetected ? 'RIGHT' : 'STRAIGHT',
      curveSeverity: severity,
      recommendedSafeSpeedKmh,
      currentApproachSpeedKmh: approachSpeedKmh,
      visibilityStatus,
      v2vConflictDetected: activeConflict !== null,
      v2vPeerId: activeConflict?.peerId ?? null,
      v2vConflictTimeSec: activeConflict?.estimatedConflictTimeSec ?? null,
      riskLevel,
      advisoryMessage,
    },
    v2vConflicts,
  };
}
