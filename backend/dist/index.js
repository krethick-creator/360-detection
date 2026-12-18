import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { CONFIG } from './config.js';
import { RoadguardDatabase } from './database/sqlite.js';
import { RealtimeHub } from './websocket/realtimeHub.js';
import { createApiRouter } from './routes/apiRouter.js';
export function createRoadguardServer(customDbPath) {
    const app = express();
    app.use(cors({ origin: CONFIG.corsOrigin === '*' ? true : [CONFIG.corsOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'] }));
    app.use(express.json({ limit: '4mb' }));
    fs.mkdirSync(CONFIG.uploadDir, { recursive: true });
    app.use('/uploads', express.static(CONFIG.uploadDir));
    const server = http.createServer(app);
    const io = new SocketIOServer(server, {
        cors: {
            origin: '*',
            methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
        },
    });
    const db = new RoadguardDatabase(customDbPath ?? CONFIG.databasePath);
    const hub = new RealtimeHub(io, db);
    app.use('/api', createApiRouter(db, hub));
    // Serve built frontend in production if present
    const frontendDist = path.resolve(process.cwd(), '../frontend/dist');
    if (fs.existsSync(frontendDist)) {
        app.use(express.static(frontendDist));
        app.get('/{*splat}', (_req, res) => {
            res.sendFile(path.join(frontendDist, 'index.html'));
        });
    }
    return { app, server, io, db, hub };
}
// Start server when executed directly
const isDirectRun = process.argv[1] &&
    (process.argv[1].endsWith('index.ts') || process.argv[1].endsWith('index.js'));
if (isDirectRun) {
    const { server, hub } = createRoadguardServer();
    hub.start();
    server.listen(CONFIG.port, CONFIG.host, () => {
        console.log(`[ROADGUARD 360] Backend listening on http://localhost:${CONFIG.port}`);
    });
}
//# sourceMappingURL=index.js.map