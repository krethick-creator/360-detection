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
/**
 * Converts a live OpenStreetMap Overpass API response into ROADGUARD 360 RouteWaypoints
 * centered around (originLat, originLon).
 */
export declare function parseOverpassToWaypoints(data: OverpassResponse, originLat: number, originLon: number): RouteWaypoint[];
/**
 * Non-blocking real-time OpenStreetMap Overpass query cache.
 * Never fabricates road geometry when offline or when no live GPS coordinates exist.
 */
export declare class LiveOsmRoadService {
    private cachedWaypoints;
    private lastOrigin;
    private lastFetchAt;
    private inFlight;
    private lastError;
    getCachedRoute(): {
        waypoints: RouteWaypoint[];
        origin: {
            lat: number;
            lon: number;
        } | null;
        lastError: string | null;
    };
    triggerRefreshIfNeeded(lat: number, lon: number): void;
}
export {};
//# sourceMappingURL=liveOsmService.d.ts.map