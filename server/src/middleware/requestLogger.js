import morgan from 'morgan';
import { config } from '../config/env.js';

/** HTTP request logging. Quiet during tests, compact in dev, detailed in production. */
export const requestLogger = morgan(config.isProduction ? 'combined' : 'dev', {
  skip: () => config.isTest,
});
