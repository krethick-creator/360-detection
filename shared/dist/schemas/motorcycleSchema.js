import { z } from 'zod';
export const tyreBrakeConditionSchema = z.enum([
    'Good',
    'Fair',
    'Worn',
    'Needs Replacement',
    'Unknown',
]);
export const overallConditionSchema = z.enum([
    'Excellent',
    'Good',
    'Fair',
    'Needs Attention',
    'Unknown',
]);
export const fuelTypeSchema = z.enum(['Petrol', 'Electric', 'Hybrid', 'Unknown']);
export const featureAvailabilitySchema = z.enum(['Yes', 'No', 'Unknown']);
export const specSourceSchema = z.enum(['catalog_reference', 'user_entered', 'unavailable']);
export const silhouetteKeySchema = z.enum([
    'sport',
    'naked',
    'cruiser',
    'adventure',
    'commuter',
    'scooter',
    'generic',
]);
export const motorcycleProfileInputSchema = z.object({
    riderName: z.string().trim().min(1, 'Rider name is required').max(80),
    manufacturer: z.string().trim().min(1, 'Manufacturer is required').max(60),
    model: z.string().trim().min(1, 'Model is required').max(80),
    variant: z.string().trim().max(80).default('Standard'),
    year: z.number().int().min(1950).max(2030).nullable().default(null),
    colorName: z.string().trim().min(1).max(60).default('Cyber Cyan'),
    accentHex: z
        .string()
        .regex(/^#[0-9A-Fa-f]{6}$/)
        .default('#06B6D4'),
    engineCapacityCc: z.number().min(1).max(3000).nullable().default(null),
    fuelType: fuelTypeSchema.default('Unknown'),
    odometerKm: z.number().min(0).max(999999).default(0),
    frontTyreCondition: tyreBrakeConditionSchema.default('Unknown'),
    rearTyreCondition: tyreBrakeConditionSchema.default('Unknown'),
    brakeCondition: tyreBrakeConditionSchema.default('Unknown'),
    absAvailable: featureAvailabilitySchema.default('Unknown'),
    tractionControlAvailable: featureAvailabilitySchema.default('Unknown'),
    lastServiceDate: z.string().nullable().default(null),
    overallCondition: overallConditionSchema.default('Unknown'),
    customPhotoUrl: z.string().nullable().default(null),
    silhouetteKey: silhouetteKeySchema.default('generic'),
    isCustomModel: z.boolean().default(false),
    specSources: z
        .object({
        engineCapacityCc: specSourceSchema,
        fuelType: specSourceSchema,
        absAvailable: specSourceSchema,
        tractionControlAvailable: specSourceSchema,
    })
        .default({
        engineCapacityCc: 'unavailable',
        fuelType: 'unavailable',
        absAvailable: 'unavailable',
        tractionControlAvailable: 'unavailable',
    }),
    isActive: z.boolean().optional(),
});
//# sourceMappingURL=motorcycleSchema.js.map