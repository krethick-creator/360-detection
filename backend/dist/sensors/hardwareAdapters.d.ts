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
export declare class ReadOnlyCanBusStubAdapter implements MotorcycleCanAdapter {
    readonly name = "Prototype Read-Only CAN Interface (Unconnected)";
    readonly isReadOnly: true;
    private connected;
    connect(): Promise<boolean>;
    disconnect(): Promise<void>;
    getStatus(): SensorHealthState;
    readLatestTelemetry(): Partial<TelemetryFrame> | null;
}
/**
 * NMEA/SerialPort GNSS Adapter. Dynamically checks if optional `serialport` package is installed
 * and if a port is configured; safely falls back to UNAVAILABLE without breaking the app.
 */
export declare class SerialGnssAdapter implements GnssHardwareAdapter {
    readonly name = "SerialPort NMEA-0183 / UBX GNSS Adapter";
    private status;
    private latestFix;
    private portHandle;
    connect(portPath?: string, baudRate?: number): Promise<boolean>;
    disconnect(): Promise<void>;
    getStatus(): SensorHealthState;
    readLatestPosition(): Partial<GnssPosition> | null;
}
export declare class NtripRtcmStubAdapter implements RtcmNtripAdapter {
    readonly name = "NTRIP RTCM 3.x Correction Adapter";
    private active;
    connect(casterUrl: string): Promise<boolean>;
    disconnect(): Promise<void>;
    isReceivingCorrections(): boolean;
}
/**
 * Parses standard NMEA-0183 $GPGGA / $GNGGA fix quality sentences when hardware GNSS is attached.
 */
export declare function parseBasicNmeaGgaOrRmc(sentence: string): Partial<GnssPosition> | null;
//# sourceMappingURL=hardwareAdapters.d.ts.map