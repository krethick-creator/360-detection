import { type GnssPosition, type RoadIntelligenceSnapshot, type RouteWaypoint } from '@roadguard/shared';
export interface RoadIntelligenceInput {
    timestamp: number;
    sequenceId: number;
    gnss: GnssPosition;
    roadInfoAvailable: boolean;
    overrideCurvatureRadPerM?: number;
    dataAgeMs: number;
    route?: RouteWaypoint[];
}
/**
 * Map-matches GNSS/simulation position onto the OpenStreetMap-compatible road corridor
 * and identifies upcoming curvature, intersections, and legal speed limits.
 * Never assumes road geometry alone verifies forward visibility.
 */
export declare function evaluateRoadIntelligence(input: RoadIntelligenceInput): RoadIntelligenceSnapshot;
//# sourceMappingURL=roadIntelligenceService.d.ts.map