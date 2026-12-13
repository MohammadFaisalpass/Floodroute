import { useCallback, useEffect, useState } from 'react';
import { UserPlus, RefreshCw, ShieldCheck, UserX, Mail, Ban, X } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useOptionalAuth } from '../context/AuthContext.jsx';
import { banAdminUser, enableAdminUser, inviteAdminUser, listAdminUsers, resendAdminUserInvitation, updateAdminUserRole } from '../lib/adminUsersApi.js';

const BAN_DURATIONS = [
  { value: '1h', label: '1 hour' },
  { value: '24h', label: '24 hours' },
  { value: '168h', label: '7 days' },
  { value: '720h', label: '30 days' },
  { value: '2160h', label: '90 days' },
  { value: '8760h', label: '1 year' },
  { value: 'custom', label: 'Custom number of days' },
  { value: '876000h', label: 'Permanent (until an Admin lifts it)' },
];

export default function AdminUsersPanel() {
  const auth = useOptionalAuth();
  const [users, setUsers] = useState([]);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState('citizen');
  const [busy, setBusy] = useState(false);
  const [banTarget, setBanTarget] = useState(null);
  const [banReason, setBanReason] = useState('');
  const [banDuration, setBanDuration] = useState('876000h');
  const [customBanDays, setCustomBanDays] = useState('30');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const token = auth?.session?.access_token;

  const load = useCallback(async () => {
    if (!token) return;
    setError('');
    try { const result = await listAdminUsers(token); setUsers(result.users ?? []); }
    catch (err) { setError(err.message || 'Could not load users.'); }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  async function invite(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const result = await inviteAdminUser(token, { email, display_name: displayName, role });
      setNotice(`Invitation sent to ${result.user.email}. They must use the emailed link to set their password.`);
      setEmail(''); setDisplayName(''); setRole('citizen'); await load();
    } catch (err) { setError(err.message || 'Invitation failed.'); }
    finally { setBusy(false); }
  }

  async function resendInvitation(user) {
    if (!window.confirm('Send a fresh invitation email to ' + user.email + '?')) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await resendAdminUserInvitation(token, user.id);
      setNotice('A fresh invitation was sent to ' + result.email + '. Link destination: ' + result.redirect_to);
      await load();
    } catch (err) { setError(err.message || 'Invitation could not be resent.'); }
    finally { setBusy(false); }
  }

  async function changeRole(user, nextRole) {
    if (!window.confirm(`Change ${user.email || user.id} to ${nextRole}?`)) return;
    setBusy(true); setError(''); setNotice('');
    try { await updateAdminUserRole(token, user.id, nextRole); setNotice('User role updated.'); await load(); }
    catch (err) { setError(err.message || 'Role update failed.'); }
    finally { setBusy(false); }
  }

  async function confirmBan(event) {
    event.preventDefault();
    if (!banTarget || !banReason.trim()) { setError('A ban reason is required.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      const selectedDuration = banDuration === 'custom' ? `${Number(customBanDays) * 24}h` : banDuration;
      const result = await banAdminUser(token, banTarget.id, { duration: selectedDuration, reason: banReason.trim() });
      setNotice(result.permanent ? 'Permanent ban applied. Only an Admin can restore this account.' : 'Ban applied until ' + new Date(result.banned_until).toLocaleString() + '.');
      setBanTarget(null); setBanReason(''); setBanDuration('876000h'); setCustomBanDays('30');
      await load();
    } catch (err) { setError(err.message || 'Could not ban this user.'); }
    finally { setBusy(false); }
  }

  async function enable(user) {
    if (!window.confirm(`Lift the ban for ${user.email || user.id}? Their account will be able to sign in again.`)) return;
    setBusy(true); setError(''); setNotice('');
    try { await enableAdminUser(token, user.id); setNotice('Ban lifted. Account access restored.'); await load(); }
    catch (err) { setError(err.message || 'Account could not be re-enabled.'); }
    finally { setBusy(false); }
  }

  return <section className="space-y-4">
    <div><h2 className="text-xl font-bold">User & administrator management</h2><p className="text-sm text-muted-foreground">Manage roles and account access. Bans retain reports and audit history; Admins can choose a duration or apply a permanent ban until manually lifted.</p></div>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {notice && <Alert><AlertDescription>{notice}</AlertDescription></Alert>}
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><UserPlus className="h-4 w-4"/>Invite a user</CardTitle><CardDescription>Supabase sends an invitation email with the production FloodRoute link. Pending invitations can be resent from the user list.</CardDescription></CardHeader>
      <CardContent><form onSubmit={invite} className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1"><Label htmlFor="invite-email">Email</Label><Input id="invite-email" type="email" value={email} onChange={e=>setEmail(e.target.value)} required /></div>
        <div className="space-y-1"><Label htmlFor="invite-name">Display name</Label><Input id="invite-name" value={displayName} onChange={e=>setDisplayName(e.target.value)} maxLength={100}/></div>
        <div className="space-y-1"><Label htmlFor="invite-role">Initial role</Label><select id="invite-role" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={role} onChange={e=>setRole(e.target.value)}><option value="citizen">Citizen</option><option value="admin">Admin</option></select></div>
        <div className="flex items-end"><Button type="submit" disabled={busy || !token}><UserPlus className="mr-2 h-4 w-4"/>Send invitation</Button></div>
      </form></CardContent>
    </Card>
    {banTarget && <Card className="border-destructive/50"><CardHeader><div className="flex items-center justify-between"><div><CardTitle className="flex items-center gap-2"><Ban className="h-4 w-4"/>Ban {banTarget.email}</CardTitle><CardDescription>Explain the reason and choose how long sign-in should be blocked.</CardDescription></div><Button type="button" variant="ghost" size="icon" onClick={()=>setBanTarget(null)} aria-label="Close ban form"><X className="h-4 w-4"/></Button></div></CardHeader>
      <CardContent><form onSubmit={confirmBan} className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1"><Label htmlFor="ban-duration">Ban duration</Label><select id="ban-duration" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={banDuration} onChange={e=>setBanDuration(e.target.value)}>{BAN_DURATIONS.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></div>
        {banDuration === 'custom' && <div className="space-y-1"><Label htmlFor="ban-days">Custom duration (days)</Label><Input id="ban-days" type="number" min="1" max="36500" step="1" value={customBanDays} onChange={e=>setCustomBanDays(e.target.value)} required /></div>}
        <div className="space-y-1 sm:col-span-2"><Label htmlFor="ban-reason">Reason (required)</Label><textarea id="ban-reason" className="min-h-20 w-full rounded-md border bg-background px-3 py-2 text-sm" value={banReason} onChange={e=>setBanReason(e.target.value)} maxLength={500} minLength={5} required placeholder="Describe the policy violation or reason for this ban." /></div>
        <div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit" variant="destructive" disabled={busy || banReason.trim().length<5 || (banDuration==='custom' && (!Number.isInteger(Number(customBanDays)) || Number(customBanDays)<1 || Number(customBanDays)>36500))}>{busy?'Applying…':'Confirm ban'}</Button><Button type="button" variant="outline" disabled={busy} onClick={()=>setBanTarget(null)}>Cancel</Button></div>
      </form></CardContent>
    </Card>}
    <Card><CardHeader><div className="flex items-center justify-between"><div><CardTitle>Registered users</CardTitle><CardDescription>{users.length} profile(s)</CardDescription></div><Button type="button" variant="outline" size="sm" onClick={load} disabled={busy}><RefreshCw className="mr-2 h-4 w-4"/>Refresh</Button></div></CardHeader>
      <CardContent className="space-y-2">{users.map(user=><div key={user.id} className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0"><p className="truncate font-semibold">{user.display_name || user.email || user.id}</p><p className="truncate text-xs text-muted-foreground">{user.email} · {user.role}</p>{user.invitation_pending && <p className="text-xs font-medium text-amber-600">Invitation pending · email not confirmed</p>}{user.banned_until && <><p className="text-xs font-semibold text-destructive">{user.ban_is_permanent?'Permanent ban':`Banned until ${new Date(user.banned_until).toLocaleString()}`}</p>{user.ban_reason && <p className="text-xs text-muted-foreground">Reason: {user.ban_reason}</p>}</>}</div>
        <div className="flex flex-wrap gap-2">{user.invitation_pending && <Button type="button" size="sm" variant="outline" disabled={busy || !user.email || Boolean(user.banned_until)} onClick={()=>resendInvitation(user)}><Mail className="mr-1 h-3.5 w-3.5"/>Resend invitation</Button>}{user.role==='admin'?<Button type="button" size="sm" variant="outline" disabled={busy || user.id===auth?.user?.id} onClick={()=>changeRole(user,'citizen')}>Make Citizen</Button>:<Button type="button" size="sm" variant="outline" disabled={busy} onClick={()=>changeRole(user,'admin')}><ShieldCheck className="mr-1 h-3.5 w-3.5"/>Make Admin</Button>}{user.banned_until ? <Button type="button" size="sm" variant="outline" disabled={busy || user.id===auth?.user?.id} onClick={()=>enable(user)}>Lift ban</Button> : <Button type="button" size="sm" variant="destructive" disabled={busy || user.id===auth?.user?.id} onClick={()=>{setBanTarget(user);setBanReason('');setBanDuration('876000h');}}><UserX className="mr-1 h-3.5 w-3.5"/>Ban user</Button>}</div>
      </div>)}{users.length === 0 && <p className="text-sm text-muted-foreground">No registered users found.</p>}</CardContent>
    </Card>
    <p className="text-xs text-muted-foreground">A permanent ban blocks sign-in for the maximum Auth ban period and remains until an Admin manually lifts it. Ban reasons are recorded in the audit log.</p>
  </section>;
}
