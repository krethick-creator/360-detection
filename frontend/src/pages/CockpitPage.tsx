import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, FlaskConical, Pause, Play, Radar, RotateCcw } from 'lucide-react';
import type { SimulationScenarioId } from '@roadguard/shared';
import { useRoadguard } from '../store/RoadguardContext';
import { api } from '../services/api';
import { MotorcycleBackdrop } from '../components/MotorcycleVisual';
import { SpeedometerCluster } from '../components/SpeedometerCluster';
import { Radar360Canvas } from '../components/Radar360Canvas';
import {
  OverallAccidentRiskGauge,
  SideSectorMeterCard,
  computeSectorTelemetry,
} from '../components/AllSideAccidentMeter';

export const CockpitPage: React.FC = () => {
  const {
    activeProfile,
    telemetry,
    gnss,
    objectsSnapshot,
    collision,
    alerts,
    speedAdvisory,
    roadIntelligence,
    trafficIntelligence,
    v2v,
    simulation,
    scenarios,
    settings,
    demoMode,
    fullscreenRiding,
    socketConnected,
    telemetryStaleClientSide,
  } = useRoadguard();

  const accent = activeProfile?.accentHex ?? '#06b6d4';
  const sectorMap = computeSectorTelemetry(collision, objectsSnapshot);

  const handleScenarioSwitch = async (scenarioId: SimulationScenarioId) => {
    await api.patchSimulationParams({ scenarioId });
  };

  return (
    <div className="relative min-h-[calc(100vh-7.5rem)] rounded-3xl overflow-hidden border border-slate-800/70 bg-[#05080f] p-3 sm:p-5 flex flex-col justify-between gap-4">
      {/* Subtle Personalized Motorcycle Photo or Model Silhouette Background */}
      <MotorcycleBackdrop profile={activeProfile} />

      {/* TOP PERIMETER ACCIDENT METER: FRONT-LEFT | FRONT | FRONT-RIGHT */}
      <div
        className="relative z-10 grid grid-cols-3 gap-2"
        data-testid="accident-meter-top-row"
      >
        <SideSectorMeterCard info={sectorMap.FRONT_LEFT} />
        <SideSectorMeterCard info={sectorMap.FRONT} />
        <SideSectorMeterCard info={sectorMap.FRONT_RIGHT} />
      </div>

      {/* CENTER COCKPIT: LEFT ACCIDENT WING + SPEEDOMETER/ISA + RIGHT ACCIDENT WING & 360 RADAR */}
      <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-4 items-center flex-1 min-w-0">
        {/* Left & Right Side Accident Meters + Central Speedometer */}
        <div className="xl:col-span-9 min-w-0 w-full flex flex-col gap-3">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center min-w-0">
            {/* LEFT SIDE ACCIDENT METER */}
            <div className="lg:col-span-2 min-w-0 order-2 lg:order-1">
              <SideSectorMeterCard info={sectorMap.LEFT} />
            </div>

            {/* MAIN TFT SPEEDOMETER + ISA */}
            <div className="lg:col-span-8 min-w-0 order-1 lg:order-2">
              <SpeedometerCluster
                profile={activeProfile}
                telemetry={telemetry}
                gnss={gnss}
                collision={collision}
                alerts={alerts}
                speedAdvisory={speedAdvisory}
                roadIntelligence={roadIntelligence}
                trafficIntelligence={trafficIntelligence}
                isaEnabled={settings.isaEnabled}
                showIsaBreakdown={settings.isaShowConstraintBreakdown}
                speedUnit={settings.speedUnit}
                cameraAvailable={objectsSnapshot?.cameraAvailable ?? false}
                v2vAvailable={v2v?.connected ?? false}
                socketConnected={socketConnected}
                clientStale={telemetryStaleClientSide}
              />
            </div>

            {/* RIGHT SIDE ACCIDENT METER */}
            <div className="lg:col-span-2 min-w-0 order-3">
              <SideSectorMeterCard info={sectorMap.RIGHT} />
            </div>
          </div>
        </div>

        {/* Right Tactical Column: Overall Accident Risk Meter + Mini 360 Radar + Curve Advisory */}
        <div className="xl:col-span-3 min-w-0 w-full flex flex-col items-center gap-3">
          <div className="w-full max-w-[300px]">
            <OverallAccidentRiskGauge collision={collision} />
          </div>

          <div className="cockpit-glass rounded-2xl p-3 w-full max-w-[300px] flex flex-col items-center">
            <div className="w-full flex items-center justify-between text-[11px] font-mono-tech text-slate-400 mb-1">
              <span>360° PROXIMITY</span>
              <Link
                to="/monitor"
                className="text-cyan-400 hover:underline inline-flex items-center gap-1"
              >
                <Radar className="w-3 h-3" /> Detail
              </Link>
            </div>
            <Radar360Canvas
              objectsSnapshot={objectsSnapshot}
              accentHex={accent}
              showTrajectories={false}
              compact
              rangeM={45}
            />
          </div>

          {collision?.blindTurn.curveDetected && (
            <Link
              to="/blind-turn"
              className={`w-full max-w-[300px] rounded-xl p-3 border text-xs transition-colors ${
                collision.blindTurn.v2vConflictDetected
                  ? 'bg-red-950/75 border-red-500 text-red-100'
                  : 'bg-amber-950/60 border-amber-500/50 text-amber-100'
              }`}
            >
              <div className="flex items-center justify-between font-display font-bold uppercase text-[11px]">
                <span className="inline-flex items-center gap-1">
                  <Compass className="w-3.5 h-3.5" />
                  {collision.blindTurn.curveSeverity} CURVE
                </span>
                {collision.blindTurn.distanceToCurveM !== null && (
                  <span>{collision.blindTurn.distanceToCurveM}m</span>
                )}
              </div>
              <div className="mt-1 opacity-90 leading-snug">
                {collision.blindTurn.advisoryMessage}
              </div>
            </Link>
          )}
        </div>
      </div>

      {/* BOTTOM PERIMETER ACCIDENT METER: REAR-LEFT | REAR | REAR-RIGHT */}
      <div
        className="relative z-10 grid grid-cols-3 gap-2"
        data-testid="accident-meter-bottom-row"
      >
        <SideSectorMeterCard info={sectorMap.REAR_LEFT} />
        <SideSectorMeterCard info={sectorMap.REAR} />
        <SideSectorMeterCard info={sectorMap.REAR_RIGHT} />
      </div>

      {/* Demo Mode Quick Controls (Hidden in Fullscreen Riding Mode) */}
      {demoMode && !fullscreenRiding && (
        <div className="relative z-10 cockpit-glass rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0 w-full sm:w-auto">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono-tech text-cyan-400 shrink-0">
              <FlaskConical className="w-3.5 h-3.5" /> QUICK DEMO SCENARIO:
            </span>
            <select
              value={simulation.params.scenarioId}
              onChange={(e) =>
                handleScenarioSwitch(e.target.value as SimulationScenarioId)
              }
              className="w-full sm:w-auto min-w-0 max-w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              data-testid="cockpit-scenario-select"
            >
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.index}. {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            {simulation.mode === 'simulation' && (
              <button
                type="button"
                onClick={() => api.stopSimulation()}
                className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/50 hover:bg-emerald-500/30 text-xs text-emerald-200 font-semibold cursor-pointer"
                data-testid="cockpit-return-live-btn"
              >
                Return to Live Data
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                simulation.paused ? api.startSimulation() : api.pauseSimulation()
              }
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              {simulation.paused ? (
                <>
                  <Play className="w-3.5 h-3.5 text-emerald-400" /> Resume
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-amber-400" /> Pause
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => api.resetSimulation()}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-cyan-400" /> Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
