import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

// Normalize IPv4/IPv6 addresses for stable, proxy-aware IP rate-limit keys.
const clientIpKey = (req) => ipKeyGenerator(req.ip || req.socket?.remoteAddress || 'unknown');

/**
 * Per-user limit for creating reports (runs AFTER requireAuth, so it keys on the user id).
 * Defaults: 10 reports per 15 minutes per user.
 */
export function createReportRateLimiter({ windowMs = 15 * 60 * 1000, limit = 10 } = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => req.auth?.user?.id ?? 'anonymous',
    handler: (_req, res) =>
      res.status(429).json({
        error: 'rate_limited',
        message: 'You are submitting reports too quickly. Please wait a few minutes and try again.',
      }),
  });
}

/**
 * Loose per-IP limit across the whole reports router (blunts token-guessing and scraping).
 * Remember `app.set('trust proxy', ...)` if the API sits behind a proxy/load balancer.
 */
export function createIpRateLimiter({ windowMs = 15 * 60 * 1000, limit = 300 } = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: clientIpKey,
    handler: (_req, res) =>
      res.status(429).json({
        error: 'rate_limited',
        message: 'Too many requests from this network. Please slow down.',
      }),
  });
}

/**
 * Limit for the public map endpoint. Panning/zooming and 60 s polling make many small requests,
 * so it gets a per-minute budget instead of the stricter 15-minute one.
 */
export function createNearbyRateLimiter({ windowMs = 60 * 1000, limit = 120 } = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: clientIpKey,
    handler: (_req, res) =>
      res.status(429).json({
        error: 'rate_limited',
        message: 'The map is refreshing too often. Please wait a moment.',
      }),
  });
}

/**
 * Limit for route alternatives queries (protects upstream OSRM from bursts).
 * Defaults: 60 requests per minute per IP.
 */
export function createRoutesRateLimiter({ windowMs = 60 * 1000, limit = 60 } = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: clientIpKey,
    handler: (_req, res) =>
      res.status(429).json({
        error: 'rate_limited',
        message: 'Too many route lookups in a short time. Please wait a moment and try again.',
      }),
  });
}

/**
 * Per-user limit for verification votes (runs AFTER requireAuth).
 * Defaults: 30 verifications per 15 minutes per user.
 */
export function createVerificationRateLimiter({ windowMs = 15 * 60 * 1000, limit = 30 } = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => req.auth?.user?.id ?? 'anonymous',
    handler: (_req, res) =>
      res.status(429).json({
        error: 'rate_limited',
        message: 'You are submitting verifications too quickly. Please wait a few minutes.',
      }),
  });
}
