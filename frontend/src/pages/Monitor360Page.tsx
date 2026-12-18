import React, { useState } from 'react';
import { Box, Eye, Radar } from 'lucide-react';
import { DIRECTION_SECTORS, SECTOR_LABELS } from '@roadguard/shared';
import { useRoadguard } from '../store/RoadguardContext';
import { Radar360Canvas } from '../components/Radar360Canvas';
import { MotorcycleScene3D } from '../components/MotorcycleScene3D';

export const Monitor360Page: React.FC = () => {
  const { activeProfile, objectsSnapshot, collision, telemetry, settings } =
    useRoadguard();
  const [viewMode, setViewMode] = useState<'radar' | '3d'>('radar');
  const [rangeM, setRangeM] = useState<number>(50);
  const [showTrajectoriesLocal, setShowTrajectoriesLocal] = useState<boolean>(
    settings.showPredictedTrajectories
  );
  const accent = activeProfile?.accentHex ?? '#06b6d4';

  const objects = objectsSnapshot?.objects ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            360-Degree Environmental Monitoring
          </h1>
          <p className="text-sm text-slate-400">
            Real-time 8-sector spatial tracking, distinct vehicle symbols, trajectories &amp; conflict points.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={rangeM}
            onChange={(e) => setRangeM(Number(e.target.value))}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 font-mono-tech"
            data-testid="radar-range-select"
          >
            <option value={25}>Range: 25m</option>
            <option value={50}>Range: 50m</option>
            <option value={80}>Range: 80m</option>
          </select>

          <button
            type="button"
            onClick={() => setShowTrajectoriesLocal(!showTrajectoriesLocal)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
              showTrajectoriesLocal
                ? 'bg-cyan-500/15 border-cyan-500/60 text-cyan-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            Trajectories: {showTrajectoriesLocal ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => setViewMode('radar')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer ${
              viewMode === 'radar'
                ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            <Radar className="w-3.5 h-3.5" /> 2D Tactical Radar
          </button>
          <button
            type="button"
            onClick={() => setViewMode('3d')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer ${
              viewMode === '3d'
                ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            <Box className="w-3.5 h-3.5" /> 3D Spatial View
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left: Radar or Three.js 3D */}
        <div className="lg:col-span-6 cockpit-glass rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono-tech text-slate-400">
            <span>
              SOURCE:{' '}
              <span className="text-cyan-400 uppercase">
                {objectsSnapshot?.cameraSource ?? 'unavailable'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" />
              {objects.length} Tracked Objects
            </span>
          </div>

          {viewMode === 'radar' ? (
            <Radar360Canvas
              objectsSnapshot={objectsSnapshot}
              collision={collision}
              accentHex={accent}
              showTrajectories={showTrajectoriesLocal}
              rangeM={rangeM}
            />
          ) : (
            <MotorcycleScene3D
              objectsSnapshot={objectsSnapshot}
              leanAngleDeg={telemetry?.leanAngleDeg ?? 0}
              accentHex={accent}
            />
          )}

          {/* 8-Sector Status Grid */}
          <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-800/80">
            {DIRECTION_SECTORS.map((sector) => {
              const risk = collision?.sectorRisks[sector] ?? 'UNKNOWN';
              const style =
                risk === 'CRITICAL'
                  ? 'border-red-500/70 bg-red-950/60 text-red-200'
                  : risk === 'HIGH'
                    ? 'border-orange-500/70 bg-orange-950/60 text-orange-200'
                    : risk === 'MODERATE'
                      ? 'border-amber-500/70 bg-amber-950/50 text-amber-200'
                      : risk === 'UNKNOWN'
                        ? 'border-slate-700 bg-slate-900/60 text-slate-400'
                        : 'border-cyan-500/30 bg-slate-950/60 text-cyan-300';
              return (
                <div key={sector} className={`rounded-lg px-2 py-1.5 border text-center ${style}`}>
                  <div className="text-[10px] font-semibold truncate">
                    {SECTOR_LABELS[sector]}
                  </div>
                  <div className="text-[10px] font-mono-tech font-bold">{risk}</div>
                </div>
              );
            })}
          </div>

          {/* Non-Color Shape & Trajectory Pattern Legend */}
          <div className="pt-2 border-t border-slate-800/60 flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-mono-tech text-slate-400">
            <span>▮ Truck/Bus</span>
            <span>▬ Car</span>
            <span>▲ Auto-Rickshaw</span>
            <span>┬ Motorcycle</span>
            <span>∞ Bicycle</span>
            <span>─●─ Pedestrian</span>
            <span>◆ Obstacle</span>
            <span>◇ CPA Point</span>
            <span>× Conflict</span>
            <span>━━ Conflict Path</span>
            <span>┈ Safe Crossing</span>
            <span>╌ Safe Passing</span>
          </div>
        </div>

        {/* Right: Tracked Objects Telemetry Table */}
        <div className="lg:col-span-6 cockpit-glass rounded-2xl p-4 space-y-3 overflow-hidden">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200">
              Tracked Objects &amp; Collision Kinematics
            </h2>
            <span className="text-xs font-mono-tech text-slate-400">
              Horizon: {collision?.thresholds.predictionHorizonSec ?? 4.5}s
            </span>
          </div>

          {!objectsSnapshot?.cameraAvailable ? (
            <div className="p-6 rounded-xl bg-slate-950/80 border border-slate-800 text-center text-sm text-slate-400">
              Camera perception feed is offline. No surrounding object telemetry available.
            </div>
          ) : objects.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-950/80 border border-slate-800 text-center text-sm text-slate-400">
              No objects detected within perception range.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[11px] font-mono-tech uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-2">ID / Type</th>
                    <th className="py-2 pr-2">Sector / XY</th>
                    <th className="py-2 pr-2">Rel Vel / Closing</th>
                    <th className="py-2 pr-2">TTC / CPA</th>
                    <th className="py-2 pr-2">Trajectory</th>
                    <th className="py-2">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono-tech">
                  {objects.map((obj) => {
                    const riskInfo = collision?.objectRisks.find(
                      (r) => r.trackingId === obj.trackingId
                    );
                    const relSpeed =
                      riskInfo?.relativeSpeedMs ??
                      Math.hypot(
                        obj.relativeVelocity.vForwardMs,
                        obj.relativeVelocity.vRightMs
                      );
                    const statusLabel = riskInfo?.intersectionStatus ?? 'NONE';
                    return (
                      <tr key={obj.id} className="hover:bg-slate-900/50">
                        <td className="py-2.5 pr-2">
                          <div className="text-white font-semibold">{obj.trackingId}</div>
                          <div className="text-[10px] text-slate-400">
                            {obj.type} • {Math.round(obj.confidence * 100)}%
                          </div>
                        </td>
                        <td className="py-2.5 pr-2 text-slate-300">
                          <div>{SECTOR_LABELS[obj.sector]}</div>
                          <div className="text-[10px] text-slate-500">
                            X:{obj.relativePosition.forwardM.toFixed(1)}m Y:
                            {(-obj.relativePosition.rightM).toFixed(1)}m
                          </div>
                        </td>
                        <td className="py-2.5 pr-2 text-slate-200">
                          <div>{relSpeed.toFixed(1)} m/s</div>
                          <div className="text-[10px] text-slate-400">
                            Close {obj.relativeVelocity.closingSpeedMs > 0 ? '+' : ''}
                            {obj.relativeVelocity.closingSpeedMs.toFixed(1)} m/s
                          </div>
                        </td>
                        <td className="py-2.5 pr-2 text-slate-200">
                          <div>
                            TTC: {obj.ttcSec !== null ? `${obj.ttcSec.toFixed(1)}s` : '--'}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            CPA: {obj.cpaDistanceM !== null ? `${obj.cpaDistanceM.toFixed(1)}m` : '--'}
                            {obj.tcpaSec !== null ? ` @ ${obj.tcpaSec.toFixed(1)}s` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 pr-2 text-[10px] text-slate-300">
                          {statusLabel.replace(/_/g, ' ')}
                        </td>
                        <td className="py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              obj.riskLevel === 'CRITICAL'
                                ? 'bg-red-500/20 text-red-300 border border-red-500/50'
                                : obj.riskLevel === 'HIGH'
                                  ? 'bg-orange-500/20 text-orange-300 border border-orange-500/50'
                                  : obj.riskLevel === 'MODERATE'
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                                    : obj.riskLevel === 'UNKNOWN'
                                      ? 'bg-slate-700/40 text-slate-300'
                                      : 'bg-cyan-500/15 text-cyan-300'
                            }`}
                          >
                            {obj.riskLevel}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
