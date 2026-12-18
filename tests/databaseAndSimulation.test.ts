import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SIMULATION_SCENARIOS } from '@roadguard/shared';
import { RoadguardDatabase } from '../backend/src/database/sqlite.js';
import { SimulationEngine } from '../backend/src/simulation/simulationEngine.js';

describe('SQLite Persistence and Simulation Engine', () => {
  it('creates, updates, switches, and deletes motorcycle profiles and exports events', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rg360-test-'));
    const dbPath = path.join(tmpDir, 'test.db');
    const db = new RoadguardDatabase(dbPath);

    const p1 = db.createProfile({
      riderName: 'Asha',
      manufacturer: 'Yamaha',
      model: 'R15 V4',
      variant: 'Racing Blue',
      year: 2024,
      colorName: 'Racing Blue',
      accentHex: '#0066FF',
      engineCapacityCc: 155,
      fuelType: 'Petrol',
      odometerKm: 1200,
      frontTyreCondition: 'Good',
      rearTyreCondition: 'Good',
      brakeCondition: 'Good',
      absAvailable: 'Yes',
      tractionControlAvailable: 'Yes',
      lastServiceDate: '2026-01-10',
      overallCondition: 'Excellent',
      customPhotoUrl: null,
      silhouetteKey: 'sport',
      isCustomModel: false,
      specSources: {
        engineCapacityCc: 'user_entered',
        fuelType: 'user_entered',
        absAvailable: 'user_entered',
        tractionControlAvailable: 'user_entered',
      },
    });
    expect(p1.isActive).toBe(true);

    const p2 = db.createProfile({
      riderName: 'Vikram',
      manufacturer: 'Royal Enfield',
      model: 'Hunter 350',
      variant: 'Metro',
      year: 2025,
      colorName: 'Rebel Red',
      accentHex: '#EF4444',
      engineCapacityCc: null,
      fuelType: 'Petrol',
      odometerKm: 500,
      frontTyreCondition: 'Good',
      rearTyreCondition: 'Good',
      brakeCondition: 'Good',
      absAvailable: 'Yes',
      tractionControlAvailable: 'No',
      lastServiceDate: null,
      overallCondition: 'Good',
      customPhotoUrl: null,
      silhouetteKey: 'cruiser',
      isCustomModel: false,
      specSources: {
        engineCapacityCc: 'unavailable',
        fuelType: 'user_entered',
        absAvailable: 'user_entered',
        tractionControlAvailable: 'user_entered',
      },
      isActive: true,
    });

    expect(db.getActiveProfile()?.id).toBe(p2.id);
    db.activateProfile(p1.id);
    expect(db.getActiveProfile()?.id).toBe(p1.id);

    db.recordCollisionEvent({
      timestamp: new Date().toISOString(),
      motorcycleProfileId: p1.id,
      scenarioId: 'rapid_rear_approach',
      motorcycleSpeedKmh: 50,
      objectType: 'CAR',
      objectDirection: 'REAR',
      estimatedDistanceM: 12.4,
      relativeVelocityMs: 11.2,
      cpaDistanceM: 0.4,
      estimatedTtcSec: 1.1,
      riskLevel: 'CRITICAL',
      predictionConfidence: 0.95,
      sensorSource: 'simulation',
      mode: 'simulation',
      alertCode: 'REAR_COLLISION_RISK',
      message: 'Test rear risk',
    });

    const csv = db.exportEventsCsv();
    expect(csv).toContain('REAR_COLLISION_RISK');
    expect(csv).toContain('cpaDistanceM');
    expect(csv).toContain('11.2');
    expect(db.deleteProfile(p1.id)).toBe(true);
    expect(db.getActiveProfile()?.id).toBe(p2.id);

    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('steps through all 27 Phase 1-4 simulation scenarios cleanly', () => {
    const sim = new SimulationEngine();
    expect(SIMULATION_SCENARIOS).toHaveLength(27);

    for (const sc of SIMULATION_SCENARIOS) {
      sim.applyScenario(sc.id);
      const out = sim.step(0.1);
      expect(out.telemetry.speedKmh).not.toBeNull();
      if (sc.id === 'gnss_signal_failure') {
        expect(out.gnss.fixQuality).toBe('UNAVAILABLE');
      }
      if (sc.id === 'camera_failure') {
        expect(out.objects).toHaveLength(0);
      }
    }
  });
});
