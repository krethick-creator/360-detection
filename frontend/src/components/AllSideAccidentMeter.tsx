import React from 'react';
import { AlertTriangle, ShieldCheck, ShieldOff } from 'lucide-react';
import {
  SECTOR_LABELS,
  type CollisionAssessmentFrame,
  type DirectionSector,
  type ObjectsSnapshot,
  type RiskLevel,
} from '@roadguard/shared';

interface SectorInfo {
  sector: DirectionSector;
  risk: RiskLevel;
  nearestDistanceM: number | null;
  minTtcSec: number | null;
  objectType: string | null;
}

export function computeSectorTelemetry(
  collision: CollisionAssessmentFrame | null,
  objectsSnapshot: ObjectsSnapshot | null
): Record<DirectionSector, SectorInfo> {
  const sectors: DirectionSector[] = [
    'FRONT',
    'FRONT_RIGHT',
    'RIGHT',
    'REAR_RIGHT',
    'REAR',
    'REAR_LEFT',
    'LEFT',
    'FRONT_LEFT',
  ];

  const result = {} as Record<DirectionSector, SectorInfo>;
  for (const s of sectors) {
    const risk = collision?.sectorRisks[s] ?? 'UNKNOWN';
    const matching = (objectsSnapshot?.objects ?? [])
      .filter((o) => o.sector === s)
      .sort((a, b) => a.distanceM - b.distanceM);
    const nearest = matching[0] ?? null;

    result[s] = {
      sector: s,
      risk,
      nearestDistanceM: nearest ? nearest.distanceM : null,
      minTtcSec: nearest?.ttcSec ?? null,
      objectType: nearest ? nearest.type : null,
    };
  }
  return result;
}

export function computeAccidentRiskPercent(
  collision: CollisionAssessmentFrame | null
): { percent: number | null; label: RiskLevel } {
  if (!collision || !collision.dataFreshnessOk) {
    return { percent: null, label: 'UNKNOWN' };
  }
  const overall = collision.overallRisk;
  if (overall === 'UNKNOWN') return { percent: null, label: 'UNKNOWN' };

  let base = 10;
  if (overall === 'CRITICAL') base = 88;
  else if (overall === 'HIGH') base = 68;
  else if (overall === 'MODERATE') base = 42;
  else base = 8;

  if (collision.highestTtcSec !== null && overall !== 'LOW') {
    const ttcBoost = Math.max(0, Math.min(12, Math.round((3.0 - collision.highestTtcSec) * 4)));
    base = Math.min(100, base + ttcBoost);
  }
  return { percent: base, label: overall };
}

function riskSegmentStyle(risk: RiskLevel): {
  barBg: string;
  border: string;
  text: string;
  segmentsLit: number;
} {
  switch (risk) {
    case 'CRITICAL':
      return {
        barBg: 'bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.85)]',
        border: 'border-red-500 bg-red-950/75',
        text: 'text-red-200',
        segmentsLit: 5,
      };
    case 'HIGH':
      return {
        barBg: 'bg-orange-500 shadow-[0_0_10px_rgba(249,115,22,0.7)]',
        border: 'border-orange-500/80 bg-orange-950/65',
        text: 'text-orange-200',
        segmentsLit: 4,
      };
    case 'MODERATE':
      return {
        barBg: 'bg-amber-400',
        border: 'border-amber-500/70 bg-amber-950/50',
        text: 'text-amber-200',
        segmentsLit: 3,
      };
    case 'UNKNOWN':
      return {
        barBg: 'bg-slate-600',
        border: 'border-slate-700 bg-slate-900/70',
        text: 'text-slate-400',
        segmentsLit: 0,
      };
    default:
      return {
        barBg: 'bg-cyan-400/80',
        border: 'border-cyan-500/30 bg-slate-950/65',
        text: 'text-cyan-300',
        segmentsLit: 1,
      };
  }
}

const SHORT_SECTOR_LABELS: Record<DirectionSector, string> = {
  FRONT: 'FRONT',
  FRONT_RIGHT: 'FR',
  RIGHT: 'RIGHT',
  REAR_RIGHT: 'RR',
  REAR: 'REAR',
  REAR_LEFT: 'RL',
  LEFT: 'LEFT',
  FRONT_LEFT: 'FL',
};

export const SideSectorMeterCard: React.FC<{
  info: SectorInfo;
  compact?: boolean;
}> = ({ info, compact = false }) => {
  const st = riskSegmentStyle(info.risk);
  const isDanger = info.risk === 'CRITICAL' || info.risk === 'HIGH';

  return (
    <div
      className={`rounded-xl border px-2 sm:px-2.5 py-1.5 sm:py-2 transition-all min-w-0 ${st.border} ${
        info.risk === 'CRITICAL' ? 'animate-pulse' : ''
      }`}
      data-testid={`accident-meter-${info.sector.toLowerCase()}`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="font-display text-[10px] font-bold uppercase tracking-wider text-white truncate sm:hidden">
          {SHORT_SECTOR_LABELS[info.sector]}
        </span>
        <span className="font-display text-[10px] font-bold uppercase tracking-wider text-white truncate hidden sm:inline">
          {SECTOR_LABELS[info.sector]}
        </span>
        <span className={`font-mono-tech text-[9px] sm:text-[10px] font-bold shrink-0 ${st.text}`}>
          {info.risk === 'UNKNOWN' ? 'N/A' : info.risk}
        </span>
      </div>

      {/* 5-Bar Segmented Accident Risk Meter */}
      <div className="grid grid-cols-5 gap-1 my-1.5">
        {[1, 2, 3, 4, 5].map((lvl) => (
          <div
            key={lvl}
            className={`h-1.5 rounded-full transition-colors ${
              lvl <= st.segmentsLit ? st.barBg : 'bg-slate-800/90'
            }`}
          />
        ))}
      </div>

      {!compact && (
        <div className="flex items-center justify-between text-[10px] font-mono-tech text-slate-300">
          <span>
            {info.nearestDistanceM !== null
              ? `${info.nearestDistanceM.toFixed(1)}m`
              : 'CLEAR'}
          </span>
          <span className={isDanger ? 'text-white font-bold' : 'text-slate-400'}>
            {info.minTtcSec !== null ? `TTC ${info.minTtcSec.toFixed(1)}s` : info.objectType ?? 'NOMINAL'}
          </span>
        </div>
      )}
    </div>
  );
};

export const OverallAccidentRiskGauge: React.FC<{
  collision: CollisionAssessmentFrame | null;
}> = ({ collision }) => {
  const { percent, label } = computeAccidentRiskPercent(collision);
  const st = riskSegmentStyle(label);

  return (
    <div
      className={`w-full rounded-2xl p-3.5 border transition-colors ${st.border}`}
      data-testid="accident-risk-summary"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-[11px] font-bold uppercase tracking-wider text-slate-200 inline-flex items-center gap-1.5">
          {label === 'UNKNOWN' ? (
            <ShieldOff className="w-4 h-4 text-slate-400" />
          ) : label === 'LOW' ? (
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-400" />
          )}
          ACCIDENT METER
        </span>
        <span className={`font-display text-xs font-black ${st.text}`}>
          {label}
        </span>
      </div>

      {/* Prominent Risk Percentage & Segmented Bar */}
      <div className="mt-2 flex items-baseline justify-between">
        <span
          className={`font-display text-2xl font-black tabular-nums ${
            percent === null ? 'text-slate-400' : 'text-white'
          }`}
          data-testid="accident-meter-percent"
        >
          {percent === null ? 'UNKNOWN' : `${percent}%`}
        </span>
        <span className="font-mono-tech text-[10px] text-slate-300">
          {collision?.highestTtcSec !== null && collision?.highestTtcSec !== undefined
            ? `TTC ${collision.highestTtcSec.toFixed(1)}s`
            : collision?.minimumCpaM !== null && collision?.minimumCpaM !== undefined
              ? `CPA ${collision.minimumCpaM.toFixed(1)}m`
              : 'NO THREAT'}
        </span>
      </div>

      <div className="w-full h-2.5 rounded-full bg-slate-950/90 border border-slate-800 overflow-hidden mt-2">
        <div
          className={`h-full transition-all duration-200 ${st.barBg}`}
          style={{ width: `${percent ?? 0}%` }}
        />
      </div>
    </div>
  );
};
