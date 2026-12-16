import cors from 'cors';
import { config } from './env.js';
import { AppError } from '../utils/AppError.js';

/**
 * CORS restricted to the configured frontend origin(s).
 * Requests with no Origin header (curl, health probes, server-to-server) are
 * allowed because CORS only protects browsers.
 */
export const corsMiddleware = cors({
  origin(origin, callback) {
    if (!origin || config.clientOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(
      new AppError(403, 'CORS_ORIGIN_DENIED', 'This origin is not allowed to call the FloodRoute API.'),
    );
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  // Idempotency-Key is sent by the report uploader; it must be permitted
  // or browsers reject the cross-origin POST during OPTIONS preflight.
  allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
  maxAge: 600,
});
