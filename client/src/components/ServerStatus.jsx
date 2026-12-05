import { CircleCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getHealth } from '../lib/api.js';
import { useAsync } from '../hooks/useAsync.js';
import LoadingState from './LoadingState.jsx';
import ErrorState from './ErrorState.jsx';

/** Calls GET /api/health to confirm the app can reach the Express server (no CORS errors). */
export default function ServerStatus() {
  const { status, data, error, retry } = useAsync((signal) => getHealth({ signal }), []);

  return (
    <Card aria-labelledby="server-status-title" role="region">
      <CardHeader>
        <CardTitle id="server-status-title" className="text-lg">
          Server connection
        </CardTitle>
        <CardDescription>Checks that this app can reach the FloodRoute server.</CardDescription>
      </CardHeader>
      <CardContent>
        {status === 'loading' && <LoadingState label="Contacting the server..." />}

        {status === 'error' && (
          <ErrorState title="Server not reachable" message={error?.message} onRetry={retry} />
        )}

        {status === 'success' && (
          <div role="status">
            <p className="flex items-center gap-2 font-bold text-passable">
              <CircleCheck className="h-5 w-5" aria-hidden="true" />
              Server is reachable
            </p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-ink/80">
              <dt>Service</dt>
              <dd>{data.service}</dd>
              <dt>Environment</dt>
              <dd>{data.environment}</dd>
              <dt>Database</dt>
              <dd>{data.supabaseConfigured ? 'Configured' : 'Not configured yet'}</dd>
            </dl>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
