import { createApp } from './app.js';
import { config } from './config/env.js';
import { isSupabaseConfigured } from './config/supabase.js';
import { lifecycleConfig } from './config/lifecycle.js';
import { startExpiryScheduler } from './jobs/expireReports.job.js';
import { startForecastScheduler } from './jobs/fetchForecasts.job.js';

const app = createApp();

let expiryScheduler = null;
let forecastScheduler = null;

const server = app.listen(config.port, () => {
  console.log(`FloodRoute API listening on http://localhost:${config.port} (${config.nodeEnv})`);
  console.log(`CORS allowed origin(s): ${config.clientOrigins.join(', ')}`);
  if (!isSupabaseConfigured()) {
    console.warn(
      'Supabase is not configured yet. /api/health works, but /api/health/db will return 503 until server/.env is filled in.',
    );
  }

  // Optional in-process expiry job (pg_cron in the database is the primary scheduler).
  // Enable with EXPIRY_JOB_ENABLED=true in server/.env.
  if (lifecycleConfig.expiryJobEnabled) {
    if (isSupabaseConfigured()) {
      expiryScheduler = startExpiryScheduler({ intervalMinutes: lifecycleConfig.expiryJobIntervalMinutes });
      console.log(`Expiry job enabled: running every ${lifecycleConfig.expiryJobIntervalMinutes} minute(s).`);
    } else {
      console.warn('EXPIRY_JOB_ENABLED is true but Supabase is not configured, so the expiry job was not started.');
    }
  }

  // Optional in-process forecast fetch job (enable with FORECAST_JOB_ENABLED=true in server/.env).
  if (config.weather.forecastJobEnabled) {
    if (isSupabaseConfigured()) {
      forecastScheduler = startForecastScheduler({ intervalMinutes: config.weather.forecastJobIntervalMinutes });
      console.log(`Forecast job enabled: running every ${config.weather.forecastJobIntervalMinutes} minute(s).`);
    } else {
      console.warn('FORECAST_JOB_ENABLED is true but Supabase is not configured, so the forecast job was not started.');
    }
  }
});

function shutdown(signal) {
  console.log(`${signal} received, shutting down...`);
  expiryScheduler?.stop();
  forecastScheduler?.stop();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => console.error('Unhandled rejection:', reason));
