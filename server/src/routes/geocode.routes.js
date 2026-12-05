import express from 'express';
import { createRoutesRateLimiter } from '../middleware/rateLimit.js';
import { createGeocodeController } from '../controllers/geocode.controller.js';
import { geocodeService } from '../services/geocode.service.js';

export function createGeocodeRouter({
  service = geocodeService,
  limiter = createRoutesRateLimiter({ limit: 60 }),
} = {}) {
  const router = express.Router();
  const controller = createGeocodeController(service);

  router.get('/search', limiter, controller.search);
  router.get('/reverse', limiter, controller.reverse);

  return router;
}

export default createGeocodeRouter();
