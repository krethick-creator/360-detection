import type {
  MotorcycleProfile,
  MotorcycleProfileInput,
} from '@roadguard/shared';
import type { RoadguardDatabase } from '../database/sqlite.js';
import type { MotorcycleImageStorage } from '../motorcycleImageStorage/motorcycleImageStorage.js';

export class MotorcycleProfilesService {
  private db: RoadguardDatabase;
  private imageStorage: MotorcycleImageStorage;

  constructor(db: RoadguardDatabase, imageStorage: MotorcycleImageStorage) {
    this.db = db;
    this.imageStorage = imageStorage;
  }

  list(): MotorcycleProfile[] {
    return this.db.listProfiles();
  }

  getActive(): MotorcycleProfile | null {
    return this.db.getActiveProfile();
  }

  getById(id: string): MotorcycleProfile | null {
    return this.db.getProfileById(id);
  }

  create(input: MotorcycleProfileInput): MotorcycleProfile {
    return this.db.createProfile(input);
  }

  update(
    id: string,
    patch: Partial<MotorcycleProfileInput>
  ): MotorcycleProfile | null {
    const existing = this.db.getProfileById(id);
    if (!existing) return null;
    if (
      patch.customPhotoUrl !== undefined &&
      existing.customPhotoUrl &&
      existing.customPhotoUrl !== patch.customPhotoUrl
    ) {
      this.imageStorage.deleteStoredPhoto(existing.customPhotoUrl);
    }
    return this.db.updateProfile(id, patch);
  }

  activate(id: string): MotorcycleProfile | null {
    return this.db.activateProfile(id);
  }

  delete(id: string): boolean {
    const existing = this.db.getProfileById(id);
    if (!existing) return false;
    const deleted = this.db.deleteProfile(id);
    if (deleted && existing.customPhotoUrl) {
      this.imageStorage.deleteStoredPhoto(existing.customPhotoUrl);
    }
    return deleted;
  }
}
