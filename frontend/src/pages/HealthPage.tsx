import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Info, Wrench } from 'lucide-react';
import { useRoadguard } from '../store/RoadguardContext';

export const HealthPage: React.FC = () => {
  const { activeProfile, telemetry, diagnostics } = useRoadguard();

  if (!activeProfile) {
    return (
      <div className="cockpit-glass rounded-2xl p-8 text-center space-y-3">
        <Wrench className="w-8 h-8 text-cyan-400 mx-auto" />
        <h1 className="font-display text-xl font-bold text-white">
          No Motorcycle Registered
        </h1>
        <p className="text-sm text-slate-400">
          Register your motorcycle to track maintenance status and user-reported condition.
        </p>
        <Link
          to="/register"
          className="inline-block px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-sm"
        >
          Register Motorcycle
        </Link>
      </div>
    );
  }

  const reminders: string[] = [];
  if (
    activeProfile.frontTyreCondition === 'Worn' ||
    activeProfile.frontTyreCondition === 'Needs Replacement'
  ) {
    reminders.push(`Front tyre reported as "${activeProfile.frontTyreCondition}" — schedule inspection.`);
  }
  if (
    activeProfile.rearTyreCondition === 'Worn' ||
    activeProfile.rearTyreCondition === 'Needs Replacement'
  ) {
    reminders.push(`Rear tyre reported as "${activeProfile.rearTyreCondition}" — schedule inspection.`);
  }
  if (
    activeProfile.brakeCondition === 'Worn' ||
    activeProfile.brakeCondition === 'Needs Replacement'
  ) {
    reminders.push(`Brake system reported as "${activeProfile.brakeCondition}" — inspect pads and fluid.`);
  }
  if (activeProfile.lastServiceDate) {
    const daysSince = Math.floor(
      (Date.now() - new Date(activeProfile.lastServiceDate).getTime()) /
        (1000 * 60 * 60 * 24)
    );
    if (daysSince > 180) {
      reminders.push(`Last service was ${daysSince} days ago (${activeProfile.lastServiceDate}) — routine service check recommended.`);
    }
  } else {
    reminders.push('Last service date is not recorded.');
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">
          Motorcycle Health &amp; Maintenance
        </h1>
        <p className="text-sm text-slate-400">
          {activeProfile.manufacturer} {activeProfile.model} ({activeProfile.variant})
        </p>
      </div>

      {/* Explicit Provenance Notice */}
      <div className="p-3.5 rounded-xl bg-sky-950/35 border border-sky-500/30 text-xs text-sky-100 flex gap-2.5">
        <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
        <span>
          <strong>Data Provenance Distinction:</strong> Tyre, brake, and overall condition
          below are <strong>User-Reported</strong> during registration, whereas engine
          temperature and sensor health come from the active telemetry stream. ROADGUARD 360
          never infers verified stopping distance or tyre grip from user-entered condition labels.
        </span>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {/* User-Reported Mechanical Profile */}
        <div className="cockpit-glass rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200">
              User-Reported Vehicle Condition
            </h2>
            <span className="text-[10px] font-mono-tech px-2 py-0.5 rounded bg-slate-800 text-slate-300">
              USER ENTERED
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-slate-400">Front Tyre</div>
              <div className="text-sm font-semibold text-white mt-0.5">
                {activeProfile.frontTyreCondition}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-slate-400">Rear Tyre</div>
              <div className="text-sm font-semibold text-white mt-0.5">
                {activeProfile.rearTyreCondition}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-slate-400">Brakes</div>
              <div className="text-sm font-semibold text-white mt-0.5">
                {activeProfile.brakeCondition}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-slate-400">Overall Condition</div>
              <div className="text-sm font-semibold text-white mt-0.5">
                {activeProfile.overallCondition}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-slate-400">ABS Availability</div>
              <div className="text-sm font-semibold text-white mt-0.5">
                {activeProfile.absAvailable}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-slate-400">Traction Control</div>
              <div className="text-sm font-semibold text-white mt-0.5">
                {activeProfile.tractionControlAvailable}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-slate-400">Last Service Date</div>
              <div className="text-sm font-semibold text-white mt-0.5 font-mono-tech">
                {activeProfile.lastServiceDate ?? 'Unavailable'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-slate-400">Registered Odometer</div>
              <div className="text-sm font-semibold text-white mt-0.5 font-mono-tech">
                {activeProfile.odometerKm.toLocaleString()} km
              </div>
            </div>
          </div>
        </div>

        {/* Maintenance Reminders & Live Sensor Health */}
        <div className="space-y-4">
          <div className="cockpit-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200">
              Maintenance Advisories
            </h2>
            {reminders.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-emerald-300 p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                No user-reported maintenance issues flagged.
              </div>
            ) : (
              <div className="space-y-2">
                {reminders.map((r, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 text-xs text-amber-200 p-3 rounded-xl bg-amber-950/40 border border-amber-500/40"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                    <span>{r}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="cockpit-glass rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200">
                Telemetry &amp; Sensor Health
              </h2>
              <span className="text-[10px] font-mono-tech px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 uppercase">
                {telemetry?.source ?? 'unavailable'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs font-mono-tech">
              <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                <div className="text-slate-400">Engine Temp</div>
                <div className="text-sm font-bold text-white mt-0.5">
                  {telemetry?.engineTempC !== null && telemetry?.engineTempC !== undefined
                    ? `${telemetry.engineTempC.toFixed(1)} °C`
                    : 'Unavailable'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                <div className="text-slate-400">Overall System</div>
                <div className="text-sm font-bold text-cyan-300 mt-0.5">
                  {diagnostics?.overallMode ?? 'UNAVAILABLE'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
