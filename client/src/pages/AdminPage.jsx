import { useCallback, useEffect, useState } from 'react';
import { BANGLADESH_DISTRICTS, BANGLADESH_DIVISIONS, findBangladeshPlace } from '../lib/bangladeshGeo.js';
import { AlertTriangle, Database, FlaskConical, ShieldCheck } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { supabase } from '../lib/supabaseClient.js';
import AdminUsersPanel from '../components/AdminUsersPanel.jsx';
import { useOptionalAuth } from '../context/AuthContext.jsx';
import { createSimulation, createVerifiedPlace, deleteReport, deleteSimulation, fetchAdminHeatmap, fetchAdminOverview, fetchAdminTrends, fetchModerationQueue, moderateReport, setSimulationActive } from '../lib/api.js';

const TYPES = [
  { value: 'fake_rain', label: 'Fake rain' },
  { value: 'high_tide', label: 'High tide' },
  { value: 'waterlogging', label: 'Waterlogging' },
];

export default function AdminPage() {
  usePageTitle('Admin operations');
  const auth = useOptionalAuth();
  const [data, setData] = useState(null);
  const [heatmap, setHeatmap] = useState([]);
  const [trends, setTrends] = useState([]);
  const [moderation, setModeration] = useState([]);
  const [placeName, setPlaceName] = useState('');
  const [placeType, setPlaceType] = useState('shelter');
  const [placeLat, setPlaceLat] = useState('');
  const [placeLng, setPlaceLng] = useState('');
  const [placeSource, setPlaceSource] = useState('');
  const [placeAddress, setPlaceAddress] = useState('');
  const [placeSourceUrl, setPlaceSourceUrl] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('Chattogram rainfall drill');
  const [area, setArea] = useState('Chattogram');
  const [type, setType] = useState('fake_rain');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [simulationMapUrl, setSimulationMapUrl] = useState('');
  const [roleStatus, setRoleStatus] = useState('checking');

  useEffect(() => {
    let cancelled = false;
    if (!auth?.user) { setRoleStatus('anonymous'); return undefined; }
    setRoleStatus('checking');
    supabase.from('profiles').select('role').eq('id', auth.user.id).maybeSingle().then(({ data: profile, error: profileError }) => {
      if (cancelled) return;
      setRoleStatus(!profileError && profile?.role === 'admin' ? 'admin' : 'denied');
    }).catch(() => { if (!cancelled) setRoleStatus('denied'); });
    return () => { cancelled = true; };
  }, [auth?.user?.id]);

  const load = useCallback(async () => {
    const token = auth?.session?.access_token;
    if (!token || roleStatus !== 'admin') { setLoading(false); return; }
    setLoading(true); setError('');
    const results = await Promise.allSettled([
      fetchAdminOverview(token), fetchAdminHeatmap(token), fetchAdminTrends(token), fetchModerationQueue(token),
    ]);
    const [overview, mapData, trendData, queue] = results;
    if (overview.status === 'fulfilled') setData(overview.value);
    else setError((previous) => [previous, `Overview: ${overview.reason?.message || 'unavailable'}`].filter(Boolean).join(' · '));
    if (mapData.status === 'fulfilled') setHeatmap(mapData.value.cells ?? []);
    else setError((previous) => [previous, `Heatmap: ${mapData.reason?.message || 'unavailable'}`].filter(Boolean).join(' · '));
    if (trendData.status === 'fulfilled') setTrends(trendData.value.days ?? []);
    else setError((previous) => [previous, `Trends: ${trendData.reason?.message || 'unavailable'}`].filter(Boolean).join(' · '));
    if (queue.status === 'fulfilled') setModeration(queue.value.reports ?? []);
    else setError((previous) => [previous, `Moderation queue: ${queue.reason?.message || 'unavailable'}`].filter(Boolean).join(' · '));
    setLoading(false);
  }, [auth?.session?.access_token, roleStatus]);

  useEffect(() => { load(); }, [load]);

  async function moderate(reportId, action) {
    const key = `${reportId}:${action}`;
    if (actionBusy) return;
    setActionBusy(key); setError(''); setNotice('');
    try {
      const result = await moderateReport({ accessToken: auth.session.access_token, reportId, action });
      setNotice(`Report ${reportId} updated: ${result.status || action}.`);
      await load();
    } catch (err) {
      setError(err.message || 'Moderation action failed.');
    } finally {
      setActionBusy('');
    }
  }

  async function permanentlyDeleteReport(report) {
    if (actionBusy) return;
    const confirmed = window.confirm('Permanently delete this report and its verification history? This cannot be undone.');
    if (!confirmed) return;
    setActionBusy(`report-delete:${report.id}`); setError(''); setNotice('');
    try {
      await deleteReport({ accessToken: auth.session.access_token, reportId: report.id });
      setModeration((current) => current.filter((item) => item.id !== report.id));
      setNotice('Report permanently deleted and deletion recorded in the audit log.');
      await load();
    } catch (err) {
      setError(err.message || 'Report could not be permanently deleted.');
    } finally {
      setActionBusy('');
    }
  }

  async function savePlace(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await createVerifiedPlace({ accessToken: auth.session.access_token, place: { name: placeName, type: placeType, latitude: Number(placeLat), longitude: Number(placeLng), address: placeAddress, source_name: placeSource, source_url: placeSourceUrl || null, last_verified_at: new Date().toISOString() } });
      setNotice('Verified facility added with source and verification timestamp.'); setPlaceName(''); setPlaceLat(''); setPlaceLng(''); setPlaceAddress(''); setPlaceSource(''); setPlaceSourceUrl(''); await load();
    } catch (err) { setError(err.message || 'Facility could not be saved.'); }
    finally { setBusy(false); }
  }

  async function toggleScenario(scenario) {
    if (actionBusy) return;
    setActionBusy(`simulation:${scenario.id}`); setError(''); setNotice('');
    try {
      const nextActive = !scenario.is_active;
      await setSimulationActive({ accessToken: auth.session.access_token, scenarioId: scenario.id, active: nextActive });
      setNotice(`Simulation "${scenario.name}" ${nextActive ? 'activated' : 'deactivated'} successfully. This changes simulation state only; real reports remain untouched.`);
      await load();
    } catch (err) {
      setError(err.message || 'Simulation update failed.');
    } finally {
      setActionBusy('');
    }
  }

  async function removeScenario(scenario) {
    if (actionBusy) return;
    const confirmed = window.confirm(`Permanently delete simulation "${scenario.name}"? This cannot be undone.`);
    if (!confirmed) return;
    setActionBusy(`delete:${scenario.id}`); setError(''); setNotice('');
    try {
      await deleteSimulation({ accessToken: auth.session.access_token, scenarioId: scenario.id });
      setData((current) => current ? { ...current, simulations: (current.simulations ?? []).filter((item) => item.id !== scenario.id) } : current);
      setNotice(`Simulation "${scenario.name}" was permanently deleted from the database.`);
      await load();
    } catch (err) {
      setError(err.message || 'Simulation could not be permanently deleted.');
    } finally {
      setActionBusy('');
    }
  }

  async function runScenario(event) {
    event.preventDefault();
    const selectedArea = findBangladeshPlace(area);
    if (!selectedArea) {
      setError('Choose an exact Bangladesh district or division from the suggestions so the simulation can be placed on the map.');
      return;
    }
    setBusy(true); setError(''); setNotice(''); setSimulationMapUrl('');
    try {
      const result = await createSimulation({
        accessToken: auth.session.access_token,
        scenario: { name, area_name: selectedArea.name, scenario_type: type, active, payload: { latitude: selectedArea.lat, longitude: selectedArea.lng, rainfall_mm_per_hour: type === 'fake_rain' ? 35 : null, tide_level: type === 'high_tide' ? 'high' : null, waterlogging_level: type === 'waterlogging' ? 'moderate' : null, note: 'Visual-only training overlay. Does not create public flood reports or affect route scores.' } },
      });
      setNotice(`Simulation scenario created for ${selectedArea.name}: ${result.scenario.id}. ${active ? 'It is active on the public map.' : 'Activate it from Saved simulation scenarios to display it.'}`);
      if (active) setSimulationMapUrl(`/map?area=${encodeURIComponent(selectedArea.key)}`);
      await load();
    } catch (err) { setError(err.message || 'Could not create simulation.'); }
    finally { setBusy(false); }
  }

  const counts = data?.report_counts ?? {};
  if (!auth?.user) return <div className="mx-auto max-w-xl space-y-3 rounded-xl border p-6"><h1 className="text-2xl font-bold">Administrator access</h1><p className="text-sm text-muted-foreground">Sign in through the dedicated administrator portal to review reports and manage users.</p><a href="/admin/login" className="inline-flex rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Administrator login</a></div>;
  if (roleStatus === 'checking') return <p role="status" className="p-6 text-center text-muted-foreground">Verifying administrator permissions…</p>;
  if (roleStatus !== 'admin') return <div className="mx-auto max-w-xl space-y-3 rounded-xl border p-6"><h1 className="text-2xl font-bold">Administrator access denied</h1><p className="text-sm text-muted-foreground">This account is not assigned the Admin role. Your Citizen session remains active.</p><a href="/map" className="inline-flex rounded-md border px-4 py-2 text-sm font-semibold">Return to public map</a></div>;
  return (
    <div className="space-y-4 fr-enter">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Restricted operations · server authorization</p>
        <h1 className="mt-1 text-2xl font-bold">Admin operations console</h1>
        <p className="text-sm text-muted-foreground">Every data request is verified by the API against the database profile role. A hidden frontend route is not treated as security.</p>
      </div>

      <Alert className="border-amber-500/60 bg-amber-500/10">
        <FlaskConical className="h-4 w-4 text-amber-600" />
        <AlertDescription><strong>SIMULATION CONTROL ZONE</strong> — active scenarios appear as purple map overlays, remain isolated from real reports, and must never be interpreted as current flood observations.</AlertDescription>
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
          <div className="grid gap-3 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Reported hazard density</CardTitle><CardDescription>Approximate coordinate buckets from real reports only. Not a flood-extent or safety map.</CardDescription></CardHeader>
              <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {heatmap.slice(0, 12).map((cell) => <div key={`${cell.latitude}-${cell.longitude}`} className="rounded-lg border p-2"><p className="font-mono text-[10px] text-muted-foreground">{cell.latitude.toFixed(2)}, {cell.longitude.toFixed(2)}</p><p className="text-lg font-bold">{cell.total}</p><p className="text-[10px] text-muted-foreground">reported observations</p></div>)}
                {heatmap.length === 0 && <p className="text-xs text-muted-foreground">No real report density cells yet.</p>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>14-day report trend</CardTitle><CardDescription>Daily community observations, excluding demo records.</CardDescription></CardHeader>
              <CardContent className="space-y-2">
                {trends.map((day) => <div key={day.date} className="grid grid-cols-[5rem_1fr_2rem] items-center gap-2 text-xs"><span className="font-mono text-muted-foreground">{day.date.slice(5)}</span><div className="h-2 overflow-hidden rounded bg-secondary"><div className="h-full rounded bg-primary" style={{ width: `${Math.min(100, day.total * 10)}%` }} /></div><strong>{day.total}</strong></div>)}
                {trends.length === 0 && <p className="text-xs text-muted-foreground">No reports in the selected period.</p>}
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Database className="h-4 w-4" />Report confirmation statistics</CardTitle><CardDescription>Counts from stored verification votes. Real report aggregate excludes is_demo rows.</CardDescription></CardHeader>
            <CardContent className="grid grid-cols-3 gap-3">
              {Object.entries(data.confirmations ?? {}).map(([key, value]) => <div key={key} className="rounded-lg border p-3"><p className="text-xs capitalize text-muted-foreground">{key}</p><p className="text-xl font-semibold">{value}</p></div>)}
            </CardContent>
          </Card>
        </>
      )}

      <AdminUsersPanel />

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" />Create isolated simulation</CardTitle><CardDescription>Displays a clearly labeled purple overlay on the public map when active. It never inserts fake reports, alters route scores, or sends notifications.</CardDescription></CardHeader>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={runScenario}>
            <div className="space-y-1"><Label htmlFor="scenario-name">Scenario name</Label><Input id="scenario-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={160} /></div>
            <div className="space-y-1"><Label htmlFor="scenario-area">Area</Label><Input id="scenario-area" list="floodroute-simulation-areas" value={area} onChange={(e) => setArea(e.target.value)} required maxLength={120} />
              <datalist id="floodroute-simulation-areas">{[...BANGLADESH_DIVISIONS, ...BANGLADESH_DISTRICTS].map((item) => <option key={item.key} value={item.name} />)}</datalist></div>
            <div className="space-y-1"><Label htmlFor="scenario-type">Scenario</Label><select id="scenario-type" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={type} onChange={(e) => setType(e.target.value)}>{TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />Mark scenario active (simulation only)</label>
            <div className="sm:col-span-2"><Button type="submit" disabled={busy || !auth?.session?.access_token}>{busy ? 'Creating…' : 'Create simulation scenario'}</Button></div>
          </form>
        </CardContent>
      </Card>

      {simulationMapUrl && <Alert><AlertDescription>Simulation created. <a className="font-semibold underline" href={simulationMapUrl}>Open this simulation on the public map</a></AlertDescription></Alert>}

      <Card>
        <CardHeader><CardTitle>Verified facility directory curation</CardTitle><CardDescription>Only add a facility when its location and source have been checked. Verification time is recorded at submission.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={savePlace} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="facility-name">Facility name</Label><Input id="facility-name" value={placeName} onChange={(e) => setPlaceName(e.target.value)} required /></div>
            <div className="space-y-1"><Label htmlFor="facility-type">Type</Label><select id="facility-type" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={placeType} onChange={(e) => setPlaceType(e.target.value)}><option value="shelter">Shelter</option><option value="hospital">Hospital</option></select></div>
            <div className="space-y-1"><Label htmlFor="facility-lat">Latitude</Label><Input id="facility-lat" type="number" step="any" value={placeLat} onChange={(e) => setPlaceLat(e.target.value)} required /></div>
            <div className="space-y-1"><Label htmlFor="facility-lng">Longitude</Label><Input id="facility-lng" type="number" step="any" value={placeLng} onChange={(e) => setPlaceLng(e.target.value)} required /></div>
            <div className="space-y-1"><Label htmlFor="facility-address">Address</Label><Input id="facility-address" value={placeAddress} onChange={(e) => setPlaceAddress(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="facility-source">Verification source</Label><Input id="facility-source" value={placeSource} onChange={(e) => setPlaceSource(e.target.value)} required /></div>
            <div className="space-y-1 sm:col-span-2"><Label htmlFor="facility-url">Source URL (optional)</Label><Input id="facility-url" type="url" value={placeSourceUrl} onChange={(e) => setPlaceSourceUrl(e.target.value)} /></div>
            <div className="sm:col-span-2"><Button type="submit" disabled={busy || !auth?.session?.access_token}>Save verified facility</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Moderation queue</CardTitle><CardDescription>Only real, non-demo reports. Each action is checked by the server and written to the audit log.</CardDescription></CardHeader>
        <CardContent className="space-y-2">
          {moderation.length === 0 && <p className="text-sm text-muted-foreground">No real reports awaiting moderation.</p>}
          {moderation.map((report) => <div key={report.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"><div><p className="font-semibold capitalize">{report.depth_category} · {report.status}</p><p className="font-mono text-xs text-muted-foreground">{report.latitude.toFixed(4)}, {report.longitude.toFixed(4)} · {new Date(report.observed_at).toLocaleString()}</p></div><div className="flex gap-1">{report.status === 'approved' ? <Button type="button" size="sm" variant="outline" disabled>Approved</Button> : <Button type="button" size="sm" disabled={Boolean(actionBusy)} onClick={() => moderate(report.id, 'approve')}>{actionBusy === `${report.id}:approve` ? 'Saving…' : 'Approve'}</Button>}<Button type="button" size="sm" variant="outline" disabled={Boolean(actionBusy)} onClick={() => moderate(report.id, 'clear')}>{actionBusy === `${report.id}:clear` ? 'Saving…' : 'Clear'}</Button><Button type="button" size="sm" variant="outline" disabled={Boolean(actionBusy)} onClick={() => moderate(report.id, 'reject')}>{actionBusy === `${report.id}:reject` ? 'Saving…' : 'Reject'}</Button><Button type="button" size="sm" variant="destructive" disabled={Boolean(actionBusy)} onClick={() => permanentlyDeleteReport(report)}>{actionBusy === `report-delete:${report.id}` ? 'Deleting…' : 'Delete permanently'}</Button></div></div>)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Saved simulation scenarios</CardTitle><CardDescription>Training data only. These scenarios are not used as verified flood reports.</CardDescription></CardHeader>
        <CardContent className="space-y-2">
          {(data?.simulations ?? []).length === 0 && <p className="text-sm text-muted-foreground">No scenarios saved.</p>}
          {(data?.simulations ?? []).map((scenario) => <div key={scenario.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"><div><p className="font-semibold">{scenario.name}</p><p className="text-xs text-muted-foreground">{scenario.area_name} · {scenario.scenario_type}</p></div><div className="flex items-center gap-2"><span className="rounded-full bg-amber-500/10 px-2 py-1 text-[10px] font-bold">SIMULATION {scenario.is_active ? 'ACTIVE' : 'SAVED'}</span><Button type="button" size="sm" variant="outline" disabled={Boolean(actionBusy)} onClick={() => toggleScenario(scenario)}>{actionBusy === `simulation:${scenario.id}` ? 'Saving…' : scenario.is_active ? 'Deactivate' : 'Activate'}</Button><Button type="button" size="sm" variant="destructive" disabled={Boolean(actionBusy)} onClick={() => removeScenario(scenario)}>{actionBusy === `delete:${scenario.id}` ? 'Deleting…' : 'Delete permanently'}</Button></div></div>)}
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">Last generated: {data?.generated_at ? new Date(data.generated_at).toLocaleString() : 'Not loaded'}. {data?.note}</p>
    </div>
  );
}
