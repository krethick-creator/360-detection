import type { DetectedObject, SensorHealthState } from '@roadguard/shared';
import { CONFIG } from '../config.js';

interface AiHealthResponse {
  status: string;
  model_loaded: boolean;
  tracker: string;
}

/**
 * Optional bridge to the Python OpenCV/YOLO/ByteTrack AI microservice.
 * The Node.js application remains 100% functional if Python is offline.
 */
export class PythonAiBridgeService {
  private status: SensorHealthState = 'UNAVAILABLE';
  private lastCheckedAt = 0;
  private lastDetections: DetectedObject[] = [];
  private lastDetectionAt = 0;
  private enabled = CONFIG.aiServiceEnabled;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.status = 'UNAVAILABLE';
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getStatus(): SensorHealthState {
    return this.enabled ? this.status : 'UNAVAILABLE';
  }

  async checkHealth(): Promise<SensorHealthState> {
    if (!this.enabled) {
      this.status = 'UNAVAILABLE';
      return this.status;
    }
    const now = Date.now();
    if (now - this.lastCheckedAt < 3000) {
      return this.status;
    }
    this.lastCheckedAt = now;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 900);
      const res = await fetch(`${CONFIG.aiServiceUrl}/health`, {
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        this.status = 'DEGRADED';
        return this.status;
      }
      const data = (await res.json()) as AiHealthResponse;
      this.status = data.status === 'ok' ? 'ONLINE' : 'DEGRADED';
      return this.status;
    } catch {
      this.status = 'OFFLINE';
      return this.status;
    }
  }

  ingestExternalDetections(objects: DetectedObject[]): void {
    this.lastDetections = objects;
    this.lastDetectionAt = Date.now();
  }

  getFreshDetections(maxAgeMs = 1500): DetectedObject[] | null {
    if (!this.enabled || this.status !== 'ONLINE') return null;
    if (Date.now() - this.lastDetectionAt > maxAgeMs) return null;
    return this.lastDetections;
  }
}
