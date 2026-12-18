import { z } from 'zod';
export declare const detectedObjectTypeSchema: z.ZodEnum<["MOTORCYCLE", "CAR", "TRUCK", "BUS", "AUTO_RICKSHAW", "BICYCLE", "PEDESTRIAN", "STATIONARY_OBSTACLE"]>;
export declare const riskLevelSchema: z.ZodEnum<["LOW", "MODERATE", "HIGH", "CRITICAL", "UNKNOWN"]>;
export declare const detectedObjectSchema: z.ZodObject<{
    id: z.ZodString;
    trackingId: z.ZodString;
    type: z.ZodEnum<["MOTORCYCLE", "CAR", "TRUCK", "BUS", "AUTO_RICKSHAW", "BICYCLE", "PEDESTRIAN", "STATIONARY_OBSTACLE"]>;
    sector: z.ZodEnum<["FRONT", "FRONT_RIGHT", "RIGHT", "REAR_RIGHT", "REAR", "REAR_LEFT", "LEFT", "FRONT_LEFT"]>;
    relativePosition: z.ZodObject<{
        forwardM: z.ZodNumber;
        rightM: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        forwardM: number;
        rightM: number;
    }, {
        forwardM: number;
        rightM: number;
    }>;
    worldLocalPosition: z.ZodObject<{
        eastM: z.ZodNumber;
        northM: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        eastM: number;
        northM: number;
    }, {
        eastM: number;
        northM: number;
    }>;
    distanceM: z.ZodNumber;
    bearingDeg: z.ZodNumber;
    relativeVelocity: z.ZodObject<{
        vForwardMs: z.ZodNumber;
        vRightMs: z.ZodNumber;
        closingSpeedMs: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        vForwardMs: number;
        vRightMs: number;
        closingSpeedMs: number;
    }, {
        vForwardMs: number;
        vRightMs: number;
        closingSpeedMs: number;
    }>;
    absoluteSpeedMs: z.ZodNumber;
    headingDeg: z.ZodNumber;
    accelerationMs2: z.ZodNumber;
    confidence: z.ZodNumber;
    predictedMovementDirectionDeg: z.ZodOptional<z.ZodNumber>;
    predictedTrajectory: z.ZodArray<z.ZodObject<{
        tSec: z.ZodNumber;
        forwardM: z.ZodNumber;
        rightM: z.ZodNumber;
        eastM: z.ZodNumber;
        northM: z.ZodNumber;
        uncertaintyRadiusM: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        forwardM: number;
        rightM: number;
        eastM: number;
        northM: number;
        tSec: number;
        uncertaintyRadiusM?: number | undefined;
    }, {
        forwardM: number;
        rightM: number;
        eastM: number;
        northM: number;
        tSec: number;
        uncertaintyRadiusM?: number | undefined;
    }>, "many">;
    riskLevel: z.ZodEnum<["LOW", "MODERATE", "HIGH", "CRITICAL", "UNKNOWN"]>;
    ttcSec: z.ZodNullable<z.ZodNumber>;
    cpaDistanceM: z.ZodNullable<z.ZodNumber>;
    tcpaSec: z.ZodNullable<z.ZodNumber>;
    conflictPoint: z.ZodNullable<z.ZodObject<{
        forwardM: z.ZodNumber;
        rightM: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        forwardM: number;
        rightM: number;
    }, {
        forwardM: number;
        rightM: number;
    }>>;
    source: z.ZodEnum<["simulation", "python_ai", "v2v", "fused"]>;
    timestamp: z.ZodNumber;
    dataAgeMs: z.ZodOptional<z.ZodNumber>;
    isStale: z.ZodOptional<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    type: "MOTORCYCLE" | "CAR" | "TRUCK" | "BUS" | "AUTO_RICKSHAW" | "BICYCLE" | "PEDESTRIAN" | "STATIONARY_OBSTACLE";
    accelerationMs2: number;
    headingDeg: number;
    timestamp: number;
    source: "simulation" | "python_ai" | "v2v" | "fused";
    id: string;
    trackingId: string;
    sector: "FRONT" | "FRONT_LEFT" | "LEFT" | "REAR_LEFT" | "REAR" | "REAR_RIGHT" | "RIGHT" | "FRONT_RIGHT";
    relativePosition: {
        forwardM: number;
        rightM: number;
    };
    worldLocalPosition: {
        eastM: number;
        northM: number;
    };
    distanceM: number;
    bearingDeg: number;
    relativeVelocity: {
        vForwardMs: number;
        vRightMs: number;
        closingSpeedMs: number;
    };
    absoluteSpeedMs: number;
    confidence: number;
    predictedTrajectory: {
        forwardM: number;
        rightM: number;
        eastM: number;
        northM: number;
        tSec: number;
        uncertaintyRadiusM?: number | undefined;
    }[];
    riskLevel: "LOW" | "MODERATE" | "HIGH" | "CRITICAL" | "UNKNOWN";
    ttcSec: number | null;
    cpaDistanceM: number | null;
    tcpaSec: number | null;
    conflictPoint: {
        forwardM: number;
        rightM: number;
    } | null;
    predictedMovementDirectionDeg?: number | undefined;
    dataAgeMs?: number | undefined;
    isStale?: boolean | undefined;
}, {
    type: "MOTORCYCLE" | "CAR" | "TRUCK" | "BUS" | "AUTO_RICKSHAW" | "BICYCLE" | "PEDESTRIAN" | "STATIONARY_OBSTACLE";
    accelerationMs2: number;
    headingDeg: number;
    timestamp: number;
    source: "simulation" | "python_ai" | "v2v" | "fused";
    id: string;
    trackingId: string;
    sector: "FRONT" | "FRONT_LEFT" | "LEFT" | "REAR_LEFT" | "REAR" | "REAR_RIGHT" | "RIGHT" | "FRONT_RIGHT";
    relativePosition: {
        forwardM: number;
        rightM: number;
    };
    worldLocalPosition: {
        eastM: number;
        northM: number;
    };
    distanceM: number;
    bearingDeg: number;
    relativeVelocity: {
        vForwardMs: number;
        vRightMs: number;
        closingSpeedMs: number;
    };
    absoluteSpeedMs: number;
    confidence: number;
    predictedTrajectory: {
        forwardM: number;
        rightM: number;
        eastM: number;
        northM: number;
        tSec: number;
        uncertaintyRadiusM?: number | undefined;
    }[];
    riskLevel: "LOW" | "MODERATE" | "HIGH" | "CRITICAL" | "UNKNOWN";
    ttcSec: number | null;
    cpaDistanceM: number | null;
    tcpaSec: number | null;
    conflictPoint: {
        forwardM: number;
        rightM: number;
    } | null;
    predictedMovementDirectionDeg?: number | undefined;
    dataAgeMs?: number | undefined;
    isStale?: boolean | undefined;
}>;
export declare const telemetryFrameSchema: z.ZodObject<{
    timestamp: z.ZodNumber;
    sequenceId: z.ZodNumber;
    source: z.ZodEnum<["simulation", "hardware", "unavailable"]>;
    speedKmh: z.ZodNullable<z.ZodNumber>;
    speedMs: z.ZodNullable<z.ZodNumber>;
    rpm: z.ZodNullable<z.ZodNumber>;
    maxRpm: z.ZodNumber;
    gear: z.ZodNullable<z.ZodEnum<["N", "1", "2", "3", "4", "5", "6"]>>;
    fuelPercent: z.ZodNullable<z.ZodNumber>;
    engineTempC: z.ZodNullable<z.ZodNumber>;
    odometerKm: z.ZodNumber;
    tripKm: z.ZodNumber;
    leanAngleDeg: z.ZodNullable<z.ZodNumber>;
    throttlePercent: z.ZodNullable<z.ZodNumber>;
    accelerationMs2: z.ZodNullable<z.ZodNumber>;
    absActive: z.ZodNullable<z.ZodBoolean>;
    tcActive: z.ZodNullable<z.ZodBoolean>;
    dataAgeMs: z.ZodNumber;
    isStale: z.ZodBoolean;
}, "strip", z.ZodTypeAny, {
    odometerKm: number;
    accelerationMs2: number | null;
    speedMs: number | null;
    timestamp: number;
    sequenceId: number;
    source: "unavailable" | "simulation" | "hardware";
    dataAgeMs: number;
    isStale: boolean;
    speedKmh: number | null;
    rpm: number | null;
    maxRpm: number;
    gear: "N" | "1" | "2" | "3" | "4" | "5" | "6" | null;
    fuelPercent: number | null;
    engineTempC: number | null;
    tripKm: number;
    leanAngleDeg: number | null;
    throttlePercent: number | null;
    absActive: boolean | null;
    tcActive: boolean | null;
}, {
    odometerKm: number;
    accelerationMs2: number | null;
    speedMs: number | null;
    timestamp: number;
    sequenceId: number;
    source: "unavailable" | "simulation" | "hardware";
    dataAgeMs: number;
    isStale: boolean;
    speedKmh: number | null;
    rpm: number | null;
    maxRpm: number;
    gear: "N" | "1" | "2" | "3" | "4" | "5" | "6" | null;
    fuelPercent: number | null;
    engineTempC: number | null;
    tripKm: number;
    leanAngleDeg: number | null;
    throttlePercent: number | null;
    absActive: boolean | null;
    tcActive: boolean | null;
}>;
export declare const browserGnssPushSchema: z.ZodObject<{
    latitude: z.ZodNumber;
    longitude: z.ZodNumber;
    altitudeM: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    speedMs: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    headingDeg: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    horizontalAccuracyM: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
}, "strip", z.ZodTypeAny, {
    latitude: number;
    longitude: number;
    speedMs?: number | null | undefined;
    headingDeg?: number | null | undefined;
    altitudeM?: number | null | undefined;
    horizontalAccuracyM?: number | null | undefined;
}, {
    latitude: number;
    longitude: number;
    speedMs?: number | null | undefined;
    headingDeg?: number | null | undefined;
    altitudeM?: number | null | undefined;
    horizontalAccuracyM?: number | null | undefined;
}>;
export declare const browserImuPushSchema: z.ZodObject<{
    leanAngleDeg: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    longitudinalAccelMs2: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    lateralAccelMs2: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    yawRateDegPerSec: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
}, "strip", z.ZodTypeAny, {
    leanAngleDeg?: number | null | undefined;
    longitudinalAccelMs2?: number | null | undefined;
    lateralAccelMs2?: number | null | undefined;
    yawRateDegPerSec?: number | null | undefined;
}, {
    leanAngleDeg?: number | null | undefined;
    longitudinalAccelMs2?: number | null | undefined;
    lateralAccelMs2?: number | null | undefined;
    yawRateDegPerSec?: number | null | undefined;
}>;
export declare const externalDetectionIngestSchema: z.ZodObject<{
    objects: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        trackingId: z.ZodString;
        type: z.ZodEnum<["MOTORCYCLE", "CAR", "TRUCK", "BUS", "AUTO_RICKSHAW", "BICYCLE", "PEDESTRIAN", "STATIONARY_OBSTACLE"]>;
        sector: z.ZodEnum<["FRONT", "FRONT_RIGHT", "RIGHT", "REAR_RIGHT", "REAR", "REAR_LEFT", "LEFT", "FRONT_LEFT"]>;
        relativePosition: z.ZodObject<{
            forwardM: z.ZodNumber;
            rightM: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            forwardM: number;
            rightM: number;
        }, {
            forwardM: number;
            rightM: number;
        }>;
        worldLocalPosition: z.ZodObject<{
            eastM: z.ZodNumber;
            northM: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            eastM: number;
            northM: number;
        }, {
            eastM: number;
            northM: number;
        }>;
        distanceM: z.ZodNumber;
        bearingDeg: z.ZodNumber;
        relativeVelocity: z.ZodObject<{
            vForwardMs: z.ZodNumber;
            vRightMs: z.ZodNumber;
            closingSpeedMs: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            vForwardMs: number;
            vRightMs: number;
            closingSpeedMs: number;
        }, {
            vForwardMs: number;
            vRightMs: number;
            closingSpeedMs: number;
        }>;
        absoluteSpeedMs: z.ZodNumber;
        headingDeg: z.ZodNumber;
        accelerationMs2: z.ZodNumber;
        confidence: z.ZodNumber;
        predictedMovementDirectionDeg: z.ZodOptional<z.ZodNumber>;
        predictedTrajectory: z.ZodArray<z.ZodObject<{
            tSec: z.ZodNumber;
            forwardM: z.ZodNumber;
            rightM: z.ZodNumber;
            eastM: z.ZodNumber;
            northM: z.ZodNumber;
            uncertaintyRadiusM: z.ZodOptional<z.ZodNumber>;
        }, "strip", z.ZodTypeAny, {
            forwardM: number;
            rightM: number;
            eastM: number;
            northM: number;
            tSec: number;
            uncertaintyRadiusM?: number | undefined;
        }, {
            forwardM: number;
            rightM: number;
            eastM: number;
            northM: number;
            tSec: number;
            uncertaintyRadiusM?: number | undefined;
        }>, "many">;
        riskLevel: z.ZodEnum<["LOW", "MODERATE", "HIGH", "CRITICAL", "UNKNOWN"]>;
        ttcSec: z.ZodNullable<z.ZodNumber>;
        cpaDistanceM: z.ZodNullable<z.ZodNumber>;
        tcpaSec: z.ZodNullable<z.ZodNumber>;
        conflictPoint: z.ZodNullable<z.ZodObject<{
            forwardM: z.ZodNumber;
            rightM: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            forwardM: number;
            rightM: number;
        }, {
            forwardM: number;
            rightM: number;
        }>>;
        source: z.ZodEnum<["simulation", "python_ai", "v2v", "fused"]>;
        timestamp: z.ZodNumber;
        dataAgeMs: z.ZodOptional<z.ZodNumber>;
        isStale: z.ZodOptional<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        type: "MOTORCYCLE" | "CAR" | "TRUCK" | "BUS" | "AUTO_RICKSHAW" | "BICYCLE" | "PEDESTRIAN" | "STATIONARY_OBSTACLE";
        accelerationMs2: number;
        headingDeg: number;
        timestamp: number;
        source: "simulation" | "python_ai" | "v2v" | "fused";
        id: string;
        trackingId: string;
        sector: "FRONT" | "FRONT_LEFT" | "LEFT" | "REAR_LEFT" | "REAR" | "REAR_RIGHT" | "RIGHT" | "FRONT_RIGHT";
        relativePosition: {
            forwardM: number;
            rightM: number;
        };
        worldLocalPosition: {
            eastM: number;
            northM: number;
        };
        distanceM: number;
        bearingDeg: number;
        relativeVelocity: {
            vForwardMs: number;
            vRightMs: number;
            closingSpeedMs: number;
        };
        absoluteSpeedMs: number;
        confidence: number;
        predictedTrajectory: {
            forwardM: number;
            rightM: number;
            eastM: number;
            northM: number;
            tSec: number;
            uncertaintyRadiusM?: number | undefined;
        }[];
        riskLevel: "LOW" | "MODERATE" | "HIGH" | "CRITICAL" | "UNKNOWN";
        ttcSec: number | null;
        cpaDistanceM: number | null;
        tcpaSec: number | null;
        conflictPoint: {
            forwardM: number;
            rightM: number;
        } | null;
        predictedMovementDirectionDeg?: number | undefined;
        dataAgeMs?: number | undefined;
        isStale?: boolean | undefined;
    }, {
        type: "MOTORCYCLE" | "CAR" | "TRUCK" | "BUS" | "AUTO_RICKSHAW" | "BICYCLE" | "PEDESTRIAN" | "STATIONARY_OBSTACLE";
        accelerationMs2: number;
        headingDeg: number;
        timestamp: number;
        source: "simulation" | "python_ai" | "v2v" | "fused";
        id: string;
        trackingId: string;
        sector: "FRONT" | "FRONT_LEFT" | "LEFT" | "REAR_LEFT" | "REAR" | "REAR_RIGHT" | "RIGHT" | "FRONT_RIGHT";
        relativePosition: {
            forwardM: number;
            rightM: number;
        };
        worldLocalPosition: {
            eastM: number;
            northM: number;
        };
        distanceM: number;
        bearingDeg: number;
        relativeVelocity: {
            vForwardMs: number;
            vRightMs: number;
            closingSpeedMs: number;
        };
        absoluteSpeedMs: number;
        confidence: number;
        predictedTrajectory: {
            forwardM: number;
            rightM: number;
            eastM: number;
            northM: number;
            tSec: number;
            uncertaintyRadiusM?: number | undefined;
        }[];
        riskLevel: "LOW" | "MODERATE" | "HIGH" | "CRITICAL" | "UNKNOWN";
        ttcSec: number | null;
        cpaDistanceM: number | null;
        tcpaSec: number | null;
        conflictPoint: {
            forwardM: number;
            rightM: number;
        } | null;
        predictedMovementDirectionDeg?: number | undefined;
        dataAgeMs?: number | undefined;
        isStale?: boolean | undefined;
    }>, "many">;
    source: z.ZodDefault<z.ZodEnum<["python_ai", "v2v", "fused"]>>;
    timestamp: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    source: "python_ai" | "v2v" | "fused";
    objects: {
        type: "MOTORCYCLE" | "CAR" | "TRUCK" | "BUS" | "AUTO_RICKSHAW" | "BICYCLE" | "PEDESTRIAN" | "STATIONARY_OBSTACLE";
        accelerationMs2: number;
        headingDeg: number;
        timestamp: number;
        source: "simulation" | "python_ai" | "v2v" | "fused";
        id: string;
        trackingId: string;
        sector: "FRONT" | "FRONT_LEFT" | "LEFT" | "REAR_LEFT" | "REAR" | "REAR_RIGHT" | "RIGHT" | "FRONT_RIGHT";
        relativePosition: {
            forwardM: number;
            rightM: number;
        };
        worldLocalPosition: {
            eastM: number;
            northM: number;
        };
        distanceM: number;
        bearingDeg: number;
        relativeVelocity: {
            vForwardMs: number;
            vRightMs: number;
            closingSpeedMs: number;
        };
        absoluteSpeedMs: number;
        confidence: number;
        predictedTrajectory: {
            forwardM: number;
            rightM: number;
            eastM: number;
            northM: number;
            tSec: number;
            uncertaintyRadiusM?: number | undefined;
        }[];
        riskLevel: "LOW" | "MODERATE" | "HIGH" | "CRITICAL" | "UNKNOWN";
        ttcSec: number | null;
        cpaDistanceM: number | null;
        tcpaSec: number | null;
        conflictPoint: {
            forwardM: number;
            rightM: number;
        } | null;
        predictedMovementDirectionDeg?: number | undefined;
        dataAgeMs?: number | undefined;
        isStale?: boolean | undefined;
    }[];
    timestamp?: number | undefined;
}, {
    objects: {
        type: "MOTORCYCLE" | "CAR" | "TRUCK" | "BUS" | "AUTO_RICKSHAW" | "BICYCLE" | "PEDESTRIAN" | "STATIONARY_OBSTACLE";
        accelerationMs2: number;
        headingDeg: number;
        timestamp: number;
        source: "simulation" | "python_ai" | "v2v" | "fused";
        id: string;
        trackingId: string;
        sector: "FRONT" | "FRONT_LEFT" | "LEFT" | "REAR_LEFT" | "REAR" | "REAR_RIGHT" | "RIGHT" | "FRONT_RIGHT";
        relativePosition: {
            forwardM: number;
            rightM: number;
        };
        worldLocalPosition: {
            eastM: number;
            northM: number;
        };
        distanceM: number;
        bearingDeg: number;
        relativeVelocity: {
            vForwardMs: number;
            vRightMs: number;
            closingSpeedMs: number;
        };
        absoluteSpeedMs: number;
        confidence: number;
        predictedTrajectory: {
            forwardM: number;
            rightM: number;
            eastM: number;
            northM: number;
            tSec: number;
            uncertaintyRadiusM?: number | undefined;
        }[];
        riskLevel: "LOW" | "MODERATE" | "HIGH" | "CRITICAL" | "UNKNOWN";
        ttcSec: number | null;
        cpaDistanceM: number | null;
        tcpaSec: number | null;
        conflictPoint: {
            forwardM: number;
            rightM: number;
        } | null;
        predictedMovementDirectionDeg?: number | undefined;
        dataAgeMs?: number | undefined;
        isStale?: boolean | undefined;
    }[];
    timestamp?: number | undefined;
    source?: "python_ai" | "v2v" | "fused" | undefined;
}>;
export declare const trajectoryConflictStatusSchema: z.ZodEnum<["NONE", "PARALLEL_MOVEMENT", "SAFE_PASSING", "SPATIAL_PATH_INTERSECTION", "TIME_ALIGNED_CONFLICT", "PROXIMITY_CONFLICT"]>;
export declare const collisionPredictionOutputSchema: z.ZodObject<{
    predictionId: z.ZodString;
    timestamp: z.ZodNumber;
    sequenceId: z.ZodNumber;
    motorcycleId: z.ZodString;
    trackingId: z.ZodString;
    objectClassification: z.ZodString;
    threatDirection: z.ZodEnum<["FRONT", "FRONT_RIGHT", "RIGHT", "REAR_RIGHT", "REAR", "REAR_LEFT", "LEFT", "FRONT_LEFT"]>;
    relativeDistanceM: z.ZodNumber;
    relativeVelocity: z.ZodObject<{
        xForwardMs: z.ZodNumber;
        yLeftMs: z.ZodNumber;
        speedMs: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        speedMs: number;
        xForwardMs: number;
        yLeftMs: number;
    }, {
        speedMs: number;
        xForwardMs: number;
        yLeftMs: number;
    }>;
    closingSpeedMs: z.ZodNumber;
    ttcSec: z.ZodNullable<z.ZodNumber>;
    tcpaSec: z.ZodNullable<z.ZodNumber>;
    cpaDistanceM: z.ZodNumber;
    predictedTrajectory: z.ZodArray<z.ZodObject<{
        tSec: z.ZodNumber;
        forwardM: z.ZodNumber;
        rightM: z.ZodNumber;
        eastM: z.ZodNumber;
        northM: z.ZodNumber;
        uncertaintyRadiusM: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        forwardM: number;
        rightM: number;
        eastM: number;
        northM: number;
        tSec: number;
        uncertaintyRadiusM?: number | undefined;
    }, {
        forwardM: number;
        rightM: number;
        eastM: number;
        northM: number;
        tSec: number;
        uncertaintyRadiusM?: number | undefined;
    }>, "many">;
    trajectoryIntersectionStatus: z.ZodEnum<["NONE", "PARALLEL_MOVEMENT", "SAFE_PASSING", "SPATIAL_PATH_INTERSECTION", "TIME_ALIGNED_CONFLICT", "PROXIMITY_CONFLICT"]>;
    conflictPoint: z.ZodNullable<z.ZodObject<{
        forwardM: z.ZodNumber;
        rightM: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        forwardM: number;
        rightM: number;
    }, {
        forwardM: number;
        rightM: number;
    }>>;
    conflictTimeSec: z.ZodNullable<z.ZodNumber>;
    riskClassification: z.ZodEnum<["LOW", "MODERATE", "HIGH", "CRITICAL", "UNKNOWN"]>;
    confidence: z.ZodNumber;
    sensorSource: z.ZodString;
    dataFreshnessOk: z.ZodBoolean;
    explanation: z.ZodString;
}, "strip", z.ZodTypeAny, {
    timestamp: number;
    sequenceId: number;
    trackingId: string;
    relativeVelocity: {
        speedMs: number;
        xForwardMs: number;
        yLeftMs: number;
    };
    closingSpeedMs: number;
    confidence: number;
    predictedTrajectory: {
        forwardM: number;
        rightM: number;
        eastM: number;
        northM: number;
        tSec: number;
        uncertaintyRadiusM?: number | undefined;
    }[];
    ttcSec: number | null;
    cpaDistanceM: number;
    tcpaSec: number | null;
    conflictPoint: {
        forwardM: number;
        rightM: number;
    } | null;
    predictionId: string;
    motorcycleId: string;
    objectClassification: string;
    threatDirection: "FRONT" | "FRONT_LEFT" | "LEFT" | "REAR_LEFT" | "REAR" | "REAR_RIGHT" | "RIGHT" | "FRONT_RIGHT";
    relativeDistanceM: number;
    trajectoryIntersectionStatus: "NONE" | "PARALLEL_MOVEMENT" | "SAFE_PASSING" | "SPATIAL_PATH_INTERSECTION" | "TIME_ALIGNED_CONFLICT" | "PROXIMITY_CONFLICT";
    conflictTimeSec: number | null;
    riskClassification: "LOW" | "MODERATE" | "HIGH" | "CRITICAL" | "UNKNOWN";
    sensorSource: string;
    dataFreshnessOk: boolean;
    explanation: string;
}, {
    timestamp: number;
    sequenceId: number;
    trackingId: string;
    relativeVelocity: {
        speedMs: number;
        xForwardMs: number;
        yLeftMs: number;
    };
    closingSpeedMs: number;
    confidence: number;
    predictedTrajectory: {
        forwardM: number;
        rightM: number;
        eastM: number;
        northM: number;
        tSec: number;
        uncertaintyRadiusM?: number | undefined;
    }[];
    ttcSec: number | null;
    cpaDistanceM: number;
    tcpaSec: number | null;
    conflictPoint: {
        forwardM: number;
        rightM: number;
    } | null;
    predictionId: string;
    motorcycleId: string;
    objectClassification: string;
    threatDirection: "FRONT" | "FRONT_LEFT" | "LEFT" | "REAR_LEFT" | "REAR" | "REAR_RIGHT" | "RIGHT" | "FRONT_RIGHT";
    relativeDistanceM: number;
    trajectoryIntersectionStatus: "NONE" | "PARALLEL_MOVEMENT" | "SAFE_PASSING" | "SPATIAL_PATH_INTERSECTION" | "TIME_ALIGNED_CONFLICT" | "PROXIMITY_CONFLICT";
    conflictTimeSec: number | null;
    riskClassification: "LOW" | "MODERATE" | "HIGH" | "CRITICAL" | "UNKNOWN";
    sensorSource: string;
    dataFreshnessOk: boolean;
    explanation: string;
}>;
//# sourceMappingURL=sensorSchema.d.ts.map