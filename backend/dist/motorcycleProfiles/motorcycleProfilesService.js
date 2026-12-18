export class MotorcycleProfilesService {
    db;
    imageStorage;
    constructor(db, imageStorage) {
        this.db = db;
        this.imageStorage = imageStorage;
    }
    list() {
        return this.db.listProfiles();
    }
    getActive() {
        return this.db.getActiveProfile();
    }
    getById(id) {
        return this.db.getProfileById(id);
    }
    create(input) {
        return this.db.createProfile(input);
    }
    update(id, patch) {
        const existing = this.db.getProfileById(id);
        if (!existing)
            return null;
        if (patch.customPhotoUrl !== undefined &&
            existing.customPhotoUrl &&
            existing.customPhotoUrl !== patch.customPhotoUrl) {
            this.imageStorage.deleteStoredPhoto(existing.customPhotoUrl);
        }
        return this.db.updateProfile(id, patch);
    }
    activate(id) {
        return this.db.activateProfile(id);
    }
    delete(id) {
        const existing = this.db.getProfileById(id);
        if (!existing)
            return false;
        const deleted = this.db.deleteProfile(id);
        if (deleted && existing.customPhotoUrl) {
            this.imageStorage.deleteStoredPhoto(existing.customPhotoUrl);
        }
        return deleted;
    }
}
//# sourceMappingURL=motorcycleProfilesService.js.map