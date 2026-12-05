import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/** Drop this into your existing header/navbar. */
export default function AuthNav() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  if (loading) return null;

  if (!user) {
    return (
      <div className="flex items-center gap-3 text-sm">
        <Link className="font-medium text-sky-700 hover:underline" to="/login">Log in</Link>
        <Link className="rounded bg-sky-700 px-3 py-1.5 font-medium text-white hover:bg-sky-800" to="/signup">
          Sign up
        </Link>
      </div>
    );
  }

  async function handleLogout() {
    setBusy(true);
    try {
      await signOut();
      navigate('/', { replace: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      <Link className="font-medium text-sky-700 hover:underline" to="/report">Report flooding</Link>
      <span className="hidden text-slate-600 sm:inline" title={user.email}>{user.email}</span>
      <button
        type="button"
        onClick={handleLogout}
        disabled={busy}
        className="rounded border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-100 disabled:opacity-60"
      >
        {busy ? 'Logging out…' : 'Log out'}
      </button>
    </div>
  );
}
