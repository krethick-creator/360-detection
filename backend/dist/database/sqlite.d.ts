import type { CollisionEventRecord, MotorcycleProfile, MotorcycleProfileInput, UserSettings } from '@roadguard/shared';
export declare class RoadguardDatabase {
    private db;
    constructor(dbPath: string);
    private initSchema;
    private mapProfileRow;
    listProfiles(): MotorcycleProfile[];
    getProfileById(id: string): MotorcycleProfile | null;
    getActiveProfile(): MotorcycleProfile | null;
    createProfile(input: MotorcycleProfileInput): MotorcycleProfile;
    updateProfile(id: string, input: Partial<MotorcycleProfileInput>): MotorcycleProfile | null;
    activateProfile(id: string): MotorcycleProfile | null;
    deleteProfile(id: string): boolean;
    recordCollisionEvent(event: Omit<CollisionEventRecord, 'id'>): CollisionEventRecord;
    listCollisionEvents(limit?: number): CollisionEventRecord[];
    clearCollisionEvents(): void;
    exportEventsCsv(): string;
    getUserSettings(): UserSettings;
    updateUserSettings(patch: Partial<Omit<UserSettings, 'updatedAt'>>): UserSettings;
    startSimulationSession(scenarioId: string, motorcycleProfileId: string | null): string;
    close(): void;
}
//# sourceMappingURL=sqlite.d.ts.map