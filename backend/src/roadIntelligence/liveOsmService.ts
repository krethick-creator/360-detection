import type { RouteWaypoint } from '@roadguard/shared';

interface OverpassNode {
  type: 'node';
  id: number;
  lat: number;
  lon: number;
}

interface OverpassWay {
  type: 'way';
  id: number;
  nodes: number[];
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: Array<OverpassNode | OverpassWay>;
}

function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function latLonToLocalMeters(
  lat: number,
  lon: number,
  originLat: number,
  originLon: number
): { eastM: number; northM: number } {
  const mPerLat = 110574;
  const mPerLon = 111320 * Math.cos((originLat * Math.PI) / 180);
  return {
    eastM: Number(((lon - originLon) * mPerLon).toFixed(2)),
    northM: Number(((lat - originLat) * mPerLat).toFixed(2)),
  };
}

function parseMaxSpeedKmh(raw?: string, highway?: string): number | null {
  if (raw) {
    const mphMatch = raw.match(/(\d+)\s*mph/i);
    if (mphMatch) return Math.round(Number(mphMatch[1]) * 1.60934);
    const numMatch = raw.match(/(\d+)/);
    if (numMatch) return Number(numMatch[1]);
  }
  // Fallback only when OSM highway tag is present without explicit maxspeed tag
  switch (highway) {
    case 'motorway':
      return 100;
    case 'trunk':
    case 'primary':
      return 65;
    case 'secondary':
      return 50;
    case 'tertiary':
      return 45;
    case 'residential':
    case 'unclassified':
      return 35;
    default:
      return null;
  }
}

/**
 * Computes Menger curvature (1 / radius in rad/m) across 3 consecutive planar points.
 */
function mengerCurvature(
  a: { eastM: number; northM: number },
  b: { eastM: number; northM: number },
  c: { eastM: number; northM: number }
): number {
  const ab = Math.hypot(b.eastM - a.eastM, b.northM - a.northM);
  const bc = Math.hypot(c.eastM - b.eastM, c.northM - b.northM);
  const ca = Math.hypot(a.eastM - c.eastM, a.northM - c.northM);
  if (ab < 1 || bc < 1 || ca < 1) return 0;
  const area2 = Math.abs(
    (b.eastM - a.eastM) * (c.northM - a.northM) -
      (b.northM - a.northM) * (c.eastM - a.eastM)
  );
  return Number(((2 * area2) / (ab * bc * ca)).toFixed(4));
}

/**
 * Converts a live OpenStreetMap Overpass API response into ROADGUARD 360 RouteWaypoints
 * centered around (originLat, originLon).
 */
export function parseOverpassToWaypoints(
  data: OverpassResponse,
  originLat: number,
  originLon: number
): RouteWaypoint[] {
  const elements = data.elements ?? [];
  const nodeMap = new Map<number, OverpassNode>();
  const ways: OverpassWay[] = [];
  const nodeWayCounts = new Map<number, number>();

  for (const el of elements) {
    if (el.type === 'node') {
      nodeMap.set(el.id, el);
    } else if (el.type === 'way' && Array.isArray(el.nodes) && el.nodes.length >= 2) {
      ways.push(el);
      for (const nid of el.nodes) {
        nodeWayCounts.set(nid, (nodeWayCounts.get(nid) ?? 0) + 1);
      }
    }
  }

  if (ways.length === 0) return [];

  // Select the road way closest to the rider's current live GPS coordinate
  let bestWay: OverpassWay | null = null;
  let bestDist = Infinity;
  for (const w of ways) {
    for (const nid of w.nodes) {
      const n = nodeMap.get(nid);
      if (!n) continue;
      const d = haversineM(originLat, originLon, n.lat, n.lon);
      if (d < bestDist) {
        bestDist = d;
        bestWay = w;
      }
    }
  }

  if (!bestWay) return [];
  const speedLimit = parseMaxSpeedKmh(bestWay.tags?.maxspeed, bestWay.tags?.highway);
  if (speedLimit === null) return [];
  const roadName = bestWay.tags?.name ?? bestWay.tags?.ref ?? null;

  const pts: Array<{
    lat: number;
    lon: number;
    eastM: number;
    northM: number;
    isIntersection: boolean;
  }> = [];

  for (const nid of bestWay.nodes) {
    const n = nodeMap.get(nid);
    if (!n) continue;
    const local = latLonToLocalMeters(n.lat, n.lon, originLat, originLon);
    pts.push({
      lat: n.lat,
      lon: n.lon,
      eastM: local.eastM,
      northM: local.northM,
      isIntersection: (nodeWayCounts.get(nid) ?? 1) > 1,
    });
  }

  return pts.map((pt, idx) => {
    const prev = pts[Math.max(0, idx - 1)];
    const next = pts[Math.min(pts.length - 1, idx + 1)];
    const curv = idx > 0 && idx < pts.length - 1 ? mengerCurvature(prev, pt, next) : 0;
    return {
      index: idx,
      latitude: pt.lat,
      longitude: pt.lon,
      eastM: pt.eastM,
      northM: pt.northM,
      curvatureRadPerM: curv,
      curveId: curv >= 0.008 ? `osm-curve-${idx}` : null,
      curveName: curv >= 0.008 ? roadName ?? 'Mapped Curve' : roadName,
      speedLimitKmh: speedLimit,
      isIntersection: pt.isIntersection,
    };
  });
}

/**
 * Non-blocking real-time OpenStreetMap Overpass query cache.
 * Never fabricates road geometry when offline or when no live GPS coordinates exist.
 */
export class LiveOsmRoadService {
  private cachedWaypoints: RouteWaypoint[] = [];
  private lastOrigin: { lat: number; lon: number } | null = null;
  private lastFetchAt = 0;
  private inFlight = false;
  private lastError: string | null = null;

  getCachedRoute(): {
    waypoints: RouteWaypoint[];
    origin: { lat: number; lon: number } | null;
    lastError: string | null;
  } {
    return {
      waypoints: this.cachedWaypoints,
      origin: this.lastOrigin,
      lastError: this.lastError,
    };
  }

  triggerRefreshIfNeeded(lat: number, lon: number): void {
    const now = Date.now();
    const movedM = this.lastOrigin
      ? haversineM(this.lastOrigin.lat, this.lastOrigin.lon, lat, lon)
      : Infinity;

    if (this.inFlight) return;
    if (now - this.lastFetchAt < 15000 && movedM < 90) return;

    this.inFlight = true;
    this.lastFetchAt = now;

    const query = `[out:json][timeout:4];way(around:250,${lat},${lon})["highway"]["highway"!~"footway|path|cycleway|pedestrian|steps"];(._;>;);out body;`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);

    fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
        const json = (await res.json()) as OverpassResponse;
        const waypoints = parseOverpassToWaypoints(json, lat, lon);
        if (waypoints.length > 0) {
          this.cachedWaypoints = waypoints;
          this.lastOrigin = { lat, lon };
          this.lastError = null;
        }
      })
      .catch((err) => {
        this.lastError = err instanceof Error ? err.message : 'OSM query failed';
      })
      .finally(() => {
        clearTimeout(timer);
        this.inFlight = false;
      });
  }
}
