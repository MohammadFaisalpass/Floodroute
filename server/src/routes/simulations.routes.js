import { Router } from 'express';
import { phase6Service } from '../services/phase6.service.js';

const router = Router();

// Public read-only feed for explicitly labeled training overlays. This endpoint
// never mixes simulations into real reports or route-risk calculations.
router.get('/active', async (_req, res, next) => {
  try {
    const simulations = await phase6Service.listActiveSimulations();
    res.set('Cache-Control', 'public, max-age=15, stale-while-revalidate=30');
    return res.json({
      simulations,
      generated_at: new Date().toISOString(),
      simulation_only: true,
      affects_real_reports: false,
      affects_route_scores: false,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
