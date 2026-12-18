import type { SpeedAdvisoryThresholds } from '../types/advisory.js';
import type { CollisionThresholds } from '../types/collision.js';
import type { DirectionSector } from '../types/perception.js';
/**
 * EXPERIMENTAL PROTOTYPE THRESHOLDS
 * -----------------------------------
 * These values are experimental parameters for simulation and prototype evaluation.
 * They are NOT validated automotive or motorcycle functional safety standards (e.g. ISO 26262 / UNECE).
 */
export declare const DEFAULT_COLLISION_THRESHOLDS: CollisionThresholds;
/**
 * EXPERIMENTAL PROTOTYPE ISA THRESHOLDS
 * ---------------------------------------
 * Conservative prototype advisory parameters. NOT validated safe speeds or legal standards.
 */
export declare const DEFAULT_ISA_THRESHOLDS: SpeedAdvisoryThresholds;
export declare const DIRECTION_SECTORS: DirectionSector[];
export declare const SECTOR_LABELS: Record<DirectionSector, string>;
/**
 * Bearing convention: 0 deg = straight ahead, 90 = right, 180 = rear, 270 = left.
 */
export declare function bearingToSector(bearingDeg: number): DirectionSector;
export declare function sectorToBearingDeg(sector: DirectionSector): number;
//# sourceMappingURL=thresholds.d.ts.map