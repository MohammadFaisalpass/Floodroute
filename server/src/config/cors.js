import cors from 'cors';
import { config } from './env.js';
import { AppError } from '../utils/AppError.js';

/**
 * Preview deployments for the FloodRoute SPA use Vercel's generated
 * floodroute-*-faisal3-7f41.vercel.app hostnames. Allow only this project's
 * frontend deployment namespace; never use a wildcard origin.
 */
const isFloodRoutePreviewOrigin = (origin) =>
  /^https:\/\/floodroute(?:-[a-z0-9-]+)?-faisal3-7f41\.vercel\.app$/i.test(origin);

export const isAllowedClientOrigin = (origin) =>
  !origin || config.clientOrigins.includes(origin) || isFloodRoutePreviewOrigin(origin);

/**
 * CORS is mounted before all API routes and auth middleware. The cors package
 * answers valid OPTIONS preflights with 204 before routing/authentication.
 */
export const corsMiddleware = cors({
  origin(origin, callback) {
    if (isAllowedClientOrigin(origin)) return callback(null, true);
    return callback(new AppError(403, 'CORS_ORIGIN_DENIED', 'This origin is not allowed to call the FloodRoute API.'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
  optionsSuccessStatus: 204,
  maxAge: 600,
});
