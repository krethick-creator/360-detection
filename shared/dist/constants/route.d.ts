import type { RouteWaypoint } from '../types/simulation.js';
/**
 * Offline OpenStreetMap-compatible demonstration road corridor.
 * Origin: 13.3702° N, 77.6835° E (scenic winding mountain ascent route).
 * Includes straight segments, gentle sweepers, an intersection, and two blind hairpin curves
 * so blind-turn & V2V scenarios work completely offline without internet access.
 */
export declare const ROUTE_ORIGIN: {
    latitude: number;
    longitude: number;
    altitudeM: number;
};
export declare function enuToLatLon(eastM: number, northM: number): {
    latitude: number;
    longitude: number;
};
export declare function latLonToEnu(latitude: number, longitude: number): {
    eastM: number;
    northM: number;
};
export declare const OFFLINE_DEMO_ROUTE: RouteWaypoint[];
//# sourceMappingURL=route.d.ts.map