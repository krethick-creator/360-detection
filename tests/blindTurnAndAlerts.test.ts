import { describe, expect, it } from 'vitest';
import {
  OFFLINE_DEMO_ROUTE,
  enuToLatLon,
  type GnssPosition,
  type V2VBeacon,
} from '@roadguard/shared';
import { evaluateBlindTurnRisk } from '../backend/src/prediction/blindTurnEngine.js';
import { AlertEngine } from '../backend/src/alerts/alertEngine.js';
import { runCollisionPrediction } from '../backend/src/prediction/collisionEngine.js';

function makeGnssAtWaypoint(idx: number, available = true): GnssPosition {
  const wp = OFFLINE_DEMO_ROUTE[idx];
  return {
    timestamp: Date.now(),
    sequenceId: 1,
    source: available ? 'simulation' : 'unavailable',
    fixQuality: available ? 'RTK_FIXED' : 'UNAVAILABLE',
    correctionStatus: available ? 'SIMULATED_RTCM' : 'UNAVAILABLE',
    latitude: available ? wp.latitude : null,
    longitude: available ? wp.longitude : null,
    altitudeM: available ? 920 : null,
    speedMs: available ? 14 : null,
    headingDeg: available ? 45 : null,
    horizontalAccuracyM: available ? 0.05 : null,
    satelliteCount: available ? 16 : 0,
    isStale: !available,
    localEnuM: available ? { eastM: wp.eastM, northM: wp.northM } : null,
  };
}

describe('Blind Turn, V2V, GNSS Degradation & Alert Prioritization', () => {
  it('detects V2V oncoming conflict at blind curve', () => {
    const wp = OFFLINE_DEMO_ROUTE[7];
    const peerLl = enuToLatLon(wp.eastM + 28, wp.northM + 28);
    const peer: V2VBeacon = {
      vehicleId: 'peer-1',
      vehicleLabel: 'Oncoming Car',
      vehicleType: 'CAR',
      latitude: peerLl.latitude,
      longitude: peerLl.longitude,
      speedMs: 14,
      headingDeg: 225, // opposite to 45
      accelerationMs2: 0,
      positionAccuracyM: 0.5,
      laneOffsetM: -1.5, // same lane as ego (-1.6)
      timestamp: Date.now(),
      sequenceId: 1,
      source: 'simulated_peer',
    };

    const { assessment } = evaluateBlindTurnRisk({
      gnss: makeGnssAtWaypoint(7),
      egoSpeedMs: 14,
      overrideCurvatureRadPerM: 0.028,
      v2vAvailable: true,
      v2vPeers: [peer],
      egoLaneOffsetM: -1.6,
    });

    expect(assessment.curveDetected).toBe(true);
    expect(assessment.v2vConflictDetected).toBe(true);
    expect(['HIGH', 'CRITICAL']).toContain(assessment.riskLevel);
  });

  it('does NOT trigger critical conflict when two vehicles approach curve in separate lanes', () => {
    const wp = OFFLINE_DEMO_ROUTE[7];
    // Shift peer 3.6m perpendicular to 45 deg heading (east+2.55, north-2.55) for adjacent lane
    const peerLl = enuToLatLon(wp.eastM + 35 + 2.55, wp.northM + 35 - 2.55);
    const peer: V2VBeacon = {
      vehicleId: 'peer-safe',
      vehicleLabel: 'Safe Oncoming Moto',
      vehicleType: 'MOTORCYCLE',
      latitude: peerLl.latitude,
      longitude: peerLl.longitude,
      speedMs: 12,
      headingDeg: 225,
      accelerationMs2: 0,
      positionAccuracyM: 0.3,
      laneOffsetM: 2.0, // separate lane from ego (-1.6 -> 3.6m separation)
      timestamp: Date.now(),
      sequenceId: 1,
      source: 'simulated_peer',
    };

    const { assessment, v2vConflicts } = evaluateBlindTurnRisk({
      gnss: makeGnssAtWaypoint(7),
      egoSpeedMs: 10,
      overrideCurvatureRadPerM: 0.012,
      v2vAvailable: true,
      v2vPeers: [peer],
      egoLaneOffsetM: -1.6,
    });

    expect(assessment.v2vConflictDetected).toBe(false);
    expect(v2vConflicts[0].separateLanes).toBe(true);
    expect(assessment.visibilityStatus).toBe('V2V_SEPARATE_LANE_PASS');
  });

  it('reverts to uncertain general curve caution when V2V connection is lost', () => {
    const { assessment } = evaluateBlindTurnRisk({
      gnss: makeGnssAtWaypoint(8),
      egoSpeedMs: 15,
      overrideCurvatureRadPerM: 0.028,
      v2vAvailable: false,
      v2vPeers: [],
    });
    expect(assessment.v2vConflictDetected).toBe(false);
    expect(assessment.visibilityStatus).toBe('UNCERTAIN_NO_VISIBILITY_DATA');
    expect(assessment.advisoryMessage).toContain('uncertain');
  });

  it('handles GNSS signal failure and prioritizes alerts without duplicates', () => {
    const alertEngine = new AlertEngine();
    const { assessment: blindTurn } = evaluateBlindTurnRisk({
      gnss: makeGnssAtWaypoint(0, false),
      egoSpeedMs: 15,
      v2vAvailable: false,
      v2vPeers: [],
    });

    const { frame } = runCollisionPrediction({
      timestamp: 1000,
      sequenceId: 1,
      egoSpeedMs: 15,
      egoAccelerationMs2: 0,
      egoHeadingDeg: 0,
      egoEnuM: { eastM: 0, northM: 0 },
      roadCurvatureRadPerM: 0,
      gnssAccuracyM: null,
      cameraAvailable: false,
      dataAgeMs: 0,
      objects: [],
      blindTurn,
    });

    const first = alertEngine.evaluate({
      timestamp: 1000,
      sequenceId: 1,
      collision: frame,
      cameraAvailable: false,
      gnssAvailable: false,
      v2vAvailable: false,
    });

    expect(first.snapshot.activeAlerts.some((a) => a.code === 'CAMERA_SIGNAL_LOST')).toBe(true);
    expect(first.snapshot.activeAlerts.some((a) => a.code === 'GNSS_SIGNAL_LOST')).toBe(true);
    expect(first.snapshot.activeAlerts.some((a) => a.code === 'V2V_CONNECTION_LOST')).toBe(true);
    expect(first.newlyTriggered.length).toBe(3);

    // Immediate second tick within cooldown should suppress duplicate log events
    const second = alertEngine.evaluate({
      timestamp: 1100,
      sequenceId: 2,
      collision: frame,
      cameraAvailable: false,
      gnssAvailable: false,
      v2vAvailable: false,
    });
    expect(second.newlyTriggered.length).toBe(0);
  });
});
