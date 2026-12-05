// Supabase clients for the reports feature.
// Reuses FloodRoute's existing config (src/config/env.js and src/config/supabase.js), so the
// same SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY settings apply everywhere.
import { createClient } from '@supabase/supabase-js';
import { config } from '../config/env.js';
import { getSupabaseAdmin } from '../config/supabase.js';

const baseOptions = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
};

/** Thrown when server/.env is not filled in yet. The reports router turns it into a 503. */
export class SupabaseNotConfiguredError extends Error {
  constructor(setting) {
    super(`Supabase is not configured on the server (${setting}). Fill in server/.env.`);
    this.status = 503;
    this.code = 'supabase_not_configured';
  }
}

let anonClient;

function anonSettings() {
  if (!config.supabase.url) throw new SupabaseNotConfiguredError('SUPABASE_URL');
  if (!config.supabase.anonKey) throw new SupabaseNotConfiguredError('SUPABASE_ANON_KEY');
  return { url: config.supabase.url, anonKey: config.supabase.anonKey };
}

/** Anon client: used only to verify access tokens with Supabase Auth. */
export function getAnonClient() {
  if (!anonClient) {
    const { url, anonKey } = anonSettings();
    anonClient = createClient(url, anonKey, baseOptions);
  }
  return anonClient;
}

/**
 * The existing service-role client. BYPASSES RLS. Server-side only.
 * Reports use it just to read a report by id and to sign photo URLs.
 */
export function getAdminClient() {
  const client = getSupabaseAdmin();
  if (!client) throw new SupabaseNotConfiguredError('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY');
  return client;
}

/**
 * Per-request client that acts AS the signed-in user (anon key + the user's JWT),
 * so database and storage writes go through RLS and storage policies.
 */
export function getUserClient(accessToken) {
  const { url, anonKey } = anonSettings();
  return createClient(url, anonKey, {
    ...baseOptions,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}
