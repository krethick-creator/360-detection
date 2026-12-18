import { describe, expect, it } from 'vitest';
import { parseOverpassToWaypoints } from '../backend/src/roadIntelligence/liveOsmService.js';

describe('Real-Time Mode & Live OSM Overpass Parser', () => {
  it('parses real OpenStreetMap Overpass elements into metric waypoints with Menger curvature and intersections', () => {
    const sampleOverpassJson = {
      elements: [
        { type: 'node' as const, id: 1, lat: 12.9716, lon: 77.5946 },
        { type: 'node' as const, id: 2, lat: 12.9722, lon: 77.5948 },
        { type: 'node' as const, id: 3, lat: 12.9726, lon: 77.5955 },
        {
          type: 'way' as const,
          id: 100,
          nodes: [1, 2, 3],
          tags: { highway: 'primary', maxspeed: '60', name: 'MG Road' },
        },
        {
          type: 'way' as const,
          id: 101,
          nodes: [2, 3],
          tags: { highway: 'secondary', maxspeed: '40' },
        },
      ],
    };

    const waypoints = parseOverpassToWaypoints(sampleOverpassJson, 12.9716, 77.5946);
    expect(waypoints.length).toBe(3);
    expect(waypoints[0].speedLimitKmh).toBe(60);
    expect(waypoints[1].isIntersection).toBe(true);
    expect(waypoints[1].curvatureRadPerM).toBeGreaterThan(0);
  });

  it('returns empty waypoints when Overpass returns no road ways', () => {
    const waypoints = parseOverpassToWaypoints({ elements: [] }, 12.9716, 77.5946);
    expect(waypoints).toHaveLength(0);
  });
});
