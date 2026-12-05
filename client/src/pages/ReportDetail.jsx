import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchReport } from '../lib/api.js';
import { supabase } from '../lib/supabaseClient.js';
import { ArrowLeft } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import DepthBadge from '../components/dashboard/DepthBadge.jsx';
import MissionHeader from '../components/mission/MissionHeader.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { STATUS_LABELS } from '../lib/depth.js';

const DEPTH_LABELS = { ankle: 'Ankle deep', knee: 'Knee deep', waist: 'Waist deep', unknown: 'Depth not sure' };

/** Public page: anyone can open an approved report; owners can also open their own. */
export default function ReportDetail() {
  const { id } = useParams();
  usePageTitle('Report');
  const [state, setState] = useState({ loading: true, report: null, error: '' });

  useEffect(() => {
    let active = true;
    (async () => {
      setState({ loading: true, report: null, error: '' });
      try {
        const { data } = supabase ? await supabase.auth.getSession() : { data: {} };
        const { status, body } = await fetchReport(id, data.session?.access_token);
        if (!active) return;
        if (status === 200) setState({ loading: false, report: body.report, error: '' });
        else if (status === 404) setState({ loading: false, report: null, error: 'This report was not found or is no longer public.' });
        else setState({ loading: false, report: null, error: body.message || 'Could not load this report.' });
      } catch {
        if (active) setState({ loading: false, report: null, error: 'Network error. Please try again.' });
      }
    })();
    return () => { active = false; };
  }, [id]);

  if (state.loading) return <p role="status" className="p-6 text-center text-muted-foreground">Loading report…</p>;
  if (state.error) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Alert variant="destructive" role="alert">
          <AlertDescription className="text-red-600 dark:text-red-400">{state.error}</AlertDescription>
        </Alert>
        <Button asChild variant="outline">
          <Link to="/map"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back to the map</Link>
        </Button>
      </div>
    );
  }

  const r = state.report;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <MissionHeader title={DEPTH_LABELS[r.depth_category] ?? r.depth_category} description="Community observation. Not an official warning.">
        <div className="mt-3"><DepthBadge report={r} /></div>
      </MissionHeader>
      {r.is_demo && (
        <Alert role="note" className="border-amber-500/40 bg-amber-500/10">
          <AlertDescription className="font-bold text-amber-700 dark:text-amber-300">DEMO DATA: this is an example, not a real report.</AlertDescription>
        </Alert>
      )}
      <Card>
        <CardContent className="space-y-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            <dt className="text-muted-foreground">Reference</dt><dd><code>{r.id}</code></dd>
            <dt className="text-muted-foreground">Location</dt><dd>{r.latitude.toFixed(5)}, {r.longitude.toFixed(5)}</dd>
            <dt className="text-muted-foreground">Observed</dt><dd>{new Date(r.observed_at).toLocaleString()}</dd>
            <dt className="text-muted-foreground">Status</dt><dd>{STATUS_LABELS[r.status] ?? r.status}</dd>
            <dt className="text-muted-foreground">Expires</dt><dd>{new Date(r.expires_at).toLocaleString()}</dd>
          </dl>
          {r.description && <p className="rounded-lg bg-muted p-3">{r.description}</p>}
          {r.photo_url && <img src={r.photo_url} alt="Photo submitted with this flood report" className="max-h-96 rounded-lg border" />}
        </CardContent>
      </Card>
      <Button asChild variant="outline">
        <Link to="/map"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back to the map</Link>
      </Button>
    </div>
  );
}
