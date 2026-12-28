import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { phase6Service } from '../services/phase6.service.js';
import userManagementRoutes from './admin.users.routes.js';

const router = Router();
router.use(requireAuth, requireAdmin);
router.use('/users', userManagementRoutes);

router.get('/moderation', async (_req, res, next) => {
  try { return res.json({ reports: await phase6Service.getModerationQueue() }); }
  catch (error) { return next(error); }
});

router.delete('/simulations/:id', async (req, res, next) => {
  try {
    const result = await phase6Service.deleteSimulation({ actorId: req.auth.user.id, scenarioId: req.params.id });
    return res.json({ deleted: true, scenario: result, permanent: true });
  } catch (error) { return next(error); }
});

router.patch('/simulations/:id', async (req, res, next) => {
  try {
    if (typeof req.body?.active !== 'boolean') return res.status(400).json({ error: 'validation_error', message: 'active must be a boolean.' });
    const scenario = await phase6Service.setSimulationActive({ actorId: req.auth.user.id, scenarioId: req.params.id, active: req.body.active });
    return res.json({ scenario, simulation: true, public_reports_affected: false });
  } catch (error) { return next(error); }
});

router.get('/heatmap', async (_req, res, next) => {
  try { return res.json(await phase6Service.getAdminHeatmap()); }
  catch (error) { return next(error); }
});

router.get('/trends', async (_req, res, next) => {
  try { return res.json(await phase6Service.getAdminTrends()); }
  catch (error) { return next(error); }
});

router.post('/places', async (req, res, next) => {
  try {
    const p = req.body ?? {};
    const validTypes = ['shelter', 'hospital'];
    const lat = Number(p.latitude), lng = Number(p.longitude);
    if (typeof p.name !== 'string' || p.name.trim().length < 2 || !validTypes.includes(p.type) ||
        !Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180 ||
        typeof p.source_name !== 'string' || p.source_name.trim().length < 2 || !p.last_verified_at || Number.isNaN(Date.parse(p.last_verified_at))) {
      return res.status(400).json({ error: 'validation_error', message: 'Name, valid type/coordinates, source name and verification timestamp are required.' });
    }
    const place = await phase6Service.createVerifiedPlace({ actorId: req.auth.user.id, place: p });
    return res.status(201).json({ place, verified: true });
  } catch (error) { return next(error); }
});

router.get('/overview', async (_req, res, next) => {
  try { return res.json(await phase6Service.getAdminOverview()); }
  catch (error) { return next(error); }
});

router.delete('/reports/:id', async (req, res, next) => {
  try {
    const result = await phase6Service.deleteReport({ actorId: req.auth.user.id, reportId: req.params.id });
    return res.json({ deleted: true, report: result, permanent: true });
  } catch (error) { return next(error); }
});

router.post('/reports/:id/moderate', async (req, res, next) => {
  try {
    const { action, note } = req.body ?? {};
    if (!['approve', 'reject', 'clear'].includes(action) || (note != null && (typeof note !== 'string' || note.length > 500))) {
      return res.status(400).json({ error: 'validation_error', message: 'Provide a valid moderation action and optional note (max 500 characters).' });
    }
    return res.json(await phase6Service.moderate({ actorId: req.auth.user.id, reportId: req.params.id, action, note }));
  } catch (error) { return next(error); }
});

router.post('/simulations', async (req, res, next) => {
  try {
    const { name, scenario_type: scenarioType, area_name: areaName, payload, active } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2 || typeof areaName !== 'string' || !areaName.trim()) {
      return res.status(400).json({ error: 'validation_error', message: 'Scenario name and area name are required.' });
    }
    if (payload != null && (typeof payload !== 'object' || Array.isArray(payload))) {
      return res.status(400).json({ error: 'validation_error', message: 'payload must be an object.' });
    }
    const scenario = await phase6Service.setSimulation({ actorId: req.auth.user.id, name: name.trim(), scenarioType, areaName: areaName.trim(), payload, active });
    return res.status(201).json({ scenario, simulation: true, public_reports_affected: false });
  } catch (error) { return next(error); }
});

export default router;
