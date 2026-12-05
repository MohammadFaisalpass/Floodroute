import { Router } from 'express';
import healthRoutes from './health.routes.js';
import reportsRoutes from './reports.routes.js';
import routesRoutes from './routes.routes.js';
import verificationsRoutes from './verifications.routes.js';
import forecastsRoutes from './forecasts.routes.js';
import geocodeRoutes from './geocode.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/reports', reportsRoutes);
router.use('/routes', routesRoutes);
router.use('/verifications', verificationsRoutes);
router.use('/forecasts', forecastsRoutes);
router.use('/geocode', geocodeRoutes);

export default router;
