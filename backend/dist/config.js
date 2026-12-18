import path from 'node:path';
import dotenv from 'dotenv';
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config();
export const CONFIG = {
    port: Number(process.env.PORT ?? 4000),
    host: process.env.HOST ?? '0.0.0.0',
    corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
    databasePath: path.resolve(process.cwd(), process.env.DATABASE_PATH ?? './data/roadguard360.db'),
    uploadDir: path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? './data/uploads'),
    simulationTickMs: Number(process.env.SIMULATION_TICK_MS ?? 100),
    predictionHorizonSec: Number(process.env.PREDICTION_HORIZON_SEC ?? 4.5),
    staleDataThresholdMs: Number(process.env.STALE_DATA_THRESHOLD_MS ?? 1500),
    aiServiceEnabled: process.env.AI_SERVICE_ENABLED === 'true',
    aiServiceUrl: process.env.AI_SERVICE_URL ?? 'http://127.0.0.1:8000',
    gnssSerialPort: process.env.GNSS_SERIAL_PORT ?? '',
    gnssBaudRate: Number(process.env.GNSS_BAUD_RATE ?? 115200),
    ntripCasterUrl: process.env.NTRIP_CASTER_URL ?? '',
};
//# sourceMappingURL=config.js.map