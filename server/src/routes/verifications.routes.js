import express from 'express';
import {
  optionalAuth as defaultOptionalAuth,
  requireAuth as defaultRequireAuth,
} from '../middleware/requireAuth.js';
import {
  createIpRateLimiter,
  createVerificationRateLimiter,
} from '../middleware/rateLimit.js';
import { createVerificationsController } from '../controllers/verifications.controller.js';
import { verificationService } from '../services/verification.service.js';

export function createVerificationsRouter({
  service = verificationService,
  requireAuth = defaultRequireAuth,
  optionalAuth = defaultOptionalAuth,
  verificationLimiter = createVerificationRateLimiter(),
  ipLimiter = createIpRateLimiter(),
} = {}) {
  const router = express.Router();
  const controller = createVerificationsController(service);

  router.use(express.json({ limit: '10kb' }));

  router.get('/report/:reportId', ipLimiter, optionalAuth, controller.summary);
  router.post('/', ipLimiter, requireAuth, verificationLimiter, controller.create);

  return router;
}

export default createVerificationsRouter();
