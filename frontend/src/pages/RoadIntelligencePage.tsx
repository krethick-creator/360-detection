import React from 'react';
import { AlertTriangle, Compass, EyeOff, MapPin, Signpost } from 'lucide-react';
import { useRoadguard } from '../store/RoadguardContext';

export const RoadIntelligencePage: React.FC = () => {
  const { roadIntelligence, roadCondition, speedAdvisory, gnss } = useRoadguard();

  const available = roadIntelligence?.roadInfoAvailable ?? false;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Road Intelligence &amp; Geometry Analysis
          </h1>
          <p className="text-sm text-slate-400">
            Map-matched road segments, curvature, intersections, legal speed limits, and condition evaluation.
          </p>
        </div>

        <span
          className={`px-3 py-1 rounded-lg border text-xs font-mono-tech ${
            available
              ? 'border-cyan-500/40 bg-cyan-950/40 text-cyan-300'
              : 'border-slate-700 bg-slate-900 text-slate-400'
          }`}
        >
          {available ? `SOURCE: ${roadIntelligence?.source}` : 'ROAD DATA UNAVAILABLE'}
        </span>
      </div>

      {/* Explicit Visibility Caveat */}
      <div className="p-3.5 rounded-xl bg-sky-950/35 border border-sky-500/30 text-xs text-sky-100 flex gap-2.5">
        <EyeOff className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
        <span>
          <strong>Visibility Note:</strong> Road geometry and curvature alone do{' '}
          <strong>not</strong> verify clear forward visibility. Advisory speeds use conservative
          experimental prototype thresholds and are not validated safe riding speeds.
        </span>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="cockpit-glass rounded-xl p-4">
          <div className="text-[10px] font-mono-tech text-slate-400">CURRENT GEOMETRY</div>
          <div className="font-display text-lg font-bold text-white mt-1">
            {roadIntelligence?.geometryType.replace('_', ' ') ?? 'UNKNOWN'}
          </div>
        </div>
        <div className="cockpit-glass rounded-xl p-4">
          <div className="text-[10px] font-mono-tech text-slate-400">LEGAL SPEED LIMIT</div>
          <div className="font-display text-lg font-bold text-amber-300 mt-1">
            {roadIntelligence?.legalSpeedLimitKmh !== null &&
            roadIntelligence?.legalSpeedLimitKmh !== undefined
              ? `${roadIntelligence.legalSpeedLimitKmh} km/h`
              : 'UNAVAILABLE'}
          </div>
        </div>
        <div className="cockpit-glass rounded-xl p-4">
          <div className="text-[10px] font-mono-tech text-slate-400">ISA RECOMMENDED</div>
          <div className="font-display text-lg font-bold text-cyan-300 mt-1">
            {speedAdvisory?.status === 'VALID' && speedAdvisory.recommendedSpeedKmh !== null
              ? `${speedAdvisory.recommendedSpeedKmh} km/h`
              : speedAdvisory?.status ?? 'UNKNOWN'}
          </div>
        </div>
        <div className="cockpit-glass rounded-xl p-4">
          <div className="text-[10px] font-mono-tech text-slate-400">CURVATURE</div>
          <div className="font-mono-tech text-lg font-bold text-slate-100 mt-1">
            {roadIntelligence ? `${roadIntelligence.curvatureRadPerM.toFixed(4)} rad/m` : '--'}
          </div>
        </div>
        <div className="cockpit-glass rounded-xl p-4 col-span-2 lg:col-span-1">
          <div className="text-[10px] font-mono-tech text-slate-400">GNSS ACCURACY</div>
          <div
            className={`font-mono-tech text-lg font-bold mt-1 ${
              roadCondition?.gpsAccuracySufficient ? 'text-emerald-300' : 'text-red-300'
            }`}
          >
            {gnss?.horizontalAccuracyM !== null && gnss?.horizontalAccuracyM !== undefined
              ? `±${gnss.horizontalAccuracyM.toFixed(2)} m`
              : 'UNAVAILABLE'}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Upcoming Road Segments */}
        <div className="lg:col-span-7 cockpit-glass rounded-2xl p-4 space-y-3">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
            <Signpost className="w-4 h-4 text-cyan-400" />
            Map-Matched Upcoming Road Segments
          </h2>

          {!available ? (
            <div className="p-6 rounded-xl bg-slate-950/80 border border-slate-800 text-center text-sm text-slate-400">
              Road geometry and speed limit information are currently unavailable. Speed advisory safely falls back to UNKNOWN.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[11px] font-mono-tech uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Ahead</th>
                    <th className="py-2 pr-3">Geometry</th>
                    <th className="py-2 pr-3">Feature / Curve</th>
                    <th className="py-2 pr-3">Curvature</th>
                    <th className="py-2">Legal Limit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono-tech">
                  {[
                    ...(roadIntelligence?.currentSegment
                      ? [roadIntelligence.currentSegment]
                      : []),
                    ...(roadIntelligence?.upcomingSegments ?? []),
                  ].map((seg, i) => (
                    <tr key={`${seg.segmentIndex}-${i}`} className="hover:bg-slate-900/50">
                      <td className="py-2.5 pr-3 text-cyan-300 font-semibold">
                        {seg.distanceAheadM === 0 ? 'CURRENT' : `+${seg.distanceAheadM}m`}
                      </td>
                      <td className="py-2.5 pr-3 text-white">
                        {seg.geometryType.replace('_', ' ')}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300">
                        {seg.isIntersection
                          ? 'Mapped Intersection'
                          : seg.curveName ?? 'Standard Roadway'}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300">
                        {seg.curvatureRadPerM.toFixed(4)}
                      </td>
                      <td className="py-2.5 text-amber-300 font-semibold">
                        {seg.legalSpeedLimitKmh !== null ? `${seg.legalSpeedLimitKmh} km/h` : '--'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Road Condition & Constraint Assessment */}
        <div className="lg:col-span-5 space-y-4">
          <div className="cockpit-glass rounded-2xl p-4 space-y-3">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Compass className="w-4 h-4 text-amber-400" />
              Road Condition Assessment
            </h2>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/75 border border-slate-800">
              <span className="text-xs text-slate-400">Overall Road Condition</span>
              <span className="font-mono-tech text-sm font-bold text-white">
                {roadCondition?.overallConditionLabel ?? 'UNKNOWN'}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/75 border border-slate-800">
              <span className="text-xs text-slate-400">Sensor Reliability</span>
              <span className="font-mono-tech text-sm font-bold text-cyan-300">
                {roadCondition ? `${Math.round(roadCondition.sensorReliability * 100)}%` : '--'}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-mono-tech uppercase text-slate-400">
                Active Assessment Factors
              </div>
              {roadCondition && roadCondition.factors.length > 0 ? (
                roadCondition.factors.map((f, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 text-xs text-slate-200 flex items-center gap-2"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    {f}
                  </div>
                ))
              ) : (
                <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 text-xs text-slate-400">
                  Nominal road geometry and positioning quality.
                </div>
              )}
            </div>
          </div>

          <div className="cockpit-glass rounded-2xl p-4 space-y-2 text-xs">
            <div className="font-display font-bold text-slate-200 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-cyan-400" />
              Speed Limit Provenance
            </div>
            <div className="text-slate-300">
              {roadIntelligence?.legalLimitSource ?? 'Unavailable'}
            </div>
            <div className="text-[11px] text-slate-500">
              Map-matched: {roadIntelligence?.mapMatched ? 'Yes (within corridor)' : 'No'} • Lookahead: Next 4 waypoints
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
