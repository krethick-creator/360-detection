import React from 'react';
import { Volume2 } from 'lucide-react';
import { api } from '../services/api';
import { useRoadguard } from '../store/RoadguardContext';

export const SettingsPage: React.FC = () => {
  const {
    settings,
    updateSettings,
    profiles,
    refreshProfiles,
    playWarningBeep,
    setDemoMode,
  } = useRoadguard();

  const handleActivate = async (id: string) => {
    await api.activateMotorcycle(id);
    await refreshProfiles();
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">
          Cockpit &amp; Alert Settings
        </h1>
        <p className="text-sm text-slate-400">
          Configure rider alerts, speed units, positioning sources, and local SQLite privacy controls.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <div className="cockpit-glass rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200">
            Rider Alerts &amp; Display
          </h2>

          <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
            <span>Audio Collision Chimes</span>
            <input
              type="checkbox"
              checked={settings.audioWarningsEnabled}
              onChange={(e) =>
                updateSettings({ audioWarningsEnabled: e.target.checked })
              }
              className="accent-cyan-500 w-4 h-4"
            />
          </label>

          <button
            type="button"
            onClick={() => playWarningBeep('CRITICAL')}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-cyan-400" /> Test Audio Warning Tone
          </button>

          <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
            <span>Handlebar Vibration / Browser Haptics</span>
            <input
              type="checkbox"
              checked={settings.hapticFeedbackEnabled}
              onChange={(e) =>
                updateSettings({ hapticFeedbackEnabled: e.target.checked })
              }
              className="accent-cyan-500 w-4 h-4"
            />
          </label>

          <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
            <span>Show Predicted Trajectories on 360° Radar</span>
            <input
              type="checkbox"
              checked={settings.showPredictedTrajectories}
              onChange={(e) =>
                updateSettings({ showPredictedTrajectories: e.target.checked })
              }
              className="accent-cyan-500 w-4 h-4"
            />
          </label>

          <div className="flex items-center justify-between gap-3 text-sm">
            <span>Speedometer Units</span>
            <select
              value={settings.speedUnit}
              onChange={(e) =>
                updateSettings({ speedUnit: e.target.value as 'kmh' | 'mph' })
              }
              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
            >
              <option value="kmh">km/h (Metric SI)</option>
              <option value="mph">mph (Imperial)</option>
            </select>
          </div>

          <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
            <span>Enable Intelligent Speed Advisory (ISA)</span>
            <input
              type="checkbox"
              checked={settings.isaEnabled}
              onChange={(e) => updateSettings({ isaEnabled: e.target.checked })}
              className="accent-cyan-500 w-4 h-4"
            />
          </label>

          <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
            <span>Show ISA Constraint Breakdown on Cockpit</span>
            <input
              type="checkbox"
              checked={settings.isaShowConstraintBreakdown}
              onChange={(e) =>
                updateSettings({ isaShowConstraintBreakdown: e.target.checked })
              }
              className="accent-cyan-500 w-4 h-4"
            />
          </label>

          <div className="flex items-center justify-between gap-3 text-sm">
            <span>ISA Overspeed Warning Tolerance</span>
            <select
              value={settings.isaOverspeedToleranceKmh}
              onChange={(e) =>
                updateSettings({ isaOverspeedToleranceKmh: Number(e.target.value) })
              }
              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
            >
              <option value={0}>0 km/h (Strict)</option>
              <option value={3}>+3 km/h</option>
              <option value={5}>+5 km/h (Default)</option>
              <option value={10}>+10 km/h</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-3 text-sm">
            <span>Default Dashboard Mode</span>
            <select
              value={settings.defaultMode}
              onChange={(e) => {
                const mode = e.target.value as 'cockpit' | 'demo';
                setDemoMode(mode === 'demo');
                void updateSettings({ defaultMode: mode });
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
            >
              <option value="demo">Demonstration Mode</option>
              <option value="cockpit">Clean Riding Cockpit</option>
            </select>
          </div>
        </div>

        <div className="cockpit-glass rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200">
            Positioning &amp; AI Bridges
          </h2>

          <div className="space-y-1 text-sm">
            <label className="block text-slate-300">GNSS Source Preference</label>
            <select
              value={settings.gnssSourcePreference}
              onChange={(e) => {
                const pref = e.target.value as
                  | 'simulation'
                  | 'browser_geolocation'
                  | 'hardware_serial';
                void updateSettings({
                  gnssSourcePreference: pref,
                  browserGeolocationEnabled: pref === 'browser_geolocation',
                });
              }}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
            >
              <option value="simulation">Simulated Route &amp; RTK-GNSS</option>
              <option value="browser_geolocation">
                Browser Geolocation API (Ordinary GPS Only)
              </option>
              <option value="hardware_serial">
                Hardware SerialPort GNSS Receiver
              </option>
            </select>
            <p className="text-[11px] text-slate-400">
              Note: Browser Geolocation is always labeled GPS_SINGLE and never reported as RTK Fixed.
            </p>
          </div>

          <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
            <span>Enable Optional Python AI Service Bridge</span>
            <input
              type="checkbox"
              checked={settings.pythonAiEnabled}
              onChange={(e) =>
                updateSettings({ pythonAiEnabled: e.target.checked })
              }
              className="accent-cyan-500 w-4 h-4"
            />
          </label>

          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="text-xs font-mono-tech uppercase text-slate-400">
              Active Motorcycle Quick-Switch
            </div>
            {profiles.length === 0 ? (
              <div className="text-xs text-slate-400">No profiles registered.</div>
            ) : (
              <div className="space-y-1.5">
                {profiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleActivate(p.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer ${
                      p.isActive
                        ? 'border-cyan-500 bg-cyan-950/40 text-white'
                        : 'border-slate-800 bg-slate-950 text-slate-300'
                    }`}
                  >
                    <span>
                      {p.manufacturer} {p.model} ({p.riderName})
                    </span>
                    <span className="font-mono-tech text-[10px]">
                      {p.isActive ? 'ACTIVE' : 'SELECT'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
