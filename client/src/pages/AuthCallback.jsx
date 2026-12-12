import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useAuth } from '../context/AuthContext.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';

/**
 * Supabase invite/confirmation links return here. The Supabase client has
 * detectSessionInUrl enabled, so it exchanges the callback URL for a session.
 * Wait for AuthProvider to finish restoring that session before navigating.
 */
export default function AuthCallback() {
  usePageTitle('Complete your invitation');
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (user) {
      navigate('/dashboard', { replace: true });
    } else {
      setFailed(true);
    }
  }, [loading, user?.id, navigate]);

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Complete your invitation</h1>
      {!failed ? (
        <p role="status" className="mt-3 text-muted-foreground">
          Verifying your secure invitation link and opening FloodRoute…
        </p>
      ) : (
        <>
          <Alert variant="destructive" role="alert" className="mt-4">
            <AlertDescription>
              This invitation link could not establish a session. It may have expired or already been used. Ask the FloodRoute administrator to send a new invitation.
            </AlertDescription>
          </Alert>
          <Button asChild className="mt-5 w-full"><Link to="/login">Go to login</Link></Button>
        </>
      )}
    </div>
  );
}
