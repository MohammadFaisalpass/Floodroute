import { Router } from 'express';
import { getAdminClient } from '../lib/supabase.js';
import { config } from '../config/env.js';

const router = Router();
const admin = () => getAdminClient();

function inviteRedirectUrl() {
  const appUrl = config.publicAppUrl;
  if (!appUrl || !appUrl.startsWith('https://') || appUrl.includes('localhost')) {
    throw Object.assign(new Error('Production invitation URL is not configured. Set PUBLIC_APP_URL to https://floodroute-flax.vercel.app.'), { status: 503, code: 'invite_redirect_not_configured' });
  }
  return new URL('/auth/callback', appUrl).toString();
}

async function countAdmins(client) {
  const { data: admins, error } = await client.from('profiles').select('id').eq('role', 'admin');
  if (error) throw error;
  const checks = await Promise.all((admins ?? []).map(({ id }) => client.auth.admin.getUserById(id)));
  return checks.filter(({ data, error: userError }) => !userError && data?.user && !data.user.banned_until).length;
}

async function audit(client, actorId, action, targetId, metadata = {}) {
  const { error } = await client.from('audit_logs').insert({
    actor_id: actorId, action, target_type: 'user', target_id: targetId, metadata,
  });
  if (error) throw error;
}

// List Auth users and their public profile roles. Never expose password or token fields.
router.get('/', async (_req, res, next) => {
  try {
    const client = admin();
    const [{ data: profiles, error: profileError }, { data: authData, error: authError }] = await Promise.all([
      client.from('profiles').select('id,display_name,role,area_id,created_at').order('created_at', { ascending: false }).limit(500),
      client.auth.admin.listUsers({ page: 1, perPage: 500 }),
    ]);
    if (profileError) throw profileError;
    if (authError) throw authError;
    const { data: banAudits, error: auditError } = await client.from('audit_logs')
      .select('target_id,metadata,created_at').eq('action', 'user.banned')
      .order('created_at', { ascending: false }).limit(500);
    if (auditError) throw auditError;
    const latestBanByUser = new Map();
    for (const item of banAudits ?? []) {
      if (!latestBanByUser.has(item.target_id)) latestBanByUser.set(item.target_id, item);
    }
    const authUserById = new Map((authData.users ?? []).map((user) => [user.id, user]));
    return res.json({ users: (profiles ?? []).map((profile) => {
      const authUser = authUserById.get(profile.id);
      const banAudit = latestBanByUser.get(profile.id);
      return { ...profile, email: authUser?.email ?? null, banned_until: authUser?.banned_until ?? null,
        ban_reason: banAudit?.metadata?.reason ?? null,
        ban_is_permanent: banAudit?.metadata?.ban_is_permanent === true,
        email_confirmed_at: authUser?.email_confirmed_at ?? null, invited_at: authUser?.invited_at ?? null,
        invitation_pending: Boolean(authUser && !authUser.email_confirmed_at) };
    }) });
  } catch (error) { return next(error); }
});

// Invite links must return to the deployed SPA, never the local Vite development server.
router.post('/invite', async (req, res, next) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const displayName = String(req.body?.display_name ?? '').trim();
    const role = req.body?.role === 'admin' ? 'admin' : 'citizen';
    if (email.includes(' ') || email.split('@').length !== 2 || !email.split('@')[1].includes('.')) return res.status(400).json({ error: 'validation_error', message: 'Enter a valid email address.' });
    if (displayName.length > 100) return res.status(400).json({ error: 'validation_error', message: 'Display name is too long.' });

    const redirectTo = inviteRedirectUrl();
    const client = admin();
    const { data, error } = await client.auth.admin.inviteUserByEmail(email, {
      data: displayName ? { display_name: displayName } : {},
      redirectTo,
    });
    if (error) throw error;
    const user = data.user;
    if (!user?.id) throw new Error('Supabase did not return the invited user.');
    const { error: profileError } = await client.from('profiles').upsert({ id: user.id, display_name: displayName || null, role, updated_at: new Date().toISOString() }, { onConflict: 'id' });
    if (profileError) throw profileError;
    await audit(client, req.auth.user.id, 'user.invited', user.id, { email, role });
    return res.status(201).json({ user: { id: user.id, email, display_name: displayName || null, role }, invited: true, redirect_to: redirectTo });
  } catch (error) { return next(error); }
});


// Resend a fresh invitation for an existing, not-yet-confirmed account.
// There is no app-level resend counter; Supabase's own email/rate limits still apply.
router.post('/:id/resend-invite', async (req, res, next) => {
  try {
    const targetId = req.params.id;
    const client = admin();
    const { data: userData, error: userError } = await client.auth.admin.getUserById(targetId);
    if (userError) throw userError;
    const target = userData?.user;
    if (!target?.email) return res.status(404).json({ error: 'not_found', message: 'User or email address not found.' });
    if (target.email_confirmed_at) return res.status(409).json({ error: 'already_confirmed', message: 'This user has already confirmed their email. Use password reset if they cannot sign in.' });

    const redirectTo = inviteRedirectUrl();
    const { data, error } = await client.auth.admin.inviteUserByEmail(target.email, {
      data: target.user_metadata ?? {},
      redirectTo,
    });
    if (error) throw error;
    const invitedUserId = data.user?.id ?? targetId;
    await audit(client, req.auth.user.id, 'user.invitation_resent', invitedUserId, { email: target.email });
    return res.json({ user_id: invitedUserId, email: target.email, resent: true, redirect_to: redirectTo });
  } catch (error) { return next(error); }
});

router.patch('/:id/role', async (req, res, next) => {
  try {
    const targetId = req.params.id;
    const role = req.body?.role;
    if (!['admin', 'citizen'].includes(role)) return res.status(400).json({ error: 'validation_error', message: 'Role must be admin or citizen.' });
    if (targetId === req.auth.user.id) return res.status(400).json({ error: 'self_change_blocked', message: 'You cannot change your own administrator role.' });
    const client = admin();
    const { data: target, error: targetError } = await client.from('profiles').select('id,role').eq('id', targetId).maybeSingle();
    if (targetError) throw targetError;
    if (!target) return res.status(404).json({ error: 'not_found', message: 'User profile not found.' });
    if (target.role === 'admin' && role !== 'admin' && await countAdmins(client) <= 1) return res.status(409).json({ error: 'last_admin', message: 'The last administrator cannot be demoted.' });
    const { error } = await client.from('profiles').update({ role, updated_at: new Date().toISOString() }).eq('id', targetId);
    if (error) throw error;
    await audit(client, req.auth.user.id, role === 'admin' ? 'user.promoted_admin' : 'user.demoted_citizen', targetId, { previous_role: target.role, role });
    return res.json({ user_id: targetId, role });
  } catch (error) { return next(error); }
});

// Apply a reasoned, duration-controlled ban. Reports and history remain intact.
router.post('/:id/ban', async (req, res, next) => {
  try {
    const targetId = req.params.id;
    const duration = String(req.body?.duration ?? '');
    const reason = String(req.body?.reason ?? '').trim();
    const allowedDurations = new Set(['1h', '24h', '168h', '720h', '2160h', '8760h', '876000h']);
    const customHours = /^([1-9]\d{0,5})h$/.exec(duration);
    if (!allowedDurations.has(duration) && !(customHours && Number(customHours[1]) <= 876000)) return res.status(400).json({ error: 'validation_error', message: 'Choose a supported ban duration (custom: 1–36500 days).' });
    if (reason.length < 5 || reason.length > 500) return res.status(400).json({ error: 'validation_error', message: 'Ban reason must be between 5 and 500 characters.' });
    if (targetId === req.auth.user.id) return res.status(400).json({ error: 'self_ban_blocked', message: 'You cannot ban your own account.' });
    const client = admin();
    const { data: target, error: targetError } = await client.from('profiles').select('id,role').eq('id', targetId).maybeSingle();
    if (targetError) throw targetError;
    if (!target) return res.status(404).json({ error: 'not_found', message: 'User profile not found.' });
    if (target.role === 'admin' && await countAdmins(client) <= 1) return res.status(409).json({ error: 'last_admin', message: 'The last administrator cannot be banned.' });
    const { data, error } = await client.auth.admin.updateUserById(targetId, { ban_duration: duration });
    if (error) throw error;
    const permanent = duration === '876000h';
    await audit(client, req.auth.user.id, 'user.banned', targetId, {
      previous_role: target.role, reason, duration, ban_is_permanent: permanent,
    });
    return res.json({ user_id: targetId, banned: true, permanent, duration, reason, banned_until: data.user?.banned_until ?? null });
  } catch (error) { return next(error); }
});

// Legacy compatibility endpoint. New Admin UI uses POST /:id/ban with a required reason.
router.delete('/:id', async (req, res, next) => {
  try {
    const targetId = req.params.id;
    if (targetId === req.auth.user.id) return res.status(400).json({ error: 'self_remove_blocked', message: 'You cannot disable your own account.' });
    const client = admin();
    const { data: target, error: targetError } = await client.from('profiles').select('id,role').eq('id', targetId).maybeSingle();
    if (targetError) throw targetError;
    if (!target) return res.status(404).json({ error: 'not_found', message: 'User profile not found.' });
    if (target.role === 'admin' && await countAdmins(client) <= 1) return res.status(409).json({ error: 'last_admin', message: 'The last administrator cannot be disabled.' });
    const { data, error } = await client.auth.admin.updateUserById(targetId, { ban_duration: '876000h' });
    if (error) throw error;
    await audit(client, req.auth.user.id, 'user.disabled', targetId, { previous_role: target.role });
    return res.json({ user_id: targetId, disabled: true, banned_until: data.user?.banned_until ?? null });
  } catch (error) { return next(error); }
});

router.post('/:id/enable', async (req, res, next) => {
  try {
    const targetId = req.params.id;
    if (targetId === req.auth.user.id) return res.status(400).json({ error: 'self_change_blocked', message: 'You cannot change your own account access.' });
    const client = admin();
    const { data: target, error: targetError } = await client.from('profiles').select('id,role').eq('id', targetId).maybeSingle();
    if (targetError) throw targetError;
    if (!target) return res.status(404).json({ error: 'not_found', message: 'User profile not found.' });
    const { data, error } = await client.auth.admin.updateUserById(targetId, { ban_duration: 'none' });
    if (error) throw error;
    await audit(client, req.auth.user.id, 'user.enabled', targetId, { role: target.role });
    return res.json({ user_id: targetId, enabled: true, banned_until: data.user?.banned_until ?? null });
  } catch (error) { return next(error); }
});

export default router;
