import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { phase6Service } from '../services/phase6.service.js';
import { createIpRateLimiter } from '../middleware/rateLimit.js';

const router = Router();
router.post('/simulate', createIpRateLimiter({ limit: 10, windowMs: 15 * 60 * 1000 }), requireAuth, async (req, res, next) => {
  try {
    const latitude = Number(req.body?.latitude);
    const longitude = Number(req.body?.longitude);
    const message = String(req.body?.message ?? '').trim();
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
        !message || message.length > 500) {
      return res.status(400).json({ error: 'validation_error', message: 'Valid coordinates and a message of at most 500 characters are required.' });
    }
    const event = await phase6Service.createSosDemo({
      token: req.auth.token, userId: req.auth.user.id, latitude, longitude, message,
    });
    return res.status(201).json({
      event,
      simulation: true,
      message: 'SIMULATION - no emergency message sent. No emergency service was contacted. This demo did not send email or SMS.',
    });
  } catch (error) { return next(error); }
});
export default router;
