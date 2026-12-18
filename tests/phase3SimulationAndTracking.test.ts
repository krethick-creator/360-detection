import { describe, expect, it } from 'vitest';
import {
  SIMULATION_SCENARIOS,
  telemetryFrameSchema,
  detectedObjectSchema,
  browserGnssPushSchema,
} from '@roadguard/shared';
import {
  ObjectTrackManager,
  classifyRelativeGeometry,
  computeRelativeVelocityMetrics,
  egoToWorldEnu,
  evaluateSensorFreshness,
  worldEnuToEgo,
} from '../backend/src/simulation/dataProcessing.js';
import { SimulationEngine } from '../backend/src/simulation/simulationEngine.js';

describe('Phase 3: Simulation Engine, Tracking, Geometry & Sensor Adapters', () => {
  it('transforms between ego-body coordinates and world ENU metric coordinates accurately', () => {
    const egoOrigin = { eastM: 100, northM: 200 };
    // Heading 90 deg (East): +forwardM moves East, +rightM moves South (-North)
    const world = egoToWorldEnu({ forwardM: 20, rightM: 5 }, egoOrigin, 90);
    expect(world.eastM).toBeCloseTo(120, 1);
    expect(world.northM).toBeCloseTo(195, 1);

    const backToEgo = worldEnuToEgo(world, egoOrigin, 90);
    expect(backToEgo.forwardM).toBeCloseTo(20, 1);
    expect(backToEgo.rightM).toBeCloseTo(5, 1);
  });

  it('classifies all 8 directional sectors geometrically from relative coordinates', () => {
    expect(classifyRelativeGeometry({ forwardM: 20, rightM: 0 }).sector).toBe('FRONT');
    expect(classifyRelativeGeometry({ forwardM: 15, rightM: 15 }).sector).toBe('FRONT_RIGHT');
    expect(classifyRelativeGeometry({ forwardM: 0, rightM: 18 }).sector).toBe('RIGHT');
    expect(classifyRelativeGeometry({ forwardM: -15, rightM: 15 }).sector).toBe('REAR_RIGHT');
    expect(classifyRelativeGeometry({ forwardM: -20, rightM: 0 }).sector).toBe('REAR');
    expect(classifyRelativeGeometry({ forwardM: -15, rightM: -15 }).sector).toBe('REAR_LEFT');
    expect(classifyRelativeGeometry({ forwardM: 0, rightM: -18 }).sector).toBe('LEFT');
    expect(classifyRelativeGeometry({ forwardM: 15, rightM: -15 }).sector).toBe('FRONT_LEFT');
  });

  it('computes relative velocity for approaching, separating, and stationary objects', () => {
    const approaching = computeRelativeVelocityMetrics({ forwardM: 30, rightM: 0 }, -10, 0);
    expect(approaching.closingSpeedMs).toBeCloseTo(10, 2);

    const movingApart = computeRelativeVelocityMetrics({ forwardM: 30, rightM: 0 }, 8, 0);
    expect(movingApart.closingSpeedMs).toBeCloseTo(-8, 2);

    const stationaryZeroRel = computeRelativeVelocityMetrics({ forwardM: 25, rightM: 0 }, 0, 0);
    expect(stationaryZeroRel.closingSpeedMs).toBe(0);
  });

  it('maintains stable tracking IDs across ticks and expires absent objects after TTL', () => {
    const tracker = new ObjectTrackManager({ expirationMs: 1000, minConfidence: 0.2 });

    const obsBase = {
      key: 'veh-alpha',
      type: 'CAR' as const,
      relativePosition: { forwardM: 30, rightM: 0 },
      worldLocalPosition: { eastM: 0, northM: 30 },
      relVxMs: -5,
      relVyMs: 0,
      absoluteSpeedMs: 12,
      headingDeg: 0,
      accelerationMs2: 0,
      confidence: 0.9,
      source: 'simulation' as const,
      timestamp: 1000,
      dataAgeMs: 0,
      isStale: false,
    };

    const tick1 = tracker.update([obsBase], 1000);
    expect(tick1).toHaveLength(1);
    const assignedId = tick1[0].trackingId;

    const tick2 = tracker.update(
      [{ ...obsBase, relativePosition: { forwardM: 29, rightM: 0 }, timestamp: 1100 }],
      1100
    );
    expect(tick2[0].trackingId).toBe(assignedId);

    // Object disappears at t=1200 -> still within 1000ms hold at t=1800, expired at t=2300
    const held = tracker.update([], 1800);
    expect(held).toHaveLength(1);
    const expired = tracker.update([], 2300);
    expect(expired).toHaveLength(0);
    expect(tracker.getActiveTrackCount()).toBe(0);
  });

  it('scales vehicle displacement proportionally to elapsed time and supports pause/resume/reset', () => {
    const sim = new SimulationEngine();
    sim.applyScenario('rapid_rear_approach');

    // Step 0.1s vs 0.2s
    const s1 = sim.step(0.1);
    const posAfter100ms = s1.objects[0].relativePosition.forwardM;
    const s2 = sim.step(0.2);
    const posAfter300ms = s2.objects[0].relativePosition.forwardM;
    expect(posAfter300ms).toBeGreaterThan(posAfter100ms); // approaching from rear (-30 -> closer to 0)

    // Pause freezes simulation movement and elapsed time
    sim.pause();
    const pausedTime = sim.getStateSnapshot().elapsedSec;
    const sPaused = sim.step(0.25);
    expect(sim.getStateSnapshot().elapsedSec).toBe(pausedTime);
    expect(sPaused.objects[0].relativePosition.forwardM).toBeCloseTo(posAfter300ms, 2);

    // Resume advances again
    sim.start();
    sim.step(0.2);
    expect(sim.getStateSnapshot().elapsedSec).toBeGreaterThan(pausedTime);

    // Reset restores elapsedSec to 0
    sim.reset();
    expect(sim.getStateSnapshot().elapsedSec).toBe(0);
  });

  it('handles sensor failures (camera, GNSS, IMU, speed sensor) and stale data cleanly', () => {
    const sim = new SimulationEngine();
    sim.applyScenario('normal_road');
    sim.updateParameters({
      cameraAvailable: false,
      gnssAvailable: false,
      imuAvailable: false,
      speedSensorAvailable: false,
      sensorDelayMs: 2000,
    });

    const out = sim.step(0.1);
    expect(out.telemetry.speedKmh).toBeNull();
    expect(out.telemetry.leanAngleDeg).toBeNull();
    expect(out.telemetry.isStale).toBe(true);
    expect(out.gnss.fixQuality).toBe('UNAVAILABLE');
    expect(out.objects).toHaveLength(0);
    expect(sim.sensors.cameras.front.getStatus()).toBe('OFFLINE');
    expect(sim.sensors.imu.getStatus()).toBe('OFFLINE');
    expect(sim.sensors.speedSensor.getStatus()).toBe('OFFLINE');
    expect(sim.sensors.gnss.getStatus()).toBe('OFFLINE');
    expect(evaluateSensorFreshness(1000, 3000, 1500).isStale).toBe(true);
  });

  it('validates standardized telemetry, object detection, and GNSS messages with Zod', () => {
    const sim = new SimulationEngine();
    sim.applyScenario('different_vehicle_speeds');
    const out = sim.step(0.1);

    expect(telemetryFrameSchema.safeParse(out.telemetry).success).toBe(true);
    expect(out.objects.length).toBeGreaterThanOrEqual(4);
    for (const obj of out.objects) {
      expect(detectedObjectSchema.safeParse(obj).success).toBe(true);
    }

    // Invalid payloads rejected cleanly
    expect(telemetryFrameSchema.safeParse({ sequenceId: -5 }).success).toBe(false);
    expect(browserGnssPushSchema.safeParse({ latitude: 999, longitude: 0 }).success).toBe(false);
    expect(SIMULATION_SCENARIOS.length).toBe(27);
  });
});
