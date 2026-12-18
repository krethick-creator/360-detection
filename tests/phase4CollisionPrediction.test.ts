import { describe, expect, it } from 'vitest';
import {
  DEFAULT_COLLISION_THRESHOLDS,
  collisionPredictionOutputSchema,
  type BlindTurnAssessment,
  type DetectedObject,
} from '@roadguard/shared';
import {
  assessObjectCollisionRisk,
  cartesianToForwardRight,
  classifySectorFromCartesian,
  enuToEgoCartesian,
  forwardRightToCartesian,
  gnssToLocalEnu,
  predictEgoTrajectory,
  predictRelativeTrajectory,
  runCollisionPrediction,
} from '../backend/src/prediction/collisionEngine.js';
import { CollisionRiskAssessmentService } from '../backend/src/prediction/collisionRiskAssessmentService.js';
import { evaluateBlindTurnRisk } from '../backend/src/prediction/blindTurnEngine.js';
import { SimulationEngine } from '../backend/src/simulation/simulationEngine.js';

const NOMINAL_BLIND_TURN: BlindTurnAssessment = {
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
};

function makeObj(overrides: Partial<DetectedObject>): DetectedObject {
  return {
    id: 'obj-p4',
    trackingId: 'TRK-P4',
    type: 'CAR',
    sector: 'FRONT',
    relativePosition: { forwardM: 25, rightM: 0 },
    worldLocalPosition: { eastM: 0, northM: 25 },
    distanceM: 25,
    bearingDeg: 0,
    relativeVelocity: { vForwardMs: -10, vRightMs: 0, closingSpeedMs: 10 },
    absoluteSpeedMs: 6,
    headingDeg: 0,
    accelerationMs2: 0,
    confidence: 0.95,
    predictedTrajectory: [],
    riskLevel: 'LOW',
    ttcSec: null,
    cpaDistanceM: null,
    tcpaSec: null,
    conflictPoint: null,
    source: 'simulation',
    timestamp: 1_700_000_000_000,
    ...overrides,
  };
}

function makeInput(objects: DetectedObject[], overrides: Record<string, unknown> = {}) {
  return {
    timestamp: 1_700_000_000_000,
    sequenceId: 1,
    motorcycleId: 'moto-test-1',
    egoSpeedMs: 16,
    egoAccelerationMs2: 0,
    egoHeadingDeg: 0,
    egoEnuM: { eastM: 0, northM: 0 },
    roadCurvatureRadPerM: 0,
    gnssAccuracyM: 0.25,
    cameraAvailable: true,
    dataAgeMs: 40,
    objects,
    blindTurn: NOMINAL_BLIND_TURN,
    ...overrides,
  };
}

describe('Phase 4 — Coordinate Transforms, Uncertainty, Path Conflicts, & Hysteresis', () => {
  it('converts forward/right <-> Cartesian (X=Forward, Y=Left, Z=Up) and ENU <-> Ego Cartesian accurately', () => {
    const c = forwardRightToCartesian({ forwardM: 12, rightM: 3.5 });
    expect(c).toEqual({ xM: 12, yM: -3.5, zM: 0 });
    expect(cartesianToForwardRight(c)).toEqual({ forwardM: 12, rightM: 3.5 });

    // Ego heading East (90 deg): +10m East is +10m Forward (X=10), +5m North is +5m Left (Y=+5)
    const egoVec = enuToEgoCartesian(10, 5, 90);
    expect(egoVec.xM).toBeCloseTo(10, 3);
    expect(egoVec.yM).toBeCloseTo(5, 3);

    const enu = gnssToLocalEnu(12.9716 + 0.0001, 77.5946, 12.9716, 77.5946);
    expect(enu.northM).toBeGreaterThan(10);
    expect(Math.abs(enu.eastM)).toBeLessThan(0.01);
  });

  it('classifies all 8 direction sectors geometrically from Cartesian (X fwd, Y left)', () => {
    expect(classifySectorFromCartesian(10, 0)).toBe('FRONT');
    expect(classifySectorFromCartesian(10, -10)).toBe('FRONT_RIGHT');
    expect(classifySectorFromCartesian(0, -10)).toBe('RIGHT');
    expect(classifySectorFromCartesian(-10, -10)).toBe('REAR_RIGHT');
    expect(classifySectorFromCartesian(-10, 0)).toBe('REAR');
    expect(classifySectorFromCartesian(-10, 10)).toBe('REAR_LEFT');
    expect(classifySectorFromCartesian(0, 10)).toBe('LEFT');
    expect(classifySectorFromCartesian(10, 10)).toBe('FRONT_LEFT');
  });

  it('computes exact independent CPA (t_CPA, d_CPA) and handles zero/negative closing', () => {
    // r = (20 fwd, -5 left) -> forwardM=20, rightM=+5
    // v = (-10 fwd, 0 left) -> exact analytical t_CPA = 200/100 = 2.0s, d_CPA = 5.0m
    const offsetObj = makeObj({
      relativePosition: { forwardM: 20, rightM: 5 },
      worldLocalPosition: { eastM: 5, northM: 20 },
      distanceM: Math.hypot(20, 5),
      relativeVelocity: { vForwardMs: -10, vRightMs: 0, closingSpeedMs: 8.73 },
    });
    const { assessment } = assessObjectCollisionRisk(
      offsetObj,
      makeInput([offsetObj]),
      DEFAULT_COLLISION_THRESHOLDS
    );
    expect(assessment.tcpaSec).toBeCloseTo(2.0, 1);
    expect(assessment.cpaDistanceM).toBeCloseTo(5.0, 1);
    expect(assessment.intersectionStatus).toBe('SAFE_PASSING');
    expect(assessment.riskLevel).toBe('LOW');

    // Zero relative velocity keeps d_CPA = initial distance and tcpaSec = null
    const zeroRel = makeObj({
      relativePosition: { forwardM: 15, rightM: 4 },
      worldLocalPosition: { eastM: 4, northM: 15 },
      distanceM: Math.hypot(15, 4),
      relativeVelocity: { vForwardMs: 0, vRightMs: 0, closingSpeedMs: 0 },
    });
    const zeroRes = assessObjectCollisionRisk(zeroRel, makeInput([zeroRel]));
    expect(zeroRes.assessment.tcpaSec).toBeNull();
    expect(zeroRes.assessment.cpaDistanceM).toBeCloseTo(Math.hypot(15, 4), 1);
    expect(zeroRes.assessment.intersectionStatus).toBe('PARALLEL_MOVEMENT');

    // Negative t_CPA (moving away) returns null tcpaSec and d_CPA = current separation
    const receding = makeObj({
      relativePosition: { forwardM: 14, rightM: 0 },
      worldLocalPosition: { eastM: 0, northM: 14 },
      distanceM: 14,
      relativeVelocity: { vForwardMs: 6, vRightMs: 0, closingSpeedMs: -6 },
    });
    const recRes = assessObjectCollisionRisk(receding, makeInput([receding]));
    expect(recRes.assessment.tcpaSec).toBeNull();
    expect(recRes.assessment.ttcSec).toBeNull();
    expect(recRes.assessment.cpaDistanceM).toBeCloseTo(14, 1);
    expect(recRes.assessment.riskLevel).toBe('LOW');
  });

  it('grows positional uncertainty monotonically along both ego and object trajectories', () => {
    const input = makeInput([]);
    const egoTraj = predictEgoTrajectory({ ...input, roadCurvatureRadPerM: 0.01 });
    expect(egoTraj.length).toBeGreaterThan(5);
    for (let i = 1; i < egoTraj.length; i++) {
      expect(egoTraj[i].uncertaintyRadiusM!).toBeGreaterThan(egoTraj[i - 1].uncertaintyRadiusM!);
    }

    const obj = makeObj({ confidence: 0.72, accelerationMs2: -2 });
    const objTraj = predictRelativeTrajectory(obj, input);
    for (let i = 1; i < objTraj.length; i++) {
      expect(objTraj[i].uncertaintyRadiusM!).toBeGreaterThan(objTraj[i - 1].uncertaintyRadiusM!);
    }
  });

  it('accounts for acceleration in quadratic TTC reduction under sudden lead braking', () => {
    const steadyObj = makeObj({
      relativePosition: { forwardM: 22, rightM: 0 },
      distanceM: 22,
      relativeVelocity: { vForwardMs: -5, vRightMs: 0, closingSpeedMs: 5 },
      accelerationMs2: 0,
    });
    const brakingObj = makeObj({
      relativePosition: { forwardM: 22, rightM: 0 },
      distanceM: 22,
      relativeVelocity: { vForwardMs: -5, vRightMs: 0, closingSpeedMs: 5 },
      accelerationMs2: -5,
    });
    const steadyRes = assessObjectCollisionRisk(steadyObj, makeInput([steadyObj]));
    const brakingRes = assessObjectCollisionRisk(brakingObj, makeInput([brakingObj]));
    expect(steadyRes.assessment.ttcSec).not.toBeNull();
    expect(brakingRes.assessment.ttcSec).not.toBeNull();
    expect(brakingRes.assessment.ttcSec!).toBeLessThan(steadyRes.assessment.ttcSec!);
  });

  it('distinguishes spatial-only crossing (different arrival times -> LOW) from time-aligned conflict', () => {
    // Ego moves North at 16 m/s (reaches N=24m at t=1.5s).
    // Fast crossing vehicle starts at E=-12m, N=24m heading East (90 deg) at 24 m/s (passes E=0 at t=0.5s!).
    // Time gap = 1.0s at the crossing point -> SPATIAL_PATH_INTERSECTION, NOT a collision.
    const asyncCross = makeObj({
      trackingId: 'TRK-ASYNC',
      relativePosition: { forwardM: 24, rightM: -12 },
      worldLocalPosition: { eastM: -12, northM: 24 },
      distanceM: Math.hypot(24, 12),
      relativeVelocity: { vForwardMs: -16, vRightMs: 24, closingSpeedMs: 3.58 },
      absoluteSpeedMs: 24,
      headingDeg: 90,
      confidence: 0.96,
    });
    const asyncRes = assessObjectCollisionRisk(asyncCross, makeInput([asyncCross]));
    expect(asyncRes.assessment.intersectionStatus).toBe('SPATIAL_PATH_INTERSECTION');
    expect(asyncRes.assessment.riskLevel).toBe('LOW');

    // Sync crossing vehicle starts at E=-18m, N=24m heading East at 12 m/s (reaches E=0 at t=1.5s = same as ego!).
    const syncCross = makeObj({
      trackingId: 'TRK-SYNC',
      relativePosition: { forwardM: 24, rightM: -18 },
      worldLocalPosition: { eastM: -18, northM: 24 },
      distanceM: Math.hypot(24, 18),
      relativeVelocity: { vForwardMs: -16, vRightMs: 12, closingSpeedMs: 20 },
      absoluteSpeedMs: 12,
      headingDeg: 90,
      confidence: 0.96,
    });
    const syncRes = assessObjectCollisionRisk(syncCross, makeInput([syncCross]));
    expect(syncRes.assessment.intersectionStatus).toBe('TIME_ALIGNED_CONFLICT');
    expect(['HIGH', 'CRITICAL']).toContain(syncRes.assessment.riskLevel);
  });

  it('applies risk hysteresis to prevent rapid flickering at boundary thresholds & validates output schema', () => {
    const svc = new CollisionRiskAssessmentService({
      hysteresisHoldMs: 1200,
      downgradeFramesRequired: 3,
    });

    const t0 = 1_700_000_000_000;
    const criticalObj = makeObj({
      relativePosition: { forwardM: 12, rightM: 0 },
      distanceM: 12,
      relativeVelocity: { vForwardMs: -11, vRightMs: 0, closingSpeedMs: 11 },
    });
    const first = svc.evaluate(makeInput([criticalObj], { timestamp: t0, sequenceId: 1 }));
    expect(first.frame.overallRisk).toBe('CRITICAL');
    expect(first.frame.predictions).toHaveLength(1);
    expect(() => collisionPredictionOutputSchema.parse(first.frame.predictions[0])).not.toThrow();

    // Sudden calm bounce 200ms later (e.g. noisy bounding box jitter) must be held by hysteresis
    const calmBounce = makeObj({
      relativePosition: { forwardM: 32, rightM: 0.2 },
      distanceM: 32,
      relativeVelocity: { vForwardMs: 4, vRightMs: 0, closingSpeedMs: -4 },
    });
    const held1 = svc.evaluate(makeInput([calmBounce], { timestamp: t0 + 200, sequenceId: 2 }));
    expect(held1.frame.overallRisk).toBe('CRITICAL');
    expect(held1.riskUpdate.hysteresisActive).toBe(true);

    const held2 = svc.evaluate(makeInput([calmBounce], { timestamp: t0 + 400, sequenceId: 3 }));
    expect(held2.frame.overallRisk).toBe('CRITICAL');

    // After downgradeFramesRequired calmer frames, releases to LOW
    const released = svc.evaluate(makeInput([calmBounce], { timestamp: t0 + 600, sequenceId: 4 }));
    expect(released.frame.overallRisk).toBe('LOW');

    // Low confidence degrades safely to UNKNOWN without holding prior state
    const lowConf = makeObj({ confidence: 0.12 });
    const unk = svc.evaluate(makeInput([lowConf], { timestamp: t0 + 800, sequenceId: 5 }));
    expect(unk.frame.overallRisk).toBe('UNKNOWN');
  });

  it('integrates with SimulationEngine across Section 13 Phase 4 scenarios independently', () => {
    const sim = new SimulationEngine();
    const service = new CollisionRiskAssessmentService();

    const evalScenario = (scenarioId: Parameters<SimulationEngine['applyScenario']>[0], ticks = 5) => {
      service.reset();
      sim.applyScenario(scenarioId);
      let lastFrame;
      for (let i = 1; i <= ticks; i++) {
        const step = sim.step(0.2);
        const simSnap = sim.getStateSnapshot();
        const { assessment: blindTurn } = evaluateBlindTurnRisk({
          gnss: step.gnss,
          egoSpeedMs: step.telemetry.speedMs ?? 0,
          overrideCurvatureRadPerM: step.roadCurvatureRadPerM,
          v2vAvailable: simSnap.params.v2vAvailable,
          v2vPeers: step.v2vPeers,
          egoLaneOffsetM: step.egoLaneOffsetM,
        });
        lastFrame = service.evaluate({
          timestamp: Date.now() + i * 200,
          sequenceId: i,
          egoSpeedMs: step.telemetry.speedMs ?? 0,
          egoAccelerationMs2: step.telemetry.accelerationMs2 ?? 0,
          egoHeadingDeg: step.egoHeadingDeg,
          egoEnuM: step.egoEnuM,
          roadCurvatureRadPerM: step.roadCurvatureRadPerM,
          gnssAccuracyM: step.gnss.horizontalAccuracyM,
          cameraAvailable: simSnap.params.cameraAvailable,
          dataAgeMs: simSnap.params.sensorDelayMs,
          objects: step.objects,
          blindTurn,
        }).frame;
      }
      return lastFrame!;
    };

    expect(evalScenario('parallel_vehicles').overallRisk).toBe('LOW');
    expect(evalScenario('vehicles_moving_away').overallRisk).toBe('LOW');
    expect(['HIGH', 'CRITICAL']).toContain(evalScenario('crossing_path_conflict').overallRisk);
    expect(evalScenario('stale_camera_info').overallRisk).toBe('UNKNOWN');
    expect(evalScenario('camera_failure').overallRisk).toBe('UNKNOWN');
    expect(['HIGH', 'CRITICAL']).toContain(evalScenario('stationary_obstacle', 7).overallRisk);
  });
});
