/**
 * Simulated Camera Adapter for each of the 5 channels:
 * front, rear, left, right, panoramic_360.
 * Explicitly reports `sourceType: 'simulated_feed'` so it never claims real camera hardware.
 */
export class SimulatedCameraAdapter {
    channel;
    available = true;
    delayMs = 60;
    constructor(channel) {
        this.channel = channel;
    }
    setState(available, delayMs) {
        this.available = available;
        this.delayMs = delayMs;
    }
    get sourceType() {
        if (!this.available)
            return 'unconnected';
        return 'simulated_feed';
    }
    getStatus() {
        if (!this.available)
            return 'OFFLINE';
        if (this.delayMs > 1500)
            return 'DEGRADED';
        return 'SIMULATED';
    }
}
export class SimulatedGnssAdapter {
    name = 'Simulated GNSS / RTK-GNSS Adapter';
    available = true;
    delayMs = 60;
    latest = null;
    setSample(available, delayMs, pos) {
        this.available = available;
        this.delayMs = delayMs;
        this.latest = pos;
    }
    async connect() {
        return this.available;
    }
    async disconnect() {
        this.available = false;
    }
    getStatus() {
        if (!this.available)
            return 'OFFLINE';
        if (this.delayMs > 1500)
            return 'DEGRADED';
        return 'SIMULATED';
    }
    readLatestPosition() {
        return this.available ? this.latest : null;
    }
}
export class SimulatedImuAdapter {
    name = 'Simulated 6-Axis Motorcycle IMU Adapter';
    available = true;
    delayMs = 60;
    latest = null;
    setReading(available, delayMs, reading) {
        this.available = available;
        this.delayMs = delayMs;
        this.latest = reading;
    }
    getStatus() {
        if (!this.available)
            return 'OFFLINE';
        if (this.delayMs > 1500)
            return 'DEGRADED';
        return 'SIMULATED';
    }
    readImu() {
        return this.available ? this.latest : null;
    }
}
export class SimulatedSpeedSensorAdapter {
    name = 'Simulated Wheel/Hall Speed Sensor Adapter';
    available = true;
    delayMs = 60;
    latest = null;
    setReading(available, delayMs, reading) {
        this.available = available;
        this.delayMs = delayMs;
        this.latest = reading;
    }
    getStatus() {
        if (!this.available)
            return 'OFFLINE';
        if (this.delayMs > 1500)
            return 'DEGRADED';
        return 'SIMULATED';
    }
    readSpeed() {
        return this.available ? this.latest : null;
    }
}
export class SimulatedSensorSuite {
    cameras = {
        front: new SimulatedCameraAdapter('front'),
        rear: new SimulatedCameraAdapter('rear'),
        left: new SimulatedCameraAdapter('left'),
        right: new SimulatedCameraAdapter('right'),
        panoramic_360: new SimulatedCameraAdapter('panoramic_360'),
    };
    gnss = new SimulatedGnssAdapter();
    imu = new SimulatedImuAdapter();
    speedSensor = new SimulatedSpeedSensorAdapter();
}
//# sourceMappingURL=simulatedAdapters.js.map