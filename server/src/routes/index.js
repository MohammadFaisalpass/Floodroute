import { Router } from 'express';
import healthRoutes from './health.routes.js';
import reportsRoutes from './reports.routes.js';
import routesRoutes from './routes.routes.js';
import verificationsRoutes from './verifications.routes.js';
import forecastsRoutes from './forecasts.routes.js';
import geocodeRoutes from './geocode.routes.js';
import placesRoutes from './places.routes.js';
import sosRoutes from './sos.routes.js';
import adminRoutes from './admin.routes.js';
import simulationsRoutes from './simulations.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/reports', reportsRoutes);
router.use('/routes', routesRoutes);
router.use('/verifications', verificationsRoutes);
router.use('/forecasts', forecastsRoutes);
router.use('/geocode', geocodeRoutes);
router.use('/places', placesRoutes);
router.use('/sos', sosRoutes);
router.use('/simulations', simulationsRoutes);
router.use('/admin', adminRoutes);

export default router;
