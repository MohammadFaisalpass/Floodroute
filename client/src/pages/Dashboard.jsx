import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, ArrowRight, CheckCircle2, CloudRain, Compass, RefreshCw, Route as RouteIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusPill } from '@/components/ui/floodroute-primitives';
import AreaForecast from '../components/AreaForecast.jsx';
import DepartureSuggestion from '../components/DepartureSuggestion.jsx';
import MapView from '../components/MapView.jsx';
import ReportDetailPanel from '../components/ReportDetailPanel.jsx';
import AreaTrendChart from '../components/dashboard/AreaTrendChart.jsx';
import { AttentionCard, useNewDeepReportToasts } from '../components/dashboard/Attention.jsx';
import DashboardFilters from '../components/dashboard/DashboardFilters.jsx';
import LegendDialog from '../components/dashboard/LegendDialog.jsx';
import ReportsTable from '../components/dashboard/ReportsTable.jsx';
import SafeRoutePanel from '../components/dashboard/SafeRoutePanel.jsx';
import StatusBand from '../components/dashboard/StatusBand.jsx';
import KPIWidget from '../components/mission/KPIWidget.jsx';
import MissionHeader from '../components/mission/MissionHeader.jsx';
import { useMapReports } from '../hooks/useMapReports.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { fetchAreaForecast } from '../lib/api.js';
import { BANGLADESH_BOUNDS, BANGLADESH_DIVISIONS } from '../lib/bangladeshGeo.js';
import { DEPTH_ORDER, isLiveStatus } from '../lib/depth.js';
import { PILOT_LOCATIONS } from '../lib/pilot.js';

const PAGE_SIZE = 100;
const MAX_SIZE = 500;
const STATUS_MODES = { active: ['active'], history: ['active', 'expired', 'cleared'] };

export default function Dashboard() {
  usePageTitle('Dashboard');
  const [bounds, setBounds] = useState(null);
  const [filters, setFilters] = useState({ depths: [...DEPTH_ORDER], statusMode: 'active', demo: 'include' });
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState(null);
  const [flyTarget, setFlyTarget] = useState(null);
  const [activeZone, setActiveZone] = useState({
    key: 'chattogram',
    name: 'Chattogram',
    lat: 22.3569,
    lng: 91.7832,
  });
  const [forecastState, setForecastState] = useState({ loading: true, data: null, error: '' });

  const noDepthSelected = filters.depths.length === 0;
  const { reports, pagination, generatedAt, loading, error, hasLoaded, live, refresh } = useMapReports({
    bounds,
    depths: filters.depths,
    statuses: STATUS_MODES[filters.statusMode],
    demo: filters.demo,
    limit,
    enabled: !noDepthSelected,
  });

  useEffect(() => {
    if (bounds) return undefined;
    const timer = setTimeout(() => {
      setBounds((prev) => prev ?? BANGLADESH_BOUNDS);
    }, 600);
    return () => clearTimeout(timer);
  }, [bounds]);

  useEffect(() => {
    if (typeof fetchAreaForecast !== 'function') {
      setForecastState({ loading: false, data: null, error: '' });
      return undefined;
    }
    const controller = new AbortController();
    setForecastState({ loading: true, data: null, error: '' });
    const params = activeZone.key === 'chattogram'
      ? { area: 'chattogram' }
      : { lat: activeZone.lat, lng: activeZone.lng };
    fetchAreaForecast(params, controller.signal)
      .then((data) => setForecastState({ loading: false, data, error: '' }))
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setForecastState({ loading: false, data: null, error: err.message || 'Area forecast unavailable.' });
      });
    return () => controller.abort();
  }, [activeZone]);

  const visibleReports = noDepthSelected ? [] : reports;
  const pending = !hasLoaded && !noDepthSelected && !error;
  const hasDemo = visibleReports.some((r) => r.is_demo);
  useNewDeepReportToasts(visibleReports, hasLoaded);

  const kpis = useMemo(() => {
    const active = visibleReports.filter((r) => isLiveStatus(r.status));
    const photoSupported = active.filter((r) => r.has_photo).length;
    const critical = active.filter((r) => r.depth_category === 'knee' || r.depth_category === 'waist').length;
    const rain3h = forecastState.data?.weather?.available
      ? (forecastState.data.weather.summary?.next_3h_mm ?? 0)
      : 0;
    return { totalActive: active.length, photoSupported, critical, rain3h };
  }, [visibleReports, forecastState.data]);

  const selectedSummary = useMemo(() => {
    if (!selected) return null;
    return visibleReports.find((r) => r.id === selected.id) ?? selected.summary;
  }, [selected, visibleReports]);

  const handleSelect = useCallback(
    (id) => {
      const summary = visibleReports.find((r) => r.id === id);
      if (summary) setSelected({ id, summary });
    },
    [visibleReports],
  );

  const showOnMap = useCallback((r) => {
    setSelected({ id: r.id, summary: r });
    setFlyTarget({ latitude: r.latitude, longitude: r.longitude, zoom: 16, key: `${r.id}-${Date.now()}` });
    document.getElementById('dashboard-map')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleFiltersChange = (next) => {
    setFilters(next);
    setLimit(PAGE_SIZE);
  };

  const jumpToZone = (zone) => {
    const lat = zone.latitude ?? zone.lat;
    const lng = zone.longitude ?? zone.lng;
    setActiveZone({ key: zone.key, name: zone.name, lat, lng });
    setFlyTarget({
      latitude: lat,
      longitude: lng,
      zoom: zone.zoom ?? 12,
      key: `${zone.key}-${Date.now()}`,
    });
  };

  return (
    <div className="space-y-4 fr-enter">
      <MissionHeader
        eyebrow="Intelligence Overview · Bangladesh"
        title="Flood Dashboard"
        description="Community flood reports and contextual forecasts · Not official warnings or a safety guarantee."
        badge={
          <StatusPill
            status={live}
            label={live === 'realtime' ? 'Realtime' : live === 'polling' ? '60s Poll' : 'Connecting'}
          />
        }
        actions={
          <>
            <LegendDialog />
            <Button asChild variant="default" size="sm" className="h-8">
              <Link to="/routes">
                <RouteIcon className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Compare routes
              </Link>
            </Button>
            <Button variant="outline" size="sm" className="h-8" onClick={refresh}>
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading && hasLoaded ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </Button>
          </>
        }
      />

      {/* Row 1: Animated KPI Telemetry Strip */}
      <section aria-label="Key intelligence metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KPIWidget
          label="Active reports"
          value={kpis.totalActive}
          icon={Activity}
          subtitle="Within current map viewport"
          accentClass="before:bg-primary/70"
          className="fr-stagger-1"
        />
        <KPIWidget
          label="Photo-supported"
          value={kpis.photoSupported}
          icon={CheckCircle2}
          iconClass="text-emerald-500"
          subtitle="Includes uploaded photo"
          accentClass="before:bg-emerald-500/70"
          className="fr-stagger-2"
        />
        <KPIWidget
          label="Critical (knee/waist)"
          value={kpis.critical}
          icon={AlertTriangle}
          iconClass="text-orange-500"
          valueClass="text-orange-500 dark:text-orange-400"
          subtitle="High vehicle & foot risk"
          accentClass="before:bg-orange-500/70"
          className="fr-stagger-3"
        />
        <KPIWidget
          label="Next 3 h rainfall"
          value={kpis.rain3h}
          decimals={1}
          suffix=" mm"
          rawText={forecastState.data?.weather?.available ? undefined : '—'}
          icon={CloudRain}
          iconClass="text-sky-500"
          valueClass="text-primary"
          subtitle={`${forecastState.data?.area?.name ?? activeZone.name} · Open-Meteo`}
          accentClass="before:bg-sky-500/70"
          className="fr-stagger-4"
        />
      </section>

      {/* Filter & Nationwide Division / Area Quick-Jump Toolbar */}
      <section
        aria-label="Filters and area jump"
        className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border bg-card/80 px-3.5 py-2.5"
      >
        <DashboardFilters filters={filters} onChange={handleFiltersChange} />
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Jump to an area" role="group">
          <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
            <Compass className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Jump to
          </span>
          {BANGLADESH_DIVISIONS.map((div) => (
            <Button
              key={div.key}
              variant={activeZone.key === div.key ? 'default' : 'outline'}
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => jumpToZone(div)}
            >
              {div.name}
            </Button>
          ))}
          {PILOT_LOCATIONS.filter((p) => p.key !== 'chattogram' && !BANGLADESH_DIVISIONS.some((d) => d.key === p.key)).map((place) => (
            <Button
              key={place.key}
              variant={activeZone.key === place.key ? 'default' : 'ghost'}
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => jumpToZone({ ...place, zoom: place.zoom ?? 15 })}
            >
              {place.name}
            </Button>
          ))}
        </div>
      </section>

      {hasDemo && (
        <p role="note" className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-200">
          <span className="font-bold">Some markers are DEMO data.</span> They have a dashed outline and are examples only.
        </p>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-red-700 dark:text-red-200">
          <p className="font-bold">The dashboard could not load reports.</p>
          <p className="text-sm">{error}</p>
          <Button variant="destructive" size="sm" className="mt-2" onClick={refresh}>
            Try again
          </Button>
        </div>
      )}

      {/* Row 2: 12-Column Bento Operations Grid */}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        {/* Left/Center 7 Columns: Live 3D Map + Analytics Chart */}
        <div className="space-y-4 lg:col-span-7">
          <Card id="dashboard-map" className="scroll-mt-20 overflow-hidden shadow-xs">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Live Geospatial View</CardTitle>
                  <CardDescription className="text-xs" aria-live="polite">
                    {noDepthSelected
                      ? 'Select at least one water depth to see reports.'
                      : pending
                        ? 'Loading reports…'
                        : `${visibleReports.length} report${visibleReports.length === 1 ? '' : 's'} in viewport`}
                  </CardDescription>
                </div>
                <Link to="/map" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                  Full-screen map <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 p-3 pt-0 sm:p-4 sm:pt-0">
              <div role="region" aria-label="Interactive flood map">
                <MapView
                  reports={visibleReports}
                  selectedId={selectedSummary?.id}
                  onSelect={handleSelect}
                  onBoundsChange={setBounds}
                  flyTarget={flyTarget}
                />
              </div>
              {pagination?.has_more && (
                <p className="rounded-lg border border-border bg-secondary/50 p-2.5 text-xs">
                  Showing {visibleReports.length} newest reports;{' '}
                  {limit < MAX_SIZE ? (
                    <button
                      type="button"
                      onClick={() => setLimit((l) => Math.min(l + PAGE_SIZE, MAX_SIZE))}
                      className="font-bold text-primary underline"
                    >
                      load more
                    </button>
                  ) : (
                    <span>zoom in to see every report.</span>
                  )}
                </p>
              )}
            </CardContent>
          </Card>

          <AreaTrendChart reports={visibleReports} forecast={forecastState.data} loading={forecastState.loading} />
        </div>

        {/* Right 5 Columns: Contextual Intelligence Stack */}
        <div className="space-y-4 lg:col-span-5">
          {selectedSummary ? (
            <ReportDetailPanel summary={selectedSummary} onClose={() => setSelected(null)} onChanged={refresh} />
          ) : (
            <AttentionCard
              reports={visibleReports}
              loading={pending}
              noDepthSelected={noDepthSelected}
              onPick={showOnMap}
            />
          )}

          <StatusBand reports={visibleReports} generatedAt={generatedAt} live={live} pending={pending} />

          <AreaForecast
            areaName={forecastState.data?.area?.name ?? activeZone.name}
            forecast={forecastState.data}
            loading={forecastState.loading}
            error={forecastState.error}
          />

          <DepartureSuggestion
            suggestion={forecastState.data?.departure_suggestion}
            loading={forecastState.loading}
          />

          <SafeRoutePanel />
        </div>
      </div>

      {/* Row 3: Full-Width Dense Reports Table */}
      <section aria-label="Reports in view" className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-bold tracking-tight text-foreground">
            Reports in viewport ({visibleReports.length})
          </h2>
          <p className="text-xs text-muted-foreground">Select a row to focus the 3D map and open incident details.</p>
        </div>
        <ReportsTable
          reports={visibleReports}
          pending={pending}
          selectedId={selectedSummary?.id}
          onShowOnMap={showOnMap}
        />
      </section>
    </div>
  );
}
