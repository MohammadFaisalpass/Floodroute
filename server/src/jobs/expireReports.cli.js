// Run the expiry job once from the command line:  npm run job:expire
// Handy for Windows Task Scheduler, a system cron entry, GitHub Actions, or a quick manual check.
import { isSupabaseConfigured } from '../config/supabase.js';
import { expireReports } from './expireReports.job.js';

if (!isSupabaseConfigured()) {
  console.error('Supabase is not configured. Fill in SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server/.env.');
  process.exit(1);
}

try {
  const { expired, ran_at: ranAt } = await expireReports();
  console.log(`[expiry] ${ranAt}: ${expired} report(s) marked as expired.`);
  process.exit(0);
} catch (err) {
  console.error('[expiry] failed:', err?.message ?? err);
  process.exit(1);
}
