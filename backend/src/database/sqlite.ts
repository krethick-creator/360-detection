import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type {
  CollisionEventRecord,
  MotorcycleProfile,
  MotorcycleProfileInput,
  UserSettings,
} from '@roadguard/shared';

export class RoadguardDatabase {
  private db: DatabaseSync;

  constructor(dbPath: string) {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS motorcycle_profiles (
        id TEXT PRIMARY KEY,
        rider_name TEXT NOT NULL,
        manufacturer TEXT NOT NULL,
        model TEXT NOT NULL,
        variant TEXT NOT NULL,
        year INTEGER,
        color_name TEXT NOT NULL,
        accent_hex TEXT NOT NULL,
        engine_capacity_cc REAL,
        fuel_type TEXT NOT NULL,
        odometer_km REAL NOT NULL DEFAULT 0,
        front_tyre_condition TEXT NOT NULL,
        rear_tyre_condition TEXT NOT NULL,
        brake_condition TEXT NOT NULL,
        abs_available TEXT NOT NULL,
        traction_control_available TEXT NOT NULL,
        last_service_date TEXT,
        overall_condition TEXT NOT NULL,
        custom_photo_url TEXT,
        silhouette_key TEXT NOT NULL DEFAULT 'generic',
        is_custom_model INTEGER NOT NULL DEFAULT 0,
        spec_sources_json TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS collision_events (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        motorcycle_profile_id TEXT,
        scenario_id TEXT NOT NULL,
        motorcycle_speed_kmh REAL,
        object_type TEXT NOT NULL,
        object_direction TEXT NOT NULL,
        estimated_distance_m REAL,
        estimated_ttc_sec REAL,
        risk_level TEXT NOT NULL,
        prediction_confidence REAL NOT NULL,
        sensor_source TEXT NOT NULL,
        mode TEXT NOT NULL,
        alert_code TEXT NOT NULL,
        message TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS simulation_sessions (
        id TEXT PRIMARY KEY,
        scenario_id TEXT NOT NULL,
        started_at TEXT NOT NULL,
        ended_at TEXT,
        motorcycle_profile_id TEXT,
        max_risk_level TEXT NOT NULL DEFAULT 'LOW'
      );

      CREATE TABLE IF NOT EXISTS user_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        audio_warnings_enabled INTEGER NOT NULL DEFAULT 1,
        haptic_feedback_enabled INTEGER NOT NULL DEFAULT 1,
        browser_geolocation_enabled INTEGER NOT NULL DEFAULT 0,
        speed_unit TEXT NOT NULL DEFAULT 'kmh',
        default_mode TEXT NOT NULL DEFAULT 'demo',
        gnss_source_preference TEXT NOT NULL DEFAULT 'simulation',
        show_predicted_trajectories INTEGER NOT NULL DEFAULT 1,
        python_ai_enabled INTEGER NOT NULL DEFAULT 0,
        isa_enabled INTEGER NOT NULL DEFAULT 1,
        isa_audio_warnings INTEGER NOT NULL DEFAULT 1,
        isa_overspeed_tolerance_kmh REAL NOT NULL DEFAULT 5,
        isa_show_constraint_breakdown INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL
      );
    `);

    // Non-destructive Phase 2 column migrations for existing Phase 1 databases
    const cols = this.db
      .prepare('PRAGMA table_info(user_settings)')
      .all() as Array<{ name: string }>;
    const colNames = new Set(cols.map((c) => c.name));
    if (!colNames.has('isa_enabled')) {
      this.db.exec('ALTER TABLE user_settings ADD COLUMN isa_enabled INTEGER NOT NULL DEFAULT 1;');
    }
    if (!colNames.has('isa_audio_warnings')) {
      this.db.exec('ALTER TABLE user_settings ADD COLUMN isa_audio_warnings INTEGER NOT NULL DEFAULT 1;');
    }
    if (!colNames.has('isa_overspeed_tolerance_kmh')) {
      this.db.exec('ALTER TABLE user_settings ADD COLUMN isa_overspeed_tolerance_kmh REAL NOT NULL DEFAULT 5;');
    }
    if (!colNames.has('isa_show_constraint_breakdown')) {
      this.db.exec('ALTER TABLE user_settings ADD COLUMN isa_show_constraint_breakdown INTEGER NOT NULL DEFAULT 1;');
    }

    // Non-destructive Phase 4 column migrations for collision_events
    const eventCols = this.db
      .prepare('PRAGMA table_info(collision_events)')
      .all() as Array<{ name: string }>;
    const eventColNames = new Set(eventCols.map((c) => c.name));
    if (!eventColNames.has('relative_velocity_ms')) {
      this.db.exec('ALTER TABLE collision_events ADD COLUMN relative_velocity_ms REAL;');
    }
    if (!eventColNames.has('cpa_distance_m')) {
      this.db.exec('ALTER TABLE collision_events ADD COLUMN cpa_distance_m REAL;');
    }

    const existingSettings = this.db
      .prepare('SELECT id FROM user_settings WHERE id = 1')
      .get();
    if (!existingSettings) {
      this.db
        .prepare(
          `INSERT INTO user_settings (
            id, audio_warnings_enabled, haptic_feedback_enabled, browser_geolocation_enabled,
            speed_unit, default_mode, gnss_source_preference, show_predicted_trajectories,
            python_ai_enabled, isa_enabled, isa_audio_warnings, isa_overspeed_tolerance_kmh,
            isa_show_constraint_breakdown, updated_at
          ) VALUES (1, 1, 1, 1, 'kmh', 'cockpit', 'browser_geolocation', 1, 1, 1, 1, 5, 1, ?)`
        )
        .run(new Date().toISOString());
    }
  }

  private mapProfileRow(row: Record<string, unknown>): MotorcycleProfile {
    return {
      id: String(row.id),
      riderName: String(row.rider_name),
      manufacturer: String(row.manufacturer),
      model: String(row.model),
      variant: String(row.variant),
      year: row.year === null ? null : Number(row.year),
      colorName: String(row.color_name),
      accentHex: String(row.accent_hex),
      engineCapacityCc:
        row.engine_capacity_cc === null ? null : Number(row.engine_capacity_cc),
      fuelType: row.fuel_type as MotorcycleProfile['fuelType'],
      odometerKm: Number(row.odometer_km),
      frontTyreCondition: row.front_tyre_condition as MotorcycleProfile['frontTyreCondition'],
      rearTyreCondition: row.rear_tyre_condition as MotorcycleProfile['rearTyreCondition'],
      brakeCondition: row.brake_condition as MotorcycleProfile['brakeCondition'],
      absAvailable: row.abs_available as MotorcycleProfile['absAvailable'],
      tractionControlAvailable:
        row.traction_control_available as MotorcycleProfile['tractionControlAvailable'],
      lastServiceDate: row.last_service_date === null ? null : String(row.last_service_date),
      overallCondition: row.overall_condition as MotorcycleProfile['overallCondition'],
      customPhotoUrl: row.custom_photo_url === null ? null : String(row.custom_photo_url),
      silhouetteKey: row.silhouette_key as MotorcycleProfile['silhouetteKey'],
      isCustomModel: Boolean(row.is_custom_model),
      specSources: JSON.parse(String(row.spec_sources_json)),
      isActive: Boolean(row.is_active),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  listProfiles(): MotorcycleProfile[] {
    const rows = this.db
      .prepare('SELECT * FROM motorcycle_profiles ORDER BY is_active DESC, updated_at DESC')
      .all() as Record<string, unknown>[];
    return rows.map((r) => this.mapProfileRow(r));
  }

  getProfileById(id: string): MotorcycleProfile | null {
    const row = this.db
      .prepare('SELECT * FROM motorcycle_profiles WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.mapProfileRow(row) : null;
  }

  getActiveProfile(): MotorcycleProfile | null {
    const row = this.db
      .prepare('SELECT * FROM motorcycle_profiles WHERE is_active = 1 LIMIT 1')
      .get() as Record<string, unknown> | undefined;
    if (row) return this.mapProfileRow(row);
    const first = this.db
      .prepare('SELECT * FROM motorcycle_profiles ORDER BY updated_at DESC LIMIT 1')
      .get() as Record<string, unknown> | undefined;
    return first ? this.mapProfileRow(first) : null;
  }

  createProfile(input: MotorcycleProfileInput): MotorcycleProfile {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const existingCount = (
      this.db.prepare('SELECT COUNT(*) as cnt FROM motorcycle_profiles').get() as {
        cnt: number;
      }
    ).cnt;
    const shouldActivate = input.isActive ?? existingCount === 0;

    if (shouldActivate) {
      this.db.prepare('UPDATE motorcycle_profiles SET is_active = 0').run();
    }

    this.db
      .prepare(
        `INSERT INTO motorcycle_profiles (
          id, rider_name, manufacturer, model, variant, year, color_name, accent_hex,
          engine_capacity_cc, fuel_type, odometer_km, front_tyre_condition,
          rear_tyre_condition, brake_condition, abs_available, traction_control_available,
          last_service_date, overall_condition, custom_photo_url, silhouette_key,
          is_custom_model, spec_sources_json, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.riderName,
        input.manufacturer,
        input.model,
        input.variant,
        input.year,
        input.colorName,
        input.accentHex,
        input.engineCapacityCc,
        input.fuelType,
        input.odometerKm,
        input.frontTyreCondition,
        input.rearTyreCondition,
        input.brakeCondition,
        input.absAvailable,
        input.tractionControlAvailable,
        input.lastServiceDate,
        input.overallCondition,
        input.customPhotoUrl,
        input.silhouetteKey,
        input.isCustomModel ? 1 : 0,
        JSON.stringify(input.specSources),
        shouldActivate ? 1 : 0,
        now,
        now
      );

    return this.getProfileById(id)!;
  }

  updateProfile(id: string, input: Partial<MotorcycleProfileInput>): MotorcycleProfile | null {
    const existing = this.getProfileById(id);
    if (!existing) return null;

    const merged: MotorcycleProfileInput = {
      riderName: input.riderName ?? existing.riderName,
      manufacturer: input.manufacturer ?? existing.manufacturer,
      model: input.model ?? existing.model,
      variant: input.variant ?? existing.variant,
      year: input.year !== undefined ? input.year : existing.year,
      colorName: input.colorName ?? existing.colorName,
      accentHex: input.accentHex ?? existing.accentHex,
      engineCapacityCc:
        input.engineCapacityCc !== undefined
          ? input.engineCapacityCc
          : existing.engineCapacityCc,
      fuelType: input.fuelType ?? existing.fuelType,
      odometerKm: input.odometerKm ?? existing.odometerKm,
      frontTyreCondition: input.frontTyreCondition ?? existing.frontTyreCondition,
      rearTyreCondition: input.rearTyreCondition ?? existing.rearTyreCondition,
      brakeCondition: input.brakeCondition ?? existing.brakeCondition,
      absAvailable: input.absAvailable ?? existing.absAvailable,
      tractionControlAvailable:
        input.tractionControlAvailable ?? existing.tractionControlAvailable,
      lastServiceDate:
        input.lastServiceDate !== undefined ? input.lastServiceDate : existing.lastServiceDate,
      overallCondition: input.overallCondition ?? existing.overallCondition,
      customPhotoUrl:
        input.customPhotoUrl !== undefined ? input.customPhotoUrl : existing.customPhotoUrl,
      silhouetteKey: input.silhouetteKey ?? existing.silhouetteKey,
      isCustomModel: input.isCustomModel ?? existing.isCustomModel,
      specSources: input.specSources ?? existing.specSources,
      isActive: input.isActive ?? existing.isActive,
    };

    if (merged.isActive) {
      this.db.prepare('UPDATE motorcycle_profiles SET is_active = 0').run();
    }

    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE motorcycle_profiles SET
          rider_name = ?, manufacturer = ?, model = ?, variant = ?, year = ?,
          color_name = ?, accent_hex = ?, engine_capacity_cc = ?, fuel_type = ?,
          odometer_km = ?, front_tyre_condition = ?, rear_tyre_condition = ?,
          brake_condition = ?, abs_available = ?, traction_control_available = ?,
          last_service_date = ?, overall_condition = ?, custom_photo_url = ?,
          silhouette_key = ?, is_custom_model = ?, spec_sources_json = ?,
          is_active = ?, updated_at = ?
        WHERE id = ?`
      )
      .run(
        merged.riderName,
        merged.manufacturer,
        merged.model,
        merged.variant,
        merged.year,
        merged.colorName,
        merged.accentHex,
        merged.engineCapacityCc,
        merged.fuelType,
        merged.odometerKm,
        merged.frontTyreCondition,
        merged.rearTyreCondition,
        merged.brakeCondition,
        merged.absAvailable,
        merged.tractionControlAvailable,
        merged.lastServiceDate,
        merged.overallCondition,
        merged.customPhotoUrl,
        merged.silhouetteKey,
        merged.isCustomModel ? 1 : 0,
        JSON.stringify(merged.specSources),
        merged.isActive ? 1 : 0,
        now,
        id
      );

    return this.getProfileById(id);
  }

  activateProfile(id: string): MotorcycleProfile | null {
    const existing = this.getProfileById(id);
    if (!existing) return null;
    this.db.prepare('UPDATE motorcycle_profiles SET is_active = 0').run();
    this.db
      .prepare('UPDATE motorcycle_profiles SET is_active = 1, updated_at = ? WHERE id = ?')
      .run(new Date().toISOString(), id);
    return this.getProfileById(id);
  }

  deleteProfile(id: string): boolean {
    const existing = this.getProfileById(id);
    if (!existing) return false;
    this.db.prepare('DELETE FROM motorcycle_profiles WHERE id = ?').run(id);
    if (existing.isActive) {
      const next = this.db
        .prepare('SELECT id FROM motorcycle_profiles ORDER BY updated_at DESC LIMIT 1')
        .get() as { id: string } | undefined;
      if (next) {
        this.activateProfile(next.id);
      }
    }
    return true;
  }

  recordCollisionEvent(event: Omit<CollisionEventRecord, 'id'>): CollisionEventRecord {
    const id = crypto.randomUUID();
    this.db
      .prepare(
        `INSERT INTO collision_events (
          id, timestamp, motorcycle_profile_id, scenario_id, motorcycle_speed_kmh,
          object_type, object_direction, estimated_distance_m, relative_velocity_ms, cpa_distance_m,
          estimated_ttc_sec, risk_level, prediction_confidence, sensor_source, mode, alert_code, message
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        event.timestamp,
        event.motorcycleProfileId,
        event.scenarioId,
        event.motorcycleSpeedKmh,
        event.objectType,
        event.objectDirection,
        event.estimatedDistanceM,
        event.relativeVelocityMs ?? null,
        event.cpaDistanceM ?? null,
        event.estimatedTtcSec,
        event.riskLevel,
        event.predictionConfidence,
        event.sensorSource,
        event.mode,
        event.alertCode,
        event.message
      );
    return { id, ...event };
  }

  listCollisionEvents(limit = 200): CollisionEventRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM collision_events ORDER BY timestamp DESC LIMIT ?')
      .all(limit) as Record<string, unknown>[];
    return rows.map((row) => ({
      id: String(row.id),
      timestamp: String(row.timestamp),
      motorcycleProfileId:
        row.motorcycle_profile_id === null ? null : String(row.motorcycle_profile_id),
      scenarioId: String(row.scenario_id),
      motorcycleSpeedKmh:
        row.motorcycle_speed_kmh === null ? null : Number(row.motorcycle_speed_kmh),
      objectType: String(row.object_type),
      objectDirection: String(row.object_direction),
      estimatedDistanceM:
        row.estimated_distance_m === null ? null : Number(row.estimated_distance_m),
      relativeVelocityMs:
        row.relative_velocity_ms === null || row.relative_velocity_ms === undefined
          ? null
          : Number(row.relative_velocity_ms),
      cpaDistanceM:
        row.cpa_distance_m === null || row.cpa_distance_m === undefined
          ? null
          : Number(row.cpa_distance_m),
      estimatedTtcSec:
        row.estimated_ttc_sec === null ? null : Number(row.estimated_ttc_sec),
      riskLevel: row.risk_level as CollisionEventRecord['riskLevel'],
      predictionConfidence: Number(row.prediction_confidence),
      sensorSource: String(row.sensor_source),
      mode: row.mode as 'simulation' | 'hardware',
      alertCode: String(row.alert_code),
      message: String(row.message),
    }));
  }

  clearCollisionEvents(): void {
    this.db.prepare('DELETE FROM collision_events').run();
  }

  exportEventsCsv(): string {
    const events = this.listCollisionEvents(1000);
    const headers = [
      'id',
      'timestamp',
      'motorcycleProfileId',
      'scenarioId',
      'motorcycleSpeedKmh',
      'objectType',
      'objectDirection',
      'estimatedDistanceM',
      'relativeVelocityMs',
      'cpaDistanceM',
      'estimatedTtcSec',
      'riskLevel',
      'predictionConfidence',
      'sensorSource',
      'mode',
      'alertCode',
      'message',
    ];
    const escape = (val: unknown): string => {
      const str = val === null || val === undefined ? '' : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };
    const lines = [
      headers.join(','),
      ...events.map((e) =>
        [
          e.id,
          e.timestamp,
          e.motorcycleProfileId,
          e.scenarioId,
          e.motorcycleSpeedKmh,
          e.objectType,
          e.objectDirection,
          e.estimatedDistanceM,
          e.relativeVelocityMs ?? null,
          e.cpaDistanceM ?? null,
          e.estimatedTtcSec,
          e.riskLevel,
          e.predictionConfidence,
          e.sensorSource,
          e.mode,
          e.alertCode,
          e.message,
        ]
          .map(escape)
          .join(',')
      ),
    ];
    return lines.join('\n');
  }

  getUserSettings(): UserSettings {
    const row = this.db
      .prepare('SELECT * FROM user_settings WHERE id = 1')
      .get() as Record<string, unknown>;
    return {
      audioWarningsEnabled: Boolean(row.audio_warnings_enabled),
      hapticFeedbackEnabled: Boolean(row.haptic_feedback_enabled),
      browserGeolocationEnabled: Boolean(row.browser_geolocation_enabled),
      speedUnit: row.speed_unit as 'kmh' | 'mph',
      defaultMode: row.default_mode as 'cockpit' | 'demo',
      gnssSourcePreference: row.gnss_source_preference as UserSettings['gnssSourcePreference'],
      showPredictedTrajectories: Boolean(row.show_predicted_trajectories),
      pythonAiEnabled: Boolean(row.python_ai_enabled),
      isaEnabled: row.isa_enabled === undefined ? true : Boolean(row.isa_enabled),
      isaAudioWarnings:
        row.isa_audio_warnings === undefined ? true : Boolean(row.isa_audio_warnings),
      isaOverspeedToleranceKmh:
        row.isa_overspeed_tolerance_kmh === undefined
          ? 5
          : Number(row.isa_overspeed_tolerance_kmh),
      isaShowConstraintBreakdown:
        row.isa_show_constraint_breakdown === undefined
          ? true
          : Boolean(row.isa_show_constraint_breakdown),
      updatedAt: String(row.updated_at),
    };
  }

  updateUserSettings(patch: Partial<Omit<UserSettings, 'updatedAt'>>): UserSettings {
    const current = this.getUserSettings();
    const next = { ...current, ...patch, updatedAt: new Date().toISOString() };
    this.db
      .prepare(
        `UPDATE user_settings SET
          audio_warnings_enabled = ?,
          haptic_feedback_enabled = ?,
          browser_geolocation_enabled = ?,
          speed_unit = ?,
          default_mode = ?,
          gnss_source_preference = ?,
          show_predicted_trajectories = ?,
          python_ai_enabled = ?,
          isa_enabled = ?,
          isa_audio_warnings = ?,
          isa_overspeed_tolerance_kmh = ?,
          isa_show_constraint_breakdown = ?,
          updated_at = ?
        WHERE id = 1`
      )
      .run(
        next.audioWarningsEnabled ? 1 : 0,
        next.hapticFeedbackEnabled ? 1 : 0,
        next.browserGeolocationEnabled ? 1 : 0,
        next.speedUnit,
        next.defaultMode,
        next.gnssSourcePreference,
        next.showPredictedTrajectories ? 1 : 0,
        next.pythonAiEnabled ? 1 : 0,
        next.isaEnabled ? 1 : 0,
        next.isaAudioWarnings ? 1 : 0,
        next.isaOverspeedToleranceKmh,
        next.isaShowConstraintBreakdown ? 1 : 0,
        next.updatedAt
      );
    return next;
  }

  startSimulationSession(scenarioId: string, motorcycleProfileId: string | null): string {
    const id = crypto.randomUUID();
    this.db
      .prepare(
        `INSERT INTO simulation_sessions (id, scenario_id, started_at, motorcycle_profile_id)
         VALUES (?, ?, ?, ?)`
      )
      .run(id, scenarioId, new Date().toISOString(), motorcycleProfileId);
    return id;
  }

  close(): void {
    this.db.close();
  }
}
