import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Compass, Info, Layers, Radio } from 'lucide-react';
import { enuToLatLon, type RouteWaypoint } from '@roadguard/shared';
import { api } from '../services/api';
import { useRoadguard } from '../store/RoadguardContext';

export const BlindTurnPage: React.FC = () => {
  const {
    gnss,
    collision,
    v2v,
    objectsSnapshot,
    simulation,
    broadcastV2VPeer,
    setBroadcastV2VPeer,
  } = useRoadguard();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const dynamicLayerRef = useRef<L.LayerGroup | null>(null);
  const osmTileRef = useRef<L.TileLayer | null>(null);

  const [waypoints, setWaypoints] = useState<RouteWaypoint[]>([]);
  const [useOsmTiles, setUseOsmTiles] = useState(true);

  useEffect(() => {
    void api.getRoute().then((r) => setWaypoints(r.waypoints));
  }, [simulation.mode, gnss?.latitude, gnss?.longitude]);

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;

    const initialLat = gnss?.latitude ?? 20.5937;
    const initialLon = gnss?.longitude ?? 78.9629;
    const map = L.map(el, {
      center: [initialLat, initialLon],
      zoom: gnss?.latitude ? 16 : 4,
      zoomControl: true,
      attributionControl: false,
    });
    mapRef.current = map;
    dynamicLayerRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Toggle optional online OpenStreetMap tiles vs pure offline vector route
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (useOsmTiles && !osmTileRef.current) {
      osmTileRef.current = L.tileLayer(
        'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        { maxZoom: 19 }
      ).addTo(map);
    } else if (!useOsmTiles && osmTileRef.current) {
      map.removeLayer(osmTileRef.current);
      osmTileRef.current = null;
    }
  }, [useOsmTiles]);

  // Draw offline route geometry, curves, intersections, ego, uncertainty & V2V peers
  useEffect(() => {
    const map = mapRef.current;
    const layer = dynamicLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (waypoints.length > 1) {
      const latlngs = waypoints.map((w) => [w.latitude, w.longitude] as [number, number]);
      L.polyline(latlngs, { color: '#334155', weight: 8, opacity: 0.9 }).addTo(layer);

      // Highlight curve segments & intersections
      for (let i = 0; i < waypoints.length - 1; i++) {
        const a = waypoints[i];
        const b = waypoints[i + 1];
        if (a.curvatureRadPerM >= 0.014) {
          L.polyline(
            [
              [a.latitude, a.longitude],
              [b.latitude, b.longitude],
            ],
            { color: '#f59e0b', weight: 5, opacity: 0.95 }
          ).addTo(layer);
        }
        if (a.isIntersection) {
          L.circleMarker([a.latitude, a.longitude], {
            radius: 6,
            color: '#38bdf8',
            fillColor: '#0ea5e9',
            fillOpacity: 0.8,
          })
            .bindTooltip('Intersection')
            .addTo(layer);
        }
      }
    }

    // Draw ego GNSS + uncertainty circle + predicted trajectory
    if (gnss && gnss.latitude !== null && gnss.longitude !== null) {
      const egoPos: [number, number] = [gnss.latitude, gnss.longitude];

      if (gnss.horizontalAccuracyM !== null) {
        L.circle(egoPos, {
          radius: Math.max(1.5, gnss.horizontalAccuracyM),
          color: '#06b6d4',
          fillColor: '#06b6d4',
          fillOpacity: 0.14,
          weight: 1,
        }).addTo(layer);
      }

      if (objectsSnapshot?.egoPredictedTrajectory.length) {
        const trajLatLngs = objectsSnapshot.egoPredictedTrajectory.map((pt) => {
          const ll = enuToLatLon(pt.eastM, pt.northM);
          return [ll.latitude, ll.longitude] as [number, number];
        });
        L.polyline(trajLatLngs, {
          color: '#22d3ee',
          weight: 3,
          dashArray: '5, 5',
        }).addTo(layer);
      }

      L.circleMarker(egoPos, {
        radius: 8,
        color: '#ffffff',
        weight: 2,
        fillColor: '#06b6d4',
        fillOpacity: 1,
      })
        .bindTooltip(`EGO (${gnss.fixQuality})`)
        .addTo(layer);

      map.panTo(egoPos, { animate: false });
    }

    // Draw V2V Peers
    if (v2v?.connected) {
      for (const peer of v2v.peers) {
        const conflict = v2v.conflicts.find((c) => c.peerId === peer.vehicleId);
        const color = conflict?.pathsConflict
          ? '#ef4444'
          : conflict?.separateLanes
            ? '#10b981'
            : '#f59e0b';
        L.circleMarker([peer.latitude, peer.longitude], {
          radius: 7,
          color: '#ffffff',
          weight: 2,
          fillColor: color,
          fillOpacity: 0.95,
        })
          .bindTooltip(`${peer.vehicleLabel} • ${conflict?.distanceM ?? '?'}m`)
          .addTo(layer);
      }
    }
  }, [waypoints, gnss, v2v, objectsSnapshot]);

  const blindTurn = collision?.blindTurn;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Blind-Turn Intelligence &amp; Cooperative V2V
          </h1>
          <p className="text-sm text-slate-400">
            Road curvature evaluation, GNSS uncertainty, and Socket.IO V2V trajectory conflict detection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setUseOsmTiles(!useOsmTiles)}
            className={`px-3 py-1.5 rounded-lg text-xs border inline-flex items-center gap-1.5 cursor-pointer ${
              useOsmTiles
                ? 'border-cyan-500 bg-cyan-950/50 text-cyan-300'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            {useOsmTiles ? 'OSM Tiles: ON' : 'Offline Corridor Vector'}
          </button>

          <button
            type="button"
            onClick={() => setBroadcastV2VPeer(!broadcastV2VPeer)}
            className={`px-3 py-1.5 rounded-lg text-xs border inline-flex items-center gap-1.5 cursor-pointer ${
              broadcastV2VPeer
                ? 'border-emerald-500 bg-emerald-950/60 text-emerald-300'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            {broadcastV2VPeer
              ? 'Broadcasting as 2nd V2V Moto'
              : 'Broadcast Tab as 2nd V2V Moto'}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Map */}
        <div className="lg:col-span-7 cockpit-glass rounded-2xl p-3">
          <div
            ref={mapContainerRef}
            className="w-full h-[420px] rounded-xl overflow-hidden border border-slate-800"
          />
          <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11px] font-mono-tech text-slate-400 px-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" /> Ego Motorcycle + Accuracy Halo
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Sharp/Blind Curve Zone
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> V2V Conflict Peer
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Separate Lane Safe Pass
            </span>
          </div>
        </div>

        {/* Right Analysis */}
        <div className="lg:col-span-5 space-y-4">
          <div className="cockpit-glass rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold text-white inline-flex items-center gap-2">
                <Compass className="w-4 h-4 text-amber-400" />
                Upcoming Curve Analysis
              </span>
              <span
                className={`px-2 py-0.5 rounded text-xs font-mono-tech font-bold ${
                  blindTurn?.riskLevel === 'CRITICAL'
                    ? 'bg-red-500/20 text-red-300'
                    : blindTurn?.riskLevel === 'HIGH'
                      ? 'bg-orange-500/20 text-orange-300'
                      : blindTurn?.riskLevel === 'MODERATE'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-cyan-500/15 text-cyan-300'
                }`}
              >
                {blindTurn?.riskLevel ?? 'LOW'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs font-mono-tech">
              <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                <div className="text-slate-400 text-[10px]">CURVE / SEVERITY</div>
                <div className="text-slate-100 font-semibold mt-0.5">
                  {blindTurn?.curveName ?? 'Straight Segment'} ({blindTurn?.curveSeverity ?? 'NONE'})
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                <div className="text-slate-400 text-[10px]">CURVATURE</div>
                <div className="text-slate-100 font-semibold mt-0.5">
                  {blindTurn?.roadCurvatureRadPerM.toFixed(4) ?? '0.0000'} rad/m
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                <div className="text-slate-400 text-[10px]">APPROACH SPEED</div>
                <div className="text-slate-100 font-semibold mt-0.5">
                  {blindTurn?.currentApproachSpeedKmh ?? '--'} km/h
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                <div className="text-slate-400 text-[10px]">ADVISORY SPEED</div>
                <div className="text-amber-300 font-semibold mt-0.5">
                  {blindTurn?.recommendedSafeSpeedKmh
                    ? `≤ ${blindTurn.recommendedSafeSpeedKmh} km/h`
                    : 'Nominal'}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-200">
              {blindTurn?.advisoryMessage ?? 'Evaluating upcoming road geometry...'}
            </div>

            <div className="p-3 rounded-xl bg-sky-950/30 border border-sky-500/25 text-[11px] text-sky-200/90 flex gap-2">
              <Info className="w-4 h-4 shrink-0 text-sky-400 mt-0.5" />
              <span>
                <strong>Technical Limitation:</strong> RTK-GNSS alone cannot detect a vehicle
                hidden behind terrain, buildings, or a blind bend. Hidden-vehicle warnings depend
                on V2V communication or external roadside sensors; without them, visibility is
                treated as uncertain.
              </span>
            </div>
          </div>

          {/* V2V Connected Peers */}
          <div className="cockpit-glass rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold text-white">
                V2V Peer Stream (Demonstration Protocol)
              </span>
              <span
                className={`text-xs font-mono-tech ${
                  v2v?.connected ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {v2v?.connected ? 'LINK ACTIVE' : 'LINK LOST'}
              </span>
            </div>

            {!v2v?.connected ? (
              <div className="text-xs text-slate-400">
                V2V radio unavailable. Reverting to road-geometry caution only.
              </div>
            ) : v2v.conflicts.length === 0 ? (
              <div className="text-xs text-slate-400">
                No V2V peers currently transmitting in range. Open a second browser tab and click
                &ldquo;Broadcast Tab as 2nd V2V Moto&rdquo; or run Scenario 8 / 15.
              </div>
            ) : (
              <div className="space-y-2">
                {v2v.conflicts.map((c) => (
                  <div
                    key={c.peerId}
                    className={`p-3 rounded-xl border text-xs ${
                      c.pathsConflict
                        ? 'bg-red-950/60 border-red-500/70 text-red-100'
                        : c.separateLanes
                          ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-100'
                          : 'bg-slate-950/70 border-slate-800 text-slate-200'
                    }`}
                  >
                    <div className="flex justify-between font-semibold">
                      <span>{c.peerLabel}</span>
                      <span className="font-mono-tech">{c.distanceM}m</span>
                    </div>
                    <div className="text-[11px] opacity-90 mt-1">{c.advisory}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
