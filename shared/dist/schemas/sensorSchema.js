import { z } from 'zod';
import { directionSectorSchema } from './simulationSchema.js';
export const detectedObjectTypeSchema = z.enum([
    'MOTORCYCLE',
    'CAR',
    'TRUCK',
    'BUS',
    'AUTO_RICKSHAW',
    'BICYCLE',
    'PEDESTRIAN',
    'STATIONARY_OBSTACLE',
]);
export const riskLevelSchema = z.enum([
    'LOW',
    'MODERATE',
    'HIGH',
    'CRITICAL',
    'UNKNOWN',
]);
export const detectedObjectSchema = z.object({
    id: z.string().min(1),
    trackingId: z.string().min(1),
    type: detectedObjectTypeSchema,
    sector: directionSectorSchema,
    relativePosition: z.object({
        forwardM: z.number().finite(),
        rightM: z.number().finite(),
    }),
    worldLocalPosition: z.object({
        eastM: z.number().finite(),
        northM: z.number().finite(),
    }),
    distanceM: z.number().nonnegative().finite(),
    bearingDeg: z.number().min(0).max(360),
    relativeVelocity: z.object({
        vForwardMs: z.number().finite(),
        vRightMs: z.number().finite(),
        closingSpeedMs: z.number().finite(),
    }),
    absoluteSpeedMs: z.number().nonnegative().finite(),
    headingDeg: z.number().min(0).max(360),
    accelerationMs2: z.number().finite(),
    confidence: z.number().min(0).max(1),
    predictedMovementDirectionDeg: z.number().min(0).max(360).optional(),
    predictedTrajectory: z.array(z.object({
        tSec: z.number(),
        forwardM: z.number(),
        rightM: z.number(),
        eastM: z.number(),
        northM: z.number(),
        uncertaintyRadiusM: z.number().nonnegative().optional(),
    })),
    riskLevel: riskLevelSchema,
    ttcSec: z.number().nullable(),
    cpaDistanceM: z.number().nullable(),
    tcpaSec: z.number().nullable(),
    conflictPoint: z
        .object({
        forwardM: z.number(),
        rightM: z.number(),
    })
        .nullable(),
    source: z.enum(['simulation', 'python_ai', 'v2v', 'fused']),
    timestamp: z.number().positive(),
    dataAgeMs: z.number().nonnegative().optional(),
    isStale: z.boolean().optional(),
});
export const telemetryFrameSchema = z.object({
    timestamp: z.number().positive(),
    sequenceId: z.number().int().nonnegative(),
    source: z.enum(['simulation', 'hardware', 'unavailable']),
    speedKmh: z.number().nonnegative().nullable(),
    speedMs: z.number().nonnegative().nullable(),
    rpm: z.number().nonnegative().nullable(),
    maxRpm: z.number().positive(),
    gear: z.enum(['N', '1', '2', '3', '4', '5', '6']).nullable(),
    fuelPercent: z.number().min(0).max(100).nullable(),
    engineTempC: z.number().nullable(),
    odometerKm: z.number().nonnegative(),
    tripKm: z.number().nonnegative(),
    leanAngleDeg: z.number().nullable(),
    throttlePercent: z.number().min(0).max(100).nullable(),
    accelerationMs2: z.number().nullable(),
    absActive: z.boolean().nullable(),
    tcActive: z.boolean().nullable(),
    dataAgeMs: z.number().nonnegative(),
    isStale: z.boolean(),
});
export const browserGnssPushSchema = z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    altitudeM: z.number().nullable().optional(),
    speedMs: z.number().min(0).max(120).nullable().optional(),
    headingDeg: z.number().min(0).max(360).nullable().optional(),
    horizontalAccuracyM: z.number().min(0).max(5000).nullable().optional(),
});
export const browserImuPushSchema = z.object({
    leanAngleDeg: z.number().min(-70).max(70).nullable().optional(),
    longitudinalAccelMs2: z.number().min(-30).max(30).nullable().optional(),
    lateralAccelMs2: z.number().min(-30).max(30).nullable().optional(),
    yawRateDegPerSec: z.number().min(-360).max(360).nullable().optional(),
});
export const externalDetectionIngestSchema = z.object({
    objects: z.array(detectedObjectSchema),
    source: z.enum(['python_ai', 'v2v', 'fused']).default('python_ai'),
    timestamp: z.number().positive().optional(),
});
export const trajectoryConflictStatusSchema = z.enum([
    'NONE',
    'PARALLEL_MOVEMENT',
    'SAFE_PASSING',
    'SPATIAL_PATH_INTERSECTION',
    'TIME_ALIGNED_CONFLICT',
    'PROXIMITY_CONFLICT',
]);
export const collisionPredictionOutputSchema = z.object({
    predictionId: z.string().min(1),
    timestamp: z.number().positive(),
    sequenceId: z.number().int().nonnegative(),
    motorcycleId: z.string().min(1),
    trackingId: z.string().min(1),
    objectClassification: z.string().min(1),
    threatDirection: directionSectorSchema,
    relativeDistanceM: z.number().nonnegative().finite(),
    relativeVelocity: z.object({
        xForwardMs: z.number().finite(),
        yLeftMs: z.number().finite(),
        speedMs: z.number().nonnegative().finite(),
    }),
    closingSpeedMs: z.number().finite(),
    ttcSec: z.number().nullable(),
    tcpaSec: z.number().nullable(),
    cpaDistanceM: z.number().nonnegative().finite(),
    predictedTrajectory: z.array(z.object({
        tSec: z.number(),
        forwardM: z.number(),
        rightM: z.number(),
        eastM: z.number(),
        northM: z.number(),
        uncertaintyRadiusM: z.number().nonnegative().optional(),
    })),
    trajectoryIntersectionStatus: trajectoryConflictStatusSchema,
    conflictPoint: z.object({ forwardM: z.number(), rightM: z.number() }).nullable(),
    conflictTimeSec: z.number().nullable(),
    riskClassification: riskLevelSchema,
    confidence: z.number().min(0).max(1),
    sensorSource: z.string().min(1),
    dataFreshnessOk: z.boolean(),
    explanation: z.string(),
});
//# sourceMappingURL=sensorSchema.js.map