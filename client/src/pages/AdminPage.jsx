import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, ArrowUpRight, Database, Globe, ShieldCheck } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusPill } from '@/components/ui/floodroute-primitives';
import KPIWidget from '../components/mission/KPIWidget.jsx';
import MissionHeader from '../components/mission/MissionHeader.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { fetchNearbyReports, getHealth } from '../lib/api.js';
import { BANGLADESH_BOUNDS, BANGLADESH_DIVISIONS } from '../lib/bangladeshGeo.js';
import { DEPTH_META, DEPTH_ORDER, isLiveStatus } from '../lib/depth.js';

/**
 * Operations & Analytics Console.
 * Displays live API health and nationwide Bangladesh report statistics; moderation mutations
 * remain honestly gated until Phase 7 role-protected admin APIs are implemented.
 */
export default function AdminPage() {
  usePageTitle('Operations console');
  const [health, setHealth] = useState({ loading: true, data: null, error: '' });
  const [stats, setStats] = useState({ loading: true, reports: [], error: '' });
  const [scope, setScope] = useState('all');

  useEffect(() => {
    const controller = new AbortController();

    getHealth({ signal: controller.signal })
      .then((data) => setHealth({ loading: false, data, error: '' }))
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setHealth({ loading: false, data: null, error: err.message || 'API health unavailable.' });
      });

    fetchNearbyReports(
      {
        bounds: BANGLADESH_BOUNDS,
        statuses: ['active', 'expired', 'cleared'],
        demo: 'include',
        limit: 200,
      },
      controller.signal,
    )
      .then((res) => setStats({ loading: false, reports: res.reports ?? [], error: '' }))
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setStats({ loading: false, reports: [], error: err.message || 'Could not load report stats.' });
      });

    return () => controller.abort();
  }, []);

  const scopedReports = useMemo(() => {
    if (scope === 'all') return stats.reports;
    const div = BANGLADESH_DIVISIONS.find((d) => d.key === scope);
    if (!div) return stats.reports;
    return stats.reports.filter(
      (r) => Math.abs(r.latitude - div.lat) <= 1.2 && Math.abs(r.longitude - div.lng) <= 1.2,
    );
  }, [stats.reports, scope]);

  const activeCount = scopedReports.filter((r) => isLiveStatus(r.status)).length;
  const clearedCount = scopedReports.filter((r) => r.status === 'cleared').length;
  const photoCount = scopedReports.filter((r) => r.has_photo).length;
  const hotspots = scopedReports
    .filter((r) => isLiveStatus(r.status) && (r.depth_category === 'waist' || r.depth_category === 'knee'))
    .slice(0, 8);

  const depthBreakdown = useMemo(() => {
    const total = scopedReports.length || 1;
    return DEPTH_ORDER.map((key) => {
      const count = scopedReports.filter((r) => r.depth_category === key).length;
      return {
        key,
        label: DEPTH_META[key]?.label ?? key,
        count,
        pct: Math.round((count / total) * 100),
      };
    });
  }, [scopedReports]);

  return (
    <div className="space-y-4 fr-enter">
      <MissionHeader
        eyebrow="Operations & Analytics · Nationwide"
        title="Operations & Moderation Console"
        description="Live API health, Bangladesh-wide report telemetry, and role-gated moderation preview."
        badge={
          <StatusPill
            status={health.error ? 'offline' : 'online'}
            label={health.loading ? 'Checking API…' : health.error ? 'API Unreachable' : 'API Healthy'}
          />
        }
        actions={
          <Button asChild size="sm" variant="outline" className="h-8">
            <Link to="/map">Inspect Live Map</Link>
          </Button>
        }
      />

      <Alert role="note" className="border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200">
        <ShieldCheck className="h-4 w-4 text-amber-500" aria-hidden="true" />
        <AlertDescription className="text-xs">
          <span className="font-semibold">Moderation queue read-only preview:</span> Admin role verification,
          approve/reject/merge mutations, and audit logs are scheduled for Phase 7 backend implementation.
        </AlertDescription>
      </Alert>

      {/* Division Scope Filter */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-card/80 px-3 py-2" role="group" aria-label="Filter operations by division">
        <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
          <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Scope:
        </span>
        <Button
          size="sm"
          variant={scope === 'all' ? 'default' : 'outline'}
          className="h-7 px-2.5 text-xs"
          onClick={() => setScope('all')}
        >
          All Bangladesh
        </Button>
        {BANGLADESH_DIVISIONS.map((div) => (
          <Button
            key={div.key}
            size="sm"
            variant={scope === div.key ? 'default' : 'outline'}
            className="h-7 px-2.5 text-xs"
            onClick={() => setScope(div.key)}
          >
            {div.name}
          </Button>
        ))}
      </div>

      {/* KPI Telemetry Row */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KPIWidget
          label="API Environment"
          rawText={health.loading ? '…' : health.error ? 'Offline' : health.data?.environment || 'Online'}
          icon={Activity}
          subtitle={health.error || 'Express + Supabase'}
          accentClass="before:bg-primary/70"
          className="fr-stagger-1"
        />
        <KPIWidget
          label="Active reports"
          value={activeCount}
          icon={AlertTriangle}
          iconClass="text-orange-500"
          subtitle={scope === 'all' ? 'Bangladesh-wide bounds' : `${scope} division window`}
          accentClass="before:bg-orange-500/70"
          className="fr-stagger-2"
        />
        <KPIWidget
          label="Photo-supported"
          value={photoCount}
          icon={Database}
          iconClass="text-emerald-500"
          subtitle={`Of ${scopedReports.length} recent reports`}
          accentClass="before:bg-emerald-500/70"
          className="fr-stagger-3"
        />
        <KPIWidget
          label="Cleared reports"
          value={clearedCount}
          icon={ShieldCheck}
          iconClass="text-sky-500"
          subtitle="Last 24 h history"
          accentClass="before:bg-sky-500/70"
          className="fr-stagger-4"
        />
      </div>

      {/* 12-Col Analytics + Division Telemetry */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Depth Severity Distribution</CardTitle>
            <CardDescription className="text-xs">Breakdown across {scopedReports.length} fetched reports</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {depthBreakdown.map((item) => (
              <div key={item.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">{item.label}</span>
                  <span className="font-mono text-muted-foreground">
                    {item.count} ({item.pct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-300"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Bangladesh Division Reference Grid</CardTitle>
            <CardDescription className="text-xs">8 administrative divisions covered by MapLibre &amp; Open-Meteo</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {BANGLADESH_DIVISIONS.map((div) => (
                <li
                  key={div.key}
                  className="fr-card-interactive rounded-lg border border-border bg-secondary/40 p-2.5 text-xs"
                >
                  <p className="font-bold text-foreground">{div.name}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                    {div.lat.toFixed(2)}, {div.lng.toFixed(2)}
                  </p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Active Critical Hotspots Queue */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Active Critical Hotspots (knee/waist)</CardTitle>
          <CardDescription className="text-xs">Live active reports requiring attention</CardDescription>
        </CardHeader>
        <CardContent>
          {stats.error ? (
            <p className="text-xs text-red-500">{stats.error}</p>
          ) : hotspots.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
              No active knee/waist hotspots in the current scope.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {hotspots.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-foreground">{DEPTH_META[r.depth_category]?.label ?? r.depth_category}</p>
                      {r.is_demo && <Badge variant="outline" className="text-[10px]">DEMO</Badge>}
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {r.latitude.toFixed(4)}, {r.longitude.toFixed(4)} · {r.age_minutes} min ago
                    </p>
                  </div>
                  <Button asChild size="sm" variant="ghost" className="h-7 shrink-0 px-2 text-xs">
                    <Link to={`/reports/${r.id}`}>
                      Inspect <ArrowUpRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
