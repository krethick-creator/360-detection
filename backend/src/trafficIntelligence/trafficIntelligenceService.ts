import {
  SECTOR_LABELS,
  type DetectedObject,
  type TrafficDensityLevel,
  type TrafficIntelligenceSnapshot,
  type V2VBeacon,
} from '@roadguard/shared';

export interface TrafficIntelligenceInput {
  timestamp: number;
  sequenceId: number;
  cameraAvailable: boolean;
  cameraSource: 'simulation' | 'python_ai' | 'unavailable';
  objects: DetectedObject[];
  v2vPeers: V2VBeacon[];
  dataAgeMs: number;
  staleThresholdMs?: number;
}

/**
 * Estimates traffic density, congestion, nearby vehicle speed, and potential conflicts
 * from camera/simulated perception and optional V2V peers.
 * Never claims real-time external traffic detection when running on simulated data.
 */
export function evaluateTrafficIntelligence(
  input: TrafficIntelligenceInput
): TrafficIntelligenceSnapshot {
  const staleLimit = input.staleThresholdMs ?? 1500;
  const fresh = input.dataAgeMs <= staleLimit;

  if (!input.cameraAvailable || !fresh) {
    return {
      timestamp: input.timestamp,
      sequenceId: input.sequenceId,
      trafficInfoAvailable: false,
      source: 'unavailable',
      isSimulatedData: input.cameraSource === 'simulation',
      densityLevel: 'UNKNOWN',
      densityScore: 0,
      nearbyVehicleCount: 0,
      averageNearbySpeedKmh: null,
      congestionIndex: 0,
      dominantApproachDirection: null,
      conflictDetected: false,
      dataAgeMs: input.dataAgeMs,
      dataFreshnessOk: fresh,
      confidence: 0,
      notes: [
        !input.cameraAvailable
          ? 'Perception feed unavailable — cannot assess traffic density'
          : `Traffic perception stale (${input.dataAgeMs}ms)`,
      ],
    };
  }

  // Filter moving/road traffic objects within 65m
  const nearby = input.objects.filter((o) => o.distanceM <= 65);
  const dynamicVehicles = nearby.filter(
    (o) => o.type !== 'STATIONARY_OBSTACLE' && o.type !== 'PEDESTRIAN'
  );
  const totalCount = dynamicVehicles.length + input.v2vPeers.length;

  let avgSpeedKmh: number | null = null;
  if (dynamicVehicles.length > 0) {
    const sumMs = dynamicVehicles.reduce((acc, o) => acc + o.absoluteSpeedMs, 0);
    avgSpeedKmh = Number(((sumMs / dynamicVehicles.length) * 3.6).toFixed(1));
  }

  // Density score combines vehicle count and slow-speed congestion pressure
  const countFactor = Math.min(1, totalCount / 7);
  const slowFactor =
    avgSpeedKmh !== null && dynamicVehicles.length >= 2
      ? Math.max(0, Math.min(1, (50 - avgSpeedKmh) / 40))
      : 0;
  const densityScore = Number(
    Math.min(1, countFactor * 0.72 + slowFactor * 0.28).toFixed(2)
  );

  let densityLevel: TrafficDensityLevel = 'LIGHT';
  if (totalCount >= 7 || (totalCount >= 5 && avgSpeedKmh !== null && avgSpeedKmh < 20)) {
    densityLevel = 'CONGESTED';
  } else if (totalCount >= 5 || (totalCount >= 4 && avgSpeedKmh !== null && avgSpeedKmh < 32)) {
    densityLevel = 'HEAVY';
  } else if (totalCount >= 3 || (totalCount >= 2 && avgSpeedKmh !== null && avgSpeedKmh < 40)) {
    densityLevel = 'MODERATE';
  }

  const conflictDetected = nearby.some(
    (o) => o.riskLevel === 'MODERATE' || o.riskLevel === 'HIGH' || o.riskLevel === 'CRITICAL'
  );

  // Determine dominant approach sector among closing objects
  let dominantApproachDirection: string | null = null;
  const closingObjs = nearby
    .filter((o) => o.relativeVelocity.closingSpeedMs > 0.5)
    .sort((a, b) => a.distanceM - b.distanceM);
  if (closingObjs.length > 0) {
    dominantApproachDirection = SECTOR_LABELS[closingObjs[0].sector];
  }

  const confidence =
    nearby.length > 0
      ? Number(
          (
            nearby.reduce((sum, o) => sum + o.confidence, 0) / nearby.length
          ).toFixed(2)
        )
      : 0.92;

  const isSim = input.cameraSource === 'simulation';
  const notes: string[] = [
    isSim
      ? 'Estimated from simulated 360° perception (not live external traffic API)'
      : 'Estimated from Python AI camera perception',
  ];
  if (conflictDetected) {
    notes.push('Active closing or proximity conflict in nearby traffic');
  }

  return {
    timestamp: input.timestamp,
    sequenceId: input.sequenceId,
    trafficInfoAvailable: true,
    source: isSim ? 'simulation_perception' : 'camera_fusion',
    isSimulatedData: isSim,
    densityLevel,
    densityScore,
    nearbyVehicleCount: totalCount,
    averageNearbySpeedKmh: avgSpeedKmh,
    congestionIndex: Number((densityScore * 0.85).toFixed(2)),
    dominantApproachDirection,
    conflictDetected,
    dataAgeMs: input.dataAgeMs,
    dataFreshnessOk: true,
    confidence,
    notes,
  };
}
