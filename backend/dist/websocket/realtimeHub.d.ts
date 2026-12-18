import type { Server as SocketIOServer } from 'socket.io';
import { type OperatingMode, type RoadConditionAssessmentSnapshot, type RoadIntelligenceSnapshot, type RouteWaypoint, type SimulationStateSnapshot, type SpeedAdvisorySnapshot, type TrafficIntelligenceSnapshot } from '@roadguard/shared';
import type { RoadguardDatabase } from '../database/sqlite.js';
import { SimulationEngine } from '../simulation/simulationEngine.js';
import { CollisionRiskAssessmentService } from '../prediction/collisionRiskAssessmentService.js';
import { AlertEngine } from '../alerts/alertEngine.js';
import { SpeedAdvisoryService } from '../speedAdvisory/speedAdvisoryService.js';
import { LiveOsmRoadService } from '../roadIntelligence/liveOsmService.js';
import { V2VRegistry } from '../services/v2vService.js';
import { PythonAiBridgeService } from '../services/aiBridgeService.js';
export declare class RealtimeHub {
    private io;
    private db;
    readonly simulation: SimulationEngine;
    readonly alertEngine: AlertEngine;
    readonly collisionRiskService: CollisionRiskAssessmentService;
    readonly speedAdvisory: SpeedAdvisoryService;
    readonly liveOsm: LiveOsmRoadService;
    readonly v2vRegistry: V2VRegistry;
    readonly aiBridge: PythonAiBridgeService;
    private canStub;
    private gnssSerial;
    private timer;
    private lastTickTime;
    private sequenceId;
    /** Defaults to LIVE REAL-TIME mode (no sample data unless Simulation Lab is started). */
    private mode;
    private liveBrowserGnss;
    private liveBrowserImu;
    private liveOrigin;
    private liveTripKm;
    private liveTickCount;
    private latestRoad;
    private latestTraffic;
    private latestCondition;
    private latestAdvisory;
    private latestCollisionFrame;
    constructor(io: SocketIOServer, db: RoadguardDatabase);
    getMode(): OperatingMode;
    setMode(nextMode: OperatingMode): void;
    broadcastCollisionReset(): void;
    getLatestPredictions(): import("@roadguard/shared").CollisionPredictionOutput[];
    getStateSnapshot(): SimulationStateSnapshot;
    getActiveRoute(): {
        origin: {
            latitude: number;
            longitude: number;
            altitudeM: number;
        } | null;
        waypoints: RouteWaypoint[];
        mode: OperatingMode;
    };
    private setupSocketHandlers;
    start(): void;
    stop(): void;
    broadcastProfileUpdate(): void;
    getLatestIsaState(): {
        road: RoadIntelligenceSnapshot | null;
        traffic: TrafficIntelligenceSnapshot | null;
        condition: RoadConditionAssessmentSnapshot | null;
        advisory: SpeedAdvisorySnapshot | null;
    };
    broadcastSimulationState(): void;
    private tick;
    /**
     * Real-time live data pipeline (Default).
     * Never fabricates fake vehicles, fake speed, fake fuel/RPM, or fake road limits.
     */
    private tickRealtime;
    private tickSimulation;
    private buildSimDiagnostics;
}
//# sourceMappingURL=realtimeHub.d.ts.map