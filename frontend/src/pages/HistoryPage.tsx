import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Trash2 } from 'lucide-react';
import type { CollisionEventRecord } from '@roadguard/shared';
import { api } from '../services/api';

export const HistoryPage: React.FC = () => {
  const [events, setEvents] = useState<CollisionEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [riskFilter, setRiskFilter] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const list = await api.listEvents(250);
      setEvents(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleClear = async () => {
    await api.clearEvents();
    setEvents([]);
  };

  const filtered = riskFilter
    ? events.filter((e) => e.riskLevel === riskFilter)
    : events;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Collision &amp; Alert Event History
          </h1>
          <p className="text-sm text-slate-400">
            Locally persisted SQLite log of collision warnings, TTC calculations, and sensor events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
          >
            <option value="">All Risk Levels</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="HIGH">HIGH</option>
            <option value="MODERATE">MODERATE</option>
            <option value="UNKNOWN">UNKNOWN</option>
          </select>

          <button
            type="button"
            onClick={load}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>

          <a
            href="/api/events/export?format=csv"
            className="px-3 py-2 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 text-xs inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </a>

          <a
            href="/api/events/export?format=json"
            className="px-3 py-2 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 text-xs inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </a>

          <button
            type="button"
            onClick={handleClear}
            className="px-3 py-2 rounded-lg bg-red-950/60 border border-red-500/40 text-red-300 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear Stored Data
          </button>
        </div>
      </div>

      <div className="cockpit-glass rounded-2xl p-4 overflow-x-auto">
        {loading ? (
          <div className="text-sm text-slate-400 py-8 text-center">Loading events...</div>
        ) : filtered.length === 0 ? (
          <div className="text-sm text-slate-400 py-8 text-center">
            No collision warning events recorded yet. Trigger a risk scenario in Simulation Lab to log events.
          </div>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="text-[11px] font-mono-tech uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Scenario</th>
                <th className="py-2 pr-3">Alert</th>
                <th className="py-2 pr-3">Object / Dir</th>
                <th className="py-2 pr-3">Speed</th>
                <th className="py-2 pr-3">Rel Vel</th>
                <th className="py-2 pr-3">Dist / CPA / TTC</th>
                <th className="py-2 pr-3">Risk</th>
                <th className="py-2">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono-tech">
              {filtered.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-900/50">
                  <td className="py-2 pr-3 text-slate-400 whitespace-nowrap">
                    {new Date(ev.timestamp).toLocaleTimeString()}
                  </td>
                  <td className="py-2 pr-3 text-slate-300">{ev.scenarioId}</td>
                  <td className="py-2 pr-3 text-white">{ev.alertCode}</td>
                  <td className="py-2 pr-3 text-slate-300">
                    {ev.objectType} • {ev.objectDirection}
                  </td>
                  <td className="py-2 pr-3 text-slate-200">
                    {ev.motorcycleSpeedKmh !== null ? `${ev.motorcycleSpeedKmh} km/h` : '--'}
                  </td>
                  <td className="py-2 pr-3 text-slate-200">
                    {ev.relativeVelocityMs !== null && ev.relativeVelocityMs !== undefined
                      ? `${ev.relativeVelocityMs.toFixed(1)} m/s`
                      : '--'}
                  </td>
                  <td className="py-2 pr-3 text-slate-200">
                    {ev.estimatedDistanceM !== null ? `${ev.estimatedDistanceM.toFixed(1)}m` : '--'} /{' '}
                    {ev.cpaDistanceM !== null && ev.cpaDistanceM !== undefined
                      ? `${ev.cpaDistanceM.toFixed(1)}m`
                      : '--'}{' '}
                    / {ev.estimatedTtcSec !== null ? `${ev.estimatedTtcSec.toFixed(1)}s` : '--'}
                  </td>
                  <td className="py-2 pr-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        ev.riskLevel === 'CRITICAL'
                          ? 'bg-red-500/20 text-red-300'
                          : ev.riskLevel === 'HIGH'
                            ? 'bg-orange-500/20 text-orange-300'
                            : ev.riskLevel === 'MODERATE'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-slate-700/50 text-slate-300'
                      }`}
                    >
                      {ev.riskLevel}
                    </span>
                  </td>
                  <td className="py-2 text-slate-400">
                    {ev.sensorSource} ({ev.mode})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
