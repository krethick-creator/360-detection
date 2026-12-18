import crypto from 'node:crypto';
import type {
  CollisionAssessmentFrame,
  GnssPosition,
  IsaWarning,
  IsaWarningCode,
  RoadConditionAssessmentSnapshot,
  RoadIntelligenceSnapshot,
  SpeedActualUpdate,
  SpeedAdvisorySnapshot,
  SpeedLimitUpdate,
  TelemetryFrame,
  TrafficIntelligenceSnapshot,
} from '@roadguard/shared';
import { evaluateRoadIntelligence } from '../roadIntelligence/roadIntelligenceService.js';
import { evaluateTrafficIntelligence } from '../trafficIntelligence/trafficIntelligenceService.js';
import { assessRoadConditions } from '../roadConditionAssessment/roadConditionAssessmentService.js';
import { calculateSpeedAdvisory } from '../speedAdvisoryEngine/speedAdvisoryEngine.js';

interface IsaCooldownState {
  active: boolean;
  lastTriggeredAt: number;
  lastClearedAt: number;
}

/**
 * Orchestrates Road Intelligence, Traffic Intelligence, Road Condition Assessment,
 * Speed Advisory Calculation, and hysteresis-stabilized ISA warnings.
 */
export class SpeedAdvisoryService {
  private warningStates = new Map<IsaWarningCode, IsaCooldownState>();
  private readonly holdMs = 1200;

  evaluate(params: {
    timestamp: number;
    sequenceId: number;
    telemetry: TelemetryFrame;
    gnss: GnssPosition;
    collision: CollisionAssessmentFrame;
    cameraAvailable: boolean;
    cameraSource: 'simulation' | 'python_ai' | 'unavailable';
    objects: Parameters<typeof evaluateTrafficIntelligence>[0]['objects'];
    v2vPeers: Parameters<typeof evaluateTrafficIntelligence>[0]['v2vPeers'];
    roadInfoAvailable: boolean;
    overrideCurvatureRadPerM?: number;
    sensorAccuracyLevel: number;
    dataAgeMs: number;
    overspeedToleranceKmh: number;
  }): {
    road: RoadIntelligenceSnapshot;
    traffic: TrafficIntelligenceSnapshot;
    condition: RoadConditionAssessmentSnapshot;
    advisory: SpeedAdvisorySnapshot;
    speedActual: SpeedActualUpdate;
    speedLimit: SpeedLimitUpdate;
  } {
    const road = evaluateRoadIntelligence({
      timestamp: params.timestamp,
      sequenceId: params.sequenceId,
      gnss: params.gnss,
      roadInfoAvailable: params.roadInfoAvailable,
      overrideCurvatureRadPerM: params.overrideCurvatureRadPerM,
      dataAgeMs: params.dataAgeMs,
    });

    const traffic = evaluateTrafficIntelligence({
      timestamp: params.timestamp,
      sequenceId: params.sequenceId,
      cameraAvailable: params.cameraAvailable,
      cameraSource: params.cameraSource,
      objects: params.objects,
      v2vPeers: params.v2vPeers,
      dataAgeMs: params.dataAgeMs,
    });

    const condition = assessRoadConditions({
      timestamp: params.timestamp,
      sequenceId: params.sequenceId,
      telemetry: params.telemetry,
      gnss: params.gnss,
      road,
      traffic,
      collision: params.collision,
      sensorAccuracyLevel: params.sensorAccuracyLevel,
    });

    const advisory = calculateSpeedAdvisory({
      timestamp: params.timestamp,
      sequenceId: params.sequenceId,
      telemetry: params.telemetry,
      road,
      traffic,
      condition,
      collision: params.collision,
    });

    advisory.warnings = this.stabilizeWarnings(
      params.timestamp,
      advisory,
      road,
      traffic,
      condition,
      params.collision,
      params.overspeedToleranceKmh
    );

    const speedActual: SpeedActualUpdate = {
      timestamp: params.timestamp,
      sequenceId: params.sequenceId,
      actualSpeedKmh: advisory.actualSpeedKmh,
      source:
        params.telemetry.source === 'unavailable' || params.telemetry.isStale
          ? 'unavailable'
          : params.gnss.source === 'browser_geolocation'
            ? 'gps_gnss'
            : params.telemetry.source,
      confidence: params.telemetry.isStale ? 0 : params.sensorAccuracyLevel,
      dataFreshnessOk: !params.telemetry.isStale,
    };

    const speedLimit: SpeedLimitUpdate = {
      timestamp: params.timestamp,
      sequenceId: params.sequenceId,
      legalSpeedLimitKmh: road.legalSpeedLimitKmh,
      available: road.roadInfoAvailable && road.legalSpeedLimitKmh !== null,
      source: road.legalLimitSource,
      confidence: road.confidence,
      dataFreshnessOk: road.dataFreshnessOk,
    };

    return { road, traffic, condition, advisory, speedActual, speedLimit };
  }

  private stabilizeWarnings(
    now: number,
    advisory: SpeedAdvisorySnapshot,
    road: RoadIntelligenceSnapshot,
    traffic: TrafficIntelligenceSnapshot,
    condition: RoadConditionAssessmentSnapshot,
    collision: CollisionAssessmentFrame,
    overspeedToleranceKmh: number
  ): IsaWarning[] {
    const raw: IsaWarning[] = [];

    if (!condition.gpsAccuracySufficient) {
      raw.push({
        id: 'isa-gps-accuracy',
        code: 'GPS_ACCURACY_INSUFFICIENT',
        title: 'GPS ACCURACY INSUFFICIENT',
        message:
          condition.gnssAccuracyM !== null
            ? `Horizontal uncertainty ±${condition.gnssAccuracyM.toFixed(1)}m exceeds advisory threshold`
            : 'GNSS positioning unavailable for speed advisory',
        severity: 'UNAVAILABLE',
        timestamp: now,
      });
    }

    if (advisory.status !== 'VALID') {
      raw.push({
        id: 'isa-unavailable',
        code: 'SPEED_ADVISORY_UNAVAILABLE',
        title: 'SPEED ADVISORY UNAVAILABLE',
        message: advisory.primaryReason,
        severity: 'UNAVAILABLE',
        timestamp: now,
      });
    } else {
      const delta = advisory.speedDeltaKmh ?? 0;

      if (
        (road.geometryType === 'SHARP_CURVE' ||
          road.geometryType === 'HAIRPIN' ||
          (advisory.constraints.curveApproachCapKmh !== null &&
            advisory.actualSpeedKmh! > advisory.constraints.curveApproachCapKmh + 4)) &&
        delta > 2
      ) {
        raw.push({
          id: 'isa-sharp-curve',
          code: 'REDUCE_SPEED_SHARP_CURVE',
          title: 'REDUCE SPEED — SHARP CURVE AHEAD',
          message: `Recommended ${advisory.recommendedSpeedKmh} km/h (actual ${Math.round(advisory.actualSpeedKmh!)} km/h)`,
          severity: delta > 15 ? 'CRITICAL' : 'ELEVATED',
          timestamp: now,
        });
      }

      if (delta > overspeedToleranceKmh) {
        raw.push({
          id: 'isa-above-advisory',
          code: 'SPEED_ABOVE_ROAD_ADVISORY',
          title: 'SPEED ABOVE ROAD ADVISORY',
          message: `${Math.round(delta)} km/h above recommended ${advisory.recommendedSpeedKmh} km/h (${advisory.primaryReason})`,
          severity: delta > 18 ? 'ELEVATED' : 'CAUTION',
          timestamp: now,
        });
      }

      if (
        road.geometryType === 'INTERSECTION' ||
        (road.distanceToNextIntersectionM !== null && road.distanceToNextIntersectionM <= 90)
      ) {
        raw.push({
          id: 'isa-intersection',
          code: 'INTERSECTION_APPROACHING',
          title: 'INTERSECTION APPROACHING',
          message: `Intersection ${road.distanceToNextIntersectionM ?? 0}m ahead — advisory ${advisory.recommendedSpeedKmh} km/h`,
          severity: delta > 5 ? 'ELEVATED' : 'CAUTION',
          timestamp: now,
        });
      }

      if (
        traffic.trafficInfoAvailable &&
        (traffic.densityLevel === 'MODERATE' ||
          traffic.densityLevel === 'HEAVY' ||
          traffic.densityLevel === 'CONGESTED')
      ) {
        raw.push({
          id: 'isa-traffic',
          code: 'TRAFFIC_DENSITY_INCREASING',
          title: 'TRAFFIC DENSITY INCREASING',
          message: `${traffic.densityLevel} traffic (${traffic.nearbyVehicleCount} nearby) — advisory ${advisory.recommendedSpeedKmh} km/h`,
          severity: traffic.densityLevel === 'CONGESTED' ? 'ELEVATED' : 'CAUTION',
          timestamp: now,
        });
      }

      if (collision.overallRisk === 'HIGH' || collision.overallRisk === 'CRITICAL') {
        raw.push({
          id: 'isa-collision',
          code: 'COLLISION_RISK_DETECTED',
          title: 'COLLISION RISK DETECTED',
          message: `ISA reduced advisory to ${advisory.recommendedSpeedKmh} km/h due to ${collision.overallRisk} threat`,
          severity: collision.overallRisk === 'CRITICAL' ? 'CRITICAL' : 'ELEVATED',
          timestamp: now,
        });
      }
    }

    // Apply hysteresis so active warnings don't rapidly strobe
    const activeCodes = new Set(raw.map((w) => w.code));
    for (const w of raw) {
      const prev = this.warningStates.get(w.code);
      if (!prev || !prev.active) {
        this.warningStates.set(w.code, {
          active: true,
          lastTriggeredAt: now,
          lastClearedAt: 0,
        });
      } else {
        prev.lastClearedAt = 0;
      }
    }
    for (const [code, st] of this.warningStates.entries()) {
      if (!activeCodes.has(code) && st.active) {
        if (st.lastClearedAt === 0) st.lastClearedAt = now;
        else if (now - st.lastClearedAt >= this.holdMs) {
          st.active = false;
        }
      }
    }

    const sevRank = { CRITICAL: 5, ELEVATED: 4, UNAVAILABLE: 3, CAUTION: 2, INFO: 1 };
    return raw
      .map((w) => ({ ...w, id: crypto.randomUUID() }))
      .sort((a, b) => sevRank[b.severity] - sevRank[a.severity]);
  }

  reset(): void {
    this.warningStates.clear();
  }
}
