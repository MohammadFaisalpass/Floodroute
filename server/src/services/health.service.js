import { config } from '../config/env.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';

/** Basic liveness information. Does not touch the database. */
export function getServiceStatus() {
  return {
    status: 'ok',
    service: 'floodroute-api',
    environment: config.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    supabaseConfigured: isSupabaseConfigured(),
  };
}

/**
 * Confirms the server can reach Supabase and that the Phase 1 migration was applied
 * by running a lightweight count on public.areas.
 */
export async function checkDatabase() {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    throw new AppError(
      503,
      'SUPABASE_NOT_CONFIGURED',
      'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server/.env.',
    );
  }

  const { error } = await supabase.from('areas').select('id', { count: 'exact', head: true });

  if (error) {
    // 42P01 = Postgres "undefined_table"; PGRST205 = PostgREST "table not in schema cache"
    if (error.code === '42P01' || error.code === 'PGRST205') {
      throw new AppError(
        503,
        'DATABASE_SCHEMA_MISSING',
        'Connected to Supabase, but the "areas" table is missing. Apply the Phase 1 migration.',
      );
    }
    throw new AppError(
      503,
      'DATABASE_UNAVAILABLE',
      'Could not query Supabase. Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.',
    );
  }

  return { status: 'ok', database: 'connected', checkedAt: new Date().toISOString() };
}
