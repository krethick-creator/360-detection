import http from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { RoadguardDatabase } from './database/sqlite.js';
import { RealtimeHub } from './websocket/realtimeHub.js';
export declare function createRoadguardServer(customDbPath?: string): {
    app: import("express-serve-static-core").Express;
    server: http.Server<typeof http.IncomingMessage, typeof http.ServerResponse>;
    io: SocketIOServer<import("socket.io").DefaultEventsMap, import("socket.io").DefaultEventsMap, import("socket.io").DefaultEventsMap, any>;
    db: RoadguardDatabase;
    hub: RealtimeHub;
};
//# sourceMappingURL=index.d.ts.map