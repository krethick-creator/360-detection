import type { GnssPosition, SensorHealthState, TelemetryFrame } from '@roadguard/shared';

/**
 * Modular hardware integration interfaces (Read-Only Prototype Adapters).
 * Designed so real motorcycle hardware can replace simulated data without changing
 * the collision prediction engine or dashboard contracts.
 */

export interface MotorcycleCanAdapter {
  readonly name: string;
  readonly isReadOnly: true;
  connect(): Promise<boolean>;
  disconnect(): Promise<void>;
  getStatus(): SensorHealthState;
  readLatestTelemetry(): Partial<TelemetryFrame> | null;
}

export interface GnssHardwareAdapter {
  readonly name: string;
  connect(port?: string, baudRate?: number): Promise<boolean>;
  disconnect(): Promise<void>;
  getStatus(): SensorHealthState;
  readLatestPosition(): Partial<GnssPosition> | null;
}

export interface RtcmNtripAdapter {
  readonly name: string;
  connect(casterUrl: string): Promise<boolean>;
  disconnect(): Promise<void>;
  isReceivingCorrections(): boolean;
}

export interface CameraStreamAdapter {
  readonly channel: 'front' | 'rear' | 'left' | 'right' | 'panoramic_360';
  readonly sourceType: 'simulated_feed' | 'usb' | 'rtsp' | 'video_file' | 'python_ai' | 'unconnected';
  getStatus(): SensorHealthState;
}

export interface HapticAudioAdapter {
  triggerHaptic(channel: 'LEFT' | 'RIGHT' | 'BOTH', intensity: number): void;
  triggerAudio(code: string): void;
}

/**
 * Prototype Read-Only CAN Bus Adapter stub.
 * Never assumes a proprietary motorcycle CAN ID without hardware documentation.
 */
export class ReadOnlyCanBusStubAdapter implements MotorcycleCanAdapter {
  readonly name = 'Prototype Read-Only CAN Interface (Unconnected)';
  readonly isReadOnly = true as const;
  private connected = false;

  async connect(): Promise<boolean> {
    // Hardware adapter awaiting physical OBD-II / CAN transceiver binding
    this.connected = false;
    return false;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  getStatus(): SensorHealthState {
    return this.connected ? 'ONLINE' : 'UNAVAILABLE';
  }

  readLatestTelemetry(): Partial<TelemetryFrame> | null {
    return null;
  }
}

/**
 * NMEA/SerialPort GNSS Adapter. Dynamically checks if optional `serialport` package is installed
 * and if a port is configured; safely falls back to UNAVAILABLE without breaking the app.
 */
export class SerialGnssAdapter implements GnssHardwareAdapter {
  readonly name = 'SerialPort NMEA-0183 / UBX GNSS Adapter';
  private status: SensorHealthState = 'UNAVAILABLE';
  private latestFix: Partial<GnssPosition> | null = null;
  private portHandle: { close?: (cb?: () => void) => void } | null = null;

  async connect(portPath?: string, baudRate = 115200): Promise<boolean> {
    if (!portPath) {
      this.status = 'UNAVAILABLE';
      return false;
    }
    try {
      // Dynamic import so missing native serialport never prevents startup
      const mod = await import('serialport').catch(() => null);
      if (!mod || !mod.SerialPort) {
        this.status = 'UNAVAILABLE';
        return false;
      }
      const port = new mod.SerialPort({ path: portPath, baudRate, autoOpen: false });
      await new Promise<void>((resolve, reject) => {
        port.open((err: Error | null) => (err ? reject(err) : resolve()));
      });
      this.portHandle = port;
      this.status = 'ONLINE';
      port.on('data', (chunk: Buffer) => {
        const parsed = parseBasicNmeaGgaOrRmc(chunk.toString('utf8'));
        if (parsed) {
          this.latestFix = parsed;
        }
      });
      return true;
    } catch {
      this.status = 'OFFLINE';
      return false;
    }
  }

  async disconnect(): Promise<void> {
    if (this.portHandle?.close) {
      this.portHandle.close();
    }
    this.portHandle = null;
    this.status = 'UNAVAILABLE';
  }

  getStatus(): SensorHealthState {
    return this.status;
  }

  readLatestPosition(): Partial<GnssPosition> | null {
    return this.latestFix;
  }
}

export class NtripRtcmStubAdapter implements RtcmNtripAdapter {
  readonly name = 'NTRIP RTCM 3.x Correction Adapter';
  private active = false;

  async connect(casterUrl: string): Promise<boolean> {
    // Future RTCM v3 socket stream integration
    this.active = Boolean(casterUrl && casterUrl.startsWith('http'));
    return false;
  }

  async disconnect(): Promise<void> {
    this.active = false;
  }

  isReceivingCorrections(): boolean {
    return this.active;
  }
}

/**
 * Parses standard NMEA-0183 $GPGGA / $GNGGA fix quality sentences when hardware GNSS is attached.
 */
export function parseBasicNmeaGgaOrRmc(sentence: string): Partial<GnssPosition> | null {
  const lines = sentence.split(/\r?\n/);
  for (const line of lines) {
    if (!line.startsWith('$GNGGA') && !line.startsWith('$GPGGA')) continue;
    const parts = line.split(',');
    if (parts.length < 10) continue;
    const fixCode = Number(parts[6]);
    const sats = Number(parts[7]) || null;
    const hdop = Number(parts[8]) || null;
    const alt = Number(parts[9]) || null;

    let fixQuality: GnssPosition['fixQuality'] = 'UNAVAILABLE';
    if (fixCode === 1) fixQuality = 'GPS_SINGLE';
    else if (fixCode === 2) fixQuality = 'DGPS';
    else if (fixCode === 4) fixQuality = 'RTK_FIXED';
    else if (fixCode === 5) fixQuality = 'RTK_FLOAT';

    return {
      fixQuality,
      satelliteCount: sats,
      horizontalAccuracyM: hdop !== null ? Number((hdop * 1.2).toFixed(2)) : null,
      altitudeM: alt,
      source: 'hardware_serial',
      correctionStatus:
        fixQuality === 'RTK_FIXED' || fixQuality === 'RTK_FLOAT'
          ? 'NTRIP_ACTIVE'
          : 'NONE',
    };
  }
  return null;
}
