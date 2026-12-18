import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Compass,
  Fuel,
  Gauge,
  Navigation,
  Radio,
  Thermometer,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  SECTOR_LABELS,
  type AlertStateSnapshot,
  type CollisionAssessmentFrame,
  type DirectionSector,
  type GnssPosition,
  type MotorcycleProfile,
  type RiskLevel,
  type RoadIntelligenceSnapshot,
  type SpeedAdvisorySnapshot,
  type TelemetryFrame,
  type TrafficIntelligenceSnapshot,
} from '@roadguard/shared';

interface Props {
  profile: MotorcycleProfile | null;
  telemetry: TelemetryFrame | null;
  gnss: GnssPosition | null;
  collision: CollisionAssessmentFrame | null;
  alerts: AlertStateSnapshot | null;
  speedAdvisory: SpeedAdvisorySnapshot | null;
  roadIntelligence: RoadIntelligenceSnapshot | null;
  trafficIntelligence: TrafficIntelligenceSnapshot | null;
  isaEnabled: boolean;
  showIsaBreakdown: boolean;
  speedUnit: 'kmh' | 'mph';
  cameraAvailable: boolean;
  v2vAvailable: boolean;
  socketConnected: boolean;
  clientStale: boolean;
}

const SECTOR_ANGLES: Record<DirectionSector, number> = {
  FRONT: -90,
  FRONT_RIGHT: -45,
  RIGHT: 0,
  REAR_RIGHT: 45,
  REAR: 90,
  REAR_LEFT: 135,
  LEFT: 180,
  FRONT_LEFT: 225,
};

const SECTOR_SHORT: Record<DirectionSector, string> = {
  FRONT: 'F',
  FRONT_RIGHT: 'FR',
  RIGHT: 'R',
  REAR_RIGHT: 'RR',
  REAR: 'B',
  REAR_LEFT: 'RL',
  LEFT: 'L',
  FRONT_LEFT: 'FL',
};

function riskColor(risk: RiskLevel): string {
  switch (risk) {
    case 'CRITICAL':
      return '#ef4444';
    case 'HIGH':
      return '#f97316';
    case 'MODERATE':
      return '#f59e0b';
    case 'UNKNOWN':
      return '#64748b';
    default:
      return '#06b6d4';
  }
}

function describeArc(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number
): string {
  const rad = (d: number) => (d * Math.PI) / 180;
  const x1 = cx + radius * Math.cos(rad(startDeg));
  const y1 = cy + radius * Math.sin(rad(startDeg));
  const x2 = cx + radius * Math.cos(rad(endDeg));
  const y2 = cy + radius * Math.sin(rad(endDeg));
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`;
}

export const SpeedometerCluster: React.FC<Props> = ({
  profile,
  telemetry,
  gnss,
  collision,
  alerts,
  speedAdvisory,
  roadIntelligence,
  trafficIntelligence,
  isaEnabled,
  showIsaBreakdown,
  speedUnit,
  cameraAvailable,
  v2vAvailable,
  socketConnected,
  clientStale,
}) => {
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const accent = profile?.accentHex ?? '#06b6d4';
  const isTelemetryUnavailable =
    !telemetry || telemetry.speedKmh === null || telemetry.isStale || clientStale;

  const rawSpeedKmh = telemetry?.speedKmh ?? 0;
  const displaySpeed = isTelemetryUnavailable
    ? '--'
    : String(
        Math.round(speedUnit === 'mph' ? rawSpeedKmh * 0.621371 : rawSpeedKmh)
      );
  const maxGauge = speedUnit === 'mph' ? 160 : 220;
  const speedVal = speedUnit === 'mph' ? rawSpeedKmh * 0.621371 : rawSpeedKmh;
  const speedFraction = isTelemetryUnavailable
    ? 0
    : Math.max(0, Math.min(1, speedVal / maxGauge));

  // Speedometer arc sweeps from 135 deg to 405 deg (270 deg span)
  const startAngle = 135;
  const totalSpan = 270;
  const activeEndAngle = startAngle + totalSpan * speedFraction;

  const rpm = telemetry?.rpm ?? 0;
  const maxRpm = telemetry?.maxRpm ?? 12000;
  const rpmFraction = isTelemetryUnavailable ? 0 : Math.min(1, rpm / maxRpm);
  const rpmEndAngle = 148 + 244 * rpmFraction;

  const primaryAlert = alerts?.primaryAlert ?? null;
  const overallRisk = collision?.overallRisk ?? 'UNKNOWN';
  const leftVib =
    primaryAlert?.hapticChannel === 'LEFT' || primaryAlert?.hapticChannel === 'BOTH';
  const rightVib =
    primaryAlert?.hapticChannel === 'RIGHT' || primaryAlert?.hapticChannel === 'BOTH';

  const sectorRisks = collision?.sectorRisks;
  const convertUnit = (kmh: number | null | undefined): string => {
    if (kmh === null || kmh === undefined) return '--';
    return String(Math.round(speedUnit === 'mph' ? kmh * 0.621371 : kmh));
  };
  const isaStatus = speedAdvisory?.status ?? 'UNKNOWN';
  const isaDelta = speedAdvisory?.speedDeltaKmh ?? null;
  const isaOver = isaDelta !== null && isaDelta > 0;
  const primaryIsaWarning = speedAdvisory?.warnings?.[0] ?? null;

  return (
    <div className="relative w-full max-w-5xl mx-auto flex flex-col items-center justify-center gap-3 select-none">
      {/* Top Instrument Status Bar */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-xl cockpit-glass text-xs">
        <div className="flex items-center gap-3">
          <span
            className="inline-flex items-center gap-1.5 font-semibold tracking-wider uppercase"
            style={{ color: accent }}
          >
            <Gauge className="w-3.5 h-3.5" />
            {profile ? `${profile.manufacturer} ${profile.model}` : 'Unregistered Bike'}
          </span>
          {profile?.variant && (
            <span className="text-slate-400 hidden sm:inline">{profile.variant}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono-tech">
          {/* GNSS / RTK pill */}
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${
              !gnss || gnss.fixQuality === 'UNAVAILABLE'
                ? 'border-slate-600/60 text-slate-400 bg-slate-800/60'
                : gnss.fixQuality === 'RTK_FIXED'
                  ? 'border-emerald-500/40 text-emerald-300 bg-emerald-950/40'
                  : 'border-amber-500/40 text-amber-300 bg-amber-950/40'
            }`}
          >
            <Navigation className="w-3 h-3" />
            {gnss?.fixQuality ?? 'UNAVAILABLE'}
            {gnss?.horizontalAccuracyM !== null && gnss?.horizontalAccuracyM !== undefined
              ? ` ±${gnss.horizontalAccuracyM.toFixed(2)}m`
              : ''}
          </span>

          {/* Camera status */}
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${
              cameraAvailable
                ? 'border-cyan-500/40 text-cyan-300 bg-cyan-950/30'
                : 'border-slate-600 text-slate-400 bg-slate-800/60'
            }`}
          >
            {cameraAvailable ? (
              <Camera className="w-3 h-3" />
            ) : (
              <CameraOff className="w-3 h-3" />
            )}
            {cameraAvailable ? '360° CAM' : 'CAM LOST'}
          </span>

          {/* V2V status */}
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${
              v2vAvailable
                ? 'border-cyan-500/40 text-cyan-300 bg-cyan-950/30'
                : 'border-slate-600 text-slate-400 bg-slate-800/60'
            }`}
          >
            <Radio className="w-3 h-3" />
            {v2vAvailable ? 'V2V LINK' : 'V2V OFF'}
          </span>

          {/* Socket link */}
          <span
            className={`inline-flex items-center gap-1 ${
              socketConnected && !clientStale ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {socketConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          </span>

          <span className="text-slate-300 font-semibold">
            {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
        </div>
      </div>

      {/* Active Directional Safety Banner (Preserves Speedometer Readability) */}
      <div className="w-full min-h-[54px] flex items-center justify-center">
        {primaryAlert ? (
          <motion.div
            key={primaryAlert.code + primaryAlert.direction}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className={`w-full px-4 py-2.5 rounded-xl border flex items-center justify-between gap-3 shadow-lg ${
              primaryAlert.severity === 'CRITICAL'
                ? 'bg-red-950/85 border-red-500 text-red-100'
                : primaryAlert.severity === 'ELEVATED'
                  ? 'bg-orange-950/85 border-orange-500 text-orange-100'
                  : primaryAlert.severity === 'CAUTION'
                    ? 'bg-amber-950/80 border-amber-500/80 text-amber-100'
                    : 'bg-slate-900/90 border-slate-500 text-slate-200'
            }`}
            role="alert"
            data-testid="cockpit-alert-banner"
          >
            <div className="flex items-center gap-3 min-w-0">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-sm font-bold tracking-wider uppercase truncate">
                  {primaryAlert.title}
                </div>
                <div className="text-xs opacity-90 truncate">{primaryAlert.message}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 font-mono-tech text-xs">
              {primaryAlert.direction !== 'SYSTEM' && (
                <span className="px-2 py-0.5 rounded bg-black/40 border border-white/15">
                  {SECTOR_LABELS[primaryAlert.direction]}
                </span>
              )}
              {primaryAlert.ttcSec !== null && (
                <span className="px-2 py-0.5 rounded bg-black/50 font-bold">
                  TTC {primaryAlert.ttcSec.toFixed(1)}s
                </span>
              )}
            </div>
          </motion.div>
        ) : (
          <div
            className="w-full px-4 py-2 rounded-xl border border-cyan-500/20 bg-slate-950/50 flex items-center justify-between text-xs text-cyan-300/90"
            data-testid="cockpit-nominal-banner"
          >
            <span className="font-display tracking-wider uppercase">
              ROADGUARD 360 ACTIVE — PERIMETER CLEAR
            </span>
            <span className="font-mono-tech text-slate-400">
              RISK: {overallRisk}
            </span>
          </div>
        )}
      </div>

      {/* Main TFT Gauge + Left/Right Handlebar Haptic Bars */}
      <div className="w-full grid grid-cols-12 items-center gap-1 sm:gap-2">
        {/* Left Handlebar Vibration Simulator */}
        <div className="col-span-1 flex flex-col items-center justify-center gap-1.5">
          <div
            className={`w-2.5 sm:w-4 h-28 sm:h-36 rounded-full border transition-all duration-150 ${
              leftVib
                ? 'bg-red-500/80 border-red-300 shadow-[0_0_20px_rgba(239,68,68,0.8)] animate-pulse'
                : 'bg-slate-900/70 border-slate-700/60'
            }`}
            title="Left Handlebar Haptic Channel"
          />
          <span className="text-[9px] sm:text-[10px] font-mono-tech text-slate-400 uppercase tracking-wider">
            L
          </span>
        </div>

        {/* Central Circular TFT Gauge */}
        <div className="col-span-10 flex items-center justify-center">
          <div className="relative w-full max-w-[440px] aspect-square flex items-center justify-center">
            <svg viewBox="0 0 400 400" className="w-full h-full overflow-visible">
              <defs>
                <filter id="glowAccent" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>

              {/* 8-Sector All-Around Perimeter Accident Meter Ring */}
              {(Object.keys(SECTOR_ANGLES) as DirectionSector[]).map((sector) => {
                const centerDeg = SECTOR_ANGLES[sector];
                const risk = sectorRisks?.[sector] ?? 'UNKNOWN';
                const color = riskColor(risk);
                const activeThreat =
                  risk === 'CRITICAL' || risk === 'HIGH' || risk === 'MODERATE';
                const rad = (centerDeg * Math.PI) / 180;
                const lx = 200 + 206 * Math.cos(rad);
                const ly = 200 + 206 * Math.sin(rad);
                return (
                  <g key={sector}>
                    <path
                      d={describeArc(200, 200, 189, centerDeg - 19, centerDeg + 19)}
                      stroke={color}
                      strokeWidth={activeThreat ? 12 : 6}
                      strokeLinecap="round"
                      strokeOpacity={activeThreat ? 0.98 : 0.35}
                      filter={activeThreat ? 'url(#glowAccent)' : undefined}
                      fill="none"
                    />
                    <text
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill={activeThreat ? color : '#64748b'}
                      fontSize={activeThreat ? '10' : '8.5'}
                      fontWeight="bold"
                      className="font-mono-tech"
                    >
                      {SECTOR_SHORT[sector]}
                    </text>
                  </g>
                );
              })}

              {/* Outer Speed Track */}
              <path
                d={describeArc(200, 200, 158, 135, 405)}
                stroke="#1e293b"
                strokeWidth="16"
                strokeLinecap="round"
                fill="none"
              />
              {/* Active Speed Sweep */}
              {speedFraction > 0.005 && (
                <path
                  d={describeArc(200, 200, 158, 135, activeEndAngle)}
                  stroke={
                    overallRisk === 'CRITICAL'
                      ? '#ef4444'
                      : overallRisk === 'HIGH'
                        ? '#f97316'
                        : accent
                  }
                  strokeWidth="16"
                  strokeLinecap="round"
                  fill="none"
                  filter="url(#glowAccent)"
                />
              )}

              {/* Speed Tick Marks */}
              {Array.from({ length: 11 }).map((_, idx) => {
                const deg = 135 + (270 * idx) / 10;
                const rad = (deg * Math.PI) / 180;
                const x1 = 200 + 137 * Math.cos(rad);
                const y1 = 200 + 137 * Math.sin(rad);
                const x2 = 200 + 147 * Math.cos(rad);
                const y2 = 200 + 147 * Math.sin(rad);
                const lx = 200 + 121 * Math.cos(rad);
                const ly = 200 + 121 * Math.sin(rad);
                const tickLabel = Math.round((maxGauge * idx) / 10);
                return (
                  <g key={idx}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#64748b"
                      strokeWidth="2"
                    />
                    <text
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#94a3b8"
                      fontSize="10"
                      className="font-mono-tech"
                    >
                      {tickLabel}
                    </text>
                  </g>
                );
              })}

              {/* Inner RPM Track */}
              <path
                d={describeArc(200, 200, 102, 148, 392)}
                stroke="#0f172a"
                strokeWidth="7"
                strokeLinecap="round"
                fill="none"
              />
              {/* RPM Redline Marker (9500-12000) */}
              <path
                d={describeArc(200, 200, 102, 342, 392)}
                stroke="#ef4444"
                strokeOpacity="0.4"
                strokeWidth="7"
                strokeLinecap="round"
                fill="none"
              />
              {rpmFraction > 0.01 && (
                <path
                  d={describeArc(200, 200, 102, 148, rpmEndAngle)}
                  stroke={rpm > 9500 ? '#ef4444' : '#38bdf8'}
                  strokeWidth="7"
                  strokeLinecap="round"
                  fill="none"
                />
              )}
            </svg>

            {/* Center Digital Speed & Gear Overlay */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <div className="text-[9px] sm:text-[11px] font-mono-tech uppercase tracking-[0.2em] text-slate-400">
                {isTelemetryUnavailable ? 'SIGNAL UNAVAILABLE' : 'SPEED'}
              </div>
              <div
                className="font-display text-4xl sm:text-7xl font-black tracking-tight tabular-nums leading-none mt-0.5 sm:mt-1"
                style={{
                  color: isTelemetryUnavailable ? '#64748b' : '#f8fafc',
                  textShadow: isTelemetryUnavailable ? 'none' : `0 0 28px ${accent}55`,
                }}
                data-testid="cockpit-speed-value"
              >
                {displaySpeed}
              </div>
              <div className="text-[10px] sm:text-xs font-mono-tech uppercase tracking-widest text-slate-400 mt-0.5 sm:mt-1">
                {speedUnit === 'mph' ? 'MPH' : 'KM/H'}
              </div>

              {/* Gear + RPM + Lean */}
              <div className="mt-1.5 sm:mt-4 flex items-center gap-2.5 sm:gap-4">
                <div className="flex flex-col items-center">
                  <span className="text-[8px] sm:text-[10px] text-slate-500 font-mono-tech">GEAR</span>
                  <span
                    className="font-display text-base sm:text-2xl font-bold px-2 sm:px-2.5 py-0.5 rounded-lg bg-slate-900/90 border border-slate-700/70"
                    style={{ color: accent }}
                    data-testid="cockpit-gear-value"
                  >
                    {isTelemetryUnavailable ? '-' : (telemetry?.gear ?? '-')}
                  </span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-[8px] sm:text-[10px] text-slate-500 font-mono-tech">RPM</span>
                  <span className="font-mono-tech text-[11px] sm:text-sm font-semibold text-slate-200">
                    {isTelemetryUnavailable ? '--' : rpm.toLocaleString()}
                  </span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-[8px] sm:text-[10px] text-slate-500 font-mono-tech">LEAN</span>
                  <span className="font-mono-tech text-[11px] sm:text-sm font-semibold text-slate-200">
                    {isTelemetryUnavailable || telemetry?.leanAngleDeg === null
                      ? '--'
                      : `${telemetry.leanAngleDeg.toFixed(1)}°`}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Handlebar Vibration Simulator */}
        <div className="col-span-1 flex flex-col items-center justify-center gap-1.5">
          <div
            className={`w-2.5 sm:w-4 h-28 sm:h-36 rounded-full border transition-all duration-150 ${
              rightVib
                ? 'bg-red-500/80 border-red-300 shadow-[0_0_20px_rgba(239,68,68,0.8)] animate-pulse'
                : 'bg-slate-900/70 border-slate-700/60'
            }`}
            title="Right Handlebar Haptic Channel"
          />
          <span className="text-[9px] sm:text-[10px] font-mono-tech text-slate-400 uppercase tracking-wider">
            R
          </span>
        </div>
      </div>

      {/* Bottom Telemetry Strip: Fuel, Engine Temp, Odometer, Trip, Heading */}
      <div className="w-full grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2">
        <div className="cockpit-glass rounded-xl px-2.5 py-2 flex items-center justify-between gap-1.5 whitespace-nowrap">
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            <Fuel className="w-3.5 h-3.5 text-cyan-400 shrink-0" /> Fuel
          </span>
          <span className="font-mono-tech text-xs sm:text-sm font-semibold text-slate-100">
            {isTelemetryUnavailable || telemetry?.fuelPercent === null
              ? '--'
              : `${telemetry.fuelPercent.toFixed(0)}%`}
          </span>
        </div>
        <div className="cockpit-glass rounded-xl px-2.5 py-2 flex items-center justify-between gap-1.5 whitespace-nowrap">
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            <Thermometer className="w-3.5 h-3.5 text-amber-400 shrink-0" /> Temp
          </span>
          <span className="font-mono-tech text-xs sm:text-sm font-semibold text-slate-100">
            {isTelemetryUnavailable || telemetry?.engineTempC === null
              ? '--'
              : `${telemetry.engineTempC.toFixed(0)}°C`}
          </span>
        </div>
        <div className="cockpit-glass rounded-xl px-2.5 py-2 flex items-center justify-between gap-1.5 whitespace-nowrap">
          <span className="text-[11px] text-slate-400">ODO</span>
          <span className="font-mono-tech text-xs sm:text-sm font-semibold text-slate-100">
            {telemetry ? `${telemetry.odometerKm.toFixed(1)} km` : '--'}
          </span>
        </div>
        <div className="cockpit-glass rounded-xl px-2.5 py-2 flex items-center justify-between gap-1.5 whitespace-nowrap">
          <span className="text-[11px] text-slate-400">TRIP</span>
          <span className="font-mono-tech text-xs sm:text-sm font-semibold text-slate-100">
            {telemetry ? `${telemetry.tripKm.toFixed(2)} km` : '--'}
          </span>
        </div>
        <div className="cockpit-glass rounded-xl px-2.5 py-2 flex items-center justify-between gap-1.5 whitespace-nowrap col-span-2 sm:col-span-2 xl:col-span-1">
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            <Compass className="w-3.5 h-3.5 text-cyan-400 shrink-0" /> Hdg
          </span>
          <span className="font-mono-tech text-xs sm:text-sm font-semibold text-slate-100">
            {gnss?.headingDeg !== null && gnss?.headingDeg !== undefined
              ? `${Math.round(gnss.headingDeg)}°`
              : '--'}
          </span>
        </div>
      </div>

      {/* Intelligent Speed Advisory (ISA): Legal Limit vs Recommended Road Speed */}
      {isaEnabled && (
        <div
          className={`w-full rounded-2xl p-3 sm:p-4 border transition-colors ${
            isaStatus !== 'VALID'
              ? 'cockpit-glass border-slate-700/80'
              : isaOver && isaDelta! > 15
                ? 'bg-red-950/55 border-red-500/70'
                : isaOver
                  ? 'bg-amber-950/50 border-amber-500/60'
                  : 'cockpit-glass border-cyan-500/35'
          }`}
          data-testid="isa-cockpit-panel"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
            {/* Legal Speed Limit Sign + Recommended Speed */}
            <div className="flex items-center gap-3 sm:gap-4 min-w-[240px] flex-1">
              {/* Circular Legal Speed Limit Sign */}
              <div className="flex flex-col items-center shrink-0">
                <div
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center font-display font-black text-base sm:text-lg border-[4px] ${
                    speedAdvisory?.legalSpeedLimitKmh !== null &&
                    speedAdvisory?.legalSpeedLimitKmh !== undefined
                      ? 'bg-slate-100 text-slate-950 border-red-600 shadow-md'
                      : 'bg-slate-900 text-slate-500 border-slate-700'
                  }`}
                  data-testid="isa-legal-limit"
                  title="Legal Speed Limit"
                >
                  {speedAdvisory?.legalSpeedLimitKmh !== null &&
                  speedAdvisory?.legalSpeedLimitKmh !== undefined
                    ? convertUnit(speedAdvisory.legalSpeedLimitKmh)
                    : '--'}
                </div>
                <span className="text-[9px] font-mono-tech text-slate-400 uppercase mt-1">
                  LEGAL LIMIT
                </span>
              </div>

              {/* Recommended Road Speed */}
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-mono-tech uppercase tracking-wider text-slate-400">
                  RECOMMENDED ROAD SPEED (ISA)
                </div>
                <div className="flex flex-wrap items-baseline gap-2 mt-0.5 min-w-0">
                  <span
                    className={`font-display font-black tabular-nums ${
                      isaStatus !== 'VALID'
                        ? 'text-lg sm:text-xl text-slate-400'
                        : isaOver && isaDelta! > 15
                          ? 'text-2xl sm:text-3xl text-red-300'
                          : isaOver
                            ? 'text-2xl sm:text-3xl text-amber-300'
                            : 'text-2xl sm:text-3xl text-cyan-300'
                    }`}
                    data-testid="isa-recommended-speed"
                  >
                    {isaStatus === 'VALID' && speedAdvisory?.recommendedSpeedKmh !== null
                      ? `${convertUnit(speedAdvisory?.recommendedSpeedKmh)} ${speedUnit === 'mph' ? 'mph' : 'km/h'}`
                      : isaStatus}
                  </span>

                  {isaStatus === 'VALID' && isaDelta !== null && (
                    <span
                      className={`text-[11px] font-mono-tech px-2 py-0.5 rounded font-bold ${
                        isaOver
                          ? 'bg-red-500/25 text-red-200 border border-red-500/40'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      }`}
                      data-testid="isa-speed-delta"
                    >
                      {isaOver
                        ? `+${Math.round(speedUnit === 'mph' ? isaDelta * 0.621371 : isaDelta)} OVER`
                        : 'WITHIN ADVISORY'}
                    </span>
                  )}
                </div>
                <div
                  className="text-xs text-slate-300 mt-0.5"
                  data-testid="isa-reason-text"
                >
                  {speedAdvisory?.primaryReason ?? 'Awaiting road & traffic assessment...'}
                </div>
              </div>
            </div>

            {/* Road, Traffic & Confidence Meta */}
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tech">
              <span className="px-2.5 py-1 rounded-lg bg-slate-950/75 border border-slate-800 text-slate-300">
                ROAD: {roadIntelligence?.geometryType.replace('_', ' ') ?? 'UNKNOWN'}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-950/75 border border-slate-800 text-slate-300">
                TRAFFIC: {trafficIntelligence?.densityLevel ?? 'UNKNOWN'}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-950/75 border border-slate-800 text-cyan-300">
                CONF: {speedAdvisory ? `${Math.round(speedAdvisory.confidence * 100)}%` : '--'}
              </span>
            </div>
          </div>

          {/* Active ISA Warning or Constraint Breakdown */}
          {primaryIsaWarning && (
            <div
              className="mt-2.5 px-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs flex flex-wrap items-center justify-between gap-2 text-amber-200 min-w-0"
              data-testid="isa-warning-banner"
            >
              <span className="font-display font-bold uppercase tracking-wide text-[11px]">
                {primaryIsaWarning.title}
              </span>
              <span className="text-[11px] opacity-90 min-w-0 break-words">
                {primaryIsaWarning.message}
              </span>
            </div>
          )}

          {showIsaBreakdown && speedAdvisory && isaStatus === 'VALID' && (
            <div className="mt-2 pt-2 border-t border-slate-800/70 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-mono-tech text-slate-400">
              <span>Limiting: {speedAdvisory.constraints.limitingFactor.replace('_', ' ')}</span>
              {speedAdvisory.constraints.curveApproachCapKmh !== null && (
                <span>Curve Cap: {convertUnit(speedAdvisory.constraints.curveApproachCapKmh)}</span>
              )}
              {speedAdvisory.constraints.intersectionCapKmh !== null && (
                <span>Intersection Cap: {convertUnit(speedAdvisory.constraints.intersectionCapKmh)}</span>
              )}
              {speedAdvisory.constraints.trafficCapKmh !== null && (
                <span>Traffic Cap: {convertUnit(speedAdvisory.constraints.trafficCapKmh)}</span>
              )}
              {speedAdvisory.constraints.collisionRiskCapKmh !== null && (
                <span>Collision Cap: {convertUnit(speedAdvisory.constraints.collisionRiskCapKmh)}</span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
