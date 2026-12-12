import { isUuid, validateCreateReport } from '../validators/report.validator.js';
import { validateNearbyQuery } from '../validators/nearby.validator.js';
import { DUPLICATE_RADIUS_M, DUPLICATE_WINDOW_MS } from '../services/report.service.js';
import { phase6Service } from '../services/phase6.service.js';

export function createReportsController(service, queryService, simulationService = phase6Service) {
  return {
    async nearby(req, res, next) {
      try {
        const { ok, errors, value } = validateNearbyQuery(req.query ?? {});
        if (!ok) {
          return res.status(400).json({
            error: 'validation_error',
            message: 'The map query is invalid.',
            details: errors,
          });
        }
        const result = await queryService.findNearby(value);
        // Simulation data is kept separate from report rows and is never used for route scoring.
        let simulations = [];
        try { simulations = await simulationService.listActiveSimulations(); }
        catch { /* A simulation feed outage must not block real report loading. */ }
        res.set('Cache-Control', 'no-store'); // the map should always see current data
        return res.json({ ...result, simulations, simulation_only: true });
      } catch (err) {
        return next(err);
      }
    },

    async create(req, res, next) {
      try {
        const { ok, errors, value } = validateCreateReport(req.body ?? {});
        if (!ok) {
          return res.status(400).json({
            error: 'validation_error',
            message: 'Some fields are invalid. Please fix them and try again.',
            details: errors,
          });
        }

        const idempotencyKey = req.get('Idempotency-Key') || null;
        if (idempotencyKey && !isUuid(idempotencyKey)) {
          return res.status(400).json({ error: 'validation_error', message: 'Idempotency-Key must be a UUID.' });
        }

        const result = await service.createReport({
          user: req.auth.user,
          token: req.auth.token,
          input: value,
          file: req.file ?? null,
          idempotencyKey,
        });

        if (result.duplicate) {
          return res.status(409).json({
            error: 'duplicate_report',
            message:
              `You already reported this spot (within ${DUPLICATE_RADIUS_M} m) in the last ` +
              `${DUPLICATE_WINDOW_MS / 60000} minutes. If this is a new observation, submit again with confirm_duplicate=true.`,
            existing_report_id: result.duplicate.id,
          });
        }

        return res.status(result.replayed ? 200 : 201).json({ report: result.report, replayed: Boolean(result.replayed) });
      } catch (err) {
        return next(err);
      }
    },

    async getById(req, res, next) {
      try {
        const { id } = req.params;
        if (!isUuid(id)) {
          return res.status(400).json({ error: 'validation_error', message: 'Report id must be a valid UUID.' });
        }
        const report = await service.getReportById({ id, viewerId: req.auth?.user?.id ?? null });
        if (!report) return res.status(404).json({ error: 'not_found', message: 'Report not found.' });
        return res.json({ report });
      } catch (err) {
        return next(err);
      }
    },
  };
}
