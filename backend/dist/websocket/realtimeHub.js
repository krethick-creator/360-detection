import { OFFLINE_DEMO_ROUTE, SOCKET_EVENTS, browserGnssPushSchema, browserImuPushSchema, v2vBeaconSchema, } from '@roadguard/shared';
import { CONFIG } from '../config.js';
import { SimulationEngine } from '../simulation/simulationEngine.js';
import { CollisionRiskAssessmentService } from '../prediction/collisionRiskAssessmentService.js';
import { evaluateBlindTurnRisk } from '../prediction/blindTurnEngine.js';
import { AlertEngine } from '../alerts/alertEngine.js';
import { SpeedAdvisoryService } from '../speedAdvisory/speedAdvisoryService.js';
import { LiveOsmRoadService } from '../roadIntelligence/liveOsmService.js';
import { evaluateRoadIntelligence } from '../roadIntelligence/roadIntelligenceService.js';
import { evaluateTrafficIntelligence } from '../trafficIntelligence/trafficIntelligenceService.js';
import { assessRoadConditions } from '../roadConditionAssessment/roadConditionAssessmentService.js';
import { calculateSpeedAdvisory } from '../speedAdvisoryEngine/speedAdvisoryEngine.js';
import { V2VRegistry } from '../services/v2vService.js';
import { PythonAiBridgeService } from '../services/aiBridgeService.js';
import { ReadOnlyCanBusStubAdapter, SerialGnssAdapter, } from '../sensors/hardwareAdapters.js';
function haversineMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos((lat1 * Math.PI) / 180) *
            Math.cos((lat2 * Math.PI) / 180) *
            Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function computeBearingDeg(lat1, lon1, lat2, lon2) {
    const y = Math.sin(((lon2 - lon1) * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180);
    const x = Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
        Math.sin((lat1 * Math.PI) / 180) *
            Math.cos((lat2 * Math.PI) / 180) *
            Math.cos(((lon2 - lon1) * Math.PI) / 180);
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
export class RealtimeHub {
    io;
    db;
    simulation;
    alertEngine;
    collisionRiskService;
    speedAdvisory;
    liveOsm;
    v2vRegistry;
    aiBridge;
    canStub = new ReadOnlyCanBusStubAdapter();
    gnssSerial = new SerialGnssAdapter();
    timer = null;
    lastTickTime = Date.now();
    sequenceId = 0;
    /** Defaults to LIVE REAL-TIME mode (no sample data unless Simulation Lab is started). */
    mode = 'realtime';
    liveBrowserGnss = null;
    liveBrowserImu = null;
    liveOrigin = null;
    liveTripKm = 0;
    liveTickCount = 0;
    latestRoad = null;
    latestTraffic = null;
    latestCondition = null;
    latestAdvisory = null;
    latestCollisionFrame = null;
    constructor(io, db) {
        this.io = io;
        this.db = db;
        this.simulation = new SimulationEngine();
        this.alertEngine = new AlertEngine();
        this.collisionRiskService = new CollisionRiskAssessmentService();
        this.speedAdvisory = new SpeedAdvisoryService();
        this.liveOsm = new LiveOsmRoadService();
        this.v2vRegistry = new V2VRegistry();
        this.aiBridge = new PythonAiBridgeService();
        const active = this.db.getActiveProfile();
        if (active) {
            this.simulation.setBaseOdometer(active.odometerKm);
        }
        const settings = this.db.getUserSettings();
        this.simulation.setUseBrowserGnss(settings.browserGeolocationEnabled ||
            settings.gnssSourcePreference === 'browser_geolocation');
        this.aiBridge.setEnabled(settings.pythonAiEnabled);
        if (CONFIG.gnssSerialPort) {
            void this.gnssSerial.connect(CONFIG.gnssSerialPort, CONFIG.gnssBaudRate);
        }
        this.setupSocketHandlers();
    }
    getMode() {
        return this.mode;
    }
    setMode(nextMode) {
        if (this.mode !== nextMode) {
            this.mode = nextMode;
            this.alertEngine.reset();
            this.collisionRiskService.reset();
            this.speedAdvisory.reset();
            this.broadcastCollisionReset();
        }
    }
    broadcastCollisionReset() {
        this.latestCollisionFrame = null;
        this.io.emit(SOCKET_EVENTS.COLLISION_PREDICTION_RESET, {
            timestamp: Date.now(),
            sequenceId: this.sequenceId,
        });
    }
    getLatestPredictions() {
        return this.latestCollisionFrame?.predictions ?? [];
    }
    getStateSnapshot() {
        if (this.mode === 'simulation') {
            return this.simulation.getStateSnapshot();
        }
        const simSnap = this.simulation.getStateSnapshot();
        return {
            ...simSnap,
            mode: 'realtime',
            running: false,
            paused: true,
            tickCount: this.liveTickCount,
        };
    }
    getActiveRoute() {
        if (this.mode === 'simulation') {
            return {
                origin: {
                    latitude: OFFLINE_DEMO_ROUTE[0].latitude,
                    longitude: OFFLINE_DEMO_ROUTE[0].longitude,
                    altitudeM: 920,
                },
                waypoints: OFFLINE_DEMO_ROUTE,
                mode: 'simulation',
            };
        }
        const cached = this.liveOsm.getCachedRoute();
        const origin = cached.origin ?? this.liveOrigin;
        return {
            origin: origin
                ? { latitude: origin.lat, longitude: origin.lon, altitudeM: 0 }
                : null,
            waypoints: cached.waypoints,
            mode: 'realtime',
        };
    }
    setupSocketHandlers() {
        this.io.on('connection', (socket) => {
            const activeProfile = this.db.getActiveProfile();
            socket.emit(SOCKET_EVENTS.PROFILE_UPDATE, activeProfile);
            socket.emit(SOCKET_EVENTS.MOTORCYCLE_PROFILE_UPDATE, activeProfile);
            const snap = this.getStateSnapshot();
            socket.emit(SOCKET_EVENTS.SIMULATION_UPDATE, snap);
            socket.emit(SOCKET_EVENTS.SIMULATION_STATUS, snap);
            if (this.latestAdvisory) {
                socket.emit(SOCKET_EVENTS.SPEED_ADVISORY_UPDATE, this.latestAdvisory);
            }
            if (this.latestRoad) {
                socket.emit(SOCKET_EVENTS.ROAD_CONDITION_UPDATE, {
                    road: this.latestRoad,
                    condition: this.latestCondition,
                });
            }
            if (this.latestTraffic) {
                socket.emit(SOCKET_EVENTS.TRAFFIC_CONDITION_UPDATE, this.latestTraffic);
            }
            socket.on(SOCKET_EVENTS.V2V_PEER_BEACON, (raw) => {
                const parsed = v2vBeaconSchema.safeParse(raw);
                if (parsed.success) {
                    this.v2vRegistry.upsertBrowserPeer(parsed.data);
                }
            });
            socket.on(SOCKET_EVENTS.BROWSER_GNSS_PUSH, (raw) => {
                const parsed = browserGnssPushSchema.safeParse(raw);
                if (!parsed.success)
                    return;
                const p = parsed.data;
                const now = Date.now();
                let derivedSpeedMs = p.speedMs ?? null;
                let derivedHeading = p.headingDeg ?? null;
                if (this.liveBrowserGnss) {
                    const dtSec = (now - this.liveBrowserGnss.receivedAt) / 1000;
                    const distM = haversineMeters(this.liveBrowserGnss.latitude, this.liveBrowserGnss.longitude, p.latitude, p.longitude);
                    if (dtSec > 0.2 && distM > 1.5 && distM < 500) {
                        this.liveTripKm += distM / 1000;
                        if (derivedSpeedMs === null) {
                            derivedSpeedMs = Number((distM / dtSec).toFixed(2));
                        }
                        if (derivedHeading === null) {
                            derivedHeading = Number(computeBearingDeg(this.liveBrowserGnss.latitude, this.liveBrowserGnss.longitude, p.latitude, p.longitude).toFixed(1));
                        }
                    }
                    else if (derivedSpeedMs === null) {
                        derivedSpeedMs = 0;
                    }
                }
                if (!this.liveOrigin) {
                    this.liveOrigin = { lat: p.latitude, lon: p.longitude };
                }
                this.liveBrowserGnss = {
                    latitude: p.latitude,
                    longitude: p.longitude,
                    altitudeM: p.altitudeM ?? null,
                    speedMs: derivedSpeedMs,
                    headingDeg: derivedHeading,
                    horizontalAccuracyM: p.horizontalAccuracyM ?? null,
                    receivedAt: now,
                };
                this.simulation.pushBrowserGnss({
                    latitude: p.latitude,
                    longitude: p.longitude,
                    altitudeM: p.altitudeM,
                    speedMs: derivedSpeedMs,
                    headingDeg: derivedHeading,
                    horizontalAccuracyM: p.horizontalAccuracyM,
                });
                // Fetch real OSM road speed limit & geometry around live GPS fix
                this.liveOsm.triggerRefreshIfNeeded(p.latitude, p.longitude);
            });
            socket.on(SOCKET_EVENTS.BROWSER_IMU_PUSH, (raw) => {
                const parsed = browserImuPushSchema.safeParse(raw);
                if (!parsed.success)
                    return;
                this.liveBrowserImu = {
                    leanAngleDeg: parsed.data.leanAngleDeg ?? null,
                    longitudinalAccelMs2: parsed.data.longitudinalAccelMs2 ?? null,
                    lateralAccelMs2: parsed.data.lateralAccelMs2 ?? null,
                    yawRateDegPerSec: parsed.data.yawRateDegPerSec ?? null,
                    receivedAt: Date.now(),
                };
            });
        });
    }
    start() {
        if (this.timer)
            return;
        this.lastTickTime = Date.now();
        this.timer = setInterval(() => {
            void this.tick();
        }, CONFIG.simulationTickMs);
    }
    stop() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
    }
    broadcastProfileUpdate() {
        const active = this.db.getActiveProfile();
        if (active) {
            this.simulation.setBaseOdometer(active.odometerKm);
        }
        this.io.emit(SOCKET_EVENTS.PROFILE_UPDATE, active);
        this.io.emit(SOCKET_EVENTS.MOTORCYCLE_PROFILE_UPDATE, active);
    }
    getLatestIsaState() {
        return {
            road: this.latestRoad,
            traffic: this.latestTraffic,
            condition: this.latestCondition,
            advisory: this.latestAdvisory,
        };
    }
    broadcastSimulationState() {
        const snap = this.getStateSnapshot();
        this.io.emit(SOCKET_EVENTS.SIMULATION_UPDATE, snap);
        this.io.emit(SOCKET_EVENTS.SIMULATION_STATUS, snap);
    }
    async tick() {
        if (this.mode === 'simulation') {
            await this.tickSimulation();
        }
        else {
            await this.tickRealtime();
        }
    }
    /**
     * Real-time live data pipeline (Default).
     * Never fabricates fake vehicles, fake speed, fake fuel/RPM, or fake road limits.
     */
    async tickRealtime() {
        const now = Date.now();
        this.sequenceId += 1;
        this.liveTickCount += 1;
        const aiStatus = await this.aiBridge.checkHealth();
        const externalDetections = this.aiBridge.getFreshDetections();
        const activeProfile = this.db.getActiveProfile();
        const userSettings = this.db.getUserSettings();
        // 1. Live GNSS (Hardware SerialPort or Browser Geolocation)
        const serialPos = this.gnssSerial.readLatestPosition();
        const browserGnssFresh = this.liveBrowserGnss !== null && now - this.liveBrowserGnss.receivedAt < 20000;
        let gnss;
        const osmCache = this.liveOsm.getCachedRoute();
        const enuOrigin = osmCache.origin ?? this.liveOrigin;
        if (serialPos && serialPos.fixQuality && serialPos.fixQuality !== 'UNAVAILABLE') {
            const lat = serialPos.latitude ?? this.liveBrowserGnss?.latitude ?? null;
            const lon = serialPos.longitude ?? this.liveBrowserGnss?.longitude ?? null;
            const localEnuM = lat !== null && lon !== null && enuOrigin
                ? {
                    eastM: Number(((lon - enuOrigin.lon) * 111320 * Math.cos((enuOrigin.lat * Math.PI) / 180)).toFixed(2)),
                    northM: Number(((lat - enuOrigin.lat) * 110574).toFixed(2)),
                }
                : null;
            gnss = {
                timestamp: now,
                sequenceId: this.sequenceId,
                source: 'hardware_serial',
                fixQuality: serialPos.fixQuality,
                correctionStatus: serialPos.correctionStatus ?? 'NONE',
                latitude: lat,
                longitude: lon,
                altitudeM: serialPos.altitudeM ?? null,
                speedMs: serialPos.speedMs ?? null,
                headingDeg: serialPos.headingDeg ?? null,
                horizontalAccuracyM: serialPos.horizontalAccuracyM ?? null,
                satelliteCount: serialPos.satelliteCount ?? null,
                isStale: false,
                localEnuM,
            };
        }
        else if (browserGnssFresh && this.liveBrowserGnss) {
            const g = this.liveBrowserGnss;
            const localEnuM = enuOrigin
                ? {
                    eastM: Number(((g.longitude - enuOrigin.lon) * 111320 * Math.cos((enuOrigin.lat * Math.PI) / 180)).toFixed(2)),
                    northM: Number(((g.latitude - enuOrigin.lat) * 110574).toFixed(2)),
                }
                : { eastM: 0, northM: 0 };
            gnss = {
                timestamp: g.receivedAt,
                sequenceId: this.sequenceId,
                source: 'browser_geolocation',
                fixQuality: 'GPS_SINGLE', // Never claim RTK Fixed for browser geolocation
                correctionStatus: 'NONE',
                latitude: g.latitude,
                longitude: g.longitude,
                altitudeM: g.altitudeM,
                speedMs: g.speedMs,
                headingDeg: g.headingDeg,
                horizontalAccuracyM: g.horizontalAccuracyM,
                satelliteCount: null,
                isStale: now - g.receivedAt > 15000,
                localEnuM,
            };
        }
        else {
            gnss = {
                timestamp: now,
                sequenceId: this.sequenceId,
                source: 'unavailable',
                fixQuality: 'UNAVAILABLE',
                correctionStatus: 'UNAVAILABLE',
                latitude: null,
                longitude: null,
                altitudeM: null,
                speedMs: null,
                headingDeg: null,
                horizontalAccuracyM: null,
                satelliteCount: null,
                isStale: true,
                localEnuM: null,
            };
        }
        // 2. Live Motorcycle Telemetry (Speed from GNSS/CAN; RPM/Gear/Fuel/Temp ONLY from CAN if connected)
        const canData = this.canStub.readLatestTelemetry();
        const liveImuFresh = this.liveBrowserImu !== null && now - this.liveBrowserImu.receivedAt < 5000;
        const speedMs = canData?.speedMs ?? gnss.speedMs ?? null;
        const speedKmh = speedMs !== null ? Number((speedMs * 3.6).toFixed(1)) : null;
        const telemetry = {
            timestamp: gnss.timestamp,
            sequenceId: this.sequenceId,
            source: canData?.speedMs !== undefined
                ? 'hardware'
                : gnss.source !== 'unavailable' && speedMs !== null
                    ? 'hardware'
                    : 'unavailable',
            speedKmh,
            speedMs,
            rpm: canData?.rpm ?? null,
            maxRpm: canData?.maxRpm ?? 12000,
            gear: canData?.gear ?? null,
            fuelPercent: canData?.fuelPercent ?? null,
            engineTempC: canData?.engineTempC ?? null,
            odometerKm: Number(((activeProfile?.odometerKm ?? 0) + this.liveTripKm).toFixed(2)),
            tripKm: Number(this.liveTripKm.toFixed(2)),
            leanAngleDeg: liveImuFresh ? this.liveBrowserImu.leanAngleDeg : null,
            throttlePercent: canData?.throttlePercent ?? null,
            accelerationMs2: liveImuFresh ? this.liveBrowserImu.longitudinalAccelMs2 : null,
            absActive: canData?.absActive ?? null,
            tcActive: canData?.tcActive ?? null,
            dataAgeMs: speedMs !== null ? Math.max(0, now - gnss.timestamp) : 0,
            isStale: speedMs === null || gnss.isStale,
        };
        // 3. Live Camera Objects (ONLY from real Python AI detections or external ingest)
        const cameraAvailable = Boolean(externalDetections);
        const liveObjects = externalDetections ?? [];
        const liveV2VPeers = this.v2vRegistry.getActiveBrowserPeers('ego-roadguard');
        const egoEnu = gnss.localEnuM ?? { eastM: 0, northM: 0 };
        const egoHeading = gnss.headingDeg ?? 0;
        // 4. Live Road Intelligence from real OpenStreetMap Overpass around live GPS
        const hasOsmRoute = osmCache.waypoints.length > 0 && gnss.fixQuality !== 'UNAVAILABLE';
        const road = evaluateRoadIntelligence({
            timestamp: now,
            sequenceId: this.sequenceId,
            gnss,
            roadInfoAvailable: hasOsmRoute,
            dataAgeMs: telemetry.dataAgeMs,
            route: hasOsmRoute ? osmCache.waypoints : [],
        });
        if (hasOsmRoute) {
            road.source = 'osm_live_adapter';
            road.legalLimitSource = 'OpenStreetMap Live Overpass Query';
        }
        const { assessment: blindTurn, v2vConflicts } = evaluateBlindTurnRisk({
            gnss,
            egoSpeedMs: speedMs ?? 0,
            overrideCurvatureRadPerM: road.curvatureRadPerM,
            v2vAvailable: true,
            v2vPeers: liveV2VPeers,
            egoLaneOffsetM: -1.6,
        });
        const { frame: collisionFrame, enrichedObjects, egoTrajectory, riskUpdate, trajectoryUpdate, } = this.collisionRiskService.evaluate({
            timestamp: now,
            sequenceId: this.sequenceId,
            motorcycleId: activeProfile?.id ?? 'ego-motorcycle',
            egoSpeedMs: speedMs ?? 0,
            egoAccelerationMs2: telemetry.accelerationMs2 ?? 0,
            egoHeadingDeg: egoHeading,
            egoEnuM: egoEnu,
            roadCurvatureRadPerM: road.curvatureRadPerM,
            gnssAccuracyM: gnss.horizontalAccuracyM,
            cameraAvailable,
            dataAgeMs: cameraAvailable ? 50 : 0,
            objects: liveObjects,
            blindTurn,
        });
        this.latestCollisionFrame = collisionFrame;
        const egoPredictedTrajectory = speedMs !== null ? egoTrajectory : [];
        const objectsSnapshot = {
            timestamp: now,
            sequenceId: this.sequenceId,
            cameraAvailable,
            cameraSource: cameraAvailable ? 'python_ai' : 'unavailable',
            objects: enrichedObjects,
            egoPredictedTrajectory,
        };
        const v2vSnapshot = {
            timestamp: now,
            sequenceId: this.sequenceId,
            connected: true,
            egoVehicleId: 'ego-roadguard',
            peers: liveV2VPeers,
            conflicts: v2vConflicts,
        };
        const traffic = evaluateTrafficIntelligence({
            timestamp: now,
            sequenceId: this.sequenceId,
            cameraAvailable,
            cameraSource: objectsSnapshot.cameraSource,
            objects: enrichedObjects,
            v2vPeers: liveV2VPeers,
            dataAgeMs: cameraAvailable ? 50 : 0,
        });
        const condition = assessRoadConditions({
            timestamp: now,
            sequenceId: this.sequenceId,
            telemetry,
            gnss,
            road,
            traffic,
            collision: collisionFrame,
            sensorAccuracyLevel: gnss.fixQuality !== 'UNAVAILABLE' ? 0.85 : 0,
        });
        const advisory = calculateSpeedAdvisory({
            timestamp: now,
            sequenceId: this.sequenceId,
            telemetry,
            road,
            traffic,
            condition,
            collision: collisionFrame,
        });
        const { snapshot: alertSnapshot, newlyTriggered } = this.alertEngine.evaluate({
            timestamp: now,
            sequenceId: this.sequenceId,
            collision: collisionFrame,
            cameraAvailable,
            gnssAvailable: gnss.fixQuality !== 'UNAVAILABLE',
            v2vAvailable: true,
        });
        for (const alert of newlyTriggered) {
            if (alert.severity === 'CRITICAL' || alert.severity === 'ELEVATED') {
                const matchedObj = enrichedObjects.find((o) => o.sector === alert.direction);
                const matchedPred = collisionFrame.predictions.find((p) => p.trackingId === matchedObj?.trackingId);
                this.db.recordCollisionEvent({
                    timestamp: new Date(alert.timestamp).toISOString(),
                    motorcycleProfileId: activeProfile?.id ?? null,
                    scenarioId: 'live_realtime',
                    motorcycleSpeedKmh: telemetry.speedKmh,
                    objectType: matchedObj?.type ?? 'SYSTEM',
                    objectDirection: alert.direction,
                    estimatedDistanceM: alert.distanceM,
                    relativeVelocityMs: matchedPred?.relativeVelocity.speedMs ?? null,
                    cpaDistanceM: matchedPred?.cpaDistanceM ?? null,
                    estimatedTtcSec: alert.ttcSec,
                    riskLevel: alert.severity === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
                    predictionConfidence: collisionFrame.sensorConfidence,
                    sensorSource: objectsSnapshot.cameraSource,
                    mode: 'hardware',
                    alertCode: alert.code,
                    message: alert.message,
                });
            }
        }
        this.latestRoad = road;
        this.latestTraffic = traffic;
        this.latestCondition = condition;
        this.latestAdvisory = advisory;
        const diagnostics = {
            timestamp: now,
            sequenceId: this.sequenceId,
            overallMode: gnss.fixQuality !== 'UNAVAILABLE' || cameraAvailable ? 'LIVE_REALTIME' : 'DEGRADED',
            subsystems: [
                {
                    id: 'speedometer',
                    label: 'Motorcycle Speed Sensor',
                    state: speedMs !== null ? 'ONLINE' : 'UNAVAILABLE',
                    source: canData ? 'hardware' : gnss.source === 'browser_geolocation' ? 'browser' : 'unavailable',
                    latencyMs: speedMs !== null ? telemetry.dataAgeMs : null,
                    lastUpdatedAt: speedMs !== null ? gnss.timestamp : null,
                    message: speedMs !== null
                        ? `Live speed from ${gnss.source}`
                        : 'Awaiting live GPS or hardware speed sensor',
                },
                {
                    id: 'imu',
                    label: '6-Axis Motorcycle IMU',
                    state: liveImuFresh ? 'ONLINE' : 'UNAVAILABLE',
                    source: liveImuFresh ? 'browser' : 'unavailable',
                    latencyMs: liveImuFresh ? Math.max(0, now - this.liveBrowserImu.receivedAt) : null,
                    lastUpdatedAt: liveImuFresh ? this.liveBrowserImu.receivedAt : null,
                    message: liveImuFresh
                        ? 'Live browser device orientation/motion active'
                        : 'No physical IMU or mobile motion stream detected',
                },
                {
                    id: 'cameras',
                    label: '360° Perception Array',
                    state: cameraAvailable ? 'ONLINE' : 'UNAVAILABLE',
                    source: cameraAvailable ? 'python_ai' : 'unavailable',
                    latencyMs: cameraAvailable ? 50 : null,
                    lastUpdatedAt: cameraAvailable ? now : null,
                    message: cameraAvailable
                        ? 'Receiving live AI camera detections'
                        : 'No live USB/RTSP camera stream connected',
                },
                {
                    id: 'gnss',
                    label: 'GNSS / RTK Positioning',
                    state: gnss.fixQuality !== 'UNAVAILABLE' ? 'ONLINE' : 'UNAVAILABLE',
                    source: gnss.source === 'browser_geolocation'
                        ? 'browser'
                        : gnss.source === 'hardware_serial'
                            ? 'hardware'
                            : 'unavailable',
                    latencyMs: gnss.fixQuality !== 'UNAVAILABLE' ? Math.max(0, now - gnss.timestamp) : null,
                    lastUpdatedAt: gnss.fixQuality !== 'UNAVAILABLE' ? gnss.timestamp : null,
                    message: gnss.fixQuality !== 'UNAVAILABLE'
                        ? `${gnss.fixQuality} (${gnss.source})`
                        : 'Grant browser location permission or attach NMEA serial GNSS',
                },
                {
                    id: 'v2v',
                    label: 'V2V Cooperative Link',
                    state: 'ONLINE',
                    source: 'browser',
                    latencyMs: 12,
                    lastUpdatedAt: now,
                    message: liveV2VPeers.length > 0
                        ? `${liveV2VPeers.length} live peer session(s) connected`
                        : 'Socket.IO live V2V channel listening for peers',
                },
                {
                    id: 'canbus',
                    label: 'Motorcycle Control Bus (Read-Only)',
                    state: this.canStub.getStatus(),
                    source: 'unavailable',
                    latencyMs: null,
                    lastUpdatedAt: null,
                    message: 'Hardware CAN adapter unconnected (RPM/Gear/Fuel/Temp unavailable)',
                },
                {
                    id: 'python_ai',
                    label: 'Python CV / YOLO Microservice',
                    state: aiStatus,
                    source: aiStatus === 'ONLINE' ? 'python_ai' : 'unavailable',
                    latencyMs: null,
                    lastUpdatedAt: aiStatus === 'ONLINE' ? now : null,
                    message: aiStatus === 'ONLINE'
                        ? 'FastAPI OpenCV/YOLO microservice connected'
                        : userSettings.pythonAiEnabled
                            ? 'Waiting for local Python AI service on port 8000'
                            : 'Python AI bridge disabled in settings',
                },
            ],
            cameras: ['front', 'rear', 'left', 'right', 'panoramic_360'].map((channel) => ({
                channel,
                state: cameraAvailable && channel === 'front' ? 'ONLINE' : 'UNAVAILABLE',
                fps: cameraAvailable && channel === 'front' ? 30 : null,
                resolution: cameraAvailable && channel === 'front' ? 'Live' : null,
                sourceType: cameraAvailable && channel === 'front' ? 'python_ai' : 'unconnected',
            })),
        };
        this.io.emit(SOCKET_EVENTS.TELEMETRY_UPDATE, telemetry);
        this.io.emit(SOCKET_EVENTS.GNSS_UPDATE, gnss);
        this.io.emit(SOCKET_EVENTS.OBJECTS_UPDATE, objectsSnapshot);
        this.io.emit(SOCKET_EVENTS.COLLISION_UPDATE, collisionFrame);
        this.io.emit(SOCKET_EVENTS.COLLISION_PREDICTION_UPDATE, {
            timestamp: now,
            sequenceId: this.sequenceId,
            predictions: collisionFrame.predictions,
        });
        this.io.emit(SOCKET_EVENTS.COLLISION_RISK_UPDATE, riskUpdate);
        this.io.emit(SOCKET_EVENTS.COLLISION_TRAJECTORY_UPDATE, trajectoryUpdate);
        if (collisionFrame.predictions.length > 0) {
            this.io.emit(SOCKET_EVENTS.COLLISION_OBJECT_UPDATE, {
                timestamp: now,
                sequenceId: this.sequenceId,
                objects: collisionFrame.objectRisks,
            });
        }
        this.io.emit(SOCKET_EVENTS.ALERT_TRIGGER, alertSnapshot);
        this.io.emit(SOCKET_EVENTS.SENSOR_STATUS, diagnostics);
        this.io.emit(SOCKET_EVENTS.V2V_UPDATE, v2vSnapshot);
        this.io.emit(SOCKET_EVENTS.SPEED_ACTUAL_UPDATE, {
            timestamp: now,
            sequenceId: this.sequenceId,
            actualSpeedKmh: speedKmh,
            source: gnss.source === 'browser_geolocation' ? 'gps_gnss' : canData ? 'hardware' : 'unavailable',
            confidence: gnss.fixQuality !== 'UNAVAILABLE' ? 0.9 : 0,
            dataFreshnessOk: !telemetry.isStale,
        });
        this.io.emit(SOCKET_EVENTS.SPEED_LIMIT_UPDATE, {
            timestamp: now,
            sequenceId: this.sequenceId,
            legalSpeedLimitKmh: road.legalSpeedLimitKmh,
            available: road.roadInfoAvailable && road.legalSpeedLimitKmh !== null,
            source: road.legalLimitSource,
            confidence: road.confidence,
            dataFreshnessOk: road.dataFreshnessOk,
        });
        this.io.emit(SOCKET_EVENTS.SPEED_ADVISORY_UPDATE, advisory);
        this.io.emit(SOCKET_EVENTS.ROAD_CONDITION_UPDATE, { road, condition });
        this.io.emit(SOCKET_EVENTS.TRAFFIC_CONDITION_UPDATE, traffic);
        if (this.sequenceId % 5 === 0) {
            const snap = this.getStateSnapshot();
            this.io.emit(SOCKET_EVENTS.SIMULATION_UPDATE, snap);
            this.io.emit(SOCKET_EVENTS.SIMULATION_STATUS, snap);
        }
    }
    async tickSimulation() {
        const now = Date.now();
        const dtSec = Math.max(0.02, Math.min(0.5, (now - this.lastTickTime) / 1000));
        this.lastTickTime = now;
        this.sequenceId += 1;
        const aiStatus = await this.aiBridge.checkHealth();
        const externalDetections = this.aiBridge.getFreshDetections();
        const stepOut = this.simulation.step(dtSec, externalDetections);
        const simState = this.simulation.getStateSnapshot();
        const browserPeers = simState.params.v2vAvailable
            ? this.v2vRegistry.getActiveBrowserPeers('ego-roadguard')
            : [];
        const allV2VPeers = simState.params.v2vAvailable
            ? [...stepOut.v2vPeers, ...browserPeers]
            : [];
        const { assessment: blindTurn, v2vConflicts } = evaluateBlindTurnRisk({
            gnss: stepOut.gnss,
            egoSpeedMs: stepOut.telemetry.speedMs ?? 0,
            overrideCurvatureRadPerM: stepOut.roadCurvatureRadPerM,
            v2vAvailable: simState.params.v2vAvailable,
            v2vPeers: allV2VPeers,
            egoLaneOffsetM: stepOut.egoLaneOffsetM,
        });
        const activeProfile = this.db.getActiveProfile();
        const { frame: collisionFrame, enrichedObjects, egoTrajectory: egoPredictedTrajectory, riskUpdate, trajectoryUpdate, } = this.collisionRiskService.evaluate({
            timestamp: now,
            sequenceId: this.sequenceId,
            motorcycleId: activeProfile?.id ?? 'ego-motorcycle',
            egoSpeedMs: stepOut.telemetry.speedMs ?? 0,
            egoAccelerationMs2: stepOut.telemetry.accelerationMs2 ?? 0,
            egoHeadingDeg: stepOut.egoHeadingDeg,
            egoEnuM: stepOut.egoEnuM,
            roadCurvatureRadPerM: stepOut.roadCurvatureRadPerM,
            gnssAccuracyM: stepOut.gnss.horizontalAccuracyM,
            cameraAvailable: simState.params.cameraAvailable,
            dataAgeMs: simState.params.sensorDelayMs,
            objects: stepOut.objects,
            blindTurn,
        });
        this.latestCollisionFrame = collisionFrame;
        const objectsSnapshot = {
            timestamp: now,
            sequenceId: this.sequenceId,
            cameraAvailable: simState.params.cameraAvailable,
            cameraSource: !simState.params.cameraAvailable
                ? 'unavailable'
                : externalDetections
                    ? 'python_ai'
                    : 'simulation',
            objects: enrichedObjects,
            egoPredictedTrajectory,
        };
        const v2vSnapshot = {
            timestamp: now,
            sequenceId: this.sequenceId,
            connected: simState.params.v2vAvailable,
            egoVehicleId: 'ego-roadguard',
            peers: allV2VPeers,
            conflicts: v2vConflicts,
        };
        const { snapshot: alertSnapshot, newlyTriggered } = this.alertEngine.evaluate({
            timestamp: now,
            sequenceId: this.sequenceId,
            collision: collisionFrame,
            cameraAvailable: simState.params.cameraAvailable,
            gnssAvailable: simState.params.gnssAvailable,
            v2vAvailable: simState.params.v2vAvailable,
        });
        for (const alert of newlyTriggered) {
            const matchedObj = enrichedObjects.find((o) => o.sector === alert.direction);
            const matchedPred = collisionFrame.predictions.find((p) => p.trackingId === matchedObj?.trackingId);
            this.db.recordCollisionEvent({
                timestamp: new Date(alert.timestamp).toISOString(),
                motorcycleProfileId: activeProfile?.id ?? null,
                scenarioId: simState.params.scenarioId,
                motorcycleSpeedKmh: stepOut.telemetry.speedKmh,
                objectType: matchedObj?.type ?? (alert.source === 'v2v' ? 'V2V_PEER' : 'SYSTEM'),
                objectDirection: alert.direction,
                estimatedDistanceM: alert.distanceM,
                relativeVelocityMs: matchedPred?.relativeVelocity.speedMs ?? null,
                cpaDistanceM: matchedPred?.cpaDistanceM ?? null,
                estimatedTtcSec: alert.ttcSec,
                riskLevel: alert.severity === 'CRITICAL'
                    ? 'CRITICAL'
                    : alert.severity === 'ELEVATED'
                        ? 'HIGH'
                        : alert.severity === 'CAUTION'
                            ? 'MODERATE'
                            : 'UNKNOWN',
                predictionConfidence: collisionFrame.sensorConfidence,
                sensorSource: objectsSnapshot.cameraSource,
                mode: 'simulation',
                alertCode: alert.code,
                message: alert.message,
            });
        }
        const userSettings = this.db.getUserSettings();
        const isaResult = this.speedAdvisory.evaluate({
            timestamp: now,
            sequenceId: this.sequenceId,
            telemetry: stepOut.telemetry,
            gnss: stepOut.gnss,
            collision: collisionFrame,
            cameraAvailable: simState.params.cameraAvailable,
            cameraSource: objectsSnapshot.cameraSource,
            objects: enrichedObjects,
            v2vPeers: allV2VPeers,
            roadInfoAvailable: simState.params.roadInfoAvailable,
            overrideCurvatureRadPerM: simState.params.roadCurvatureRadPerM,
            sensorAccuracyLevel: simState.params.sensorAccuracyLevel,
            dataAgeMs: simState.params.sensorDelayMs,
            overspeedToleranceKmh: userSettings.isaOverspeedToleranceKmh,
        });
        this.latestRoad = isaResult.road;
        this.latestTraffic = isaResult.traffic;
        this.latestCondition = isaResult.condition;
        this.latestAdvisory = isaResult.advisory;
        const diagnostics = this.buildSimDiagnostics(now, simState, stepOut.gnss, stepOut.telemetry, aiStatus, Boolean(externalDetections));
        this.io.emit(SOCKET_EVENTS.TELEMETRY_UPDATE, stepOut.telemetry);
        this.io.emit(SOCKET_EVENTS.GNSS_UPDATE, stepOut.gnss);
        this.io.emit(SOCKET_EVENTS.OBJECTS_UPDATE, objectsSnapshot);
        this.io.emit(SOCKET_EVENTS.COLLISION_UPDATE, collisionFrame);
        this.io.emit(SOCKET_EVENTS.COLLISION_PREDICTION_UPDATE, {
            timestamp: now,
            sequenceId: this.sequenceId,
            predictions: collisionFrame.predictions,
        });
        this.io.emit(SOCKET_EVENTS.COLLISION_RISK_UPDATE, riskUpdate);
        this.io.emit(SOCKET_EVENTS.COLLISION_TRAJECTORY_UPDATE, trajectoryUpdate);
        if (collisionFrame.predictions.length > 0) {
            this.io.emit(SOCKET_EVENTS.COLLISION_OBJECT_UPDATE, {
                timestamp: now,
                sequenceId: this.sequenceId,
                objects: collisionFrame.objectRisks,
            });
        }
        this.io.emit(SOCKET_EVENTS.ALERT_TRIGGER, alertSnapshot);
        this.io.emit(SOCKET_EVENTS.SENSOR_STATUS, diagnostics);
        this.io.emit(SOCKET_EVENTS.V2V_UPDATE, v2vSnapshot);
        this.io.emit(SOCKET_EVENTS.SPEED_ACTUAL_UPDATE, isaResult.speedActual);
        this.io.emit(SOCKET_EVENTS.SPEED_LIMIT_UPDATE, isaResult.speedLimit);
        this.io.emit(SOCKET_EVENTS.SPEED_ADVISORY_UPDATE, isaResult.advisory);
        this.io.emit(SOCKET_EVENTS.ROAD_CONDITION_UPDATE, {
            road: isaResult.road,
            condition: isaResult.condition,
        });
        this.io.emit(SOCKET_EVENTS.TRAFFIC_CONDITION_UPDATE, isaResult.traffic);
        if (this.sequenceId % 5 === 0) {
            this.io.emit(SOCKET_EVENTS.SIMULATION_UPDATE, simState);
            this.io.emit(SOCKET_EVENTS.SIMULATION_STATUS, simState);
        }
    }
    buildSimDiagnostics(now, simState, gnss, telemetry, aiStatus, usingPythonAi) {
        const camState = !simState.params.cameraAvailable
            ? 'OFFLINE'
            : usingPythonAi
                ? 'ONLINE'
                : 'SIMULATED';
        const gnssState = !simState.params.gnssAvailable
            ? 'OFFLINE'
            : gnss.source === 'browser_geolocation' || gnss.source === 'hardware_serial'
                ? 'ONLINE'
                : 'SIMULATED';
        const speedState = this.simulation.sensors.speedSensor.getStatus();
        const imuState = this.simulation.sensors.imu.getStatus();
        const subsystems = [
            {
                id: 'speedometer',
                label: 'Motorcycle Speed Sensor',
                state: speedState,
                source: simState.params.speedSensorAvailable ? 'simulation' : 'unavailable',
                latencyMs: simState.params.speedSensorAvailable ? simState.params.sensorDelayMs : null,
                lastUpdatedAt: simState.params.speedSensorAvailable ? telemetry.timestamp : null,
                message: !simState.params.speedSensorAvailable
                    ? 'Speed sensor disconnected / unavailable'
                    : telemetry.isStale
                        ? `Delayed speed telemetry (${simState.params.sensorDelayMs}ms)`
                        : 'Simulated Hall/Wheel speed sensor active',
            },
            {
                id: 'imu',
                label: '6-Axis Motorcycle IMU',
                state: imuState,
                source: simState.params.imuAvailable ? 'simulation' : 'unavailable',
                latencyMs: simState.params.imuAvailable ? simState.params.sensorDelayMs : null,
                lastUpdatedAt: simState.params.imuAvailable ? telemetry.timestamp : null,
                message: !simState.params.imuAvailable
                    ? 'IMU offline — lean angle & acceleration unavailable'
                    : telemetry.isStale
                        ? `Delayed IMU telemetry (${simState.params.sensorDelayMs}ms)`
                        : 'Simulated lean angle & inertial acceleration active',
            },
            {
                id: 'cameras',
                label: '360° Perception Array',
                state: camState,
                source: usingPythonAi
                    ? 'python_ai'
                    : simState.params.cameraAvailable
                        ? 'simulation'
                        : 'unavailable',
                latencyMs: simState.params.cameraAvailable ? simState.params.sensorDelayMs : null,
                lastUpdatedAt: simState.params.cameraAvailable ? now : null,
                message: simState.params.cameraAvailable
                    ? usingPythonAi
                        ? 'Receiving live Python AI detections'
                        : 'Simulated 4-zone + 360° object perception active'
                    : 'Camera feed lost / disabled',
            },
            {
                id: 'gnss',
                label: 'GNSS / RTK Positioning',
                state: gnssState,
                source: gnss.source === 'browser_geolocation'
                    ? 'browser'
                    : gnss.source === 'hardware_serial'
                        ? 'hardware'
                        : gnss.source === 'unavailable'
                            ? 'unavailable'
                            : 'simulation',
                latencyMs: simState.params.gnssAvailable ? simState.params.sensorDelayMs : null,
                lastUpdatedAt: simState.params.gnssAvailable ? gnss.timestamp : null,
                message: simState.params.gnssAvailable
                    ? `${gnss.fixQuality} (${gnss.source})`
                    : 'GNSS receiver signal unavailable',
            },
            {
                id: 'v2v',
                label: 'V2V Cooperative Link',
                state: simState.params.v2vAvailable ? 'SIMULATED' : 'OFFLINE',
                source: simState.params.v2vAvailable ? 'simulation' : 'unavailable',
                latencyMs: simState.params.v2vAvailable ? 24 : null,
                lastUpdatedAt: simState.params.v2vAvailable ? now : null,
                message: simState.params.v2vAvailable
                    ? 'Socket.IO V2V demonstration link active'
                    : 'V2V radio link disconnected',
            },
            {
                id: 'canbus',
                label: 'Motorcycle Control Bus (Read-Only)',
                state: this.canStub.getStatus(),
                source: 'unavailable',
                latencyMs: null,
                lastUpdatedAt: null,
                message: 'Hardware CAN adapter unconnected (prototype read-only stub)',
            },
            {
                id: 'python_ai',
                label: 'Python CV / YOLO Microservice',
                state: aiStatus,
                source: aiStatus === 'ONLINE' ? 'python_ai' : 'unavailable',
                latencyMs: null,
                lastUpdatedAt: aiStatus === 'ONLINE' ? now : null,
                message: aiStatus === 'ONLINE'
                    ? 'FastAPI OpenCV/YOLO microservice connected'
                    : aiStatus === 'OFFLINE'
                        ? 'Python AI service unreachable'
                        : 'Optional Python AI bridge disabled in settings',
            },
        ];
        const anyOffline = !simState.params.cameraAvailable ||
            !simState.params.gnssAvailable ||
            !simState.params.imuAvailable ||
            !simState.params.speedSensorAvailable;
        return {
            timestamp: now,
            sequenceId: this.sequenceId,
            overallMode: anyOffline ? 'DEGRADED' : 'SIMULATION',
            subsystems,
            cameras: ['front', 'rear', 'left', 'right', 'panoramic_360'].map((channel) => ({
                channel,
                state: usingPythonAi ? camState : this.simulation.sensors.cameras[channel].getStatus(),
                fps: simState.params.cameraAvailable ? 30 : null,
                resolution: simState.params.cameraAvailable ? '1280x720' : null,
                sourceType: usingPythonAi
                    ? 'python_ai'
                    : this.simulation.sensors.cameras[channel].sourceType,
            })),
        };
    }
}
//# sourceMappingURL=realtimeHub.js.map