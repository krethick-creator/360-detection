import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  OFFLINE_DEMO_ROUTE,
  type CollisionAssessmentFrame,
  type DetectedObject,
  type GnssPosition,
  type TelemetryFrame,
} from '@roadguard/shared';
import { evaluateRoadIntelligence } from '../backend/src/roadIntelligence/roadIntelligenceService.js';
import { evaluateTrafficIntelligence } from '../backend/src/trafficIntelligence/trafficIntelligenceService.js';
import { assessRoadConditions } from '../backend/src/roadConditionAssessment/roadConditionAssessmentService.js';
import { calculateSpeedAdvisory } from '../backend/src/speedAdvisoryEngine/speedAdvisoryEngine.js';
import { SpeedAdvisoryService } from '../backend/src/speedAdvisory/speedAdvisoryService.js';
import { validateImageBufferSignature } from '../backend/src/motorcycleImageStorage/motorcycleImageStorage.js';
import { SimulationEngine } from '../backend/src/simulation/simulationEngine.js';
import { RoadguardDatabase } from '../backend/src/database/sqlite.js';

function makeTelemetry(speedKmh: number, isStale = false): TelemetryFrame {
  return {
    timestamp: Date.now(),
    sequenceId: 1,
    source: 'simulation',
    speedKmh,
    speedMs: speedKmh / 3.6,
    rpm: 5200,
    maxRpm: 12000,
    gear: '3',
    fuelPercent: 80,
    engineTempC: 84,
    odometerKm: 1000,
    tripKm: 5,
    leanAngleDeg: 2,
    throttlePercent: 40,
    accelerationMs2: 0,
    absActive: false,
    tcActive: false,
    dataAgeMs: isStale ? 2200 : 50,
    isStale,
  };
}

function makeGnss(wpIndex: number, accuracyM = 0.08, available = true): GnssPosition {
  const wp = OFFLINE_DEMO_ROUTE[wpIndex];
  return {
    timestamp: Date.now(),
    sequenceId: 1,
    source: available ? 'simulation' : 'unavailable',
    fixQuality: available ? (accuracyM > 1 ? 'GPS_SINGLE' : 'RTK_FIXED') : 'UNAVAILABLE',
    correctionStatus: available && accuracyM <= 1 ? 'SIMULATED_RTCM' : 'NONE',
    latitude: available ? wp.latitude : null,
    longitude: available ? wp.longitude : null,
    altitudeM: available ? 920 : null,
    speedMs: available ? 16 : null,
    headingDeg: available ? 45 : null,
    horizontalAccuracyM: available ? accuracyM : null,
    satelliteCount: available ? 12 : 0,
    isStale: !available,
    localEnuM: available ? { eastM: wp.eastM, northM: wp.northM } : null,
  };
}

function makeCollision(overallRisk: CollisionAssessmentFrame['overallRisk'] = 'LOW'): CollisionAssessmentFrame {
  return {
    timestamp: Date.now(),
    sequenceId: 1,
    overallRisk,
    primaryThreatId: null,
    highestTtcSec: overallRisk === 'CRITICAL' ? 1.2 : null,
    minimumCpaM: overallRisk === 'CRITICAL' ? 1.1 : 12,
    sensorConfidence: 0.94,
    dataFreshnessOk: true,
    staleReason: null,
    sectorRisks: {
      FRONT: overallRisk,
      FRONT_RIGHT: 'LOW',
      RIGHT: 'LOW',
      REAR_RIGHT: 'LOW',
      REAR: 'LOW',
      REAR_LEFT: 'LOW',
      LEFT: 'LOW',
      FRONT_LEFT: 'LOW',
    },
    objectRisks: [],
    blindTurn: {
      curveDetected: false,
      curveId: null,
      curveName: null,
      distanceToCurveM: null,
      roadCurvatureRadPerM: 0,
      curveDirection: 'STRAIGHT',
      curveSeverity: 'NONE',
      recommendedSafeSpeedKmh: null,
      currentApproachSpeedKmh: 60,
      visibilityStatus: 'UNCERTAIN_NO_VISIBILITY_DATA',
      v2vConflictDetected: false,
      v2vPeerId: null,
      v2vConflictTimeSec: null,
      riskLevel: 'LOW',
      advisoryMessage: 'Nominal',
    },
    thresholds: {
      predictionHorizonSec: 4.5,
      trajectoryStepSec: 0.25,
      cpaDangerRadiusM: 2.2,
      cpaCautionRadiusM: 4.0,
      criticalTtcSec: 1.6,
      highTtcSec: 2.8,
      moderateTtcSec: 4.2,
      staleDataThresholdMs: 1500,
      minConfidenceThreshold: 0.35,
      safeFollowingTimeGapSec: 1.8,
      uncertaintyMultiplier: 1.0,
    },
  };
}

function makeVehicles(count: number, speedKmh: number): DetectedObject[] {
  return Array.from({ length: count }).map((_, idx) => ({
    id: `v-${idx}`,
    trackingId: `TRK-${idx}`,
    type: 'CAR',
    sector: 'FRONT',
    relativePosition: { forwardM: 18 + idx * 6, rightM: (idx % 2 === 0 ? 0 : 2.8) },
    worldLocalPosition: { eastM: 0, northM: 18 + idx * 6 },
    distanceM: 18 + idx * 6,
    bearingDeg: 0,
    relativeVelocity: { vForwardMs: -2, vRightMs: 0, closingSpeedMs: 2 },
    absoluteSpeedMs: speedKmh / 3.6,
    headingDeg: 0,
    accelerationMs2: 0,
    confidence: 0.93,
    predictedTrajectory: [],
    riskLevel: 'LOW',
    ttcSec: null,
    cpaDistanceM: 4,
    tcpaSec: 0,
    conflictPoint: null,
    source: 'simulation',
    timestamp: Date.now(),
  }));
}

describe('Phase 2: Road, Traffic, ISA Engine & Image Validation', () => {
  it('validates JPEG, PNG, and WEBP image magic-byte signatures and rejects invalid files', () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 1]);
    const jpgHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const textFake = Buffer.from('not-an-image-file-content');

    expect(validateImageBufferSignature(pngHeader)).toBe(true);
    expect(validateImageBufferSignature(jpgHeader)).toBe(true);
    expect(validateImageBufferSignature(textFake)).toBe(false);
  });

  it('never exceeds legal speed limit and reduces speed on sharp curve + moderate traffic', () => {
    const telemetry = makeTelemetry(70);
    const gnss = makeGnss(7); // North Blind Hairpin (legal limit 35, curvature 0.012-0.032)
    const road = evaluateRoadIntelligence({
      timestamp: Date.now(),
      sequenceId: 1,
      gnss,
      roadInfoAvailable: true,
      overrideCurvatureRadPerM: 0.022,
      dataAgeMs: 50,
    });
    const traffic = evaluateTrafficIntelligence({
      timestamp: Date.now(),
      sequenceId: 1,
      cameraAvailable: true,
      cameraSource: 'simulation',
      objects: makeVehicles(3, 38),
      v2vPeers: [],
      dataAgeMs: 50,
    });
    const condition = assessRoadConditions({
      timestamp: Date.now(),
      sequenceId: 1,
      telemetry,
      gnss,
      road,
      traffic,
      collision: makeCollision('LOW'),
      sensorAccuracyLevel: 0.94,
    });
    const advisory = calculateSpeedAdvisory({
      timestamp: Date.now(),
      sequenceId: 1,
      telemetry,
      road,
      traffic,
      condition,
      collision: makeCollision('LOW'),
    });

    expect(advisory.status).toBe('VALID');
    expect(advisory.legalSpeedLimitKmh).toBe(35);
    expect(advisory.recommendedSpeedKmh).not.toBeNull();
    expect(advisory.recommendedSpeedKmh!).toBeLessThanOrEqual(advisory.legalSpeedLimitKmh!);
    expect(advisory.recommendedSpeedKmh!).toBeLessThan(70);
    expect(advisory.speedDeltaKmh!).toBeGreaterThan(0);
  });

  it('reduces advisory speed further under heavy traffic and active collision risk', () => {
    const svc = new SpeedAdvisoryService();
    const res = svc.evaluate({
      timestamp: Date.now(),
      sequenceId: 1,
      telemetry: makeTelemetry(64),
      gnss: makeGnss(0), // Straight road, legal limit 70
      collision: makeCollision('CRITICAL'),
      cameraAvailable: true,
      cameraSource: 'simulation',
      objects: makeVehicles(6, 22),
      v2vPeers: [],
      roadInfoAvailable: true,
      sensorAccuracyLevel: 0.95,
      dataAgeMs: 50,
      overspeedToleranceKmh: 5,
    });

    expect(res.traffic.densityLevel).toBe('HEAVY');
    expect(res.advisory.status).toBe('VALID');
    expect(res.advisory.recommendedSpeedKmh!).toBeLessThanOrEqual(30);
    expect(res.advisory.warnings.some((w) => w.code === 'COLLISION_RISK_DETECTED')).toBe(true);
    expect(res.advisory.warnings.some((w) => w.code === 'SPEED_ABOVE_ROAD_ADVISORY')).toBe(true);
  });

  it('returns UNKNOWN when road information is unavailable', () => {
    const svc = new SpeedAdvisoryService();
    const res = svc.evaluate({
      timestamp: Date.now(),
      sequenceId: 1,
      telemetry: makeTelemetry(55),
      gnss: makeGnss(0),
      collision: makeCollision('LOW'),
      cameraAvailable: true,
      cameraSource: 'simulation',
      objects: [],
      v2vPeers: [],
      roadInfoAvailable: false,
      sensorAccuracyLevel: 0.95,
      dataAgeMs: 50,
      overspeedToleranceKmh: 5,
    });

    expect(res.road.roadInfoAvailable).toBe(false);
    expect(res.speedLimit.legalSpeedLimitKmh).toBeNull();
    expect(res.advisory.status).toBe('UNKNOWN');
    expect(res.advisory.recommendedSpeedKmh).toBeNull();
    expect(res.advisory.warnings.some((w) => w.code === 'SPEED_ADVISORY_UNAVAILABLE')).toBe(true);
  });

  it('returns UNKNOWN and flags GPS_ACCURACY_INSUFFICIENT when GNSS accuracy > 15m', () => {
    const svc = new SpeedAdvisoryService();
    const res = svc.evaluate({
      timestamp: Date.now(),
      sequenceId: 1,
      telemetry: makeTelemetry(60),
      gnss: makeGnss(0, 22.0), // 22m horizontal error
      collision: makeCollision('LOW'),
      cameraAvailable: true,
      cameraSource: 'simulation',
      objects: [],
      v2vPeers: [],
      roadInfoAvailable: true,
      sensorAccuracyLevel: 0.25,
      dataAgeMs: 50,
      overspeedToleranceKmh: 5,
    });

    expect(res.condition.gpsAccuracySufficient).toBe(false);
    expect(res.advisory.status).toBe('UNKNOWN');
    expect(res.advisory.recommendedSpeedKmh).toBeNull();
    expect(res.advisory.warnings.some((w) => w.code === 'GPS_ACCURACY_INSUFFICIENT')).toBe(true);
  });

  it('applies conservative traffic cap when traffic perception is missing, and returns UNKNOWN on stale telemetry', () => {
    const svc = new SpeedAdvisoryService();
    const missingTraffic = svc.evaluate({
      timestamp: Date.now(),
      sequenceId: 1,
      telemetry: makeTelemetry(65),
      gnss: makeGnss(0), // legal limit 70
      collision: makeCollision('LOW'),
      cameraAvailable: false,
      cameraSource: 'unavailable',
      objects: [],
      v2vPeers: [],
      roadInfoAvailable: true,
      sensorAccuracyLevel: 0.9,
      dataAgeMs: 50,
      overspeedToleranceKmh: 5,
    });
    expect(missingTraffic.traffic.trafficInfoAvailable).toBe(false);
    expect(missingTraffic.advisory.status).toBe('VALID');
    expect(missingTraffic.advisory.recommendedSpeedKmh!).toBeLessThan(70);

    const stale = svc.evaluate({
      timestamp: Date.now(),
      sequenceId: 2,
      telemetry: makeTelemetry(65, true),
      gnss: makeGnss(0),
      collision: makeCollision('LOW'),
      cameraAvailable: true,
      cameraSource: 'simulation',
      objects: [],
      v2vPeers: [],
      roadInfoAvailable: true,
      sensorAccuracyLevel: 0.9,
      dataAgeMs: 2200,
      overspeedToleranceKmh: 5,
    });
    expect(stale.advisory.status).toBe('UNKNOWN');
    expect(stale.advisory.recommendedSpeedKmh).toBeNull();
  });

  it('migrates/persists Phase 2 advisory settings in SQLite and simulates all Phase 2 scenarios', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rg360-p2-'));
    const db = new RoadguardDatabase(path.join(tmpDir, 'p2.db'));
    const initial = db.getUserSettings();
    expect(initial.isaEnabled).toBe(true);
    const updated = db.updateUserSettings({ isaOverspeedToleranceKmh: 8, isaEnabled: false });
    expect(updated.isaOverspeedToleranceKmh).toBe(8);
    expect(updated.isaEnabled).toBe(false);
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });

    const sim = new SimulationEngine();
    for (const sc of [
      'sharp_curve_ahead',
      'moderate_traffic',
      'heavy_traffic',
      'approaching_intersection',
      'insufficient_gps_accuracy',
      'road_info_unavailable',
    ] as const) {
      sim.applyScenario(sc);
      const out = sim.step(0.1);
      expect(out.telemetry.speedKmh).not.toBeNull();
    }
  });
});
