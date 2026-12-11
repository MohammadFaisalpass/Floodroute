import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabaseClient.js';
import { usePageTitle } from '../hooks/usePageTitle.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login({ adminMode = false }) {
  usePageTitle(adminMode ? 'Administrator login' : 'Log in');
  const { user, loading, signIn, isConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = adminMode ? '/admin' : (location.state?.from ?? '/report');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [adminSessionStatus, setAdminSessionStatus] = useState('idle');

  useEffect(() => {
    let cancelled = false;
    if (!adminMode || loading || !user) { setAdminSessionStatus('idle'); return undefined; }
    setAdminSessionStatus('checking');
    (async () => {
      try {
        const { data, error } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
        if (cancelled) return;
        if (error || data?.role !== 'admin') {
          setAdminSessionStatus('denied');
          setFormError('This signed-in account does not have administrator access.');
        } else {
          setAdminSessionStatus('admin');
        }
      } catch {
        if (!cancelled) { setAdminSessionStatus('denied'); setFormError('Could not verify administrator access.'); }
      }
    })();
    return () => { cancelled = true; };
  }, [adminMode, loading, user?.id]);

  if (!loading && user && (!adminMode || adminSessionStatus === 'admin')) return <Navigate to={redirectTo} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!EMAIL_RE.test(email.trim())) nextErrors.email = 'Enter a valid email address.';
    if (!password) nextErrors.password = 'Enter your password.';
    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await signIn({ email: email.trim(), password });
      if (adminMode) {
        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError || !userData.user) throw new Error('Could not verify your administrator session.');
        const { data: profile, error: profileError } = await supabase.from('profiles').select('role').eq('id', userData.user.id).single();
        if (profileError || profile?.role !== 'admin') {
          setAdminSessionStatus('denied');
          throw new Error('This account does not have administrator access.');
        }
        setAdminSessionStatus('admin');
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setFormError(err.message || 'Could not sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">{adminMode ? 'Administrator sign in' : 'Log in'}</h1>
      <p className="mt-2 text-muted-foreground">
        {adminMode ? 'Restricted FloodRoute administrator access. Sign in with an account assigned the Admin role.' : 'You only need an account to submit flood reports. The public map is open to everyone.'}
      </p>

      {!isConfigured && (
        <Alert role="alert" className="mt-4 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300">
          <AlertDescription className="text-amber-700 dark:text-amber-300">
            Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in client/.env.
          </AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email" type="email" autoComplete="email" value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined}
          />
          {errors.email && <p id="email-error" className="text-sm font-bold text-red-600 dark:text-red-400 fr-error-in">{errors.email}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password" type="password" autoComplete="current-password" value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'password-error' : undefined}
          />
          {errors.password && <p id="password-error" className="text-sm font-bold text-red-600 dark:text-red-400 fr-error-in">{errors.password}</p>}
        </div>

        {formError && (
          <Alert variant="destructive" role="alert">
            <AlertDescription className="text-red-600 dark:text-red-400">{formError}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={submitting || !isConfigured}>
          {submitting ? 'Signing in…' : 'Log in'}
        </Button>
      </form>

      <p className="mt-5">
        {!adminMode && <>New here? <Link to="/signup" className="font-bold text-primary underline">Create an account</Link></>}
        {adminMode && <Link to="/login" className="font-bold text-primary underline">Citizen login</Link>}
      </p>
    </div>
  );
}
