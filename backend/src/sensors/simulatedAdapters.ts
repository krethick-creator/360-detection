import type {
  GnssPosition,
  ImuReading,
  SensorHealthState,
  SpeedSensorReading,
} from '@roadguard/shared';
import type {
  CameraStreamAdapter,
  GnssHardwareAdapter,
} from './hardwareAdapters.js';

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
export class SimulatedCameraAdapter implements CameraStreamAdapter {
  readonly channel: CameraStreamAdapter['channel'];
  private available = true;
  private delayMs = 60;

  constructor(channel: CameraStreamAdapter['channel']) {
    this.channel = channel;
  }

  setState(available: boolean, delayMs: number): void {
    this.available = available;
    this.delayMs = delayMs;
  }

  get sourceType(): CameraStreamAdapter['sourceType'] {
    if (!this.available) return 'unconnected';
    return 'simulated_feed';
  }

  getStatus(): SensorHealthState {
    if (!this.available) return 'OFFLINE';
    if (this.delayMs > 1500) return 'DEGRADED';
    return 'SIMULATED';
  }
}

export class SimulatedGnssAdapter implements GnssHardwareAdapter {
  readonly name = 'Simulated GNSS / RTK-GNSS Adapter';
  private available = true;
  private delayMs = 60;
  private latest: Partial<GnssPosition> | null = null;

  setSample(available: boolean, delayMs: number, pos: Partial<GnssPosition> | null): void {
    this.available = available;
    this.delayMs = delayMs;
    this.latest = pos;
  }

  async connect(): Promise<boolean> {
    return this.available;
  }

  async disconnect(): Promise<void> {
    this.available = false;
  }

  getStatus(): SensorHealthState {
    if (!this.available) return 'OFFLINE';
    if (this.delayMs > 1500) return 'DEGRADED';
    return 'SIMULATED';
  }

  readLatestPosition(): Partial<GnssPosition> | null {
    return this.available ? this.latest : null;
  }
}

export class SimulatedImuAdapter implements ImuSensorAdapter {
  readonly name = 'Simulated 6-Axis Motorcycle IMU Adapter';
  private available = true;
  private delayMs = 60;
  private latest: ImuReading | null = null;

  setReading(available: boolean, delayMs: number, reading: ImuReading | null): void {
    this.available = available;
    this.delayMs = delayMs;
    this.latest = reading;
  }

  getStatus(): SensorHealthState {
    if (!this.available) return 'OFFLINE';
    if (this.delayMs > 1500) return 'DEGRADED';
    return 'SIMULATED';
  }

  readImu(): ImuReading | null {
    return this.available ? this.latest : null;
  }
}

export class SimulatedSpeedSensorAdapter implements SpeedSensorAdapter {
  readonly name = 'Simulated Wheel/Hall Speed Sensor Adapter';
  private available = true;
  private delayMs = 60;
  private latest: SpeedSensorReading | null = null;

  setReading(available: boolean, delayMs: number, reading: SpeedSensorReading | null): void {
    this.available = available;
    this.delayMs = delayMs;
    this.latest = reading;
  }

  getStatus(): SensorHealthState {
    if (!this.available) return 'OFFLINE';
    if (this.delayMs > 1500) return 'DEGRADED';
    return 'SIMULATED';
  }

  readSpeed(): SpeedSensorReading | null {
    return this.available ? this.latest : null;
  }
}

export class SimulatedSensorSuite {
  readonly cameras = {
    front: new SimulatedCameraAdapter('front'),
    rear: new SimulatedCameraAdapter('rear'),
    left: new SimulatedCameraAdapter('left'),
    right: new SimulatedCameraAdapter('right'),
    panoramic_360: new SimulatedCameraAdapter('panoramic_360'),
  };
  readonly gnss = new SimulatedGnssAdapter();
  readonly imu = new SimulatedImuAdapter();
  readonly speedSensor = new SimulatedSpeedSensorAdapter();
}
