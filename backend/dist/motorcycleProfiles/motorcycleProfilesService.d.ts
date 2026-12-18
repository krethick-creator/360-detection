import type { MotorcycleProfile, MotorcycleProfileInput } from '@roadguard/shared';
import type { RoadguardDatabase } from '../database/sqlite.js';
import type { MotorcycleImageStorage } from '../motorcycleImageStorage/motorcycleImageStorage.js';
export declare class MotorcycleProfilesService {
    private db;
    private imageStorage;
    constructor(db: RoadguardDatabase, imageStorage: MotorcycleImageStorage);
    list(): MotorcycleProfile[];
    getActive(): MotorcycleProfile | null;
    getById(id: string): MotorcycleProfile | null;
    create(input: MotorcycleProfileInput): MotorcycleProfile;
    update(id: string, patch: Partial<MotorcycleProfileInput>): MotorcycleProfile | null;
    activate(id: string): MotorcycleProfile | null;
    delete(id: string): boolean;
}
//# sourceMappingURL=motorcycleProfilesService.d.ts.map