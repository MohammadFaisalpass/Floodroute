import { useCallback, useEffect, useState } from 'react';
import { UserPlus, RefreshCw, ShieldCheck, UserX, Mail } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useOptionalAuth } from '../context/AuthContext.jsx';
import { disableAdminUser, enableAdminUser, inviteAdminUser, listAdminUsers, resendAdminUserInvitation, updateAdminUserRole } from '../lib/adminUsersApi.js';

export default function AdminUsersPanel() {
  const auth = useOptionalAuth();
  const [users, setUsers] = useState([]);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState('citizen');
  const [busy, setBusy] = useState(false);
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

  async function enable(user) {
    if (!window.confirm(`Restore sign-in for ${user.email || user.id}?`)) return;
    setBusy(true); setError(''); setNotice('');
    try { await enableAdminUser(token, user.id); setNotice('Account access restored.'); await load(); }
    catch (err) { setError(err.message || 'Account could not be re-enabled.'); }
    finally { setBusy(false); }
  }

  async function disable(user) {
    if (!window.confirm(`Disable sign-in for ${user.email || user.id}? Their reports and history will be retained.`)) return;
    setBusy(true); setError(''); setNotice('');
    try { await disableAdminUser(token, user.id); setNotice('Account disabled. Existing records were retained.'); await load(); }
    catch (err) { setError(err.message || 'Account could not be disabled.'); }
    finally { setBusy(false); }
  }

  return <section className="space-y-4">
    <div><h2 className="text-xl font-bold">User & administrator management</h2><p className="text-sm text-muted-foreground">Invite users, assign roles and disable access. Accounts are disabled rather than hard-deleted so reports remain traceable.</p></div>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {notice && <Alert><AlertDescription>{notice}</AlertDescription></Alert>}
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><UserPlus className="h-4 w-4"/>Invite a user</CardTitle><CardDescription>Supabase sends an invitation email with the production FloodRoute link. Pending invitations can be resent from the user list.</CardDescription></CardHeader>
      <CardContent><form onSubmit={invite} className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1"><Label htmlFor="invite-email">Email</Label><Input id="invite-email" type="email" value={email} onChange={e=>setEmail(e.target.value)} required /></div>
        <div className="space-y-1"><Label htmlFor="invite-name">Display name</Label><Input id="invite-name" value={displayName} onChange={e=>setDisplayName(e.target.value)} maxLength={100}/></div>
        <div className="space-y-1"><Label htmlFor="invite-role">Initial role</Label><select id="invite-role" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={role} onChange={e=>setRole(e.target.value)}><option value="citizen">Citizen</option><option value="admin">Admin</option></select></div>
        <div className="flex items-end"><Button disabled={busy || !token}><UserPlus className="mr-2 h-4 w-4"/>Send invitation</Button></div>
      </form></CardContent>
    </Card>
    <Card><CardHeader><div className="flex items-center justify-between"><div><CardTitle>Registered users</CardTitle><CardDescription>{users.length} profile(s)</CardDescription></div><Button type="button" variant="outline" size="sm" onClick={load} disabled={busy}><RefreshCw className="mr-2 h-4 w-4"/>Refresh</Button></div></CardHeader>
      <CardContent className="space-y-2">{users.map(user=><div key={user.id} className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0"><p className="truncate font-semibold">{user.display_name || user.email || user.id}</p><p className="truncate text-xs text-muted-foreground">{user.email} · {user.role}</p>{user.invitation_pending && <p className="text-xs font-medium text-amber-600">Invitation pending · email not confirmed</p>}{user.banned_until && <p className="text-xs text-amber-600">Disabled until {new Date(user.banned_until).toLocaleDateString()}</p>}</div>
        <div className="flex flex-wrap gap-2">{user.invitation_pending && <Button size="sm" variant="outline" disabled={busy || !user.email || Boolean(user.banned_until)} onClick={()=>resendInvitation(user)}><Mail className="mr-1 h-3.5 w-3.5"/>Resend invitation</Button>}{user.role==='admin'?<Button size="sm" variant="outline" disabled={busy || user.id===auth?.user?.id} onClick={()=>changeRole(user,'citizen')}>Make Citizen</Button>:<Button size="sm" variant="outline" disabled={busy} onClick={()=>changeRole(user,'admin')}><ShieldCheck className="mr-1 h-3.5 w-3.5"/>Make Admin</Button>}{user.banned_until ? <Button size="sm" variant="outline" disabled={busy || user.id===auth?.user?.id} onClick={()=>enable(user)}>Enable</Button> : <Button size="sm" variant="destructive" disabled={busy || user.id===auth?.user?.id} onClick={()=>disable(user)}><UserX className="mr-1 h-3.5 w-3.5"/>Disable</Button>}</div>
      </div>)}{users.length === 0 && <p className="text-sm text-muted-foreground">No registered users found.</p>}</CardContent>
    </Card>
    <p className="text-xs text-muted-foreground">Resend is available until the invitee confirms their email. There is no FloodRoute resend counter; Supabase email delivery and rate limits still apply.</p>
  </section>;
}
