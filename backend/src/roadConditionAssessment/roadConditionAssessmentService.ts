import {
  DEFAULT_ISA_THRESHOLDS,
  type CollisionAssessmentFrame,
  type GnssPosition,
  type RoadConditionAssessmentSnapshot,
  type RoadIntelligenceSnapshot,
  type TelemetryFrame,
  type TrafficIntelligenceSnapshot,
} from '@roadguard/shared';

export interface RoadConditionInput {
  timestamp: number;
  sequenceId: number;
  telemetry: TelemetryFrame;
  gnss: GnssPosition;
  road: RoadIntelligenceSnapshot;
  traffic: TrafficIntelligenceSnapshot;
  collision: CollisionAssessmentFrame;
  sensorAccuracyLevel: number;
}

/**
 * Evaluates road curvature, approach speed, traffic conditions, vehicle proximity,
 * collision conflicts, sensor uncertainty, and GNSS accuracy.
 */
export function assessRoadConditions(
  input: RoadConditionInput
): RoadConditionAssessmentSnapshot {
  const gnssAccuracyM = input.gnss.horizontalAccuracyM;
  const gpsAccuracySufficient =
    input.gnss.fixQuality !== 'UNAVAILABLE' &&
    gnssAccuracyM !== null &&
    gnssAccuracyM <= DEFAULT_ISA_THRESHOLDS.maxAcceptableGnssAccuracyM;

  const nearestVehicleDistanceM =
    input.collision.objectRisks.length > 0
      ? Math.min(...input.collision.objectRisks.map((o) => o.distanceM))
      : null;

  const sensorReliability = Number(
    Math.max(
      0,
      Math.min(
        1,
        input.sensorAccuracyLevel *
          (input.road.dataFreshnessOk && !input.telemetry.isStale ? 1 : 0.3) *
          (gpsAccuracySufficient ? 1 : 0.45)
      )
    ).toFixed(2)
  );

  const factors: string[] = [];
  if (!input.road.roadInfoAvailable) factors.push('Road geometry data unavailable');
  if (!gpsAccuracySufficient) factors.push('GPS horizontal accuracy insufficient');
  if (!input.traffic.trafficInfoAvailable) factors.push('Traffic perception unavailable');
  if (input.road.geometryType === 'SHARP_CURVE' || input.road.geometryType === 'HAIRPIN') {
    factors.push(`High curvature (${input.road.curvatureRadPerM.toFixed(3)} rad/m)`);
  } else if (input.road.geometryType === 'INTERSECTION') {
    factors.push('Intersection zone');
  }
  if (input.traffic.densityLevel === 'HEAVY' || input.traffic.densityLevel === 'CONGESTED') {
    factors.push(`${input.traffic.densityLevel.toLowerCase()} traffic`);
  }
  if (input.collision.overallRisk === 'HIGH' || input.collision.overallRisk === 'CRITICAL') {
    factors.push(`Active ${input.collision.overallRisk} collision risk`);
  }

  let overallConditionLabel: RoadConditionAssessmentSnapshot['overallConditionLabel'] =
    'OPTIMAL';
  if (!input.road.roadInfoAvailable && !input.traffic.trafficInfoAvailable) {
    overallConditionLabel = 'UNKNOWN';
  } else if (!gpsAccuracySufficient || !input.road.roadInfoAvailable || input.telemetry.isStale) {
    overallConditionLabel = 'DEGRADED';
  } else if (
    input.collision.overallRisk === 'CRITICAL' ||
    input.collision.overallRisk === 'HIGH' ||
    input.road.geometryType === 'HAIRPIN' ||
    input.traffic.densityLevel === 'CONGESTED'
  ) {
    overallConditionLabel = 'DEMANDING';
  } else if (
    input.road.geometryType !== 'STRAIGHT' ||
    input.traffic.densityLevel !== 'LIGHT' ||
    input.collision.overallRisk === 'MODERATE'
  ) {
    overallConditionLabel = 'CAUTION';
  }

  return {
    timestamp: input.timestamp,
    sequenceId: input.sequenceId,
    roadCurvatureRadPerM: input.road.curvatureRadPerM,
    approachSpeedKmh: input.telemetry.speedKmh,
    trafficDensity: input.traffic.densityLevel,
    nearestVehicleDistanceM:
      nearestVehicleDistanceM !== null ? Number(nearestVehicleDistanceM.toFixed(1)) : null,
    collisionRisk: input.collision.overallRisk,
    gnssAccuracyM,
    gpsAccuracySufficient,
    sensorReliability,
    overallConditionLabel,
    factors,
  };
}
