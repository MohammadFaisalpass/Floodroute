import { getAnonClient } from '../lib/supabase.js';

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return null;
  const [scheme, token, ...rest] = header.trim().split(/\s+/);
  if (rest.length > 0 || !token || scheme.toLowerCase() !== 'bearer') return null;
  return token;
}

/** Default verifier: ask Supabase Auth whether the access token is valid. */
async function verifyWithSupabase(token) {
  const { data, error } = await getAnonClient().auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

function unauthorized(res, message) {
  return res
    .status(401)
    .set('WWW-Authenticate', 'Bearer')
    .json({ error: 'unauthorized', message });
}

/**
 * Factory so tests can inject a fake verifier.
 * On success sets req.auth = { user, token }. The user id ALWAYS comes from the verified
 * token, never from the request body.
 */
export function createRequireAuth(verify = verifyWithSupabase) {
  return async function requireAuth(req, res, next) {
    const token = extractBearerToken(req);
    if (!token) return unauthorized(res, 'Sign in to continue. Missing bearer token.');
    try {
      const user = await verify(token);
      if (!user) return unauthorized(res, 'Your session is invalid or has expired. Please sign in again.');
      // Supabase bans block new sign-ins; also reject still-unexpired JWTs so a
      // recently banned user cannot keep using protected API routes with an old token.
      const bannedUntil = user.banned_until ? Date.parse(user.banned_until) : NaN;
      if (Number.isFinite(bannedUntil) && bannedUntil > Date.now()) {
        return res.status(403).json({
          error: 'account_banned',
          message: `This account is banned until ${new Date(bannedUntil).toISOString()}.`,
        });
      }
      req.auth = { user, token };
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

/** Like requireAuth, but anonymous requests pass through (invalid tokens are treated as anonymous). */
export function createOptionalAuth(verify = verifyWithSupabase) {
  return async function optionalAuth(req, _res, next) {
    const token = extractBearerToken(req);
    if (!token) return next();
    try {
      const user = await verify(token);
      if (user) req.auth = { user, token };
    } catch {
      // Treat verification failures as anonymous for public endpoints.
    }
    return next();
  };
}

export const requireAuth = createRequireAuth();
export const optionalAuth = createOptionalAuth();
