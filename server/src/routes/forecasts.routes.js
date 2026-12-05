import express from 'express';
import { createRoutesRateLimiter } from '../middleware/rateLimit.js';
import { createForecastsController } from '../controllers/forecasts.controller.js';
import { areaForecastService } from '../services/areaForecast.service.js';

export function createForecastsRouter({
  service = areaForecastService,
  limiter = createRoutesRateLimiter(),
} = {}) {
  const router = express.Router();
  const controller = createForecastsController(service);

  router.get('/area', limiter, controller.area);

  return router;
}

export default createForecastsRouter();
