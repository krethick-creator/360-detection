import {
  OFFLINE_DEMO_ROUTE,
  type GnssPosition,
  type RoadGeometryType,
  type RoadIntelligenceSnapshot,
  type RoadSegmentSummary,
  type RouteWaypoint,
} from '@roadguard/shared';

function classifyGeometry(
  curvatureRadPerM: number,
  isIntersection?: boolean
): RoadGeometryType {
  if (isIntersection) return 'INTERSECTION';
  if (curvatureRadPerM >= 0.025) return 'HAIRPIN';
  if (curvatureRadPerM >= 0.014) return 'SHARP_CURVE';
  if (curvatureRadPerM >= 0.006) return 'CURVED';
  return 'STRAIGHT';
}

export interface RoadIntelligenceInput {
  timestamp: number;
  sequenceId: number;
  gnss: GnssPosition;
  roadInfoAvailable: boolean;
  overrideCurvatureRadPerM?: number;
  dataAgeMs: number;
  route?: RouteWaypoint[];
}

/**
 * Map-matches GNSS/simulation position onto the OpenStreetMap-compatible road corridor
 * and identifies upcoming curvature, intersections, and legal speed limits.
 * Never assumes road geometry alone verifies forward visibility.
 */
export function evaluateRoadIntelligence(
  input: RoadIntelligenceInput
): RoadIntelligenceSnapshot {
  const route = input.route ?? OFFLINE_DEMO_ROUTE;
  const fresh = input.dataAgeMs <= 1500;

  if (
    !input.roadInfoAvailable ||
    input.gnss.fixQuality === 'UNAVAILABLE' ||
    !input.gnss.localEnuM ||
    route.length === 0
  ) {
    return {
      timestamp: input.timestamp,
      sequenceId: input.sequenceId,
      roadInfoAvailable: false,
      source: 'unavailable',
      mapMatched: false,
      currentSegment: null,
      upcomingSegments: [],
      legalSpeedLimitKmh: null,
      legalLimitSource: 'Unavailable',
      geometryType: 'UNKNOWN',
      curvatureRadPerM: 0,
      distanceToNextCurveM: null,
      distanceToNextIntersectionM: null,
      visibilityVerified: false,
      confidence: 0,
      dataFreshnessOk: fresh,
    };
  }

  // Find nearest waypoint on the corridor (map matching)
  const ego = input.gnss.localEnuM;
  let closestIdx = 0;
  let closestDist = Infinity;
  for (let i = 0; i < route.length; i++) {
    const d = Math.hypot(route[i].eastM - ego.eastM, route[i].northM - ego.northM);
    if (d < closestDist) {
      closestDist = d;
      closestIdx = i;
    }
  }

  const mapMatched = closestDist <= 85;
  const currentWp = route[closestIdx];
  const effectiveCurvature = Math.max(
    currentWp.curvatureRadPerM,
    input.overrideCurvatureRadPerM ?? 0
  );

  const currentGeometry = classifyGeometry(
    effectiveCurvature,
    currentWp.isIntersection
  );

  const currentSegment: RoadSegmentSummary = {
    segmentIndex: currentWp.index,
    distanceAheadM: 0,
    geometryType: currentGeometry,
    curvatureRadPerM: Number(effectiveCurvature.toFixed(4)),
    curveName: currentWp.curveName,
    legalSpeedLimitKmh: currentWp.speedLimitKmh,
    isIntersection: Boolean(currentWp.isIntersection),
  };

  // Build lookahead segments (~220m ahead)
  const upcomingSegments: RoadSegmentSummary[] = [];
  let accumM = 0;
  let distanceToNextCurveM: number | null =
    currentGeometry === 'CURVED' ||
    currentGeometry === 'SHARP_CURVE' ||
    currentGeometry === 'HAIRPIN'
      ? 0
      : null;
  let distanceToNextIntersectionM: number | null = currentWp.isIntersection ? 0 : null;

  for (let step = 1; step <= 4; step++) {
    const prevIdx = (closestIdx + step - 1) % route.length;
    const idx = (closestIdx + step) % route.length;
    const segDist = Math.hypot(
      route[idx].eastM - route[prevIdx].eastM,
      route[idx].northM - route[prevIdx].northM
    );
    accumM += segDist;
    if (accumM > 380) break;

    const wp = route[idx];
    const geom = classifyGeometry(wp.curvatureRadPerM, wp.isIntersection);
    upcomingSegments.push({
      segmentIndex: wp.index,
      distanceAheadM: Math.round(accumM),
      geometryType: geom,
      curvatureRadPerM: Number(wp.curvatureRadPerM.toFixed(4)),
      curveName: wp.curveName,
      legalSpeedLimitKmh: wp.speedLimitKmh,
      isIntersection: Boolean(wp.isIntersection),
    });

    if (
      distanceToNextCurveM === null &&
      (geom === 'CURVED' || geom === 'SHARP_CURVE' || geom === 'HAIRPIN')
    ) {
      distanceToNextCurveM = Math.round(accumM);
    }
    if (distanceToNextIntersectionM === null && wp.isIntersection) {
      distanceToNextIntersectionM = Math.round(accumM);
    }
  }

  // Confidence reflects map-match proximity and GNSS accuracy
  const accPenalty =
    input.gnss.horizontalAccuracyM !== null
      ? Math.min(0.45, input.gnss.horizontalAccuracyM / 35)
      : 0.35;
  const confidence = Number(
    Math.max(0.15, (mapMatched ? 0.96 : 0.55) - accPenalty).toFixed(2)
  );

  return {
    timestamp: input.timestamp,
    sequenceId: input.sequenceId,
    roadInfoAvailable: true,
    source: 'offline_osm_corridor',
    mapMatched,
    currentSegment,
    upcomingSegments,
    legalSpeedLimitKmh: currentWp.speedLimitKmh,
    legalLimitSource: 'Offline OSM Corridor Map Match (Simulated Route)',
    geometryType: currentGeometry,
    curvatureRadPerM: Number(effectiveCurvature.toFixed(4)),
    distanceToNextCurveM,
    distanceToNextIntersectionM,
    visibilityVerified: false,
    confidence,
    dataFreshnessOk: fresh,
  };
}
