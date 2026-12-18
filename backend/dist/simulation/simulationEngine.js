import { DEFAULT_SIMULATION_PARAMS, OFFLINE_DEMO_ROUTE, enuToLatLon, latLonToEnu, sectorToBearingDeg, } from '@roadguard/shared';
import { SimulatedSensorSuite } from '../sensors/simulatedAdapters.js';
import { ObjectTrackManager, egoToWorldEnu } from './dataProcessing.js';
function buildRouteCache() {
    const cumLengths = [0];
    let total = 0;
    for (let i = 1; i < OFFLINE_DEMO_ROUTE.length; i++) {
        const prev = OFFLINE_DEMO_ROUTE[i - 1];
        const curr = OFFLINE_DEMO_ROUTE[i];
        total += Math.hypot(curr.eastM - prev.eastM, curr.northM - prev.northM);
        cumLengths.push(total);
    }
    return { cumLengths, totalLengthM: total };
}
const ROUTE_CACHE = buildRouteCache();
export function sampleRouteAtDistance(distanceM) {
    const wrapped = ((distanceM % ROUTE_CACHE.totalLengthM) + ROUTE_CACHE.totalLengthM) %
        ROUTE_CACHE.totalLengthM;
    let idx = 0;
    for (let i = 0; i < ROUTE_CACHE.cumLengths.length - 1; i++) {
        if (wrapped >= ROUTE_CACHE.cumLengths[i] && wrapped <= ROUTE_CACHE.cumLengths[i + 1]) {
            idx = i;
            break;
        }
    }
    const p0 = OFFLINE_DEMO_ROUTE[idx];
    const p1 = OFFLINE_DEMO_ROUTE[idx + 1] ?? OFFLINE_DEMO_ROUTE[0];
    const segLen = Math.max(0.01, ROUTE_CACHE.cumLengths[idx + 1] - ROUTE_CACHE.cumLengths[idx]);
    const t = (wrapped - ROUTE_CACHE.cumLengths[idx]) / segLen;
    const eastM = p0.eastM + (p1.eastM - p0.eastM) * t;
    const northM = p0.northM + (p1.northM - p0.northM) * t;
    const headingDeg = ((Math.atan2(p1.eastM - p0.eastM, p1.northM - p0.northM) * 180) / Math.PI + 360) %
        360;
    const curvatureRadPerM = p0.curvatureRadPerM + (p1.curvatureRadPerM - p0.curvatureRadPerM) * t;
    const { latitude, longitude } = enuToLatLon(eastM, northM);
    return { eastM, northM, headingDeg, curvatureRadPerM, latitude, longitude };
}
export class SimulationEngine {
    params = { ...DEFAULT_SIMULATION_PARAMS };
    running = true;
    paused = false;
    elapsedSec = 0;
    tickCount = 0;
    sequenceId = 0;
    routeProgressM = 40;
    tripKm = 0;
    odometerKm = 0;
    fuelPercent = 100;
    engineTempC = 82;
    egoSpeedMs = DEFAULT_SIMULATION_PARAMS.motorcycleSpeedKmh / 3.6;
    egoAccelMs2 = 0;
    egoLaneOffsetM = -1.6;
    actors = [];
    simV2VPeers = [];
    browserGnssOverride = null;
    browserGnssReceivedAt = 0;
    useBrowserGnss = false;
    sensors = new SimulatedSensorSuite();
    trackManager = new ObjectTrackManager({ expirationMs: 1500, minConfidence: 0.1 });
    constructor() {
        this.applyScenario('normal_road');
    }
    setBaseOdometer(odometerKm) {
        if (Number.isFinite(odometerKm) && odometerKm >= 0) {
            this.odometerKm = odometerKm;
        }
    }
    setUseBrowserGnss(enabled) {
        this.useBrowserGnss = enabled;
    }
    pushBrowserGnss(pos) {
        const enu = latLonToEnu(pos.latitude, pos.longitude);
        this.browserGnssOverride = {
            latitude: pos.latitude,
            longitude: pos.longitude,
            altitudeM: pos.altitudeM ?? null,
            speedMs: pos.speedMs ?? null,
            headingDeg: pos.headingDeg ?? null,
            horizontalAccuracyM: pos.horizontalAccuracyM ?? 12.0,
            localEnuM: enu,
        };
        this.browserGnssReceivedAt = Date.now();
    }
    getStateSnapshot() {
        return {
            mode: 'simulation',
            running: this.running,
            paused: this.paused,
            elapsedSec: Number(this.elapsedSec.toFixed(2)),
            tickCount: this.tickCount,
            params: { ...this.params },
            routeProgressM: Number(this.routeProgressM.toFixed(1)),
            routeLengthM: Number(ROUTE_CACHE.totalLengthM.toFixed(1)),
        };
    }
    start() {
        this.running = true;
        this.paused = false;
    }
    pause() {
        this.paused = true;
    }
    reset() {
        this.elapsedSec = 0;
        this.tickCount = 0;
        this.tripKm = 0;
        this.applyScenario(this.params.scenarioId);
        this.paused = false;
        this.running = true;
    }
    updateParameters(patch) {
        if (patch.scenarioId && patch.scenarioId !== this.params.scenarioId) {
            this.applyScenario(patch.scenarioId);
            const { scenarioId: _ignored, ...rest } = patch;
            if (Object.keys(rest).length > 0) {
                this.params = { ...this.params, ...rest };
                this.syncPrimaryActorWithManualParams(rest);
            }
            return;
        }
        this.params = { ...this.params, ...patch };
        this.syncPrimaryActorWithManualParams(patch);
    }
    syncPrimaryActorWithManualParams(patch) {
        const primary = this.actors.find((a) => a.isPrimaryActor);
        if (patch.motorcycleSpeedKmh !== undefined) {
            this.egoSpeedMs = patch.motorcycleSpeedKmh / 3.6;
        }
        if (!primary)
            return;
        if (patch.initialVehicleDistanceM !== undefined || patch.vehicleDirection !== undefined) {
            const bearingRad = (sectorToBearingDeg(this.params.vehicleDirection) * Math.PI) / 180;
            primary.forwardM = this.params.initialVehicleDistanceM * Math.cos(bearingRad);
            primary.rightM = this.params.initialVehicleDistanceM * Math.sin(bearingRad);
        }
        if (patch.surroundingVehicleSpeedKmh !== undefined) {
            primary.speedMs = patch.surroundingVehicleSpeedKmh / 3.6;
        }
        if (patch.accelerationMs2 !== undefined) {
            primary.accelerationMs2 = patch.accelerationMs2;
        }
    }
    applyScenario(scenarioId) {
        this.elapsedSec = 0;
        this.egoAccelMs2 = 0;
        this.egoLaneOffsetM = -1.6;
        this.simV2VPeers = [];
        this.trackManager.reset();
        const base = {
            ...DEFAULT_SIMULATION_PARAMS,
            scenarioId,
        };
        switch (scenarioId) {
            case 'normal_road': {
                this.routeProgressM = 40;
                base.motorcycleSpeedKmh = 60;
                base.surroundingVehicleSpeedKmh = 60;
                base.initialVehicleDistanceM = 42;
                base.vehicleDirection = 'FRONT';
                base.roadCurvatureRadPerM = 0.001;
                this.actors = [
                    this.makeActor('veh-1', 'TRK-101', 'CAR', 42, 0.2, 60 / 3.6, 0, 0, 0.95, true),
                    this.makeActor('veh-2', 'TRK-102', 'MOTORCYCLE', -28, -2.5, 58 / 3.6, 0, 0, 0.92),
                ];
                break;
            }
            case 'rapid_rear_approach': {
                this.routeProgressM = 60;
                base.motorcycleSpeedKmh = 50;
                base.surroundingVehicleSpeedKmh = 104;
                base.initialVehicleDistanceM = 30;
                base.vehicleDirection = 'REAR';
                this.actors = [
                    this.makeActor('veh-rear', 'TRK-201', 'CAR', -30, 0.1, 104 / 3.6, 0, 0.6, 0.96, true),
                ];
                break;
            }
            case 'sudden_braking_ahead': {
                this.routeProgressM = 90;
                base.motorcycleSpeedKmh = 72;
                base.surroundingVehicleSpeedKmh = 64;
                base.initialVehicleDistanceM = 24;
                base.vehicleDirection = 'FRONT';
                base.accelerationMs2 = -6.5;
                this.actors = [
                    this.makeActor('veh-lead', 'TRK-301', 'CAR', 24, 0.0, 64 / 3.6, 0, -6.5, 0.97, true),
                ];
                break;
            }
            case 'approach_from_left': {
                this.routeProgressM = 230;
                base.motorcycleSpeedKmh = 52;
                base.surroundingVehicleSpeedKmh = 44;
                base.initialVehicleDistanceM = 28;
                base.vehicleDirection = 'FRONT_LEFT';
                this.actors = [
                    this.makeActor('veh-left', 'TRK-401', 'CAR', 17, -23, 44 / 3.6, 90, 0, 0.94, true),
                ];
                break;
            }
            case 'approach_from_right': {
                this.routeProgressM = 230;
                base.motorcycleSpeedKmh = 54;
                base.surroundingVehicleSpeedKmh = 42;
                base.initialVehicleDistanceM = 26;
                base.vehicleDirection = 'FRONT_RIGHT';
                this.actors = [
                    this.makeActor('veh-right', 'TRK-501', 'AUTO_RICKSHAW', 16, 22, 42 / 3.6, 270, 0, 0.93, true),
                ];
                break;
            }
            case 'blind_spot_entry': {
                this.routeProgressM = 120;
                base.motorcycleSpeedKmh = 65;
                base.surroundingVehicleSpeedKmh = 68;
                base.initialVehicleDistanceM = 3.6;
                base.vehicleDirection = 'REAR_LEFT';
                this.actors = [
                    this.makeActor('veh-bs', 'TRK-601', 'CAR', -2.6, -2.2, 68 / 3.6, 0, 0, 0.91, true),
                ];
                break;
            }
            case 'dangerous_overtaking': {
                this.routeProgressM = 150;
                base.motorcycleSpeedKmh = 62;
                base.surroundingVehicleSpeedKmh = 94;
                base.initialVehicleDistanceM = 16;
                base.vehicleDirection = 'REAR_LEFT';
                this.actors = [
                    {
                        ...this.makeActor('veh-ovt', 'TRK-701', 'CAR', -14, -2.6, 94 / 3.6, 12, 0.4, 0.95, true),
                        lateralDriftMs: 1.55,
                    },
                ];
                break;
            }
            case 'blind_curve_two_vehicles': {
                // Position ego just entering North Blind Hairpin (waypoint 7)
                this.routeProgressM = ROUTE_CACHE.cumLengths[7] - 18;
                base.motorcycleSpeedKmh = 48;
                base.surroundingVehicleSpeedKmh = 46;
                base.initialVehicleDistanceM = 58;
                base.vehicleDirection = 'FRONT';
                base.roadCurvatureRadPerM = 0.028;
                base.v2vAvailable = true;
                this.actors = [];
                this.spawnScenarioV2VPeer(true);
                break;
            }
            case 'pedestrian_crossing': {
                this.routeProgressM = 250;
                base.motorcycleSpeedKmh = 46;
                base.surroundingVehicleSpeedKmh = 8;
                base.initialVehicleDistanceM = 24;
                base.vehicleDirection = 'FRONT';
                this.actors = [
                    this.makeActor('ped-1', 'PED-901', 'PEDESTRIAN', 23, -5.2, 2.3, 90, 0, 0.92, true),
                ];
                break;
            }
            case 'stationary_obstacle': {
                this.routeProgressM = 180;
                base.motorcycleSpeedKmh = 60;
                base.surroundingVehicleSpeedKmh = 0;
                base.initialVehicleDistanceM = 34;
                base.vehicleDirection = 'FRONT';
                this.actors = [
                    this.makeActor('obs-1', 'OBS-1001', 'STATIONARY_OBSTACLE', 34, 0.25, 0, 0, 0, 0.96, true),
                ];
                break;
            }
            case 'multiple_vehicles': {
                this.routeProgressM = 300;
                base.motorcycleSpeedKmh = 58;
                base.surroundingVehicleSpeedKmh = 52;
                base.initialVehicleDistanceM = 22;
                base.vehicleDirection = 'FRONT';
                this.actors = [
                    this.makeActor('mv-1', 'TRK-1101', 'TRUCK', 26, -2.9, 50 / 3.6, 0, 0, 0.95),
                    this.makeActor('mv-2', 'TRK-1102', 'CAR', 18, 0.1, 42 / 3.6, 0, -2.4, 0.96, true),
                    this.makeActor('mv-3', 'TRK-1103', 'AUTO_RICKSHAW', 11, 3.2, 46 / 3.6, 0, 0, 0.89),
                    this.makeActor('mv-4', 'TRK-1104', 'BICYCLE', 15, 5.2, 16 / 3.6, 0, 0, 0.86),
                    this.makeActor('mv-5', 'TRK-1105', 'MOTORCYCLE', -14, -2.4, 66 / 3.6, 0, 0, 0.92),
                ];
                break;
            }
            case 'gnss_signal_failure': {
                this.routeProgressM = 110;
                base.motorcycleSpeedKmh = 55;
                base.gnssAvailable = false;
                base.gnssFixQuality = 'UNAVAILABLE';
                this.actors = [
                    this.makeActor('gnss-f-1', 'TRK-1201', 'CAR', 38, 0.2, 55 / 3.6, 0, 0, 0.93, true),
                ];
                break;
            }
            case 'camera_failure': {
                this.routeProgressM = 110;
                base.motorcycleSpeedKmh = 55;
                base.cameraAvailable = false;
                this.actors = [];
                break;
            }
            case 'v2v_connection_loss': {
                this.routeProgressM = ROUTE_CACHE.cumLengths[7] - 18;
                base.motorcycleSpeedKmh = 52;
                base.roadCurvatureRadPerM = 0.026;
                base.v2vAvailable = false;
                this.actors = [];
                break;
            }
            case 'safe_passing': {
                this.routeProgressM = ROUTE_CACHE.cumLengths[3] - 25;
                base.motorcycleSpeedKmh = 54;
                base.surroundingVehicleSpeedKmh = 52;
                base.initialVehicleDistanceM = 48;
                base.vehicleDirection = 'FRONT';
                base.v2vAvailable = true;
                this.actors = [
                    this.makeActor('sp-1', 'TRK-1501', 'CAR', 48, 3.6, 52 / 3.6, 180, 0, 0.96, true),
                ];
                this.spawnScenarioV2VPeer(false);
                break;
            }
            case 'sharp_curve_ahead': {
                this.routeProgressM = ROUTE_CACHE.cumLengths[6] + 45;
                base.motorcycleSpeedKmh = 70;
                base.surroundingVehicleSpeedKmh = 42;
                base.initialVehicleDistanceM = 36;
                base.roadCurvatureRadPerM = 0.022;
                this.actors = [
                    this.makeActor('isa-sc-1', 'TRK-1601', 'CAR', 36, 0.2, 42 / 3.6, 0, 0, 0.94, true),
                    this.makeActor('isa-sc-2', 'TRK-1602', 'MOTORCYCLE', -22, -2.6, 48 / 3.6, 0, 0, 0.91),
                    this.makeActor('isa-sc-3', 'TRK-1603', 'CAR', 48, -3.2, 38 / 3.6, 0, 0, 0.90),
                ];
                break;
            }
            case 'moderate_traffic': {
                this.routeProgressM = 20;
                base.motorcycleSpeedKmh = 62;
                base.surroundingVehicleSpeedKmh = 38;
                base.initialVehicleDistanceM = 28;
                base.trafficSimDensity = 'moderate';
                this.actors = [
                    this.makeActor('mt-1', 'TRK-1701', 'CAR', 28, 0.1, 38 / 3.6, 0, 0, 0.95, true),
                    this.makeActor('mt-2', 'TRK-1702', 'AUTO_RICKSHAW', 19, 3.0, 34 / 3.6, 0, 0, 0.91),
                    this.makeActor('mt-3', 'TRK-1703', 'MOTORCYCLE', -15, -2.5, 42 / 3.6, 0, 0, 0.92),
                ];
                break;
            }
            case 'heavy_traffic': {
                this.routeProgressM = 30;
                base.motorcycleSpeedKmh = 48;
                base.surroundingVehicleSpeedKmh = 22;
                base.initialVehicleDistanceM = 18;
                base.trafficSimDensity = 'heavy';
                this.actors = [
                    this.makeActor('ht-1', 'TRK-1801', 'CAR', 18, 0.0, 22 / 3.6, 0, 0, 0.96, true),
                    this.makeActor('ht-2', 'TRK-1802', 'TRUCK', 32, -3.0, 20 / 3.6, 0, 0, 0.94),
                    this.makeActor('ht-3', 'TRK-1803', 'BUS', 24, 3.1, 21 / 3.6, 0, 0, 0.93),
                    this.makeActor('ht-4', 'TRK-1804', 'AUTO_RICKSHAW', 11, 2.8, 24 / 3.6, 0, 0, 0.90),
                    this.makeActor('ht-5', 'TRK-1805', 'MOTORCYCLE', -12, -2.4, 25 / 3.6, 0, 0, 0.91),
                    this.makeActor('ht-6', 'TRK-1806', 'CAR', -22, 0.2, 23 / 3.6, 0, 0, 0.92),
                ];
                break;
            }
            case 'approaching_intersection': {
                // Approaching waypoint 2 (intersection)
                this.routeProgressM = Math.max(0, ROUTE_CACHE.cumLengths[2] - 45);
                base.motorcycleSpeedKmh = 58;
                base.surroundingVehicleSpeedKmh = 36;
                base.initialVehicleDistanceM = 30;
                this.actors = [
                    this.makeActor('int-1', 'TRK-1901', 'CAR', 28, -14, 36 / 3.6, 90, 0, 0.93, true),
                    this.makeActor('int-2', 'TRK-1902', 'MOTORCYCLE', 38, 0.2, 42 / 3.6, 0, 0, 0.94),
                ];
                break;
            }
            case 'insufficient_gps_accuracy': {
                this.routeProgressM = 50;
                base.motorcycleSpeedKmh = 55;
                base.gnssAvailable = true;
                base.gnssFixQuality = 'GPS_SINGLE';
                base.sensorAccuracyLevel = 0.2; // 3.8 / 0.2 = 19.0m uncertainty (> 15m threshold)
                this.actors = [
                    this.makeActor('iga-1', 'TRK-2001', 'CAR', 35, 0.2, 52 / 3.6, 0, 0, 0.90, true),
                ];
                break;
            }
            case 'road_info_unavailable': {
                this.routeProgressM = 50;
                base.motorcycleSpeedKmh = 56;
                base.roadInfoAvailable = false;
                this.actors = [
                    this.makeActor('riu-1', 'TRK-2101', 'CAR', 34, 0.1, 54 / 3.6, 0, 0, 0.93, true),
                ];
                break;
            }
            case 'different_vehicle_speeds': {
                this.routeProgressM = 80;
                base.motorcycleSpeedKmh = 62;
                base.surroundingVehicleSpeedKmh = 58;
                this.actors = [
                    this.makeActor('dvs-1', 'TRK-2201', 'MOTORCYCLE', -22, -2.5, 92 / 3.6, 0, 0, 0.94, true),
                    this.makeActor('dvs-2', 'TRK-2202', 'CAR', 30, 3.0, 58 / 3.6, 0, 0, 0.95),
                    this.makeActor('dvs-3', 'TRK-2203', 'TRUCK', 44, -2.8, 38 / 3.6, 0, 0, 0.92),
                    this.makeActor('dvs-4', 'TRK-2204', 'BICYCLE', 16, 4.6, 16 / 3.6, 0, 0, 0.88),
                ];
                break;
            }
            case 'changing_road_curvature': {
                this.routeProgressM = ROUTE_CACHE.cumLengths[2] + 30;
                base.motorcycleSpeedKmh = 58;
                base.roadCurvatureRadPerM = 0.004;
                this.actors = [
                    this.makeActor('crc-1', 'TRK-2301', 'CAR', 36, 0.1, 54 / 3.6, 0, 0, 0.94, true),
                    this.makeActor('crc-2', 'TRK-2302', 'MOTORCYCLE', -18, -2.6, 62 / 3.6, 0, 0, 0.91),
                ];
                break;
            }
            case 'parallel_vehicles': {
                base.motorcycleSpeedKmh = 60;
                base.surroundingVehicleSpeedKmh = 60;
                this.actors = [
                    this.makeActor('par-1', 'TRK-2401', 'CAR', 6, 3.6, 60 / 3.6, 0, 0, 0.96, true),
                    this.makeActor('par-2', 'TRK-2402', 'MOTORCYCLE', -8, -3.5, 60 / 3.6, 0, 0, 0.93),
                ];
                break;
            }
            case 'vehicles_moving_away': {
                base.motorcycleSpeedKmh = 50;
                base.surroundingVehicleSpeedKmh = 76;
                this.actors = [
                    this.makeActor('vma-1', 'TRK-2501', 'CAR', 24, 0.1, 78 / 3.6, 0, 0.6, 0.95, true),
                    this.makeActor('vma-2', 'TRK-2502', 'TRUCK', -26, -0.2, 32 / 3.6, 0, -0.3, 0.92),
                ];
                break;
            }
            case 'crossing_path_conflict': {
                base.motorcycleSpeedKmh = 56;
                base.surroundingVehicleSpeedKmh = 48;
                this.actors = [
                    this.makeActor('cpc-1', 'TRK-2601', 'CAR', 24, -18, 48 / 3.6, 90, 0, 0.95, true),
                ];
                break;
            }
            case 'stale_camera_info': {
                base.motorcycleSpeedKmh = 60;
                base.cameraAvailable = true;
                base.sensorDelayMs = 2300; // Exceeds 1500ms stale threshold
                this.actors = [
                    this.makeActor('sci-1', 'TRK-2701', 'CAR', 18, 0.2, 42 / 3.6, 0, 0, 0.91, true),
                ];
                break;
            }
        }
        this.params = base;
        this.egoSpeedMs = base.motorcycleSpeedKmh / 3.6;
    }
    makeActor(id, trackingId, type, forwardM, rightM, speedMs, headingOffsetDeg, accelerationMs2, baseConfidence, isPrimaryActor = false) {
        return {
            id,
            trackingId,
            type,
            forwardM,
            rightM,
            speedMs,
            relVxMs: 0,
            relVyMs: 0,
            headingOffsetDeg,
            accelerationMs2,
            baseConfidence,
            isPrimaryActor,
        };
    }
    spawnScenarioV2VPeer(conflictPath) {
        const peerRouteDist = this.routeProgressM + 68;
        const sample = sampleRouteAtDistance(peerRouteDist);
        const oppositeHeading = (sample.headingDeg + 180) % 360;
        const laneOffsetM = conflictPath ? -1.4 : 1.9;
        // Offset peer laterally relative to road tangent so GNSS coordinates reflect lane position
        const lateralDiffM = laneOffsetM - this.egoLaneOffsetM;
        const roadRad = (sample.headingDeg * Math.PI) / 180;
        const peerEastM = sample.eastM + lateralDiffM * Math.cos(roadRad);
        const peerNorthM = sample.northM - lateralDiffM * Math.sin(roadRad);
        const peerLl = enuToLatLon(peerEastM, peerNorthM);
        this.simV2VPeers = [
            {
                vehicleId: 'v2v-peer-alpha',
                vehicleLabel: conflictPath ? 'Oncoming SUV (V2V)' : 'Oncoming Tourer (V2V)',
                vehicleType: conflictPath ? 'CAR' : 'MOTORCYCLE',
                latitude: peerLl.latitude,
                longitude: peerLl.longitude,
                speedMs: conflictPath ? 13.5 : 14.0,
                headingDeg: oppositeHeading,
                accelerationMs2: 0,
                positionAccuracyM: 0.4,
                laneOffsetM,
                timestamp: Date.now(),
                sequenceId: this.sequenceId,
                source: 'simulated_peer',
            },
        ];
    }
    step(realDtSec, externalDetections) {
        const now = Date.now();
        this.sequenceId += 1;
        const dt = this.running && !this.paused
            ? Math.min(0.3, realDtSec * this.params.timeScale)
            : 0;
        if (dt > 0) {
            this.elapsedSec += dt;
            this.tickCount += 1;
        }
        // Target ego speed smoothly tracks slider
        const targetSpeedMs = this.params.motorcycleSpeedKmh / 3.6;
        const speedDelta = targetSpeedMs - this.egoSpeedMs;
        if (dt > 0) {
            this.egoAccelMs2 = Math.max(-4, Math.min(4, speedDelta * 2.5));
            this.egoSpeedMs = Math.max(0, this.egoSpeedMs + this.egoAccelMs2 * dt);
            const distStepM = this.egoSpeedMs * dt;
            this.routeProgressM =
                (this.routeProgressM + distStepM) % ROUTE_CACHE.totalLengthM;
            this.tripKm += distStepM / 1000;
            this.odometerKm += distStepM / 1000;
            this.fuelPercent = Math.max(5, this.fuelPercent - distStepM * 0.0004);
        }
        const routeSample = sampleRouteAtDistance(this.routeProgressM);
        const activeCurvature = Math.max(this.params.roadCurvatureRadPerM, routeSample.curvatureRadPerM);
        // Update simulated surrounding actors dynamically
        for (const actor of this.actors) {
            if (dt > 0) {
                actor.speedMs = Math.max(0, actor.speedMs + actor.accelerationMs2 * dt);
                const hRad = (actor.headingOffsetDeg * Math.PI) / 180;
                const actorForwardVel = actor.speedMs * Math.cos(hRad);
                const actorRightVel = actor.speedMs * Math.sin(hRad) + (actor.lateralDriftMs ?? 0);
                actor.relVxMs = actorForwardVel - this.egoSpeedMs;
                actor.relVyMs = actorRightVel;
                actor.forwardM += actor.relVxMs * dt;
                actor.rightM += actor.relVyMs * dt;
                // Auto-loop scenario actors once they pass far away so demo stays continuous
                if (actor.forwardM < -55 ||
                    actor.forwardM > 95 ||
                    Math.abs(actor.rightM) > 45) {
                    this.resetActorPosition(actor);
                }
            }
            else {
                const hRad = (actor.headingOffsetDeg * Math.PI) / 180;
                actor.relVxMs = actor.speedMs * Math.cos(hRad) - this.egoSpeedMs;
                actor.relVyMs =
                    actor.speedMs * Math.sin(hRad) + (actor.lateralDriftMs ?? 0);
            }
        }
        // Update simulated V2V peers moving opposite along curve
        for (const peer of this.simV2VPeers) {
            if (dt > 0) {
                const hRad = (peer.headingDeg * Math.PI) / 180;
                const enu = latLonToEnu(peer.latitude, peer.longitude);
                const nextEast = enu.eastM + peer.speedMs * Math.sin(hRad) * dt;
                const nextNorth = enu.northM + peer.speedMs * Math.cos(hRad) * dt;
                const ll = enuToLatLon(nextEast, nextNorth);
                peer.latitude = ll.latitude;
                peer.longitude = ll.longitude;
                peer.timestamp = now;
                peer.sequenceId = this.sequenceId;
                const dToEgo = Math.hypot(nextEast - routeSample.eastM, nextNorth - routeSample.northM);
                if (dToEgo > 120) {
                    this.spawnScenarioV2VPeer(this.params.scenarioId === 'blind_curve_two_vehicles');
                }
            }
        }
        const speedKmh = this.egoSpeedMs * 3.6;
        const gear = this.computeGear(speedKmh);
        const rpm = this.computeRpm(speedKmh, gear);
        const rawLeanAngleDeg = Math.max(-42, Math.min(42, Number(((Math.atan((this.egoSpeedMs * this.egoSpeedMs * activeCurvature) / 9.81) *
            180) /
            Math.PI).toFixed(1))));
        const isStale = this.params.sensorDelayMs > 1500;
        const speedAvailable = this.params.speedSensorAvailable;
        const imuAvailable = this.params.imuAvailable;
        // Feed standardized simulated IMU & Speed Sensor adapters
        this.sensors.speedSensor.setReading(speedAvailable, this.params.sensorDelayMs, speedAvailable
            ? {
                timestamp: now - this.params.sensorDelayMs,
                sequenceId: this.sequenceId,
                source: 'simulation',
                speedMs: Number(this.egoSpeedMs.toFixed(2)),
                speedKmh: Number(speedKmh.toFixed(1)),
                confidence: this.params.sensorAccuracyLevel,
                isStale,
            }
            : null);
        this.sensors.imu.setReading(imuAvailable, this.params.sensorDelayMs, imuAvailable
            ? {
                timestamp: now - this.params.sensorDelayMs,
                sequenceId: this.sequenceId,
                source: 'simulation',
                leanAngleDeg: rawLeanAngleDeg,
                longitudinalAccelMs2: Number(this.egoAccelMs2.toFixed(2)),
                lateralAccelMs2: Number((this.egoSpeedMs * this.egoSpeedMs * activeCurvature).toFixed(2)),
                yawRateDegPerSec: Number((((this.egoSpeedMs * activeCurvature) * 180) / Math.PI).toFixed(1)),
                confidence: this.params.sensorAccuracyLevel,
                isStale,
            }
            : null);
        const speedReading = this.sensors.speedSensor.readSpeed();
        const imuReading = this.sensors.imu.readImu();
        const telemetry = {
            timestamp: now - this.params.sensorDelayMs,
            sequenceId: this.sequenceId,
            source: speedAvailable ? 'simulation' : 'unavailable',
            speedKmh: speedReading ? speedReading.speedKmh : null,
            speedMs: speedReading ? speedReading.speedMs : null,
            rpm: speedAvailable ? rpm : null,
            maxRpm: 12000,
            gear: speedAvailable ? gear : null,
            fuelPercent: Number(this.fuelPercent.toFixed(1)),
            engineTempC: Number((this.engineTempC + Math.sin(this.elapsedSec * 0.2) * 1.2).toFixed(1)),
            odometerKm: Number(this.odometerKm.toFixed(2)),
            tripKm: Number(this.tripKm.toFixed(2)),
            leanAngleDeg: imuReading ? imuReading.leanAngleDeg : null,
            throttlePercent: speedAvailable
                ? Math.round(Math.min(100, Math.max(0, (speedKmh / 140) * 85)))
                : null,
            accelerationMs2: imuReading ? imuReading.longitudinalAccelMs2 : null,
            absActive: this.egoAccelMs2 < -3.5,
            tcActive: false,
            dataAgeMs: this.params.sensorDelayMs,
            isStale,
        };
        const gnss = this.buildGnssPosition(now, routeSample);
        this.sensors.gnss.setSample(this.params.gnssAvailable, this.params.sensorDelayMs, gnss);
        this.sensors.cameras.front.setState(this.params.cameraAvailable, this.params.sensorDelayMs);
        this.sensors.cameras.rear.setState(this.params.cameraAvailable, this.params.sensorDelayMs);
        this.sensors.cameras.left.setState(this.params.cameraAvailable, this.params.sensorDelayMs);
        this.sensors.cameras.right.setState(this.params.cameraAvailable, this.params.sensorDelayMs);
        this.sensors.cameras.panoramic_360.setState(this.params.cameraAvailable, this.params.sensorDelayMs);
        const egoEnu = { eastM: routeSample.eastM, northM: routeSample.northM };
        const observations = this.params.cameraAvailable
            ? this.actors.map((a) => {
                const accuracyScaledConf = Math.max(0.15, Math.min(0.99, a.baseConfidence * this.params.sensorAccuracyLevel));
                return {
                    key: a.id,
                    preferredTrackingId: a.trackingId,
                    type: a.type,
                    relativePosition: { forwardM: a.forwardM, rightM: a.rightM },
                    worldLocalPosition: egoToWorldEnu({ forwardM: a.forwardM, rightM: a.rightM }, egoEnu, routeSample.headingDeg),
                    relVxMs: a.relVxMs,
                    relVyMs: a.relVyMs,
                    absoluteSpeedMs: a.speedMs,
                    headingDeg: routeSample.headingDeg + a.headingOffsetDeg,
                    accelerationMs2: a.accelerationMs2,
                    confidence: accuracyScaledConf,
                    source: 'simulation',
                    timestamp: now - this.params.sensorDelayMs,
                    dataAgeMs: this.params.sensorDelayMs,
                    isStale,
                };
            })
            : [];
        const simObjects = this.trackManager.update(observations, now);
        const objects = this.params.cameraAvailable && externalDetections && externalDetections.length > 0
            ? externalDetections
            : simObjects;
        return {
            telemetry,
            gnss,
            objects,
            v2vPeers: this.params.v2vAvailable ? this.simV2VPeers : [],
            roadCurvatureRadPerM: activeCurvature,
            egoEnuM: { eastM: routeSample.eastM, northM: routeSample.northM },
            egoHeadingDeg: routeSample.headingDeg,
            egoLaneOffsetM: this.egoLaneOffsetM,
        };
    }
    resetActorPosition(actor) {
        const scenario = this.params.scenarioId;
        if (scenario === 'rapid_rear_approach') {
            actor.forwardM = -32;
            actor.rightM = 0.1;
            actor.speedMs = this.params.surroundingVehicleSpeedKmh / 3.6;
        }
        else if (scenario === 'sudden_braking_ahead') {
            actor.forwardM = 28;
            actor.rightM = 0;
            actor.speedMs = this.params.surroundingVehicleSpeedKmh / 3.6;
        }
        else if (scenario === 'approach_from_left') {
            actor.forwardM = 18;
            actor.rightM = -24;
        }
        else if (scenario === 'approach_from_right') {
            actor.forwardM = 18;
            actor.rightM = 23;
        }
        else if (scenario === 'dangerous_overtaking') {
            actor.forwardM = -16;
            actor.rightM = -2.6;
        }
        else if (scenario === 'pedestrian_crossing') {
            actor.forwardM = 24;
            actor.rightM = -5.5;
        }
        else if (scenario === 'stationary_obstacle') {
            actor.forwardM = 36;
            actor.rightM = 0.25;
            actor.speedMs = 0;
        }
        else if (scenario === 'safe_passing') {
            actor.forwardM = 50;
            actor.rightM = 3.6;
        }
        else {
            actor.forwardM = actor.forwardM < 0 ? -24 : 38;
        }
    }
    buildGnssPosition(now, routeSample) {
        if (!this.params.gnssAvailable) {
            return {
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
                satelliteCount: 0,
                isStale: true,
                localEnuM: null,
            };
        }
        // Use browser geolocation if enabled and fresh (< 15s)
        if (this.useBrowserGnss &&
            this.browserGnssOverride &&
            now - this.browserGnssReceivedAt < 15000) {
            // Never claim RTK_FIXED for ordinary browser GPS!
            return {
                timestamp: now,
                sequenceId: this.sequenceId,
                source: 'browser_geolocation',
                fixQuality: 'GPS_SINGLE',
                correctionStatus: 'NONE',
                latitude: this.browserGnssOverride.latitude ?? null,
                longitude: this.browserGnssOverride.longitude ?? null,
                altitudeM: this.browserGnssOverride.altitudeM ?? null,
                speedMs: this.browserGnssOverride.speedMs ?? this.egoSpeedMs,
                headingDeg: this.browserGnssOverride.headingDeg ?? routeSample.headingDeg,
                horizontalAccuracyM: this.browserGnssOverride.horizontalAccuracyM ?? 12.0,
                satelliteCount: null,
                isStale: false,
                localEnuM: this.browserGnssOverride.localEnuM ?? null,
            };
        }
        const fixQuality = this.params.gnssFixQuality;
        let accuracyM = 0.04;
        let sats = 18;
        let correctionStatus = 'SIMULATED_RTCM';
        if (fixQuality === 'RTK_FLOAT') {
            accuracyM = 0.45;
            sats = 14;
        }
        else if (fixQuality === 'DGPS') {
            accuracyM = 1.1;
            sats = 11;
            correctionStatus = 'NONE';
        }
        else if (fixQuality === 'GPS_SINGLE') {
            accuracyM = 3.8;
            sats = 8;
            correctionStatus = 'NONE';
        }
        else if (fixQuality === 'UNAVAILABLE') {
            accuracyM = 99;
            sats = 0;
            correctionStatus = 'UNAVAILABLE';
        }
        // Scale inaccuracy when sensorAccuracyLevel is lowered in Simulation Lab
        accuracyM = Number((accuracyM / Math.max(0.2, this.params.sensorAccuracyLevel)).toFixed(2));
        return {
            timestamp: now - this.params.sensorDelayMs,
            sequenceId: this.sequenceId,
            source: 'simulation',
            fixQuality,
            correctionStatus,
            latitude: Number(routeSample.latitude.toFixed(7)),
            longitude: Number(routeSample.longitude.toFixed(7)),
            altitudeM: 922.4,
            speedMs: Number(this.egoSpeedMs.toFixed(2)),
            headingDeg: Number(routeSample.headingDeg.toFixed(1)),
            horizontalAccuracyM: accuracyM,
            satelliteCount: sats,
            isStale: this.params.sensorDelayMs > 1500,
            localEnuM: {
                eastM: Number(routeSample.eastM.toFixed(2)),
                northM: Number(routeSample.northM.toFixed(2)),
            },
        };
    }
    computeGear(speedKmh) {
        if (speedKmh < 2)
            return 'N';
        if (speedKmh < 24)
            return '1';
        if (speedKmh < 45)
            return '2';
        if (speedKmh < 70)
            return '3';
        if (speedKmh < 96)
            return '4';
        if (speedKmh < 126)
            return '5';
        return '6';
    }
    computeRpm(speedKmh, gear) {
        if (gear === 'N')
            return 1450;
        const gearNum = Number(gear);
        const ratio = [0, 210, 125, 76, 58, 46, 38][gearNum] ?? 60;
        return Math.min(11500, Math.max(1800, Math.round(1350 + speedKmh * ratio)));
    }
}
//# sourceMappingURL=simulationEngine.js.map