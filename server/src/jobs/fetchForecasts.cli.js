import '../config/env.js';
import { isSupabaseConfigured } from '../config/supabase.js';
import { fetchAndStoreForecasts } from './fetchForecasts.job.js';

if (!isSupabaseConfigured()) {
  console.error('Supabase is not configured. Fill in server/.env before running job:forecasts.');
  process.exit(1);
}

try {
  const result = await fetchAndStoreForecasts();
  console.log('Forecast fetch completed:', result);
  process.exit(0);
} catch (err) {
  console.error('Forecast fetch failed:', err);
  process.exit(1);
}
