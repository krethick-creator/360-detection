import { type MotorcycleProfileInput } from '@roadguard/shared';
export declare function validateMotorcycleCreate(payload: unknown): {
    success: false;
    error: import("zod").typeToFlattenedError<{
        riderName: string;
        manufacturer: string;
        model: string;
        variant?: string | undefined;
        year?: number | null | undefined;
        colorName?: string | undefined;
        accentHex?: string | undefined;
        engineCapacityCc?: number | null | undefined;
        fuelType?: "Unknown" | "Petrol" | "Electric" | "Hybrid" | undefined;
        odometerKm?: number | undefined;
        frontTyreCondition?: "Good" | "Fair" | "Worn" | "Needs Replacement" | "Unknown" | undefined;
        rearTyreCondition?: "Good" | "Fair" | "Worn" | "Needs Replacement" | "Unknown" | undefined;
        brakeCondition?: "Good" | "Fair" | "Worn" | "Needs Replacement" | "Unknown" | undefined;
        absAvailable?: "Unknown" | "Yes" | "No" | undefined;
        tractionControlAvailable?: "Unknown" | "Yes" | "No" | undefined;
        lastServiceDate?: string | null | undefined;
        overallCondition?: "Good" | "Fair" | "Unknown" | "Excellent" | "Needs Attention" | undefined;
        customPhotoUrl?: string | null | undefined;
        silhouetteKey?: "sport" | "naked" | "cruiser" | "adventure" | "commuter" | "scooter" | "generic" | undefined;
        isCustomModel?: boolean | undefined;
        specSources?: {
            engineCapacityCc: "catalog_reference" | "user_entered" | "unavailable";
            fuelType: "catalog_reference" | "user_entered" | "unavailable";
            absAvailable: "catalog_reference" | "user_entered" | "unavailable";
            tractionControlAvailable: "catalog_reference" | "user_entered" | "unavailable";
        } | undefined;
        isActive?: boolean | undefined;
    }, string>;
    data?: undefined;
} | {
    success: true;
    data: {
        riderName: string;
        manufacturer: string;
        model: string;
        variant: string;
        year: number | null;
        colorName: string;
        accentHex: string;
        engineCapacityCc: number | null;
        fuelType: "Unknown" | "Petrol" | "Electric" | "Hybrid";
        odometerKm: number;
        frontTyreCondition: "Good" | "Fair" | "Worn" | "Needs Replacement" | "Unknown";
        rearTyreCondition: "Good" | "Fair" | "Worn" | "Needs Replacement" | "Unknown";
        brakeCondition: "Good" | "Fair" | "Worn" | "Needs Replacement" | "Unknown";
        absAvailable: "Unknown" | "Yes" | "No";
        tractionControlAvailable: "Unknown" | "Yes" | "No";
        lastServiceDate: string | null;
        overallCondition: "Good" | "Fair" | "Unknown" | "Excellent" | "Needs Attention";
        customPhotoUrl: string | null;
        silhouetteKey: "sport" | "naked" | "cruiser" | "adventure" | "commuter" | "scooter" | "generic";
        isCustomModel: boolean;
        specSources: {
            engineCapacityCc: "catalog_reference" | "user_entered" | "unavailable";
            fuelType: "catalog_reference" | "user_entered" | "unavailable";
            absAvailable: "catalog_reference" | "user_entered" | "unavailable";
            tractionControlAvailable: "catalog_reference" | "user_entered" | "unavailable";
        };
        isActive?: boolean | undefined;
    };
    error?: undefined;
};
export declare function validateMotorcycleUpdate(payload: unknown): {
    success: false;
    error: import("zod").typeToFlattenedError<{
        manufacturer?: string | undefined;
        model?: string | undefined;
        variant?: string | undefined;
        year?: number | null | undefined;
        fuelType?: "Petrol" | "Electric" | "Hybrid" | "Unknown" | undefined;
        frontTyreCondition?: "Unknown" | "Good" | "Fair" | "Worn" | "Needs Replacement" | undefined;
        rearTyreCondition?: "Unknown" | "Good" | "Fair" | "Worn" | "Needs Replacement" | undefined;
        brakeCondition?: "Unknown" | "Good" | "Fair" | "Worn" | "Needs Replacement" | undefined;
        absAvailable?: "Unknown" | "Yes" | "No" | undefined;
        tractionControlAvailable?: "Unknown" | "Yes" | "No" | undefined;
        overallCondition?: "Unknown" | "Good" | "Fair" | "Excellent" | "Needs Attention" | undefined;
        silhouetteKey?: "sport" | "naked" | "cruiser" | "adventure" | "commuter" | "scooter" | "generic" | undefined;
        riderName?: string | undefined;
        colorName?: string | undefined;
        accentHex?: string | undefined;
        engineCapacityCc?: number | null | undefined;
        odometerKm?: number | undefined;
        lastServiceDate?: string | null | undefined;
        customPhotoUrl?: string | null | undefined;
        isCustomModel?: boolean | undefined;
        specSources?: {
            engineCapacityCc: "catalog_reference" | "user_entered" | "unavailable";
            fuelType: "catalog_reference" | "user_entered" | "unavailable";
            absAvailable: "catalog_reference" | "user_entered" | "unavailable";
            tractionControlAvailable: "catalog_reference" | "user_entered" | "unavailable";
        } | undefined;
        isActive?: boolean | undefined;
    }, string>;
    data?: undefined;
} | {
    success: true;
    data: {
        manufacturer?: string | undefined;
        model?: string | undefined;
        variant?: string | undefined;
        year?: number | null | undefined;
        fuelType?: "Petrol" | "Electric" | "Hybrid" | "Unknown" | undefined;
        frontTyreCondition?: "Unknown" | "Good" | "Fair" | "Worn" | "Needs Replacement" | undefined;
        rearTyreCondition?: "Unknown" | "Good" | "Fair" | "Worn" | "Needs Replacement" | undefined;
        brakeCondition?: "Unknown" | "Good" | "Fair" | "Worn" | "Needs Replacement" | undefined;
        absAvailable?: "Unknown" | "Yes" | "No" | undefined;
        tractionControlAvailable?: "Unknown" | "Yes" | "No" | undefined;
        overallCondition?: "Unknown" | "Good" | "Fair" | "Excellent" | "Needs Attention" | undefined;
        silhouetteKey?: "sport" | "naked" | "cruiser" | "adventure" | "commuter" | "scooter" | "generic" | undefined;
        riderName?: string | undefined;
        colorName?: string | undefined;
        accentHex?: string | undefined;
        engineCapacityCc?: number | null | undefined;
        odometerKm?: number | undefined;
        lastServiceDate?: string | null | undefined;
        customPhotoUrl?: string | null | undefined;
        isCustomModel?: boolean | undefined;
        specSources?: {
            engineCapacityCc: "catalog_reference" | "user_entered" | "unavailable";
            fuelType: "catalog_reference" | "user_entered" | "unavailable";
            absAvailable: "catalog_reference" | "user_entered" | "unavailable";
            tractionControlAvailable: "catalog_reference" | "user_entered" | "unavailable";
        } | undefined;
        isActive?: boolean | undefined;
    };
    error?: undefined;
};
/**
 * Ensures mechanical specs never masquerade as verified OEM specifications
 * when they are user-entered or missing.
 */
export declare function enrichSpecProvenance(input: MotorcycleProfileInput): MotorcycleProfileInput;
//# sourceMappingURL=motorcycleValidation.d.ts.map