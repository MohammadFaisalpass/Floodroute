import { Router } from 'express';
import { getDatabaseHealth, getHealth } from '../controllers/health.controller.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/', getHealth);
router.get('/db', asyncHandler(getDatabaseHealth));

export default router;
