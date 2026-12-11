import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Database, FlaskConical, ShieldCheck } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useOptionalAuth } from '../context/AuthContext.jsx';
import { createSimulation, fetchAdminOverview } from '../lib/api.js';

const TYPES = [
  { value: 'fake_rain', label: 'Fake rain' },
  { value: 'high_tide', label: 'High tide' },
  { value: 'waterlogging', label: 'Waterlogging' },
];

export default function AdminPage() {
  usePageTitle('Admin operations');
  const auth = useOptionalAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('Chattogram rainfall drill');
  const [area, setArea] = useState('Chattogram');
  const [type, setType] = useState('fake_rain');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const token = auth?.session?.access_token;
    if (!token) { setLoading(false); setError('Sign in with an administrator account to access this console.'); return; }
    setLoading(true); setError('');
    try { setData(await fetchAdminOverview(token)); }
    catch (err) { setError(err.message || 'Admin data could not be loaded.'); }
    finally { setLoading(false); }
  }, [auth?.session?.access_token]);

  useEffect(() => { load(); }, [load]);

  async function runScenario(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const result = await createSimulation({
        accessToken: auth.session.access_token,
        scenario: { name, area_name: area, scenario_type: type, active, payload: { rainfall_mm_per_hour: type === 'fake_rain' ? 35 : null, tide_level: type === 'high_tide' ? 'high' : null, note: 'Isolated training scenario. Does not create public flood reports.' } },
      });
      setNotice(`Simulation scenario created: ${result.scenario.id}`);
      await load();
    } catch (err) { setError(err.message || 'Could not create simulation.'); }
    finally { setBusy(false); }
  }

  const counts = data?.report_counts ?? {};
  return (
    <div className="space-y-4 fr-enter">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Restricted operations · server authorization</p>
        <h1 className="mt-1 text-2xl font-bold">Admin operations console</h1>
        <p className="text-sm text-muted-foreground">Every data request is verified by the API against the database profile role. A hidden frontend route is not treated as security.</p>
      </div>

      <Alert className="border-amber-500/60 bg-amber-500/10">
        <FlaskConical className="h-4 w-4 text-amber-600" />
        <AlertDescription><strong>SIMULATION CONTROL ZONE</strong> — scenario records are isolated from real reports and must never be interpreted as current flood observations.</AlertDescription>
      </Alert>

      {error && <Alert variant="destructive"><AlertTriangle className="h-4 w-4" /><AlertDescription>{error}</AlertDescription></Alert>}
      {notice && <Alert><AlertDescription>{notice}</AlertDescription></Alert>}
      {loading && <p className="text-sm text-muted-foreground">Loading protected admin data…</p>}

      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Real reports', data.total_real_reports],
              ['Active', counts.active ?? 0],
              ['Cleared', counts.cleared ?? 0],
              ['Verified places', data.verified_places ?? 0],
            ].map(([label, value]) => <Card key={label}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{value}</p></CardContent></Card>)}
          </div>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Database className="h-4 w-4" />Report confirmation statistics</CardTitle><CardDescription>Counts from stored verification votes. Real report aggregate excludes is_demo rows.</CardDescription></CardHeader>
            <CardContent className="grid grid-cols-3 gap-3">
              {Object.entries(data.confirmations ?? {}).map(([key, value]) => <div key={key} className="rounded-lg border p-3"><p className="text-xs capitalize text-muted-foreground">{key}</p><p className="text-xl font-semibold">{value}</p></div>)}
            </CardContent>
          </Card>
        </>
      )}

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" />Create isolated simulation</CardTitle><CardDescription>Does not insert into reports, alter live route scores, send notifications, or change public map data.</CardDescription></CardHeader>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={runScenario}>
            <div className="space-y-1"><Label htmlFor="scenario-name">Scenario name</Label><Input id="scenario-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={160} /></div>
            <div className="space-y-1"><Label htmlFor="scenario-area">Area</Label><Input id="scenario-area" value={area} onChange={(e) => setArea(e.target.value)} required maxLength={120} /></div>
            <div className="space-y-1"><Label htmlFor="scenario-type">Scenario</Label><select id="scenario-type" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={type} onChange={(e) => setType(e.target.value)}>{TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />Mark scenario active (simulation only)</label>
            <div className="sm:col-span-2"><Button disabled={busy || !auth?.session?.access_token}>{busy ? 'Creating…' : 'Create simulation scenario'}</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Saved simulation scenarios</CardTitle><CardDescription>Training data only. These scenarios are not used as verified flood reports.</CardDescription></CardHeader>
        <CardContent className="space-y-2">
          {(data?.simulations ?? []).length === 0 && <p className="text-sm text-muted-foreground">No scenarios saved.</p>}
          {(data?.simulations ?? []).map((scenario) => <div key={scenario.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"><div><p className="font-semibold">{scenario.name}</p><p className="text-xs text-muted-foreground">{scenario.area_name} · {scenario.scenario_type}</p></div><span className="rounded-full bg-amber-500/10 px-2 py-1 text-[10px] font-bold">SIMULATION {scenario.is_active ? 'ACTIVE' : 'SAVED'}</span></div>)}
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">Last generated: {data?.generated_at ? new Date(data.generated_at).toLocaleString() : 'Not loaded'}. {data?.note}</p>
    </div>
  );
}
