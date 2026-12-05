import { getAdminClient } from '../lib/supabase.js';

/**
 * Runs the idempotent SQL function public.expire_stale_reports(): it moves overdue active
 * reports to status 'expired' and stamps expired_at. It never deletes rows, and running it
 * again straight away simply returns 0.
 */
export async function expireReports({ clientFor = getAdminClient, now = () => new Date() } = {}) {
  const { data, error } = await clientFor().rpc('expire_stale_reports');
  if (error) throw error;
  return { expired: Number(data ?? 0), ran_at: now().toISOString() };
}

/**
 * Optional in-process scheduler (a convenience for development or a single small server).
 * The primary scheduler is pg_cron inside the database (see the Phase 3 migration).
 * Overlapping runs are skipped, failures are logged and never crash the server.
 */
export function startExpiryScheduler({
  intervalMinutes = 5,
  run = expireReports,
  logger = console,
  setIntervalFn = setInterval,
  clearIntervalFn = clearInterval,
} = {}) {
  let running = false;

  async function tick() {
    if (running) return null;
    running = true;
    try {
      const result = await run();
      if (result.expired > 0) logger.log(`[expiry] marked ${result.expired} report(s) as expired`);
      return result;
    } catch (err) {
      logger.error('[expiry] job failed:', err?.message ?? err);
      return null;
    } finally {
      running = false;
    }
  }

  const handle = setIntervalFn(tick, intervalMinutes * 60_000);
  if (handle && typeof handle.unref === 'function') handle.unref();
  tick(); // run once at startup so a long-stopped server catches up immediately

  return { tick, stop: () => clearIntervalFn(handle) };
}
