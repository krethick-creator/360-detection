import React from 'react';
import { Pause, Play, RotateCcw, Sliders } from 'lucide-react';
import {
  DIRECTION_SECTORS,
  SECTOR_LABELS,
  type DirectionSector,
  type GnssFixQuality,
  type SimulationParameters,
  type SimulationScenarioId,
} from '@roadguard/shared';
import { api } from '../services/api';
import { useRoadguard } from '../store/RoadguardContext';

export const SimulationLabPage: React.FC = () => {
  const { simulation, scenarios, collision, alerts, telemetry, speedAdvisory } = useRoadguard();
  const params = simulation.params;

  const patch = async (next: Partial<SimulationParameters>) => {
    await api.patchSimulationParams(next);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Interactive Simulation Lab
          </h1>
          <p className="text-sm text-slate-400">
            All 15 scenarios generate live kinematic telemetry processed directly by the TypeScript collision prediction engine.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => api.stopSimulation()}
            disabled={simulation.mode === 'realtime'}
            className="px-4 py-2 rounded-xl bg-cyan-500/20 border border-cyan-500/50 hover:bg-cyan-500/30 text-cyan-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            data-testid="sim-exit-live-btn"
          >
            Return to Live Data
          </button>
          <button
            type="button"
            onClick={() => api.startSimulation()}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            data-testid="sim-start-btn"
          >
            <Play className="w-3.5 h-3.5" /> {simulation.paused ? 'Resume' : 'Start'}
          </button>
          <button
            type="button"
            onClick={() => api.pauseSimulation()}
            disabled={simulation.paused}
            className="px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-500/50 hover:bg-amber-500/30 text-amber-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            data-testid="sim-pause-btn"
          >
            <Pause className="w-3.5 h-3.5" /> Pause
          </button>
          <button
            type="button"
            onClick={() => api.startSimulation()}
            disabled={!simulation.paused}
            className="px-4 py-2 rounded-xl bg-cyan-500/20 border border-cyan-500/50 hover:bg-cyan-500/30 text-cyan-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            data-testid="sim-resume-btn"
          >
            <Play className="w-3.5 h-3.5" /> Resume
          </button>
          <button
            type="button"
            onClick={() => api.resetSimulation()}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            data-testid="sim-reset-btn"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Live Mathematical Output Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="cockpit-glass rounded-xl p-3">
          <div className="text-[10px] font-mono-tech text-slate-400">SIMULATION STATE</div>
          <div className="font-mono-tech text-sm font-bold text-white mt-0.5" data-testid="sim-state-badge">
            {simulation.paused ? 'PAUSED' : 'RUNNING'} • {simulation.elapsedSec.toFixed(1)}s
          </div>
        </div>
        <div className="cockpit-glass rounded-xl p-3">
          <div className="text-[10px] font-mono-tech text-slate-400">EGO SPEED</div>
          <div className="font-mono-tech text-sm font-bold text-cyan-300 mt-0.5">
            {telemetry?.speedKmh?.toFixed(1) ?? '--'} km/h
          </div>
        </div>
        <div className="cockpit-glass rounded-xl p-3">
          <div className="text-[10px] font-mono-tech text-slate-400">OVERALL RISK</div>
          <div className="font-mono-tech text-sm font-bold text-white mt-0.5" data-testid="sim-overall-risk">
            {collision?.overallRisk ?? 'UNKNOWN'}
          </div>
        </div>
        <div className="cockpit-glass rounded-xl p-3">
          <div className="text-[10px] font-mono-tech text-slate-400">MIN TTC / CPA</div>
          <div className="font-mono-tech text-sm font-bold text-amber-300 mt-0.5">
            {collision?.highestTtcSec !== null && collision?.highestTtcSec !== undefined
              ? `${collision.highestTtcSec.toFixed(1)}s`
              : '--'}{' '}
            /{' '}
            {collision?.minimumCpaM !== null && collision?.minimumCpaM !== undefined
              ? `${collision.minimumCpaM.toFixed(1)}m`
              : '--'}
          </div>
        </div>
        <div className="cockpit-glass rounded-xl p-3 col-span-2 sm:col-span-1">
          <div className="text-[10px] font-mono-tech text-slate-400">ISA ADVISORY</div>
          <div className="font-mono-tech text-xs font-semibold text-cyan-200 mt-0.5 truncate" data-testid="sim-isa-advisory">
            {speedAdvisory?.status === 'VALID' && speedAdvisory.recommendedSpeedKmh !== null
              ? `${speedAdvisory.recommendedSpeedKmh} km/h (Lim: ${speedAdvisory.legalSpeedLimitKmh ?? '--'})`
              : `${speedAdvisory?.status ?? 'UNKNOWN'} • ${alerts?.primaryAlert?.title ?? 'NOMINAL'}`}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Left: All Standardized Scenarios */}
        <div className="lg:col-span-7 cockpit-glass rounded-2xl p-4 space-y-3">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200">
            Standardized Scenarios ({scenarios.length})
          </h2>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {scenarios.map((sc) => {
              const active = params.scenarioId === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => patch({ scenarioId: sc.id as SimulationScenarioId })}
                  className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-cyan-950/55 border-cyan-500 text-white'
                      : 'bg-slate-950/65 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                  data-testid={`scenario-btn-${sc.id}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs">
                      {sc.index}. {sc.name}
                    </span>
                    <span className="text-[10px] font-mono-tech px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 shrink-0">
                      {sc.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                    {sc.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Kinematic & Sensor Parameter Controls */}
        <div className="lg:col-span-5 cockpit-glass rounded-2xl p-4 space-y-4">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-400" />
            Live Parameter Controls
          </h2>

          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Motorcycle Speed</span>
                <span className="font-mono-tech text-cyan-400">
                  {params.motorcycleSpeedKmh} km/h
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={180}
                step={2}
                value={params.motorcycleSpeedKmh}
                onChange={(e) => patch({ motorcycleSpeedKmh: Number(e.target.value) })}
                className="w-full accent-cyan-500"
                data-testid="slider-moto-speed"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Surrounding Vehicle Speed</span>
                <span className="font-mono-tech text-cyan-400">
                  {params.surroundingVehicleSpeedKmh} km/h
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={180}
                step={2}
                value={params.surroundingVehicleSpeedKmh}
                onChange={(e) =>
                  patch({ surroundingVehicleSpeedKmh: Number(e.target.value) })
                }
                className="w-full accent-cyan-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Target Vehicle Distance</span>
                <span className="font-mono-tech text-cyan-400">
                  {params.initialVehicleDistanceM} m
                </span>
              </div>
              <input
                type="range"
                min={3}
                max={90}
                step={1}
                value={params.initialVehicleDistanceM}
                onChange={(e) =>
                  patch({ initialVehicleDistanceM: Number(e.target.value) })
                }
                className="w-full accent-cyan-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Vehicle Acceleration</span>
                <span className="font-mono-tech text-cyan-400">
                  {params.accelerationMs2.toFixed(1)} m/s²
                </span>
              </div>
              <input
                type="range"
                min={-9}
                max={6}
                step={0.5}
                value={params.accelerationMs2}
                onChange={(e) => patch({ accelerationMs2: Number(e.target.value) })}
                className="w-full accent-cyan-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Road Curvature (Blind-Turn)</span>
                <span className="font-mono-tech text-cyan-400">
                  {params.roadCurvatureRadPerM.toFixed(3)} rad/m
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.04}
                step={0.002}
                value={params.roadCurvatureRadPerM}
                onChange={(e) =>
                  patch({ roadCurvatureRadPerM: Number(e.target.value) })
                }
                className="w-full accent-cyan-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Sensor Accuracy</span>
                <span className="font-mono-tech text-cyan-400">
                  {Math.round(params.sensorAccuracyLevel * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1.0}
                step={0.05}
                value={params.sensorAccuracyLevel}
                onChange={(e) =>
                  patch({ sensorAccuracyLevel: Number(e.target.value) })
                }
                className="w-full accent-cyan-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Sensor Delay (Stale threshold: 1500ms)</span>
                <span className="font-mono-tech text-amber-300">
                  {params.sensorDelayMs} ms
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={2200}
                step={50}
                value={params.sensorDelayMs}
                onChange={(e) => patch({ sensorDelayMs: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div>
                <label className="block text-slate-400 mb-1">Vehicle Direction</label>
                <select
                  value={params.vehicleDirection}
                  onChange={(e) =>
                    patch({ vehicleDirection: e.target.value as DirectionSector })
                  }
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  {DIRECTION_SECTORS.map((d) => (
                    <option key={d} value={d}>
                      {SECTOR_LABELS[d]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">GNSS Fix Quality</label>
                <select
                  value={params.gnssFixQuality}
                  onChange={(e) =>
                    patch({ gnssFixQuality: e.target.value as GnssFixQuality })
                  }
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="RTK_FIXED">RTK Fixed</option>
                  <option value="RTK_FLOAT">RTK Float</option>
                  <option value="DGPS">DGPS</option>
                  <option value="GPS_SINGLE">GPS Single</option>
                  <option value="UNAVAILABLE">Unavailable</option>
                </select>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-3">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={params.cameraAvailable}
                  onChange={(e) => patch({ cameraAvailable: e.target.checked })}
                  className="accent-cyan-500"
                />
                <span>Camera Available</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={params.gnssAvailable}
                  onChange={(e) => patch({ gnssAvailable: e.target.checked })}
                  className="accent-cyan-500"
                />
                <span>GNSS Available</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={params.v2vAvailable}
                  onChange={(e) => patch({ v2vAvailable: e.target.checked })}
                  className="accent-cyan-500"
                />
                <span>V2V Available</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={params.roadInfoAvailable}
                  onChange={(e) => patch({ roadInfoAvailable: e.target.checked })}
                  className="accent-cyan-500"
                />
                <span>Road Info Available</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={params.imuAvailable}
                  onChange={(e) => patch({ imuAvailable: e.target.checked })}
                  className="accent-cyan-500"
                />
                <span>IMU Available</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={params.speedSensorAvailable}
                  onChange={(e) => patch({ speedSensorAvailable: e.target.checked })}
                  className="accent-cyan-500"
                />
                <span>Speed Sensor Available</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
