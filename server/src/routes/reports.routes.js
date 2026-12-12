import express from 'express';
import { requireAuth as defaultRequireAuth, optionalAuth as defaultOptionalAuth } from '../middleware/requireAuth.js';
import { createIpRateLimiter, createNearbyRateLimiter, createReportRateLimiter } from '../middleware/rateLimit.js';
import { uploadPhoto, verifyImageSignature } from '../middleware/upload.js';
import { createReportsController } from '../controllers/reports.controller.js';
import { reportService } from '../services/report.service.js';
import { reportQueryService } from '../services/reportQuery.service.js';
import { phase6Service } from '../services/phase6.service.js';

/** Factory so tests can inject fake services, auth and limiters. */
export function createReportsRouter({
  service = reportService,
  queryService = reportQueryService,
  simulationService = phase6Service,
  requireAuth = defaultRequireAuth,
  optionalAuth = defaultOptionalAuth,
  reportLimiter = createReportRateLimiter(),
  ipLimiter = createIpRateLimiter(),
  nearbyLimiter = createNearbyRateLimiter(),
} = {}) {
  const router = express.Router();
  const controller = createReportsController(service, queryService, simulationService);

  router.use(express.json({ limit: '20kb' }));

  // Public map query. Must be registered BEFORE '/:id' or "nearby" would be read as an id.
  router.get('/nearby', nearbyLimiter, controller.nearby);

  // Order matters: ip limit -> auth -> per-user limit -> parse upload -> check file bytes -> validate -> create.
  router.post('/', ipLimiter, requireAuth, reportLimiter, uploadPhoto, verifyImageSignature, controller.create);
  router.get('/:id', ipLimiter, optionalAuth, controller.getById);

  // eslint-disable-next-line no-unused-vars
  router.use((err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'invalid_json', message: 'Request body is not valid JSON.' });
    }
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ error: 'payload_too_large', message: 'Request body is too large.' });
    }
    if (err?.status && err?.code && err.status < 500) {
      return res.status(err.status).json({ error: err.code, message: err.message });
    }
    if ((err?.status === 502 || err?.status === 503) && err?.code) {
      return res.status(err.status).json({ error: err.code, message: err.message });
    }
    console.error('[reports] unexpected error:', err);
    return res.status(500).json({ error: 'internal_error', message: 'Something went wrong. Please try again.' });
  });

  return router;
}

export default createReportsRouter();
