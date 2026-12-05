import { createClient } from '@supabase/supabase-js';

// Only the PUBLIC anon key is used in the browser. Never put the service-role key here.
const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

// Values copied straight from an .env.example file are not real settings.
const looksLikePlaceholder = (value) => /^your-.*-here$/i.test(value) || /your-project-ref|your-anon/i.test(value);

function isHttpUrl(value) {
  try {
    const { protocol } = new URL(value);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
}

let client = null;

if (url && anonKey && !looksLikePlaceholder(url) && !looksLikePlaceholder(anonKey) && isHttpUrl(url)) {
  try {
    client = createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  } catch (err) {
    // A bad value must never take the whole page down.
    console.error('[FloodRoute] Could not create the Supabase client:', err.message);
  }
} else if (url || anonKey) {
  console.warn(
    '[FloodRoute] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY in client/.env look empty or still contain placeholders. ' +
      'Sign-in and live updates are switched off until they are filled in.',
  );
}

export const supabase = client;
export const isSupabaseConfigured = Boolean(client);
