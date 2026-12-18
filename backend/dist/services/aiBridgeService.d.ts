import type { DetectedObject, SensorHealthState } from '@roadguard/shared';
/**
 * Optional bridge to the Python OpenCV/YOLO/ByteTrack AI microservice.
 * The Node.js application remains 100% functional if Python is offline.
 */
export declare class PythonAiBridgeService {
    private status;
    private lastCheckedAt;
    private lastDetections;
    private lastDetectionAt;
    private enabled;
    setEnabled(enabled: boolean): void;
    isEnabled(): boolean;
    getStatus(): SensorHealthState;
    checkHealth(): Promise<SensorHealthState>;
    ingestExternalDetections(objects: DetectedObject[]): void;
    getFreshDetections(maxAgeMs?: number): DetectedObject[] | null;
}
//# sourceMappingURL=aiBridgeService.d.ts.map