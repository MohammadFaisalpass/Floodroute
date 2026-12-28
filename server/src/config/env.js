import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load server/.env for local development. Skipped under test so a developer's
// real keys can never leak into automated tests.
if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });
}

const toOriginList = (value) =>
  (value || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const localDevelopmentOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000',
];
const configuredClientOrigins = toOriginList(process.env.CLIENT_ORIGIN);
const clientOrigins = isProduction
  ? configuredClientOrigins
  : [...new Set([...configuredClientOrigins, ...localDevelopmentOrigins])];

if (isProduction && clientOrigins.length === 0) {
  throw new Error('CLIENT_ORIGIN must be set in production so CORS can be restricted.');
}

const placeholder = /^your-.*-here$/;
const clean = (value) => {
  const trimmed = (value || '').trim();
  return trimmed && !placeholder.test(trimmed) ? trimmed : '';
};

// Canonical public SPA URL used in authentication emails. Do not derive this
// from the first CORS origin: deployments may list Preview/local origins first.
const publicAppUrl = clean(process.env.PUBLIC_APP_URL)
  || (isProduction ? 'https://floodroute-flax.vercel.app' : 'http://localhost:5173');


export const config = Object.freeze({
  nodeEnv,
  isProduction,
  isTest: nodeEnv === 'test',
  port: Number(process.env.PORT) || 4000,
  clientOrigins,
  publicAppUrl,
  jsonBodyLimit: process.env.JSON_BODY_LIMIT || '100kb',
  supabase: Object.freeze({
    url: clean(process.env.SUPABASE_URL),
    anonKey: clean(process.env.SUPABASE_ANON_KEY),
    serviceRoleKey: clean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  }),
  osrm: Object.freeze({
    baseUrl: (clean(process.env.OSRM_BASE_URL) || 'https://router.project-osrm.org').replace(/\/+$/, ''),
    timeoutMs: Number(process.env.OSRM_TIMEOUT_MS) || 8000,
    cacheTtlMs: Number(process.env.OSRM_CACHE_TTL_MS) || 60_000,
  }),
  weather: Object.freeze({
    openMeteoUrl: (clean(process.env.OPEN_METEO_URL) || 'https://api.open-meteo.com/v1/forecast').replace(/\/+$/, ''),
    openMeteoMarineUrl: (clean(process.env.OPEN_METEO_MARINE_URL) || 'https://marine-api.open-meteo.com/v1/marine').replace(/\/+$/, ''),
    timeoutMs: Number(process.env.WEATHER_TIMEOUT_MS) || 8000,
    cacheTtlMs: Number(process.env.WEATHER_CACHE_TTL_MS) || 15 * 60_000,
    forecastJobEnabled: process.env.FORECAST_JOB_ENABLED === 'true',
    forecastJobIntervalMinutes: Math.max(5, Number(process.env.FORECAST_JOB_INTERVAL_MINUTES) || 30),
  }),
});
