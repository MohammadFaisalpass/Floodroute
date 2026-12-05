import express from 'express';
import { createRoutesRateLimiter } from '../middleware/rateLimit.js';
import { createRoutesController } from '../controllers/routes.controller.js';
import { routeAlternativesService } from '../services/routeAlternatives.service.js';

export function createRoutesRouter({
  service = routeAlternativesService,
  routesLimiter = createRoutesRateLimiter(),
} = {}) {
  const router = express.Router();
  const controller = createRoutesController(service);

  router.get('/alternatives', routesLimiter, controller.alternatives);

  return router;
}

export default createRoutesRouter();
