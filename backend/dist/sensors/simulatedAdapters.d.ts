import type { GnssPosition, ImuReading, SensorHealthState, SpeedSensorReading } from '@roadguard/shared';
import type { CameraStreamAdapter, GnssHardwareAdapter } from './hardwareAdapters.js';
export interface ImuSensorAdapter {
    readonly name: string;
    getStatus(): SensorHealthState;
    readImu(): ImuReading | null;
}
export interface SpeedSensorAdapter {
    readonly name: string;
    getStatus(): SensorHealthState;
    readSpeed(): SpeedSensorReading | null;
}
/**
 * Simulated Camera Adapter for each of the 5 channels:
 * front, rear, left, right, panoramic_360.
 * Explicitly reports `sourceType: 'simulated_feed'` so it never claims real camera hardware.
 */
export declare class SimulatedCameraAdapter implements CameraStreamAdapter {
    readonly channel: CameraStreamAdapter['channel'];
    private available;
    private delayMs;
    constructor(channel: CameraStreamAdapter['channel']);
    setState(available: boolean, delayMs: number): void;
    get sourceType(): CameraStreamAdapter['sourceType'];
    getStatus(): SensorHealthState;
}
export declare class SimulatedGnssAdapter implements GnssHardwareAdapter {
    readonly name = "Simulated GNSS / RTK-GNSS Adapter";
    private available;
    private delayMs;
    private latest;
    setSample(available: boolean, delayMs: number, pos: Partial<GnssPosition> | null): void;
    connect(): Promise<boolean>;
    disconnect(): Promise<void>;
    getStatus(): SensorHealthState;
    readLatestPosition(): Partial<GnssPosition> | null;
}
export declare class SimulatedImuAdapter implements ImuSensorAdapter {
    readonly name = "Simulated 6-Axis Motorcycle IMU Adapter";
    private available;
    private delayMs;
    private latest;
    setReading(available: boolean, delayMs: number, reading: ImuReading | null): void;
    getStatus(): SensorHealthState;
    readImu(): ImuReading | null;
}
export declare class SimulatedSpeedSensorAdapter implements SpeedSensorAdapter {
    readonly name = "Simulated Wheel/Hall Speed Sensor Adapter";
    private available;
    private delayMs;
    private latest;
    setReading(available: boolean, delayMs: number, reading: SpeedSensorReading | null): void;
    getStatus(): SensorHealthState;
    readSpeed(): SpeedSensorReading | null;
}
export declare class SimulatedSensorSuite {
    readonly cameras: {
        front: SimulatedCameraAdapter;
        rear: SimulatedCameraAdapter;
        left: SimulatedCameraAdapter;
        right: SimulatedCameraAdapter;
        panoramic_360: SimulatedCameraAdapter;
    };
    readonly gnss: SimulatedGnssAdapter;
    readonly imu: SimulatedImuAdapter;
    readonly speedSensor: SimulatedSpeedSensorAdapter;
}
//# sourceMappingURL=simulatedAdapters.d.ts.map