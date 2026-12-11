import { getAdminClient } from '../lib/supabase.js';

/**
 * Authorization is checked on every request against the database profile role.
 * Never trust user_metadata, a client-side route guard, or a submitted role.
 */
export function createRequireAdmin(adminClientFor = getAdminClient) {
  return async function requireAdmin(req, res, next) {
    try {
      if (!req.auth?.user?.id) {
        return res.status(401).json({ error: 'unauthorized', message: 'Sign in to continue.' });
      }
      const { data, error } = await adminClientFor()
        .from('profiles').select('role').eq('id', req.auth.user.id).maybeSingle();
      if (error) throw error;
      if (data?.role !== 'admin') {
        return res.status(403).json({ error: 'forbidden', message: 'Administrator access is required.' });
      }
      req.auth.role = 'admin';
      return next();
    } catch (error) { return next(error); }
  };
}

export const requireAdmin = createRequireAdmin();
