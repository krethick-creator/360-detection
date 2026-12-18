import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Compass,
  Gauge,
  Radar,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useRoadguard } from '../store/RoadguardContext';
import { MotorcycleSilhouetteSvg } from '../components/MotorcycleVisual';

export const WelcomePage: React.FC = () => {
  const navigate = useNavigate();
  const { activeProfile } = useRoadguard();

  return (
    <div className="min-h-screen flex flex-col justify-between px-4 sm:px-8 py-8 max-w-6xl mx-auto">
      {/* Top Branding */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/50 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5 text-cyan-400" />
          </div>
          <span className="font-display text-lg font-extrabold tracking-widest text-white">
            ROADGUARD <span className="text-cyan-400">360</span>
          </span>
        </div>
        <span className="text-xs font-mono-tech px-3 py-1 rounded-full border border-slate-700/80 bg-slate-900/70 text-slate-300">
          EXPERIMENTAL SAFETY PROTOTYPE
        </span>
      </div>

      {/* Hero Centerpiece */}
      <div className="grid lg:grid-cols-12 gap-8 items-center my-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="lg:col-span-7 space-y-6"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/50 border border-cyan-500/30 text-cyan-300 text-xs font-mono-tech">
            <Sparkles className="w-3.5 h-3.5" />
            NEXT-GEN MOTORCYCLE TFT DIGITAL COCKPIT
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.08]">
            Predict the danger <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-sky-300 to-blue-500">
              before it reaches you.
            </span>
          </h1>

          <p className="text-slate-300 text-base sm:text-lg max-w-xl leading-relaxed">
            Built specifically for motorcycles. ROADGUARD 360 fuses continuous
            360-degree threat tracking, mathematical TTC &amp; CPA collision
            prediction, RTK-GNSS positioning, and cooperative V2V blind-turn
            warnings inside a personalized instrument cluster.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/register')}
              className="px-6 py-3.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm inline-flex items-center gap-2 transition-colors shadow-[0_0_24px_rgba(6,182,212,0.4)] cursor-pointer"
              data-testid="welcome-register-btn"
            >
              {activeProfile ? 'Manage / Register Motorcycle' : 'Register Your Motorcycle'}
              <ArrowRight className="w-4 h-4" />
            </button>

            {activeProfile && (
              <button
                type="button"
                onClick={() => navigate('/cockpit')}
                className="px-6 py-3.5 rounded-xl border border-slate-700 hover:border-cyan-400/60 bg-slate-900/80 text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
                data-testid="welcome-launch-cockpit-btn"
              >
                <Gauge className="w-4 h-4 text-cyan-400" />
                Launch {activeProfile.manufacturer} {activeProfile.model} Cockpit
              </button>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="lg:col-span-5"
        >
          <div className="cockpit-glass rounded-2xl p-6 relative overflow-hidden">
            <div className="text-xs font-mono-tech text-cyan-400 uppercase tracking-widest mb-2">
              PERSONALIZED CLUSTER PREVIEW
            </div>
            <div className="h-52 flex items-center justify-center">
              <MotorcycleSilhouetteSvg
                silhouetteKey={activeProfile?.silhouetteKey ?? 'sport'}
                accentHex={activeProfile?.accentHex ?? '#06b6d4'}
                className="w-full h-full"
              />
            </div>
            <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-800/80 text-center">
              <div className="p-2 rounded-lg bg-slate-950/60">
                <Radar className="w-4 h-4 text-cyan-400 mx-auto mb-1" />
                <div className="text-[11px] font-semibold text-slate-200">360° Radar</div>
                <div className="text-[10px] text-slate-400">8-Sector Fusion</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950/60">
                <Compass className="w-4 h-4 text-amber-400 mx-auto mb-1" />
                <div className="text-[11px] font-semibold text-slate-200">Blind Turns</div>
                <div className="text-[10px] text-slate-400">V2V + Curvature</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950/60">
                <ShieldAlert className="w-4 h-4 text-red-400 mx-auto mb-1" />
                <div className="text-[11px] font-semibold text-slate-200">TTC &amp; CPA</div>
                <div className="text-[10px] text-slate-400">SI Vector Math</div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Footer Disclaimer */}
      <div className="text-xs text-slate-500 border-t border-slate-900 pt-4 flex flex-wrap items-center justify-between gap-2">
        <span>
          Software-first prototype using simulated telemetry until physical CAN, 360° cameras &amp; RTK-GNSS hardware are attached.
        </span>
        <span className="font-mono-tech text-slate-400">v1.0 • Node.js + React + SQLite</span>
      </div>
    </div>
  );
};
