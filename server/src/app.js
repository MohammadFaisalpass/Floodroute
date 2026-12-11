import express from 'express';
import helmet from 'helmet';
import { config } from './config/env.js';
import { corsMiddleware } from './config/cors.js';
import { requestLogger } from './middleware/requestLogger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import routes from './routes/index.js';

/** Builds the Express app. Kept separate from server.js so tests can use it without a fixed port. */
export function createApp() {
  const app = express();

  // Vercel places one trusted proxy in front of the function. Trust only that hop so
  // req.ip resolves from X-Forwarded-For without trusting arbitrary client-supplied chains.
  app.set('trust proxy', 1);

  // The API is called from a different origin (the Vite app), so allow cross-origin reads;
  // CORS (src/config/cors.js) still decides which origins may call it.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(requestLogger);
  app.use(corsMiddleware);
  app.use(express.json({ limit: config.jsonBodyLimit }));

  app.use('/api', routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
