import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const isSupabaseConfigured = () => {
  return Boolean(supabaseUrl && supabaseServiceKey);
};

export const supabase = isSupabaseConfigured()
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    })
  : null;

// Helper expected by health.service.js and other modules
export const getSupabaseAdmin = () => supabase;

export const requireSupabase = (req, res, next) => {
  if (!isSupabaseConfigured() || !supabase) {
    const error = new Error('Supabase is not configured. Please add credentials to server/.env');
    error.code = 'SUPABASE_NOT_CONFIGURED';
    error.status = 503;
    return next(error);
  }
  next();
};