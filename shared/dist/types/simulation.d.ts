import type { DirectionSector, RiskLevel } from './perception.js';
import type { GnssFixQuality } from './telemetry.js';
export type SimulationScenarioId = 'normal_road' | 'rapid_rear_approach' | 'sudden_braking_ahead' | 'approach_from_left' | 'approach_from_right' | 'blind_spot_entry' | 'dangerous_overtaking' | 'blind_curve_two_vehicles' | 'pedestrian_crossing' | 'stationary_obstacle' | 'multiple_vehicles' | 'gnss_signal_failure' | 'camera_failure' | 'v2v_connection_loss' | 'safe_passing' | 'sharp_curve_ahead' | 'moderate_traffic' | 'heavy_traffic' | 'approaching_intersection' | 'insufficient_gps_accuracy' | 'road_info_unavailable' | 'different_vehicle_speeds' | 'changing_road_curvature' | 'parallel_vehicles' | 'vehicles_moving_away' | 'crossing_path_conflict' | 'stale_camera_info';
export interface SimulationScenarioMeta {
    id: SimulationScenarioId;
    index: number;
    name: string;
    description: string;
    category: 'Normal' | 'Collision Risk' | 'Blind Turn & V2V' | 'Degraded Sensors';
}
export interface SimulationParameters {
    scenarioId: SimulationScenarioId;
    motorcycleSpeedKmh: number;
    surroundingVehicleSpeedKmh: number;
    initialVehicleDistanceM: number;
    vehicleDirection: DirectionSector;
    accelerationMs2: number;
    roadCurvatureRadPerM: number;
    sensorAccuracyLevel: number;
    sensorDelayMs: number;
    cameraAvailable: boolean;
    gnssAvailable: boolean;
    gnssFixQuality: GnssFixQuality;
    v2vAvailable: boolean;
    imuAvailable: boolean;
    speedSensorAvailable: boolean;
    roadInfoAvailable: boolean;
    trafficSimDensity: 'auto' | 'light' | 'moderate' | 'heavy';
    timeScale: number;
}
export type OperatingMode = 'realtime' | 'simulation';
export interface SimulationStateSnapshot {
    mode: OperatingMode;
    running: boolean;
    paused: boolean;
    elapsedSec: number;
    tickCount: number;
    params: SimulationParameters;
    routeProgressM: number;
    routeLengthM: number;
}
export interface CollisionEventRecord {
    id: string;
    timestamp: string;
    motorcycleProfileId: string | null;
    scenarioId: string;
    motorcycleSpeedKmh: number | null;
    objectType: string;
    objectDirection: string;
    estimatedDistanceM: number | null;
    relativeVelocityMs?: number | null;
    cpaDistanceM?: number | null;
    estimatedTtcSec: number | null;
    riskLevel: RiskLevel;
    predictionConfidence: number;
    sensorSource: string;
    mode: 'simulation' | 'hardware';
    alertCode: string;
    message: string;
}
export interface UserSettings {
    audioWarningsEnabled: boolean;
    hapticFeedbackEnabled: boolean;
    browserGeolocationEnabled: boolean;
    speedUnit: 'kmh' | 'mph';
    defaultMode: 'cockpit' | 'demo';
    gnssSourcePreference: 'simulation' | 'browser_geolocation' | 'hardware_serial';
    showPredictedTrajectories: boolean;
    pythonAiEnabled: boolean;
    isaEnabled: boolean;
    isaAudioWarnings: boolean;
    isaOverspeedToleranceKmh: number;
    isaShowConstraintBreakdown: boolean;
    updatedAt: string;
}
export interface RouteWaypoint {
    index: number;
    latitude: number;
    longitude: number;
    eastM: number;
    northM: number;
    curvatureRadPerM: number;
    curveId: string | null;
    curveName: string | null;
    speedLimitKmh: number;
    isIntersection?: boolean;
}
//# sourceMappingURL=simulation.d.ts.map