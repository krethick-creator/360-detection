import type { SpeedAdvisoryThresholds } from '../types/advisory.js';
import type { CollisionThresholds } from '../types/collision.js';
import type { DirectionSector } from '../types/perception.js';

/**
 * EXPERIMENTAL PROTOTYPE THRESHOLDS
 * -----------------------------------
 * These values are experimental parameters for simulation and prototype evaluation.
 * They are NOT validated automotive or motorcycle functional safety standards (e.g. ISO 26262 / UNECE).
 */
export const DEFAULT_COLLISION_THRESHOLDS: CollisionThresholds = {
  predictionHorizonSec: 4.5,
  trajectoryStepSec: 0.25,
  cpaDangerRadiusM: 2.2,
  cpaCautionRadiusM: 4.0,
  criticalTtcSec: 1.6,
  highTtcSec: 2.8,
  moderateTtcSec: 4.2,
  staleDataThresholdMs: 1500,
  minConfidenceThreshold: 0.35,
  safeFollowingTimeGapSec: 1.8,
  uncertaintyMultiplier: 1.0,
};

/**
 * EXPERIMENTAL PROTOTYPE ISA THRESHOLDS
 * ---------------------------------------
 * Conservative prototype advisory parameters. NOT validated safe speeds or legal standards.
 */
export const DEFAULT_ISA_THRESHOLDS: SpeedAdvisoryThresholds = {
  conservativeLateralAccelMs2: 2.8,
  intersectionSpeedCapKmh: 45,
  intersectionLookaheadM: 95,
  curveLookaheadM: 140,
  moderateTrafficFactor: 0.82,
  heavyTrafficFactor: 0.62,
  congestedTrafficFactor: 0.42,
  maxAcceptableGnssAccuracyM: 15.0,
  staleDataThresholdMs: 1500,
  minConfidenceThreshold: 0.35,
};

export const DIRECTION_SECTORS: DirectionSector[] = [
  'FRONT',
  'FRONT_RIGHT',
  'RIGHT',
  'REAR_RIGHT',
  'REAR',
  'REAR_LEFT',
  'LEFT',
  'FRONT_LEFT',
];

export const SECTOR_LABELS: Record<DirectionSector, string> = {
  FRONT: 'Front',
  FRONT_RIGHT: 'Front-Right',
  RIGHT: 'Right',
  REAR_RIGHT: 'Rear-Right',
  REAR: 'Rear',
  REAR_LEFT: 'Rear-Left',
  LEFT: 'Left',
  FRONT_LEFT: 'Front-Left',
};

/**
 * Bearing convention: 0 deg = straight ahead, 90 = right, 180 = rear, 270 = left.
 */
export function bearingToSector(bearingDeg: number): DirectionSector {
  const norm = ((bearingDeg % 360) + 360) % 360;
  if (norm >= 337.5 || norm < 22.5) return 'FRONT';
  if (norm < 67.5) return 'FRONT_RIGHT';
  if (norm < 112.5) return 'RIGHT';
  if (norm < 157.5) return 'REAR_RIGHT';
  if (norm < 202.5) return 'REAR';
  if (norm < 247.5) return 'REAR_LEFT';
  if (norm < 292.5) return 'LEFT';
  return 'FRONT_LEFT';
}

export function sectorToBearingDeg(sector: DirectionSector): number {
  switch (sector) {
    case 'FRONT':
      return 0;
    case 'FRONT_RIGHT':
      return 45;
    case 'RIGHT':
      return 90;
    case 'REAR_RIGHT':
      return 135;
    case 'REAR':
      return 180;
    case 'REAR_LEFT':
      return 225;
    case 'LEFT':
      return 270;
    case 'FRONT_LEFT':
      return 315;
  }
}
