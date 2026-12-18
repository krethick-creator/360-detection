import { describe, expect, it } from 'vitest';
import type { BlindTurnAssessment, DetectedObject } from '@roadguard/shared';
import {
  assessObjectCollisionRisk,
  runCollisionPrediction,
} from '../backend/src/prediction/collisionEngine.js';
import { DEFAULT_COLLISION_THRESHOLDS } from '@roadguard/shared';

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
    id: 'obj-1',
    trackingId: 'TRK-1',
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
    timestamp: Date.now(),
    ...overrides,
  };
}

function baseInput(objects: DetectedObject[], overrides: Record<string, unknown> = {}) {
  return {
    timestamp: Date.now(),
    sequenceId: 1,
    egoSpeedMs: 16,
    egoAccelerationMs2: 0,
    egoHeadingDeg: 0,
    egoEnuM: { eastM: 0, northM: 0 },
    roadCurvatureRadPerM: 0,
    gnssAccuracyM: 0.1,
    cameraAvailable: true,
    dataAgeMs: 50,
    objects,
    blindTurn: NOMINAL_BLIND_TURN,
    ...overrides,
  };
}

describe('Mathematical Collision Prediction Engine', () => {
  it('computes accurate TTC, CPA, and CRITICAL risk for rapid closing head-on/lead braking', () => {
    const obj = makeObj({
      relativePosition: { forwardM: 14, rightM: 0 },
      distanceM: 14,
      relativeVelocity: { vForwardMs: -11, vRightMs: 0, closingSpeedMs: 11 },
    });
    const res = assessObjectCollisionRisk(
      obj,
      baseInput([obj]),
      DEFAULT_COLLISION_THRESHOLDS
    );
    expect(res.assessment.closingSpeedMs).toBeCloseTo(11, 1);
    expect(res.assessment.cpaDistanceM).toBeLessThan(1.5);
    expect(res.assessment.ttcSec).not.toBeNull();
    expect(res.assessment.ttcSec!).toBeLessThan(1.5);
    expect(res.assessment.pathIntersection).toBe(true);
    expect(res.assessment.riskLevel).toBe('CRITICAL');
  });

  it('detects stationary obstacle ahead as a collision risk', () => {
    const obstacle = makeObj({
      type: 'STATIONARY_OBSTACLE',
      relativePosition: { forwardM: 22, rightM: 0.1 },
      distanceM: 22,
      relativeVelocity: { vForwardMs: -15, vRightMs: 0, closingSpeedMs: 15 },
      absoluteSpeedMs: 0,
    });
    const { frame } = runCollisionPrediction(baseInput([obstacle]));
    expect(frame.overallRisk).toBe('CRITICAL');
    expect(frame.objectRisks[0].ttcSec).toBeLessThan(1.6);
  });

  it('classifies vehicles moving apart as LOW risk with no false TTC', () => {
    const movingAway = makeObj({
      relativePosition: { forwardM: 20, rightM: 0 },
      distanceM: 20,
      relativeVelocity: { vForwardMs: 8, vRightMs: 0, closingSpeedMs: -8 },
    });
    const { frame } = runCollisionPrediction(baseInput([movingAway]));
    expect(frame.overallRisk).toBe('LOW');
    expect(frame.objectRisks[0].closingSpeedMs).toBeLessThan(0);
    expect(frame.objectRisks[0].ttcSec).toBeNull();
    expect(frame.objectRisks[0].cpaDistanceM).toBeCloseTo(20, 1);
  });

  it('classifies parallel vehicles in adjacent lane as LOW risk', () => {
    const parallel = makeObj({
      relativePosition: { forwardM: 8, rightM: 3.4 },
      distanceM: Math.hypot(8, 3.4),
      relativeVelocity: { vForwardMs: 0, vRightMs: 0, closingSpeedMs: 0 },
    });
    const { frame } = runCollisionPrediction(baseInput([parallel]));
    expect(frame.overallRisk).toBe('LOW');
  });

  it('classifies safe passing oncoming vehicle in separate lane as LOW risk', () => {
    const oncomingSeparateLane = makeObj({
      relativePosition: { forwardM: 40, rightM: 3.8 },
      distanceM: Math.hypot(40, 3.8),
      relativeVelocity: { vForwardMs: -28, vRightMs: 0, closingSpeedMs: 27.8 },
      headingDeg: 180,
    });
    const { frame } = runCollisionPrediction(baseInput([oncomingSeparateLane]));
    expect(frame.objectRisks[0].cpaDistanceM).toBeGreaterThan(3.4);
    expect(frame.overallRisk).toBe('LOW');
  });

  it('detects crossing vehicle from left with trajectory intersection', () => {
    const crossing = makeObj({
      relativePosition: { forwardM: 16, rightM: -18 },
      distanceM: Math.hypot(16, 18),
      relativeVelocity: { vForwardMs: -12, vRightMs: 13.5, closingSpeedMs: 18 },
      headingDeg: 90,
    });
    const { frame } = runCollisionPrediction(baseInput([crossing]));
    expect(['HIGH', 'CRITICAL']).toContain(frame.overallRisk);
    expect(frame.objectRisks[0].cpaDistanceM).toBeLessThan(2.5);
  });

  it('returns UNKNOWN when camera perception is missing', () => {
    const { frame } = runCollisionPrediction(
      baseInput([], { cameraAvailable: false })
    );
    expect(frame.overallRisk).toBe('UNKNOWN');
    expect(frame.dataFreshnessOk).toBe(false);
    expect(frame.sectorRisks.FRONT).toBe('UNKNOWN');
  });

  it('returns UNKNOWN when sensor data is stale', () => {
    const obj = makeObj({
      relativePosition: { forwardM: 10, rightM: 0 },
      relativeVelocity: { vForwardMs: -12, vRightMs: 0, closingSpeedMs: 12 },
    });
    const { frame } = runCollisionPrediction(
      baseInput([obj], { dataAgeMs: 2400 })
    );
    expect(frame.overallRisk).toBe('UNKNOWN');
    expect(frame.dataFreshnessOk).toBe(false);
  });
});
