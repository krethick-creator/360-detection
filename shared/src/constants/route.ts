import type { RouteWaypoint } from '../types/simulation.js';

/**
 * Offline OpenStreetMap-compatible demonstration road corridor.
 * Origin: 13.3702° N, 77.6835° E (scenic winding mountain ascent route).
 * Includes straight segments, gentle sweepers, an intersection, and two blind hairpin curves
 * so blind-turn & V2V scenarios work completely offline without internet access.
 */
export const ROUTE_ORIGIN = {
  latitude: 13.3702,
  longitude: 77.6835,
  altitudeM: 920,
};

const METERS_PER_DEG_LAT = 110574;
const METERS_PER_DEG_LON = 111320 * Math.cos((ROUTE_ORIGIN.latitude * Math.PI) / 180);

export function enuToLatLon(eastM: number, northM: number): { latitude: number; longitude: number } {
  return {
    latitude: ROUTE_ORIGIN.latitude + northM / METERS_PER_DEG_LAT,
    longitude: ROUTE_ORIGIN.longitude + eastM / METERS_PER_DEG_LON,
  };
}

export function latLonToEnu(latitude: number, longitude: number): { eastM: number; northM: number } {
  return {
    eastM: (longitude - ROUTE_ORIGIN.longitude) * METERS_PER_DEG_LON,
    northM: (latitude - ROUTE_ORIGIN.latitude) * METERS_PER_DEG_LAT,
  };
}

interface RawControlPoint {
  eastM: number;
  northM: number;
  curvatureRadPerM: number;
  curveId: string | null;
  curveName: string | null;
  speedLimitKmh: number;
  isIntersection?: boolean;
}

const RAW_POINTS: RawControlPoint[] = [
  { eastM: 0, northM: 0, curvatureRadPerM: 0.0, curveId: null, curveName: null, speedLimitKmh: 70 },
  { eastM: 40, northM: 120, curvatureRadPerM: 0.001, curveId: null, curveName: null, speedLimitKmh: 70 },
  { eastM: 85, northM: 250, curvatureRadPerM: 0.003, curveId: null, curveName: null, speedLimitKmh: 65, isIntersection: true },
  { eastM: 140, northM: 380, curvatureRadPerM: 0.008, curveId: 'curve-alpha', curveName: 'East Ridge Sweeper', speedLimitKmh: 55 },
  { eastM: 220, northM: 490, curvatureRadPerM: 0.015, curveId: 'curve-alpha', curveName: 'East Ridge Sweeper', speedLimitKmh: 45 },
  { eastM: 330, northM: 550, curvatureRadPerM: 0.006, curveId: null, curveName: null, speedLimitKmh: 60 },
  { eastM: 460, northM: 570, curvatureRadPerM: 0.002, curveId: null, curveName: null, speedLimitKmh: 65, isIntersection: true },
  { eastM: 590, northM: 580, curvatureRadPerM: 0.012, curveId: 'curve-blind-1', curveName: 'North Blind Hairpin', speedLimitKmh: 35 },
  { eastM: 690, northM: 630, curvatureRadPerM: 0.028, curveId: 'curve-blind-1', curveName: 'North Blind Hairpin', speedLimitKmh: 28 },
  { eastM: 710, northM: 725, curvatureRadPerM: 0.032, curveId: 'curve-blind-1', curveName: 'North Blind Hairpin', speedLimitKmh: 25 },
  { eastM: 635, northM: 805, curvatureRadPerM: 0.019, curveId: 'curve-blind-1', curveName: 'North Blind Hairpin', speedLimitKmh: 35 },
  { eastM: 510, northM: 850, curvatureRadPerM: 0.004, curveId: null, curveName: null, speedLimitKmh: 60 },
  { eastM: 370, northM: 880, curvatureRadPerM: 0.002, curveId: null, curveName: null, speedLimitKmh: 65 },
  { eastM: 230, northM: 860, curvatureRadPerM: 0.016, curveId: 'curve-blind-2', curveName: 'West Canyon Bend', speedLimitKmh: 38 },
  { eastM: 120, northM: 775, curvatureRadPerM: 0.024, curveId: 'curve-blind-2', curveName: 'West Canyon Bend', speedLimitKmh: 32 },
  { eastM: 65, northM: 645, curvatureRadPerM: 0.011, curveId: 'curve-blind-2', curveName: 'West Canyon Bend', speedLimitKmh: 45 },
  { eastM: 40, northM: 490, curvatureRadPerM: 0.003, curveId: null, curveName: null, speedLimitKmh: 65 },
  { eastM: 15, northM: 320, curvatureRadPerM: 0.001, curveId: null, curveName: null, speedLimitKmh: 70 },
  { eastM: 0, northM: 160, curvatureRadPerM: 0.0, curveId: null, curveName: null, speedLimitKmh: 70 },
  { eastM: 0, northM: 0, curvatureRadPerM: 0.0, curveId: null, curveName: null, speedLimitKmh: 70 },
];

export const OFFLINE_DEMO_ROUTE: RouteWaypoint[] = RAW_POINTS.map((pt, index) => {
  const { latitude, longitude } = enuToLatLon(pt.eastM, pt.northM);
  return {
    index,
    latitude,
    longitude,
    eastM: pt.eastM,
    northM: pt.northM,
    curvatureRadPerM: pt.curvatureRadPerM,
    curveId: pt.curveId,
    curveName: pt.curveName,
    speedLimitKmh: pt.speedLimitKmh,
    isIntersection: pt.isIntersection,
  };
});
