/**
 * Prototype Read-Only CAN Bus Adapter stub.
 * Never assumes a proprietary motorcycle CAN ID without hardware documentation.
 */
export class ReadOnlyCanBusStubAdapter {
    name = 'Prototype Read-Only CAN Interface (Unconnected)';
    isReadOnly = true;
    connected = false;
    async connect() {
        // Hardware adapter awaiting physical OBD-II / CAN transceiver binding
        this.connected = false;
        return false;
    }
    async disconnect() {
        this.connected = false;
    }
    getStatus() {
        return this.connected ? 'ONLINE' : 'UNAVAILABLE';
    }
    readLatestTelemetry() {
        return null;
    }
}
/**
 * NMEA/SerialPort GNSS Adapter. Dynamically checks if optional `serialport` package is installed
 * and if a port is configured; safely falls back to UNAVAILABLE without breaking the app.
 */
export class SerialGnssAdapter {
    name = 'SerialPort NMEA-0183 / UBX GNSS Adapter';
    status = 'UNAVAILABLE';
    latestFix = null;
    portHandle = null;
    async connect(portPath, baudRate = 115200) {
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
            await new Promise((resolve, reject) => {
                port.open((err) => (err ? reject(err) : resolve()));
            });
            this.portHandle = port;
            this.status = 'ONLINE';
            port.on('data', (chunk) => {
                const parsed = parseBasicNmeaGgaOrRmc(chunk.toString('utf8'));
                if (parsed) {
                    this.latestFix = parsed;
                }
            });
            return true;
        }
        catch {
            this.status = 'OFFLINE';
            return false;
        }
    }
    async disconnect() {
        if (this.portHandle?.close) {
            this.portHandle.close();
        }
        this.portHandle = null;
        this.status = 'UNAVAILABLE';
    }
    getStatus() {
        return this.status;
    }
    readLatestPosition() {
        return this.latestFix;
    }
}
export class NtripRtcmStubAdapter {
    name = 'NTRIP RTCM 3.x Correction Adapter';
    active = false;
    async connect(casterUrl) {
        // Future RTCM v3 socket stream integration
        this.active = Boolean(casterUrl && casterUrl.startsWith('http'));
        return false;
    }
    async disconnect() {
        this.active = false;
    }
    isReceivingCorrections() {
        return this.active;
    }
}
/**
 * Parses standard NMEA-0183 $GPGGA / $GNGGA fix quality sentences when hardware GNSS is attached.
 */
export function parseBasicNmeaGgaOrRmc(sentence) {
    const lines = sentence.split(/\r?\n/);
    for (const line of lines) {
        if (!line.startsWith('$GNGGA') && !line.startsWith('$GPGGA'))
            continue;
        const parts = line.split(',');
        if (parts.length < 10)
            continue;
        const fixCode = Number(parts[6]);
        const sats = Number(parts[7]) || null;
        const hdop = Number(parts[8]) || null;
        const alt = Number(parts[9]) || null;
        let fixQuality = 'UNAVAILABLE';
        if (fixCode === 1)
            fixQuality = 'GPS_SINGLE';
        else if (fixCode === 2)
            fixQuality = 'DGPS';
        else if (fixCode === 4)
            fixQuality = 'RTK_FIXED';
        else if (fixCode === 5)
            fixQuality = 'RTK_FLOAT';
        return {
            fixQuality,
            satelliteCount: sats,
            horizontalAccuracyM: hdop !== null ? Number((hdop * 1.2).toFixed(2)) : null,
            altitudeM: alt,
            source: 'hardware_serial',
            correctionStatus: fixQuality === 'RTK_FIXED' || fixQuality === 'RTK_FLOAT'
                ? 'NTRIP_ACTIVE'
                : 'NONE',
        };
    }
    return null;
}
//# sourceMappingURL=hardwareAdapters.js.map