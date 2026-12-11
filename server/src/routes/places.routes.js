import { Router } from 'express';
import { phase6Service } from '../services/phase6.service.js';

const router = Router();
router.get('/', async (req, res, next) => {
  try {
    const type = req.query.type;
    if (type !== undefined && !['shelter', 'hospital'].includes(type)) {
      return res.status(400).json({ error: 'validation_error', message: 'type must be shelter or hospital.' });
    }
    const places = await phase6Service.listPlaces({ type });
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    return res.json({ places, generated_at: new Date().toISOString(), verified_only: true });
  } catch (error) { return next(error); }
});
export default router;
