export type SensorHealthState = 'ONLINE' | 'SIMULATED' | 'DEGRADED' | 'OFFLINE' | 'UNAVAILABLE';
export type DataSourceMode = 'simulation' | 'hardware' | 'browser' | 'python_ai' | 'unavailable';
export type GnssFixQuality = 'UNAVAILABLE' | 'GPS_SINGLE' | 'DGPS' | 'RTK_FLOAT' | 'RTK_FIXED';
export type GnssSourceType = 'simulation' | 'browser_geolocation' | 'hardware_serial' | 'unavailable';
export type CorrectionStatus = 'NONE' | 'SIMULATED_RTCM' | 'NTRIP_ACTIVE' | 'UNAVAILABLE';
export interface TelemetryFrame {
    timestamp: number;
    sequenceId: number;
    source: 'simulation' | 'hardware' | 'unavailable';
    speedKmh: number | null;
    speedMs: number | null;
    rpm: number | null;
    maxRpm: number;
    gear: 'N' | '1' | '2' | '3' | '4' | '5' | '6' | null;
    fuelPercent: number | null;
    engineTempC: number | null;
    odometerKm: number;
    tripKm: number;
    leanAngleDeg: number | null;
    throttlePercent: number | null;
    accelerationMs2: number | null;
    absActive: boolean | null;
    tcActive: boolean | null;
    dataAgeMs: number;
    isStale: boolean;
}
export interface GnssPosition {
    timestamp: number;
    sequenceId: number;
    source: GnssSourceType;
    fixQuality: GnssFixQuality;
    correctionStatus: CorrectionStatus;
    latitude: number | null;
    longitude: number | null;
    altitudeM: number | null;
    speedMs: number | null;
    headingDeg: number | null;
    horizontalAccuracyM: number | null;
    satelliteCount: number | null;
    isStale: boolean;
    /** Local ENU coordinates relative to active route origin (meters) */
    localEnuM: {
        eastM: number;
        northM: number;
    } | null;
}
export interface SubsystemStatus {
    id: 'speedometer' | 'imu' | 'cameras' | 'gnss' | 'v2v' | 'canbus' | 'python_ai';
    label: string;
    state: SensorHealthState;
    source: DataSourceMode;
    latencyMs: number | null;
    lastUpdatedAt: number | null;
    message: string;
}
export interface ImuReading {
    timestamp: number;
    sequenceId: number;
    source: 'simulation' | 'hardware' | 'unavailable';
    leanAngleDeg: number | null;
    longitudinalAccelMs2: number | null;
    lateralAccelMs2: number | null;
    yawRateDegPerSec: number | null;
    confidence: number;
    isStale: boolean;
}
export interface SpeedSensorReading {
    timestamp: number;
    sequenceId: number;
    source: 'simulation' | 'hardware' | 'unavailable';
    speedMs: number | null;
    speedKmh: number | null;
    confidence: number;
    isStale: boolean;
}
export interface SensorDiagnosticsSnapshot {
    timestamp: number;
    sequenceId: number;
    overallMode: 'LIVE_REALTIME' | 'SIMULATION' | 'HYBRID' | 'HARDWARE_READY' | 'DEGRADED';
    subsystems: SubsystemStatus[];
    cameras: Array<{
        channel: 'front' | 'rear' | 'left' | 'right' | 'panoramic_360';
        state: SensorHealthState;
        fps: number | null;
        resolution: string | null;
        sourceType: 'simulated_feed' | 'usb' | 'rtsp' | 'video_file' | 'python_ai' | 'unconnected';
    }>;
}
//# sourceMappingURL=telemetry.d.ts.map