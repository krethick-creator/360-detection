import React from 'react';
import { Activity, AlertCircle, Car, Info } from 'lucide-react';
import { SECTOR_LABELS } from '@roadguard/shared';
import { useRoadguard } from '../store/RoadguardContext';

export const TrafficIntelligencePage: React.FC = () => {
  const { trafficIntelligence, objectsSnapshot, speedAdvisory } = useRoadguard();

  const density = trafficIntelligence?.densityLevel ?? 'UNKNOWN';
  const objects = objectsSnapshot?.objects ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Traffic Intelligence &amp; Flow Density
          </h1>
          <p className="text-sm text-slate-400">
            Surround-vehicle density estimation, congestion pressure, and ISA traffic speed constraints.
          </p>
        </div>

        <span
          className={`px-3 py-1 rounded-lg border text-xs font-mono-tech ${
            trafficIntelligence?.trafficInfoAvailable
              ? 'border-cyan-500/40 bg-cyan-950/40 text-cyan-300'
              : 'border-slate-700 bg-slate-900 text-slate-400'
          }`}
        >
          {trafficIntelligence?.isSimulatedData
            ? 'SIMULATED PERCEPTION DATA'
            : trafficIntelligence?.source ?? 'UNAVAILABLE'}
        </span>
      </div>

      {/* Explicit Simulated-vs-Live Traffic Caveat */}
      <div className="p-3.5 rounded-xl bg-sky-950/35 border border-sky-500/30 text-xs text-sky-100 flex gap-2.5">
        <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
        <span>
          <strong>Traffic Source Transparency:</strong> Traffic density and average speed below
          are estimated from local 360° simulated/camera detections and V2V beacons. External
          live traffic APIs are optional and currently inactive; this prototype does not claim
          city-wide real-time traffic feeds when operating in simulation mode.
        </span>
      </div>

      {/* Traffic Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="cockpit-glass rounded-xl p-4">
          <div className="text-[10px] font-mono-tech text-slate-400">TRAFFIC DENSITY</div>
          <div
            className={`font-display text-lg font-bold mt-1 ${
              density === 'CONGESTED' || density === 'HEAVY'
                ? 'text-red-300'
                : density === 'MODERATE'
                  ? 'text-amber-300'
                  : density === 'UNKNOWN'
                    ? 'text-slate-400'
                    : 'text-emerald-300'
            }`}
            data-testid="traffic-density-value"
          >
            {density}
          </div>
        </div>
        <div className="cockpit-glass rounded-xl p-4">
          <div className="text-[10px] font-mono-tech text-slate-400">NEARBY VEHICLES</div>
          <div className="font-mono-tech text-lg font-bold text-white mt-1">
            {trafficIntelligence?.trafficInfoAvailable
              ? trafficIntelligence.nearbyVehicleCount
              : '--'}
          </div>
        </div>
        <div className="cockpit-glass rounded-xl p-4">
          <div className="text-[10px] font-mono-tech text-slate-400">AVG FLOW SPEED</div>
          <div className="font-mono-tech text-lg font-bold text-cyan-300 mt-1">
            {trafficIntelligence?.averageNearbySpeedKmh !== null &&
            trafficIntelligence?.averageNearbySpeedKmh !== undefined
              ? `${trafficIntelligence.averageNearbySpeedKmh} km/h`
              : '--'}
          </div>
        </div>
        <div className="cockpit-glass rounded-xl p-4">
          <div className="text-[10px] font-mono-tech text-slate-400">CONGESTION INDEX</div>
          <div className="font-mono-tech text-lg font-bold text-slate-100 mt-1">
            {trafficIntelligence?.trafficInfoAvailable
              ? `${Math.round(trafficIntelligence.congestionIndex * 100)}%`
              : '--'}
          </div>
        </div>
        <div className="cockpit-glass rounded-xl p-4 col-span-2 lg:col-span-1">
          <div className="text-[10px] font-mono-tech text-slate-400">TRAFFIC SPEED CAP</div>
          <div className="font-mono-tech text-lg font-bold text-amber-300 mt-1">
            {speedAdvisory?.constraints.trafficCapKmh !== null &&
            speedAdvisory?.constraints.trafficCapKmh !== undefined
              ? `${speedAdvisory.constraints.trafficCapKmh} km/h`
              : 'None'}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Nearby Vehicle Flow Table */}
        <div className="lg:col-span-8 cockpit-glass rounded-2xl p-4 space-y-3">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
            <Car className="w-4 h-4 text-cyan-400" />
            Nearby Traffic Objects ({objects.length})
          </h2>

          {!trafficIntelligence?.trafficInfoAvailable ? (
            <div className="p-6 rounded-xl bg-slate-950/80 border border-slate-800 text-center text-sm text-slate-400">
              Traffic perception feed is offline or stale. Speed advisory applies a conservative margin.
            </div>
          ) : objects.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-950/80 border border-slate-800 text-center text-sm text-slate-400">
              Clear roadway — no vehicles detected in surrounding 65m zone.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[11px] font-mono-tech uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Track ID</th>
                    <th className="py-2 pr-3">Class</th>
                    <th className="py-2 pr-3">Direction</th>
                    <th className="py-2 pr-3">Distance</th>
                    <th className="py-2 pr-3">Speed</th>
                    <th className="py-2">Conflict Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono-tech">
                  {objects.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-900/50">
                      <td className="py-2.5 pr-3 text-white font-semibold">{o.trackingId}</td>
                      <td className="py-2.5 pr-3 text-slate-300">{o.type}</td>
                      <td className="py-2.5 pr-3 text-slate-300">{SECTOR_LABELS[o.sector]}</td>
                      <td className="py-2.5 pr-3 text-slate-200">{o.distanceM.toFixed(1)}m</td>
                      <td className="py-2.5 pr-3 text-cyan-300">
                        {(o.absoluteSpeedMs * 3.6).toFixed(1)} km/h
                      </td>
                      <td className="py-2.5 text-slate-200">{o.riskLevel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Traffic Notes & Freshness */}
        <div className="lg:col-span-4 cockpit-glass rounded-2xl p-4 space-y-3">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
            <Activity className="w-4 h-4 text-amber-400" />
            Traffic Diagnostics &amp; Notes
          </h2>

          <div className="p-3 rounded-xl bg-slate-950/75 border border-slate-800 text-xs font-mono-tech space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-400">Data Freshness:</span>
              <span className={trafficIntelligence?.dataFreshnessOk ? 'text-emerald-300' : 'text-red-300'}>
                {trafficIntelligence?.dataFreshnessOk ? 'FRESH' : 'STALE'} ({trafficIntelligence?.dataAgeMs ?? '--'}ms)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Dominant Approach:</span>
              <span className="text-slate-200">
                {trafficIntelligence?.dominantApproachDirection ?? 'None'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Confidence:</span>
              <span className="text-cyan-300">
                {trafficIntelligence ? `${Math.round(trafficIntelligence.confidence * 100)}%` : '--'}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            {(trafficIntelligence?.notes ?? []).map((note, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 text-xs text-slate-300 flex gap-2"
              >
                <AlertCircle className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                <span>{note}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
