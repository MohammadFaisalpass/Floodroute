import './env.js'; // makes sure server/.env has been loaded before we read process.env

const positiveInt = (value, fallback) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

/** Settings for the optional in-process expiry scheduler (pg_cron is the primary scheduler). */
export const lifecycleConfig = Object.freeze({
  expiryJobEnabled: process.env.EXPIRY_JOB_ENABLED === 'true',
  expiryJobIntervalMinutes: positiveInt(process.env.EXPIRY_JOB_INTERVAL_MINUTES, 5),
});
