export type SpecSource = 'catalog_reference' | 'user_entered' | 'unavailable';
export type TyreBrakeCondition = 'Good' | 'Fair' | 'Worn' | 'Needs Replacement' | 'Unknown';
export type OverallCondition = 'Excellent' | 'Good' | 'Fair' | 'Needs Attention' | 'Unknown';
export type FuelType = 'Petrol' | 'Electric' | 'Hybrid' | 'Unknown';
export type FeatureAvailability = 'Yes' | 'No' | 'Unknown';
export type MotorcycleSilhouetteKey = 'sport' | 'naked' | 'cruiser' | 'adventure' | 'commuter' | 'scooter' | 'generic';
export interface MotorcycleProfile {
    id: string;
    riderName: string;
    manufacturer: string;
    model: string;
    variant: string;
    year: number | null;
    colorName: string;
    accentHex: string;
    engineCapacityCc: number | null;
    fuelType: FuelType;
    odometerKm: number;
    frontTyreCondition: TyreBrakeCondition;
    rearTyreCondition: TyreBrakeCondition;
    brakeCondition: TyreBrakeCondition;
    absAvailable: FeatureAvailability;
    tractionControlAvailable: FeatureAvailability;
    lastServiceDate: string | null;
    overallCondition: OverallCondition;
    customPhotoUrl: string | null;
    silhouetteKey: MotorcycleSilhouetteKey;
    isCustomModel: boolean;
    specSources: {
        engineCapacityCc: SpecSource;
        fuelType: SpecSource;
        absAvailable: SpecSource;
        tractionControlAvailable: SpecSource;
    };
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
}
export interface MotorcycleCatalogEntry {
    id: string;
    manufacturer: string;
    model: string;
    category: string;
    silhouetteKey: MotorcycleSilhouetteKey;
    knownVariants: string[];
    /** Reference visual palette only; rider chooses or customizes color */
    paletteOptions: Array<{
        name: string;
        hex: string;
    }>;
    /** Optional unverified reference displacement; user must confirm or edit */
    referenceDisplacementNote?: string;
}
//# sourceMappingURL=motorcycle.d.ts.map