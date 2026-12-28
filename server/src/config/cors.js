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

const allowedMethods = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);
const allowedHeaders = new Set([
  'authorization',
  'content-type',
  'idempotency-key',
  'x-client-info',
  'apikey',
  'x-supabase-api-version',
]);

/**
 * Explicit CORS handling for Vercel serverless requests.
 *
 * This intentionally handles OPTIONS before Express routing/authentication and
 * sets CORS headers before downstream middleware can return errors. Reflecting
 * requested headers is limited to a strict allowlist and an allowed origin.
 */
export function corsMiddleware(req, res, next) {
  const origin = req.headers.origin;
  const allowedOrigin = isAllowedClientOrigin(origin);

  if (!allowedOrigin) {
    if (req.method === 'OPTIONS') {
      return res.status(403).json({
        status: 'error',
        error: {
          code: 'CORS_ORIGIN_DENIED',
          message: 'This origin is not allowed to call the FloodRoute API.',
        },
      });
    }
    return next(new AppError(403, 'CORS_ORIGIN_DENIED', 'This origin is not allowed to call the FloodRoute API.'));
  }

  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.vary('Origin');
    res.setHeader('Access-Control-Allow-Methods', [...allowedMethods].join(', '));
    res.setHeader('Access-Control-Max-Age', '600');
  }

  if (req.method === 'OPTIONS') {
    const requestedMethod = String(req.headers['access-control-request-method'] || '').toUpperCase();
    const requestedHeaders = String(req.headers['access-control-request-headers'] || '')
      .split(',')
      .map((header) => header.trim().toLowerCase())
      .filter(Boolean);

    if (requestedMethod && !allowedMethods.has(requestedMethod)) {
      return res.status(403).end();
    }
    if (requestedHeaders.some((header) => !allowedHeaders.has(header))) {
      return res.status(403).end();
    }

    res.setHeader(
      'Access-Control-Allow-Headers',
      requestedHeaders.length ? requestedHeaders.join(', ') : [...allowedHeaders].join(', '),
    );
    return res.status(204).end();
  }

  return next();
}
