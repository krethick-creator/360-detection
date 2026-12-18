import { Router } from 'express';
import { MANUFACTURERS, MOTORCYCLE_CATALOG, SIMULATION_SCENARIOS, externalDetectionIngestSchema, simulationParamsPatchSchema, userSettingsPatchSchema, } from '@roadguard/shared';
import { CONFIG } from '../config.js';
import { MotorcycleImageStorage } from '../motorcycleImageStorage/motorcycleImageStorage.js';
import { MotorcycleProfilesService } from '../motorcycleProfiles/motorcycleProfilesService.js';
import { validateMotorcycleCreate, validateMotorcycleUpdate, } from '../motorcycleValidation/motorcycleValidation.js';
export function createApiRouter(db, hub) {
    const router = Router();
    const imageStorage = new MotorcycleImageStorage(CONFIG.uploadDir);
    const profilesService = new MotorcycleProfilesService(db, imageStorage);
    router.get('/health', (_req, res) => {
        res.json({
            status: 'ok',
            service: 'roadguard-360-backend',
            timestamp: new Date().toISOString(),
            aiServiceStatus: hub.aiBridge.getStatus(),
        });
    });
    router.get('/catalog', (req, res) => {
        const q = String(req.query.q ?? '').trim().toLowerCase();
        const manufacturer = String(req.query.manufacturer ?? '').trim().toLowerCase();
        const items = MOTORCYCLE_CATALOG.filter((entry) => {
            if (manufacturer && entry.manufacturer.toLowerCase() !== manufacturer) {
                return false;
            }
            if (!q)
                return true;
            return (entry.manufacturer.toLowerCase().includes(q) ||
                entry.model.toLowerCase().includes(q) ||
                entry.category.toLowerCase().includes(q));
        });
        res.json({ manufacturers: MANUFACTURERS, items });
    });
    router.get('/motorcycles', (_req, res) => {
        res.json(profilesService.list());
    });
    router.get('/motorcycles/active', (_req, res) => {
        res.json(profilesService.getActive());
    });
    router.post('/motorcycles/upload-photo', imageStorage.middleware.single('photo'), (req, res) => {
        if (!req.file) {
            res.status(400).json({ error: 'No image file provided' });
            return;
        }
        if (!imageStorage.verifyUploadedFile(req.file.path)) {
            res.status(400).json({
                error: 'Uploaded file failed image signature validation (JPEG/PNG/WEBP required)',
            });
            return;
        }
        res.json({ url: `/uploads/${req.file.filename}` });
    });
    router.post('/motorcycles', (req, res) => {
        const parsed = validateMotorcycleCreate(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: 'Validation failed', details: parsed.error });
            return;
        }
        const created = profilesService.create(parsed.data);
        hub.broadcastProfileUpdate();
        res.status(201).json(created);
    });
    router.put('/motorcycles/:id', (req, res) => {
        const parsed = validateMotorcycleUpdate(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: 'Validation failed', details: parsed.error });
            return;
        }
        const updated = profilesService.update(req.params.id, parsed.data);
        if (!updated) {
            res.status(404).json({ error: 'Motorcycle profile not found' });
            return;
        }
        hub.broadcastProfileUpdate();
        res.json(updated);
    });
    router.post('/motorcycles/:id/activate', (req, res) => {
        const activated = profilesService.activate(req.params.id);
        if (!activated) {
            res.status(404).json({ error: 'Motorcycle profile not found' });
            return;
        }
        hub.broadcastProfileUpdate();
        res.json(activated);
    });
    router.delete('/motorcycles/:id', (req, res) => {
        const deleted = profilesService.delete(req.params.id);
        if (!deleted) {
            res.status(404).json({ error: 'Motorcycle profile not found' });
            return;
        }
        hub.broadcastProfileUpdate();
        res.json({ deleted: true });
    });
    router.get('/simulation', (_req, res) => {
        res.json({
            state: hub.getStateSnapshot(),
            scenarios: SIMULATION_SCENARIOS,
        });
    });
    router.post('/simulation/start', (_req, res) => {
        hub.setMode('simulation');
        hub.simulation.start();
        hub.broadcastSimulationState();
        res.json(hub.getStateSnapshot());
    });
    router.post('/simulation/stop', (_req, res) => {
        hub.setMode('realtime');
        hub.simulation.pause();
        hub.collisionRiskService.reset();
        hub.broadcastCollisionReset();
        hub.broadcastSimulationState();
        res.json(hub.getStateSnapshot());
    });
    router.post('/simulation/pause', (_req, res) => {
        hub.simulation.pause();
        hub.broadcastSimulationState();
        res.json(hub.getStateSnapshot());
    });
    router.post('/simulation/reset', (_req, res) => {
        hub.simulation.reset();
        hub.alertEngine.reset();
        hub.collisionRiskService.reset();
        hub.speedAdvisory.reset();
        hub.broadcastCollisionReset();
        hub.broadcastSimulationState();
        res.json(hub.getStateSnapshot());
    });
    router.patch('/simulation/params', (req, res) => {
        const parsed = simulationParamsPatchSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: 'Invalid simulation parameters', details: parsed.error.flatten() });
            return;
        }
        hub.setMode('simulation');
        if (parsed.data.scenarioId) {
            hub.alertEngine.reset();
            hub.collisionRiskService.reset();
            hub.speedAdvisory.reset();
            hub.broadcastCollisionReset();
            const active = db.getActiveProfile();
            db.startSimulationSession(parsed.data.scenarioId, active?.id ?? null);
        }
        hub.simulation.updateParameters(parsed.data);
        hub.simulation.start();
        hub.broadcastSimulationState();
        res.json(hub.getStateSnapshot());
    });
    router.get('/collision/predictions', (_req, res) => {
        res.json(hub.getLatestPredictions());
    });
    router.get('/advisory', (_req, res) => {
        res.json(hub.getLatestIsaState());
    });
    router.get('/road-intelligence', (_req, res) => {
        const { road, condition } = hub.getLatestIsaState();
        res.json({ road, condition });
    });
    router.get('/traffic-intelligence', (_req, res) => {
        res.json(hub.getLatestIsaState().traffic);
    });
    router.get('/route', (_req, res) => {
        res.json(hub.getActiveRoute());
    });
    router.get('/events', (req, res) => {
        const limit = Math.min(500, Math.max(1, Number(req.query.limit ?? 200)));
        res.json(db.listCollisionEvents(limit));
    });
    router.get('/events/export', (req, res) => {
        const format = String(req.query.format ?? 'json').toLowerCase();
        if (format === 'csv') {
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', 'attachment; filename="roadguard360-events.csv"');
            res.send(db.exportEventsCsv());
            return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="roadguard360-events.json"');
        res.send(JSON.stringify(db.listCollisionEvents(1000), null, 2));
    });
    router.delete('/events', (_req, res) => {
        db.clearCollisionEvents();
        res.json({ cleared: true });
    });
    router.get('/settings', (_req, res) => {
        res.json(db.getUserSettings());
    });
    router.patch('/settings', (req, res) => {
        const parsed = userSettingsPatchSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: 'Invalid settings patch', details: parsed.error.flatten() });
            return;
        }
        const updated = db.updateUserSettings(parsed.data);
        hub.simulation.setUseBrowserGnss(updated.browserGeolocationEnabled ||
            updated.gnssSourcePreference === 'browser_geolocation');
        hub.aiBridge.setEnabled(updated.pythonAiEnabled);
        res.json(updated);
    });
    router.post('/ai/detections', (req, res) => {
        const parsed = externalDetectionIngestSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: 'Invalid standardized detection payload', details: parsed.error.flatten() });
            return;
        }
        hub.aiBridge.ingestExternalDetections(parsed.data.objects);
        res.json({ accepted: parsed.data.objects.length });
    });
    return router;
}
//# sourceMappingURL=apiRouter.js.map