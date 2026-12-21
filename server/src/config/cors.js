import cors from 'cors';
import { config } from './env.js';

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
    // Do not turn an unrelated browser origin into an application error.
    // Returning false safely omits ACAO while leaving non-browser requests alone.
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
  optionsSuccessStatus: 204,
  maxAge: 600,
});
