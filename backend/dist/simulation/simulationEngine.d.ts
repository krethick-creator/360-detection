import { type DetectedObject, type GnssPosition, type SimulationParameters, type SimulationScenarioId, type SimulationStateSnapshot, type TelemetryFrame, type V2VBeacon } from '@roadguard/shared';
import { SimulatedSensorSuite } from '../sensors/simulatedAdapters.js';
import { ObjectTrackManager } from './dataProcessing.js';
export declare function sampleRouteAtDistance(distanceM: number): {
    eastM: number;
    northM: number;
    headingDeg: number;
    curvatureRadPerM: number;
    latitude: number;
    longitude: number;
};
export declare class SimulationEngine {
    private params;
    private running;
    private paused;
    private elapsedSec;
    private tickCount;
    private sequenceId;
    private routeProgressM;
    private tripKm;
    private odometerKm;
    private fuelPercent;
    private engineTempC;
    private egoSpeedMs;
    private egoAccelMs2;
    private egoLaneOffsetM;
    private actors;
    private simV2VPeers;
    private browserGnssOverride;
    private browserGnssReceivedAt;
    private useBrowserGnss;
    readonly sensors: SimulatedSensorSuite;
    readonly trackManager: ObjectTrackManager;
    constructor();
    setBaseOdometer(odometerKm: number): void;
    setUseBrowserGnss(enabled: boolean): void;
    pushBrowserGnss(pos: {
        latitude: number;
        longitude: number;
        altitudeM?: number | null;
        speedMs?: number | null;
        headingDeg?: number | null;
        horizontalAccuracyM?: number | null;
    }): void;
    getStateSnapshot(): SimulationStateSnapshot;
    start(): void;
    pause(): void;
    reset(): void;
    updateParameters(patch: Partial<SimulationParameters>): void;
    private syncPrimaryActorWithManualParams;
    applyScenario(scenarioId: SimulationScenarioId): void;
    private makeActor;
    private spawnScenarioV2VPeer;
    step(realDtSec: number, externalDetections?: DetectedObject[] | null): {
        telemetry: TelemetryFrame;
        gnss: GnssPosition;
        objects: DetectedObject[];
        v2vPeers: V2VBeacon[];
        roadCurvatureRadPerM: number;
        egoEnuM: {
            eastM: number;
            northM: number;
        };
        egoHeadingDeg: number;
        egoLaneOffsetM: number;
    };
    private resetActorPosition;
    private buildGnssPosition;
    private computeGear;
    private computeRpm;
}
//# sourceMappingURL=simulationEngine.d.ts.map