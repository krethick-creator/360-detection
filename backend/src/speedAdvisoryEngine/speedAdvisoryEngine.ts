import {
  DEFAULT_ISA_THRESHOLDS,
  type CollisionAssessmentFrame,
  type RoadConditionAssessmentSnapshot,
  type RoadIntelligenceSnapshot,
  type SpeedAdvisoryConstraints,
  type SpeedAdvisorySnapshot,
  type SpeedAdvisoryThresholds,
  type TelemetryFrame,
  type TrafficIntelligenceSnapshot,
} from '@roadguard/shared';

export interface SpeedAdvisoryInput {
  timestamp: number;
  sequenceId: number;
  telemetry: TelemetryFrame;
  road: RoadIntelligenceSnapshot;
  traffic: TrafficIntelligenceSnapshot;
  condition: RoadConditionAssessmentSnapshot;
  collision: CollisionAssessmentFrame;
  thresholds?: Partial<SpeedAdvisoryThresholds>;
}

const PROTOTYPE_DISCLAIMER =
  'Experimental Intelligent Speed Advisory prototype. Not a validated safe speed or certified automotive standard.';

function roundDownTo5(val: number): number {
  return Math.max(15, Math.floor(val / 5) * 5);
}

/**
 * Pure mathematical Intelligent Speed Advisory (ISA) engine in TypeScript.
 * Evaluates separate constraints for legal limit, road geometry/curves,
 * intersections, traffic density, collision risk, and sensor reliability.
 *
 * - Never exceeds a reliably established legal speed limit.
 * - Returns UNKNOWN (recommendedSpeedKmh = null) when reliable data is insufficient.
 */
export function calculateSpeedAdvisory(
  input: SpeedAdvisoryInput
): SpeedAdvisorySnapshot {
  const thresholds: SpeedAdvisoryThresholds = {
    ...DEFAULT_ISA_THRESHOLDS,
    ...input.thresholds,
  };

  const actualSpeedKmh =
    input.telemetry.speedKmh !== null && !input.telemetry.isStale
      ? Number(input.telemetry.speedKmh.toFixed(1))
      : null;

  const legalSpeedLimitKmh =
    input.road.roadInfoAvailable && input.road.legalSpeedLimitKmh !== null
      ? input.road.legalSpeedLimitKmh
      : null;

  // Guard: Insufficient or degraded reliability -> do NOT invent a recommended speed
  const insufficientReasons: string[] = [];
  if (!input.road.roadInfoAvailable || legalSpeedLimitKmh === null) {
    insufficientReasons.push('Road speed limit & geometry unavailable');
  }
  if (!input.condition.gpsAccuracySufficient) {
    insufficientReasons.push(
      input.condition.gnssAccuracyM !== null
        ? `GPS accuracy insufficient (±${input.condition.gnssAccuracyM.toFixed(1)}m > ±${thresholds.maxAcceptableGnssAccuracyM}m)`
        : 'GNSS positioning unavailable'
    );
  }
  if (input.telemetry.isStale || actualSpeedKmh === null) {
    insufficientReasons.push('Vehicle speed telemetry stale or unavailable');
  }

  if (insufficientReasons.length > 0) {
    return {
      timestamp: input.timestamp,
      sequenceId: input.sequenceId,
      actualSpeedKmh,
      legalSpeedLimitKmh,
      recommendedSpeedKmh: null,
      speedDeltaKmh: null,
      status:
        !input.road.roadInfoAvailable && actualSpeedKmh === null
          ? 'UNAVAILABLE'
          : 'UNKNOWN',
      confidence: Number((input.condition.sensorReliability * 0.4).toFixed(2)),
      dataFreshnessOk: input.road.dataFreshnessOk && !input.telemetry.isStale,
      source: input.road.source,
      primaryReason: insufficientReasons[0],
      reasons: insufficientReasons,
      constraints: {
        legalLimitCapKmh: legalSpeedLimitKmh,
        roadGeometryCapKmh: null,
        curveApproachCapKmh: null,
        intersectionCapKmh: null,
        trafficCapKmh: null,
        collisionRiskCapKmh: null,
        limitingFactor: 'INSUFFICIENT_DATA',
      },
      thresholds,
      warnings: [],
      disclaimer: PROTOTYPE_DISCLAIMER,
    };
  }

  // At this point legalSpeedLimitKmh and actualSpeedKmh are guaranteed non-null
  const legal = legalSpeedLimitKmh!;
  const actual = actualSpeedKmh!;

  // 1. Legal speed limit constraint
  const legalLimitCapKmh = legal;

  // 2. Road geometry & upcoming curve constraint within lookahead
  let maxCurvature = input.road.curvatureRadPerM;
  let curveLabel = input.road.currentSegment?.curveName ?? null;
  for (const seg of input.road.upcomingSegments) {
    if (seg.distanceAheadM <= thresholds.curveLookaheadM && seg.curvatureRadPerM > maxCurvature) {
      maxCurvature = seg.curvatureRadPerM;
      curveLabel = seg.curveName ?? curveLabel;
    }
  }

  let roadGeometryCapKmh: number | null = legal;
  let curveApproachCapKmh: number | null = null;
  if (maxCurvature >= 0.006) {
    const vCurveKmh = Math.sqrt(thresholds.conservativeLateralAccelMs2 / maxCurvature) * 3.6;
    // Slight conservative margin if GNSS accuracy is moderate (> 3m)
    const accuracyScale =
      input.condition.gnssAccuracyM !== null && input.condition.gnssAccuracyM > 3
        ? 0.92
        : 1.0;
    curveApproachCapKmh = roundDownTo5(Math.min(legal, vCurveKmh * accuracyScale));
    roadGeometryCapKmh = curveApproachCapKmh;
  }

  // 3. Intersection constraint
  let intersectionCapKmh: number | null = null;
  const intersectionNear =
    input.road.geometryType === 'INTERSECTION' ||
    (input.road.distanceToNextIntersectionM !== null &&
      input.road.distanceToNextIntersectionM <= thresholds.intersectionLookaheadM);
  if (intersectionNear) {
    intersectionCapKmh = roundDownTo5(
      Math.min(thresholds.intersectionSpeedCapKmh, legal * 0.8)
    );
  }

  // 4. Traffic density constraint (conservative when traffic perception unavailable)
  let trafficCapKmh: number | null = null;
  if (!input.traffic.trafficInfoAvailable) {
    // Missing traffic info -> conservative 15% reduction from legal limit
    trafficCapKmh = roundDownTo5(legal * 0.85);
  } else {
    switch (input.traffic.densityLevel) {
      case 'MODERATE': {
        const flowCap =
          input.traffic.averageNearbySpeedKmh !== null
            ? input.traffic.averageNearbySpeedKmh + 5
            : legal;
        trafficCapKmh = roundDownTo5(
          Math.min(legal * thresholds.moderateTrafficFactor, flowCap)
        );
        break;
      }
      case 'HEAVY': {
        const flowCap =
          input.traffic.averageNearbySpeedKmh !== null
            ? input.traffic.averageNearbySpeedKmh + 2
            : legal;
        trafficCapKmh = roundDownTo5(
          Math.min(legal * thresholds.heavyTrafficFactor, flowCap)
        );
        break;
      }
      case 'CONGESTED': {
        const flowCap =
          input.traffic.averageNearbySpeedKmh !== null
            ? Math.max(15, input.traffic.averageNearbySpeedKmh)
            : legal * thresholds.congestedTrafficFactor;
        trafficCapKmh = roundDownTo5(
          Math.min(legal * thresholds.congestedTrafficFactor, flowCap)
        );
        break;
      }
      case 'LIGHT':
      default:
        trafficCapKmh = null;
    }
  }

  // 5. Collision risk constraint integrated from Phase 1 Collision Engine
  let collisionRiskCapKmh: number | null = null;
  if (input.collision.overallRisk === 'CRITICAL') {
    collisionRiskCapKmh = roundDownTo5(Math.min(25, Math.max(15, actual * 0.45)));
  } else if (input.collision.overallRisk === 'HIGH') {
    collisionRiskCapKmh = roundDownTo5(Math.min(40, legal * 0.68));
  } else if (input.collision.overallRisk === 'MODERATE') {
    collisionRiskCapKmh = roundDownTo5(legal * 0.85);
  }

  // Select the most restrictive valid constraint (NEVER exceeds legal limit)
  const candidates: Array<{
    factor: SpeedAdvisoryConstraints['limitingFactor'];
    cap: number;
    reason: string;
  }> = [{ factor: 'LEGAL_LIMIT', cap: legalLimitCapKmh, reason: `Legal road speed limit (${legal} km/h)` }];

  if (curveApproachCapKmh !== null) {
    candidates.push({
      factor: 'CURVE_GEOMETRY',
      cap: curveApproachCapKmh,
      reason: curveLabel
        ? `Upcoming curve (${curveLabel})`
        : `Road curvature (${maxCurvature.toFixed(3)} rad/m)`,
    });
  }
  if (intersectionCapKmh !== null) {
    candidates.push({
      factor: 'INTERSECTION',
      cap: intersectionCapKmh,
      reason: 'Intersection approaching',
    });
  }
  if (trafficCapKmh !== null) {
    candidates.push({
      factor: 'TRAFFIC_DENSITY',
      cap: trafficCapKmh,
      reason: !input.traffic.trafficInfoAvailable
        ? 'Traffic perception unavailable (conservative margin)'
        : `${input.traffic.densityLevel.toLowerCase()} traffic conditions`,
    });
  }
  if (collisionRiskCapKmh !== null) {
    candidates.push({
      factor: 'COLLISION_RISK',
      cap: collisionRiskCapKmh,
      reason: `${input.collision.overallRisk} collision risk detected`,
    });
  }

  candidates.sort((a, b) => a.cap - b.cap);
  const winner = candidates[0];
  const recommendedSpeedKmh = Math.min(legal, winner.cap);
  const speedDeltaKmh = Number((actual - recommendedSpeedKmh).toFixed(1));

  const contributingReasons = candidates
    .filter((c) => c.cap <= recommendedSpeedKmh + 10 && c.factor !== 'LEGAL_LIMIT')
    .map((c) => c.reason);
  if (contributingReasons.length === 0) {
    contributingReasons.push(winner.reason);
  }

  const primaryReason =
    contributingReasons.length > 1
      ? contributingReasons.slice(0, 2).join(' and ')
      : contributingReasons[0];

  const confidence = Number(
    Math.min(
      input.road.confidence,
      input.traffic.trafficInfoAvailable ? input.traffic.confidence : 0.65,
      input.condition.sensorReliability
    ).toFixed(2)
  );

  return {
    timestamp: input.timestamp,
    sequenceId: input.sequenceId,
    actualSpeedKmh: actual,
    legalSpeedLimitKmh: legal,
    recommendedSpeedKmh,
    speedDeltaKmh,
    status: 'VALID',
    confidence,
    dataFreshnessOk: input.road.dataFreshnessOk && !input.telemetry.isStale,
    source: `${input.road.source}+${input.traffic.source}`,
    primaryReason,
    reasons: contributingReasons,
    constraints: {
      legalLimitCapKmh,
      roadGeometryCapKmh,
      curveApproachCapKmh,
      intersectionCapKmh,
      trafficCapKmh,
      collisionRiskCapKmh,
      limitingFactor: winner.factor,
    },
    thresholds,
    warnings: [],
    disclaimer: PROTOTYPE_DISCLAIMER,
  };
}
