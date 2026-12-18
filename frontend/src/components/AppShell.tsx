import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Activity,
  Bike,
  Compass,
  Cpu,
  FlaskConical,
  Gauge,
  History,
  Maximize2,
  Minimize2,
  Radar,
  Settings,
  ShieldAlert,
  Signpost,
  TrafficCone,
  Wrench,
} from 'lucide-react';
import { useRoadguard } from '../store/RoadguardContext';

const NAV_ITEMS = [
  { to: '/cockpit', label: 'Cockpit', icon: Gauge },
  { to: '/monitor', label: '360° Radar', icon: Radar },
  { to: '/road-intelligence', label: 'Road Intel', icon: Signpost },
  { to: '/traffic-intelligence', label: 'Traffic', icon: TrafficCone },
  { to: '/blind-turn', label: 'Blind-Turn', icon: Compass },
  { to: '/simulation', label: 'Sim Lab', icon: FlaskConical },
  { to: '/profiles', label: 'Profiles', icon: Bike },
  { to: '/health', label: 'Health', icon: Wrench },
  { to: '/diagnostics', label: 'Sensors', icon: Cpu },
  { to: '/history', label: 'Events', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const {
    activeProfile,
    demoMode,
    setDemoMode,
    fullscreenRiding,
    setFullscreenRiding,
    socketConnected,
    simulation,
  } = useRoadguard();

  const isWelcome = location.pathname === '/' || location.pathname === '/welcome';
  const accent = activeProfile?.accentHex ?? '#06b6d4';

  const toggleFullscreen = async () => {
    const next = !fullscreenRiding;
    setFullscreenRiding(next);
    try {
      if (next && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else if (!next && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen API optional
    }
  };

  if (isWelcome) {
    return <div className="min-h-screen cockpit-grid-bg">{children}</div>;
  }

  return (
    <div className="min-h-screen cockpit-grid-bg flex flex-col">
      {/* Compact Header (auto-minimized in Full-Screen Riding Mode) */}
      {!fullscreenRiding ? (
        <header className="relative z-40 border-b border-slate-800/80 bg-[#06090f]/95 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-3">
            <NavLink to="/cockpit" className="flex items-center gap-2.5 shrink-0">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center border"
                style={{
                  borderColor: `${accent}80`,
                  backgroundColor: `${accent}1a`,
                }}
              >
                <ShieldAlert className="w-4 h-4" style={{ color: accent }} />
              </div>
              <div className="leading-tight">
                <div className="font-display text-sm font-bold tracking-wider text-slate-100">
                  ROADGUARD <span style={{ color: accent }}>360</span>
                </div>
                <div className="text-[10px] text-slate-400 hidden sm:block">
                  {activeProfile
                    ? `${activeProfile.manufacturer} ${activeProfile.model} • ${activeProfile.riderName}`
                    : 'No Motorcycle Registered'}
                </div>
              </div>
            </NavLink>

            {/* Primary Navigation */}
            <nav className="hidden lg:flex items-center gap-1 overflow-x-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-slate-800/90 text-white border border-slate-700'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/60'
                      }`
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>

            {/* Mode Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono-tech border ${
                  simulation.mode === 'simulation'
                    ? 'border-amber-500/50 bg-amber-950/50 text-amber-300'
                    : 'border-emerald-500/50 bg-emerald-950/50 text-emerald-300'
                }`}
                data-testid="operating-mode-badge"
              >
                {simulation.mode === 'simulation' ? 'SIMULATION' : 'LIVE DATA'}
              </span>

              <button
                type="button"
                onClick={() => setDemoMode(!demoMode)}
                data-testid="toggle-demo-mode-btn"
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono-tech border transition-colors ${
                  demoMode
                    ? 'border-cyan-500/50 bg-cyan-950/50 text-cyan-300'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
                title="Toggle Quick Simulation Controls"
              >
                {demoMode ? 'CONTROLS ON' : 'CONTROLS'}
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="p-1.5 rounded-lg border border-slate-700/80 bg-slate-900/70 text-slate-300 hover:text-white"
                title="Full-Screen Motorcycle Display Mode"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Compact Scrollable Nav */}
          <div className="lg:hidden border-t border-slate-800/60 px-2 py-1.5 flex items-center gap-1 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs whitespace-nowrap ${
                      isActive
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </NavLink>
              );
            })}
          </div>
        </header>
      ) : (
        <div className="fixed top-3 right-3 z-50 flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-full bg-black/70 border border-slate-700 text-[11px] font-mono-tech text-slate-300 flex items-center gap-1.5">
            <Activity className="w-3 h-3 text-cyan-400" />
            {simulation.params.scenarioId.replace(/_/g, ' ')}
          </span>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="px-3 py-1.5 rounded-full bg-slate-900/90 border border-slate-700 text-xs text-slate-200 hover:text-white inline-flex items-center gap-1.5 shadow-lg"
          >
            <Minimize2 className="w-3.5 h-3.5" /> Exit Riding Mode
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-5 py-4">
        {children}
      </main>

      {/* Subtle Prototype Disclaimer Footer (hidden in fullscreen riding mode) */}
      {!fullscreenRiding && (
        <footer className="border-t border-slate-900/80 py-2.5 px-4 text-center text-[11px] text-slate-500">
          ROADGUARD 360 • Experimental Software Prototype (Not a Certified Motorcycle Safety Device) •{' '}
          <span className={socketConnected ? 'text-emerald-500' : 'text-red-400'}>
            {socketConnected ? 'Telemetry Stream Connected' : 'Telemetry Disconnected'}
          </span>
        </footer>
      )}
    </div>
  );
};
