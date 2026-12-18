import { CONFIG } from '../config.js';
/**
 * Optional bridge to the Python OpenCV/YOLO/ByteTrack AI microservice.
 * The Node.js application remains 100% functional if Python is offline.
 */
export class PythonAiBridgeService {
    status = 'UNAVAILABLE';
    lastCheckedAt = 0;
    lastDetections = [];
    lastDetectionAt = 0;
    enabled = CONFIG.aiServiceEnabled;
    setEnabled(enabled) {
        this.enabled = enabled;
        if (!enabled) {
            this.status = 'UNAVAILABLE';
        }
    }
    isEnabled() {
        return this.enabled;
    }
    getStatus() {
        return this.enabled ? this.status : 'UNAVAILABLE';
    }
    async checkHealth() {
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
            const data = (await res.json());
            this.status = data.status === 'ok' ? 'ONLINE' : 'DEGRADED';
            return this.status;
        }
        catch {
            this.status = 'OFFLINE';
            return this.status;
        }
    }
    ingestExternalDetections(objects) {
        this.lastDetections = objects;
        this.lastDetectionAt = Date.now();
    }
    getFreshDetections(maxAgeMs = 1500) {
        if (!this.enabled || this.status !== 'ONLINE')
            return null;
        if (Date.now() - this.lastDetectionAt > maxAgeMs)
            return null;
        return this.lastDetections;
    }
}
//# sourceMappingURL=aiBridgeService.js.map