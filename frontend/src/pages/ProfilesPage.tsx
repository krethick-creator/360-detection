import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bike, CheckCircle2, Edit3, Gauge, Plus, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useRoadguard } from '../store/RoadguardContext';
import { MotorcycleSilhouetteSvg } from '../components/MotorcycleVisual';

export const ProfilesPage: React.FC = () => {
  const navigate = useNavigate();
  const { profiles, refreshProfiles } = useRoadguard();

  const handleActivate = async (id: string) => {
    await api.activateMotorcycle(id);
    await refreshProfiles();
    navigate('/cockpit');
  };

  const handleDelete = async (id: string) => {
    await api.deleteMotorcycle(id);
    await refreshProfiles();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Motorcycle Profiles &amp; Garage
          </h1>
          <p className="text-sm text-slate-400">
            Switch active motorcycles, inspect user-entered vs. unavailable specs, or register a new bike.
          </p>
        </div>

        <Link
          to="/register"
          className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5"
          data-testid="profiles-add-btn"
        >
          <Plus className="w-4 h-4" /> Register New Motorcycle
        </Link>
      </div>

      {profiles.length === 0 ? (
        <div className="cockpit-glass rounded-2xl p-8 text-center space-y-3">
          <Bike className="w-10 h-10 text-cyan-400 mx-auto" />
          <div className="font-display text-lg font-bold text-white">
            No Motorcycle Profiles Found
          </div>
          <p className="text-sm text-slate-400">
            Register your motorcycle to personalize the TFT cockpit background, colour theme, and health tracking.
          </p>
          <Link
            to="/register"
            className="inline-block px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-sm"
          >
            Register Motorcycle
          </Link>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {profiles.map((p) => (
            <div
              key={p.id}
              className={`cockpit-glass rounded-2xl overflow-hidden border flex flex-col justify-between ${
                p.isActive ? 'border-cyan-500/75' : 'border-slate-800'
              }`}
              data-testid={`garage-profile-${p.id}`}
            >
              {/* Photo / Silhouette Header */}
              <div className="relative h-44 bg-slate-950/90 border-b border-slate-800/80 flex items-center justify-center p-3 overflow-hidden">
                {p.customPhotoUrl ? (
                  <img
                    src={p.customPhotoUrl}
                    alt={`${p.manufacturer} ${p.model}`}
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <MotorcycleSilhouetteSvg
                    silhouetteKey={p.silhouetteKey}
                    accentHex={p.accentHex}
                    className="w-full h-full"
                  />
                )}
                {p.isActive && (
                  <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-cyan-500 text-slate-950 font-mono-tech text-[10px] font-bold inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> ACTIVE
                  </span>
                )}
                <span className="absolute bottom-2 left-2.5 px-2 py-0.5 rounded bg-black/70 border border-slate-700 text-[10px] font-mono-tech text-slate-300">
                  {p.customPhotoUrl ? 'Uploaded Photo' : 'Model Silhouette'}
                </span>
              </div>

              {/* Specs & Actions */}
              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-display text-base font-bold text-white">
                        {p.manufacturer} {p.model}
                      </h2>
                      <div className="text-xs text-slate-400">
                        {p.variant} • {p.year ?? 'Year N/A'} • Rider: {p.riderName}
                      </div>
                    </div>
                    <span
                      className="w-4 h-4 rounded-full border border-white/20 shrink-0 mt-1"
                      style={{ backgroundColor: p.accentHex }}
                      title={p.colorName}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-3 text-[11px] font-mono-tech">
                    <div className="p-2 rounded-lg bg-slate-950/70 border border-slate-800/80">
                      <span className="text-slate-500 block text-[9px]">DISPLACEMENT</span>
                      <span className="text-slate-200">
                        {p.engineCapacityCc ? `${p.engineCapacityCc} cc` : 'Unavailable'}
                      </span>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-950/70 border border-slate-800/80">
                      <span className="text-slate-500 block text-[9px]">ODOMETER</span>
                      <span className="text-slate-200">{p.odometerKm.toLocaleString()} km</span>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-950/70 border border-slate-800/80">
                      <span className="text-slate-500 block text-[9px]">ABS / TC</span>
                      <span className="text-slate-200">
                        {p.absAvailable} / {p.tractionControlAvailable}
                      </span>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-950/70 border border-slate-800/80">
                      <span className="text-slate-500 block text-[9px]">CONDITION</span>
                      <span className="text-slate-200">{p.overallCondition}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleActivate(p.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      p.isActive
                        ? 'bg-cyan-500/20 border border-cyan-500/50 text-cyan-300'
                        : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                    }`}
                  >
                    <Gauge className="w-3.5 h-3.5" />
                    {p.isActive ? 'Open Cockpit' : 'Switch & Launch'}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <Link
                      to={`/register?edit=${p.id}`}
                      className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300"
                      title="Edit Profile"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      className="p-2 rounded-lg bg-slate-900 hover:bg-red-950 text-slate-400 hover:text-red-400 cursor-pointer"
                      title="Delete Profile"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
