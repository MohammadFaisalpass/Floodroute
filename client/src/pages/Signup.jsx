import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '../context/AuthContext.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Signup() {
  usePageTitle('Create an account');
  const { user, loading, signUp, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);

  if (!loading && user && !confirmationSent) return <Navigate to="/report" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (displayName.trim().length > 60) nextErrors.displayName = 'Name must be 60 characters or fewer.';
    if (!EMAIL_RE.test(email.trim())) nextErrors.email = 'Enter a valid email address.';
    if (password.length < 8) nextErrors.password = 'Password must be at least 8 characters.';
    if (confirm !== password) nextErrors.confirm = 'Passwords do not match.';
    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const { needsEmailConfirmation } = await signUp({
        email: email.trim(), password, displayName: displayName.trim(),
      });
      if (needsEmailConfirmation) setConfirmationSent(true);
      else navigate('/report', { replace: true });
    } catch (err) {
      setFormError(err.message || 'Could not create your account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmationSent) {
    return (
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Check your email</h1>
        <p role="status" className="mt-3 text-lg text-muted-foreground">
          We sent a confirmation link to <strong>{email}</strong>. Open it, then{' '}
          <Link to="/login" className="font-bold text-primary underline">log in</Link>.
        </p>
      </div>
    );
  }

  const field = (id, label, props, error) => (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...props} />
      {error && <p id={`${id}-error`} className="text-sm font-bold text-red-600 dark:text-red-400 fr-error-in">{error}</p>}
    </div>
  );

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Create an account</h1>
      <p className="mt-2 text-muted-foreground">An account lets you submit flood reports. Your email is never shown publicly.</p>

      {!isConfigured && (
        <Alert role="alert" className="mt-4 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300">
          <AlertDescription className="text-amber-700 dark:text-amber-300">
            Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in client/.env.
          </AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        {field('displayName', 'Display name (optional)', {
          type: 'text', autoComplete: 'nickname', value: displayName, onChange: (e) => setDisplayName(e.target.value),
        }, errors.displayName)}
        {field('email', 'Email', {
          type: 'email', autoComplete: 'email', value: email, onChange: (e) => setEmail(e.target.value),
        }, errors.email)}
        {field('password', 'Password (8+ characters)', {
          type: 'password', autoComplete: 'new-password', value: password, onChange: (e) => setPassword(e.target.value),
        }, errors.password)}
        {field('confirm', 'Confirm password', {
          type: 'password', autoComplete: 'new-password', value: confirm, onChange: (e) => setConfirm(e.target.value),
        }, errors.confirm)}

        {formError && (
          <Alert variant="destructive" role="alert">
            <AlertDescription className="text-red-600 dark:text-red-400">{formError}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={submitting || !isConfigured}>
          {submitting ? 'Creating account…' : 'Sign up'}
        </Button>
      </form>

      <p className="mt-5">
        Already have an account? <Link to="/login" className="font-bold text-primary underline">Log in</Link>
      </p>
    </div>
  );
}
