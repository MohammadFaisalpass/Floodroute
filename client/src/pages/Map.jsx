import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Clock, List, RefreshCw, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { EmptyState, ErrorState, FilterChip, StatusPill } from '@/components/ui/floodroute-primitives';
import { usePageTitle } from '../hooks/usePageTitle.js';
import LocationSearch from '../components/map/LocationSearch.jsx';
import MapView from '../components/MapView.jsx';
import MapLegend from '../components/MapLegend.jsx';
import MapFilters from '../components/MapFilters.jsx';
import ReportList from '../components/ReportList.jsx';
import ReportDetailPanel from '../components/ReportDetailPanel.jsx';
import { useMapReports } from '../hooks/useMapReports.js';
import {
  BANGLADESH_BOUNDS,
  BANGLADESH_CENTER,
  BANGLADESH_DISTRICTS,
  BANGLADESH_DIVISIONS,
  BANGLADESH_ZOOM,
  findBangladeshPlace,
} from '../lib/bangladeshGeo.js';
import { DEPTH_ORDER } from '../lib/depth.js';

const PAGE_SIZE = 100;
const MAX_PAGE_SIZE = 500;

const STATUS_MODES = {
  active: ['active'],
  history: ['active', 'expired', 'cleared'],
};

const TIME_WINDOWS = [
  { key: 'all', label: 'All live (3 h)', maxAgeMin: Infinity },
  { key: '30m', label: 'Last 30 min', maxAgeMin: 30 },
  { key: '90m', label: 'Last 90 min', maxAgeMin: 90 },
];

const LIVE_LABELS = {
  realtime: 'Live',
  polling: '60s poll',
  connecting: 'Connecting…',
};

export default function LiveMapPage() {
  usePageTitle('Bangladesh 3D Flood Map');
  const [searchParams] = useSearchParams();
  const [bounds, setBounds] = useState(null);
  const [filters, setFilters] = useState({ depths: [...DEPTH_ORDER], statusMode: 'active', demo: 'include' });
  const [timeWindow, setTimeWindow] = useState('all');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState(null);
  const [flyTarget, setFlyTarget] = useState(null);
  const [searchedPlace, setSearchedPlace] = useState(null);

  const [railOpen, setRailOpen] = useState(true);
  const [legendOpen, setLegendOpen] = useState(false);
  const [listSheetOpen, setListSheetOpen] = useState(false);

  useEffect(() => {
    const latParam = Number.parseFloat(searchParams.get('lat') ?? '');
    const lngParam = Number.parseFloat(searchParams.get('lng') ?? '');
    const zoomParam = Number.parseFloat(searchParams.get('zoom') ?? '');
    const labelParam = searchParams.get('label');
    if (Number.isFinite(latParam) && Number.isFinite(lngParam)) {
      const z = Number.isFinite(zoomParam) ? zoomParam : 14;
      setFlyTarget({
        latitude: latParam,
        longitude: lngParam,
        zoom: z,
        key: `coord-${latParam}-${lngParam}-${Date.now()}`,
      });
      setSearchedPlace({
        lat: latParam,
        lng: lngParam,
        label: labelParam || `${latParam.toFixed(4)}, ${lngParam.toFixed(4)}`,
      });
      return;
    }

    const areaParam = searchParams.get('area');
    if (!areaParam) return;
    const divMatch = BANGLADESH_DIVISIONS.find((d) => d.key === areaParam);
    const distMatch = BANGLADESH_DISTRICTS.find((d) => d.key === areaParam);
    const match = divMatch || distMatch;
    if (match) {
      setFlyTarget({
        latitude: match.lat,
        longitude: match.lng,
        zoom: divMatch ? 11 : 13,
        key: `url-${match.key}-${Date.now()}`,
      });
    }
  }, [searchParams]);

  useEffect(() => {
    if (bounds) return undefined;
    const timer = setTimeout(() => {
      setBounds((prev) => prev ?? BANGLADESH_BOUNDS);
    }, 600);
    return () => clearTimeout(timer);
  }, [bounds]);

  const noDepthSelected = filters.depths.length === 0;
  const statuses = STATUS_MODES[filters.statusMode];

  const { reports, simulations = [], pagination, generatedAt, cachedAt, stale, dataWarning, loading, error, hasLoaded, live, refresh } = useMapReports({
    bounds,
    depths: filters.depths,
    statuses,
    demo: filters.demo,
    limit,
    enabled: !noDepthSelected,
  });

  // Never render stale cached simulation overlays as if they were currently active.
  const activeSimulations = stale ? [] : simulations;

  const visibleReports = useMemo(() => {
    if (noDepthSelected) return [];
    const windowMeta = TIME_WINDOWS.find((w) => w.key === timeWindow);
    if (!windowMeta || !Number.isFinite(windowMeta.maxAgeMin)) return reports;
    return reports.filter((r) => (r.age_minutes ?? 0) <= windowMeta.maxAgeMin);
  }, [noDepthSelected, reports, timeWindow]);

  const simulationAreas = useMemo(() => activeSimulations.flatMap((scenario) => {
    const areaName = String(scenario.area_name || '').trim().toLocaleLowerCase();
    const match = findBangladeshPlace(areaName);
    if (!match) return [];
    return [{
      id: scenario.id,
      name: scenario.name,
      area_name: scenario.area_name,
      scenario_type: scenario.scenario_type,
      payload: scenario.payload ?? {},
      latitude: match.lat,
      longitude: match.lng,
    }];
  }), [activeSimulations]);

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

  const handleSelectFromList = useCallback(
    (id) => {
      const summary = visibleReports.find((r) => r.id === id);
      if (!summary) return;
      setSelected({ id, summary });
      setListSheetOpen(false);
      setFlyTarget({ latitude: summary.latitude, longitude: summary.longitude, zoom: 16, key: `${id}-${Date.now()}` });
    },
    [visibleReports],
  );

  const handleFiltersChange = (next) => {
    setFilters(next);
    setLimit(PAGE_SIZE);
  };

  const resetAllFilters = () => {
    setFilters({ depths: [...DEPTH_ORDER], statusMode: 'active', demo: 'include' });
    setTimeWindow('all');
    setLimit(PAGE_SIZE);
  };

  const hasActiveFilter =
    timeWindow !== 'all' ||
    filters.depths.length !== DEPTH_ORDER.length ||
    filters.statusMode !== 'active' ||
    filters.demo !== 'include';

  return (
    <div className="relative h-[calc(100vh-3.5rem)] w-full overflow-hidden">
      {activeSimulations.length > 0 && (
        <div className="pointer-events-none absolute left-1/2 top-3 z-30 w-[min(92vw,26rem)] -translate-x-1/2 rounded-xl border border-purple-400/60 bg-slate-950/90 p-3 text-xs text-white shadow-xl backdrop-blur">
          <div className="flex items-center justify-between gap-2">
            <strong className="tracking-[0.16em] text-purple-200">SIMULATION MODE ACTIVE</strong>
            <span className="rounded bg-purple-400/20 px-2 py-0.5 font-bold text-purple-100">{activeSimulations.length} ACTIVE</span>
          </div>
          <p className="mt-1 text-purple-100/80">Training overlay only · not a verified flood warning · real route scores are unchanged.</p>
          <div className="mt-2 space-y-1">
            {activeSimulations.slice(0, 3).map((scenario) => <p key={scenario.id} className="truncate"><span className="font-semibold">{scenario.area_name}</span> · {scenario.name} · {scenario.scenario_type.replaceAll('_', ' ')}</p>)}
          </div>
        </div>
      )}
            <div role="region" aria-label="Interactive 3D flood map of Bangladesh. Use List view for a text version." className="h-full w-full">
        <MapView
          reports={visibleReports}
          simulationAreas={simulationAreas}
          selectedId={selectedSummary?.id}
          onSelect={handleSelect}
          onBoundsChange={setBounds}
          flyTarget={flyTarget}
          searchedPlace={searchedPlace}
          fullViewport
        />
      </div>

      {/* Floating Top-Left Rail Toggle + Bangladesh Search + Status */}
      <div className="pointer-events-none absolute left-3 top-3 z-20 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={railOpen ? 'default' : 'outline'}
          onClick={() => setRailOpen((v) => !v)}
          className="pointer-events-auto h-8 gap-1.5 shadow-md"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Filters</span>
        </Button>

        <div className="pointer-events-auto w-64 sm:w-72">
          <LocationSearch
            placeholder="Search Agrabad, Dhanmondi, Sylhet…"
            onSelect={(item) => {
              setSearchedPlace(item);
              setFlyTarget({
                latitude: item.lat,
                longitude: item.lng,
                zoom: item.type === 'city' ? 12 : 15,
                key: `search-${item.id}-${Date.now()}`,
              });
            }}
          />
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setListSheetOpen(true)}
          className="pointer-events-auto h-8 gap-1.5 bg-card/95 shadow-md backdrop-blur-xs"
        >
          <List className="h-3.5 w-3.5" aria-hidden="true" />
          <span>List ({visibleReports.length})</span>
        </Button>

        <div className="pointer-events-auto hidden items-center gap-2 rounded-lg border border-border bg-card/95 px-2.5 py-1 text-xs shadow-md backdrop-blur-xs sm:flex">
          <StatusPill status={stale ? 'offline' : live} label={stale ? 'Cached · stale' : LIVE_LABELS[live] ?? 'Connected'} />
          {stale && cachedAt && <span className="font-semibold text-amber-600">Last sync {new Date(cachedAt).toLocaleString()}</span>}
          {!stale && generatedAt && (
            <span className="text-muted-foreground">
              {new Date(generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          <button
            type="button"
            onClick={refresh}
            aria-label="Refresh map reports"
            className="rounded p-0.5 text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading && hasLoaded ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Floating Left Filter & Bangladesh 8-Division / 64-District Rail */}
      {railOpen && (
        <aside
          aria-label="Map filters and Bangladesh location jump"
          className="fr-slide-left absolute bottom-20 left-3 top-14 z-20 w-72 overflow-y-auto rounded-2xl border border-border bg-card/95 p-4 shadow-2xl backdrop-blur-sm"
        >
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <div>
              <h1 className="text-sm font-bold text-foreground">Bangladesh 3D Map</h1>
              <p className="text-[11px] text-muted-foreground">
                8 divisions · 64 districts · Live reports
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRailOpen(false)}
              aria-label="Collapse filters"
              className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 space-y-4">
            {stale && <div role="alert" className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-2 text-xs text-amber-800 dark:text-amber-200">{dataWarning || 'Showing cached reports. These are not live conditions; live route planning is unavailable offline.'}</div>}
            {noDepthSelected && (
              <div role="status" aria-live="polite" className="rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm">
                <p className="font-semibold text-foreground">Select a water depth</p>
                <p className="mt-1 text-xs text-muted-foreground">Choose at least one depth above (ankle, knee, or waist) to show flood reports on the map.</p>
              </div>
            )}
            {error && <ErrorState title="Could not load reports" message={error} onRetry={refresh} />}

            {hasLoaded && !error && !noDepthSelected && visibleReports.length === 0 && (
              <EmptyState
                title="No reports in view"
                description="Empty areas mean no reports were submitted, not that roads are dry."
              />
            )}

            <section aria-labelledby="jump-heading" className="space-y-2">
              <h2 id="jump-heading" className="text-sm font-semibold text-muted-foreground">
                Divisions (8) &amp; Country
              </h2>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() =>
                    setFlyTarget({
                      latitude: BANGLADESH_CENTER.lat,
                      longitude: BANGLADESH_CENTER.lng,
                      zoom: BANGLADESH_ZOOM,
                      pitch: 20,
                      key: `bd-${Date.now()}`,
                    })
                  }
                >
                  All Bangladesh
                </Button>
                {BANGLADESH_DIVISIONS.map((div) => (
                  <Button
                    key={div.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() =>
                      setFlyTarget({
                        latitude: div.lat,
                        longitude: div.lng,
                        zoom: div.zoom,
                        key: `${div.key}-${Date.now()}`,
                      })
                    }
                  >
                    {div.name}
                  </Button>
                ))}
              </div>

              <label htmlFor="district-jump" className="block text-[11px] font-semibold text-muted-foreground">
                Jump to any of 64 districts:
              </label>
              <select
                id="district-jump"
                defaultValue=""
                onChange={(e) => {
                  const dist = BANGLADESH_DISTRICTS.find((d) => d.key === e.target.value);
                  if (dist) {
                    setFlyTarget({
                      latitude: dist.lat,
                      longitude: dist.lng,
                      zoom: 13,
                      key: `dist-${dist.key}-${Date.now()}`,
                    });
                  }
                }}
                className="w-full rounded-lg border border-border bg-secondary/70 px-2.5 py-1.5 text-xs text-foreground"
              >
                <option value="">Select a district…</option>
                {BANGLADESH_DISTRICTS.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.name} ({d.division})
                  </option>
                ))}
              </select>
            </section>

            <MapFilters filters={filters} onChange={handleFiltersChange} />

            {hasActiveFilter && (
              <Button type="button" variant="ghost" size="sm" onClick={resetAllFilters} className="w-full text-xs">
                Reset all filters
              </Button>
            )}

            <div className="border-t border-border pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLegendOpen((v) => !v)}
                className="w-full text-xs"
              >
                {legendOpen ? 'Hide map legend' : 'Show map legend'}
              </Button>
              {legendOpen && (
                <div className="mt-2">
                  <MapLegend />
                </div>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* Floating Right Contextual Inspector */}
      {selectedSummary && (
        <aside
          aria-label="Selected report details"
          key={selectedSummary.id}
          className="fr-slide-right absolute bottom-20 right-3 top-14 z-20 hidden w-80 overflow-y-auto rounded-2xl shadow-2xl lg:block"
        >
          <ReportDetailPanel summary={selectedSummary} onClose={() => setSelected(null)} />
        </aside>
      )}

      {/* Mobile Bottom Sheet */}
      <div className="lg:hidden">
        <Sheet open={Boolean(selectedSummary)} onOpenChange={(open) => !open && setSelected(null)}>
          <SheetContent side="bottom" className="max-h-[75vh] overflow-y-auto">
            <SheetHeader>
              <SheetTitle>Flood report details</SheetTitle>
            </SheetHeader>
            {selectedSummary && (
              <div className="mt-2">
                <ReportDetailPanel summary={selectedSummary} onClose={() => setSelected(null)} />
              </div>
            )}
          </SheetContent>
        </Sheet>
      </div>

      {/* Text List Sheet */}
      <Sheet open={listSheetOpen} onOpenChange={setListSheetOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Reports in current map view ({visibleReports.length})</SheetTitle>
          </SheetHeader>
          <div className="mt-4">
            <ReportList reports={visibleReports} selectedId={selectedSummary?.id} onSelect={handleSelectFromList} />
            {pagination?.has_more && limit < MAX_PAGE_SIZE && (
              <div className="mt-3 space-y-2">
                <p className="text-center text-xs text-muted-foreground">Showing {pagination.returned ?? visibleReports.length} reports. More reports are available.</p>
                <Button type="button" variant="outline" className="w-full" disabled={loading}
                  onClick={() => setLimit((current) => Math.min(current + PAGE_SIZE, MAX_PAGE_SIZE))}>
                  {loading ? 'Loading reports…' : 'Load more reports'}
                </Button>
              </div>
            )}
            {pagination?.has_more && limit >= MAX_PAGE_SIZE && (
              <p role="status" className="mt-3 text-center text-xs text-muted-foreground">Showing the maximum of {MAX_PAGE_SIZE} reports for this map view. Zoom in to narrow the area.</p>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Floating Bottom Timeline Scrubber */}
      <div
        className="fr-dock-in pointer-events-auto absolute bottom-3 left-1/2 z-20 flex items-center gap-2 rounded-2xl border border-border bg-card/95 px-3 py-1.5 shadow-xl backdrop-blur-sm"
        role="group"
        aria-label="Report observation time window"
      >
        <Clock className="hidden h-3.5 w-3.5 text-primary sm:inline" aria-hidden="true" />
        <div className="flex items-center gap-1">
          {TIME_WINDOWS.map((w) => (
            <FilterChip key={w.key} active={timeWindow === w.key} onClick={() => setTimeWindow(w.key)}>
              {w.label}
            </FilterChip>
          ))}
        </div>
      </div>
    </div>
  );
}
