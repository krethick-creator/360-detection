import React from 'react';
import { Camera, Cpu } from 'lucide-react';
import { useRoadguard } from '../store/RoadguardContext';

function stateBadge(state: string): string {
  switch (state) {
    case 'ONLINE':
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
    case 'SIMULATED':
      return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40';
    case 'DEGRADED':
      return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
    case 'OFFLINE':
      return 'bg-red-500/20 text-red-300 border-red-500/40';
    default:
      return 'bg-slate-700/40 text-slate-300 border-slate-600/50';
  }
}

export const DiagnosticsPage: React.FC = () => {
  const { diagnostics } = useRoadguard();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Sensor &amp; Hardware Diagnostics
          </h1>
          <p className="text-sm text-slate-400">
            Live health of simulated streams, optional Python AI service, and future hardware adapters.
          </p>
        </div>
        <span className="px-3 py-1 rounded-lg border border-cyan-500/40 bg-cyan-950/40 text-xs font-mono-tech text-cyan-300">
          MODE: {diagnostics?.overallMode ?? 'CONNECTING'}
        </span>
      </div>

      <div className="p-3.5 rounded-xl bg-sky-950/35 border border-sky-500/30 text-xs text-sky-100 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>Sensor Provenance Legend:</strong>{' '}
          <span className="font-mono-tech text-cyan-300">SIMULATED</span> = software simulator feed •{' '}
          <span className="font-mono-tech text-emerald-300">ONLINE</span> = live connected source •{' '}
          <span className="font-mono-tech text-amber-300">DEGRADED</span> = stale/delayed •{' '}
          <span className="font-mono-tech text-red-300">OFFLINE</span> /{' '}
          <span className="font-mono-tech text-slate-300">UNAVAILABLE</span> = disconnected or hardware awaiting integration.
        </span>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {(diagnostics?.subsystems ?? []).map((sub) => (
          <div key={sub.id} className="cockpit-glass rounded-2xl p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="font-semibold text-sm text-white">{sub.label}</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded border text-[10px] font-mono-tech font-bold ${stateBadge(sub.state)}`}
              >
                {sub.state}
              </span>
            </div>
            <p className="text-xs text-slate-300">{sub.message}</p>
            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono-tech text-slate-400">
              <span>Source: {sub.source}</span>
              <span>
                {sub.latencyMs !== null ? `${sub.latencyMs}ms` : 'No Latency Data'}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="cockpit-glass rounded-2xl p-5 space-y-3">
        <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
          <Camera className="w-4 h-4 text-cyan-400" />
          360° Camera Channel Matrix
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {(diagnostics?.cameras ?? []).map((cam) => (
            <div
              key={cam.channel}
              className="p-3 rounded-xl bg-slate-950/75 border border-slate-800 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono-tech uppercase text-white font-semibold">
                  {cam.channel.replace('_', ' ')}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded border text-[10px] font-mono-tech ${stateBadge(cam.state)}`}
                >
                  {cam.state}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono-tech">
                {cam.resolution ?? '--'} • {cam.fps !== null ? `${cam.fps} FPS` : '-- FPS'}
              </div>
              <div className="text-[10px] text-slate-500 font-mono-tech">
                Feed: {cam.sourceType}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
