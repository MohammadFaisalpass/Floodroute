import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Bike,
  Bus,
  Car,
  Crosshair,
  Footprints,
  MapPin,
  Navigation,
  Search,
  Sparkles,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import LocationSearch from '../components/map/LocationSearch.jsx';
import { Label } from '@/components/ui/label';
import AreaForecast from '../components/AreaForecast.jsx';
import DepartureSuggestion from '../components/DepartureSuggestion.jsx';
import MapLibreCanvas from '../components/map/MapLibreCanvas.jsx';
import RouteComparison, { RISK_BAND_META } from '../components/RouteComparison.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { fetchAreaForecast, fetchRouteAlternatives } from '../lib/api.js';
import {
  BANGLADESH_CENTER,
  BANGLADESH_DIVISIONS,
  BANGLADESH_ZOOM,
  findBangladeshPlace,
} from '../lib/bangladeshGeo.js';
import { DEPTH_META } from '../lib/depth.js';

const MODES = [
  { key: 'car', label: 'Car', icon: Car, experimental: false },
  { key: 'bicycle', label: 'Bicycle', icon: Bike, experimental: false },
  { key: 'foot', label: 'On foot', icon: Footprints, experimental: false },
  { key: 'rickshaw', label: 'Rickshaw', icon: Sparkles, experimental: true },
  { key: 'bus', label: 'Bus', icon: Bus, experimental: true },
];

function parseLatLngText(text) {
  const match = String(text || '')
    .trim()
    .match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng, label: `${lat.toFixed(4)}, ${lng.toFixed(4)}` };
}

async function geocodePlace(query) {
  const direct = parseLatLngText(query);
  if (direct) return direct;

  const bdMatch = findBangladeshPlace(query);
  if (bdMatch) {
    return { lat: bdMatch.lat, lng: bdMatch.lng, label: bdMatch.name };
  }

  const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=bd&limit=1&q=${encodeURIComponent(
    query.trim(),
  )}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Place search is temporarily unavailable. Try picking a pin on the map.');
  const items = await res.json();
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error(`No location found in Bangladesh for "${query}". Try a district name, "lat, lng", or map pin.`);
  }
  return {
    lat: Number(items[0].lat),
    lng: Number(items[0].lon),
    label: items[0].display_name?.split(',').slice(0, 2).join(', ') || query,
  };
}

/**
 * Split-Screen Mission Control Route Planner using shared MapLibre 3D engine.
 * Supports nationwide Bangladesh origin/destination selection, OSRM routes, and risk overlays.
 */
export default function RoutesPage() {
  usePageTitle('Routes');

  const mapRef = useRef(null);
  const activePinRef = useRef(null);

  const [originInput, setOriginInput] = useState('Dhaka');
  const [destInput, setDestInput] = useState('Narayanganj');
  const [origin, setOrigin] = useState({ lat: 23.8103, lng: 90.4125, label: 'Dhaka' });
  const [destination, setDestination] = useState({ lat: 23.6238, lng: 90.5, label: 'Narayanganj' });
  const [activePinTarget, setActivePinTarget] = useState(null);
  activePinRef.current = activePinTarget;

  const [mode, setMode] = useState('car');
  const [geoStatus, setGeoStatus] = useState('');
  const [telemetry, setTelemetry] = useState({
    lat: BANGLADESH_CENTER.lat,
    lng: BANGLADESH_CENTER.lng,
    zoom: BANGLADESH_ZOOM,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [routeData, setRouteData] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const abortRef = useRef(null);

  const [forecastState, setForecastState] = useState({ loading: true, data: null, error: '' });
  const forecastAbortRef = useRef(null);

  const loadRoutes = useCallback(async (orig, dest, travelMode) => {
    if (!orig || !dest) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');
    try {
      const data = await fetchRouteAlternatives(
        { origin: orig, destination: dest, mode: travelMode },
        controller.signal,
      );
      setRouteData(data);
      setSelectedId(data.alternatives?.[0]?.id ?? null);
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setRouteData(null);
      setSelectedId(null);
      setError(err.message || 'Could not load route alternatives.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoutes(origin, destination, mode);
    return () => abortRef.current?.abort();
  }, [origin, destination, mode, loadRoutes]);

  useEffect(() => {
    if (!destination) return;
    forecastAbortRef.current?.abort();
    const controller = new AbortController();
    forecastAbortRef.current = controller;

    setForecastState({ loading: true, data: null, error: '' });
    fetchAreaForecast({ lat: destination.lat, lng: destination.lng }, controller.signal)
      .then((data) => setForecastState({ loading: false, data, error: '' }))
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setForecastState({ loading: false, data: null, error: err.message || 'Could not load area context.' });
      });

    return () => controller.abort();
  }, [destination]);

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const cleanOrigin = originInput.trim();
      const cleanDest = destInput.trim();
      const [resolvedOrigin, resolvedDest] = await Promise.all([
        origin && cleanOrigin === (origin.label || '').trim() ? Promise.resolve(origin) : geocodePlace(cleanOrigin),
        destination && cleanDest === (destination.label || '').trim() ? Promise.resolve(destination) : geocodePlace(cleanDest),
      ]);
      setOrigin(resolvedOrigin);
      setDestination(resolvedDest);
      setOriginInput(resolvedOrigin.label);
      setDestInput(resolvedDest.label);
    } catch (err) {
      setError(err.message || 'Could not find one of those locations.');
    }
  };

  const handleSwapEndpoints = () => {
    setOrigin(destination);
    setDestination(origin);
    setOriginInput(destInput);
    setDestInput(originInput);
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Location services are not available in this browser.');
      return;
    }
    setGeoStatus('Requesting location permission…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const point = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'Current location',
        };
        setOrigin(point);
        setOriginInput('Current location');
        setGeoStatus('Using your current location as origin.');
      },
      (err) => {
        if (err.code === 1) {
          setGeoStatus('Location permission was denied. You can pick an origin on the map instead.');
        } else {
          setGeoStatus('Could not determine your current location.');
        }
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    ) {
      return undefined;
    }
    const dashSequence = [
      [0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5],
      [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0], [0, 0.5, 3, 3.5],
      [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5],
      [0, 3, 3, 1], [0, 3.5, 3, 0.5],
    ];
    let step = 0;
    let lastTick = 0;
    let rafId;
    const tick = (now) => {
      const map = mapRef.current;
      if (map && now - lastTick > 75 && map.getLayer('routes-selected-flow')) {
        lastTick = now;
        step = (step + 1) % dashSequence.length;
        map.setPaintProperty('routes-selected-flow', 'line-dasharray', dashSequence[step]);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const alternatives = routeData?.alternatives ?? [];
  const selectedRoute = useMemo(
    () => alternatives.find((r) => r.id === selectedId) ?? alternatives[0] ?? null,
    [alternatives, selectedId],
  );
  const selectedModeMeta = MODES.find((m) => m.key === mode) ?? MODES[0];

  const fitBoundsCoords = useMemo(() => {
    const pts = [];
    if (origin) pts.push([origin.lng, origin.lat]);
    if (destination) pts.push([destination.lng, destination.lat]);
    for (const alt of alternatives) {
      for (const coord of alt.geometry?.coordinates ?? []) {
        pts.push(coord);
      }
    }
    return pts;
  }, [origin, destination, alternatives]);

  const routeGeoJson = useMemo(() => {
    return {
      type: 'FeatureCollection',
      features: alternatives
        .filter((r) => r.geometry?.type === 'LineString')
        .map((r) => ({
          type: 'Feature',
          geometry: r.geometry,
          properties: {
            id: r.id,
            selected: r.id === selectedRoute?.id,
            color: RISK_BAND_META[r.risk_band]?.strokeColor ?? '#64748b',
          },
        })),
    };
  }, [alternatives, selectedRoute?.id]);

  const endpointsGeoJson = useMemo(() => {
    const features = [];
    if (origin) {
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [origin.lng, origin.lat] },
        properties: { role: 'Origin' },
      });
    }
    if (destination) {
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [destination.lng, destination.lat] },
        properties: { role: 'Dest' },
      });
    }
    return { type: 'FeatureCollection', features };
  }, [origin, destination]);

  const hazardsGeoJson = useMemo(() => {
    return {
      type: 'FeatureCollection',
      features: (selectedRoute?.matched_reports ?? []).map((rep) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [rep.longitude, rep.latitude] },
        properties: {
          id: rep.id,
          color: DEPTH_META[rep.depth_category]?.color ?? '#64748b',
        },
      })),
    };
  }, [selectedRoute]);

  const syncRouteLayers = useCallback(
    (map) => {
      if (!map) return;

      if (!map.getSource('routes-src')) {
        map.addSource('routes-src', { type: 'geojson', data: routeGeoJson });
        map.addSource('endpoints-src', { type: 'geojson', data: endpointsGeoJson });
        map.addSource('route-hazards-src', { type: 'geojson', data: hazardsGeoJson });

        map.addLayer({
          id: 'routes-unselected',
          type: 'line',
          source: 'routes-src',
          filter: ['!=', ['get', 'selected'], true],
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': ['get', 'color'],
            'line-width': 4,
            'line-opacity': 0.5,
            'line-dasharray': [2, 2],
          },
        });

        map.addLayer({
          id: 'routes-selected-casing',
          type: 'line',
          source: 'routes-src',
          filter: ['==', ['get', 'selected'], true],
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#22d3ee',
            'line-width': 10,
            'line-opacity': 0.35,
          },
        });

        map.addLayer({
          id: 'routes-selected-line',
          type: 'line',
          source: 'routes-src',
          filter: ['==', ['get', 'selected'], true],
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': ['get', 'color'],
            'line-width': 5.5,
            'line-opacity': 0.95,
          },
        });

        map.addLayer({
          id: 'routes-selected-flow',
          type: 'line',
          source: 'routes-src',
          filter: ['==', ['get', 'selected'], true],
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#ffffff',
            'line-width': 2.2,
            'line-opacity': 0.6,
            'line-dasharray': [0, 4, 3],
          },
        });

        map.addLayer({
          id: 'route-hazards-circles',
          type: 'circle',
          source: 'route-hazards-src',
          paint: {
            'circle-radius': 8,
            'circle-color': ['get', 'color'],
            'circle-stroke-width': 2,
            'circle-stroke-color': '#ffffff',
          },
        });

        map.addLayer({
          id: 'route-endpoints-dots',
          type: 'circle',
          source: 'endpoints-src',
          paint: {
            'circle-radius': 8,
            'circle-color': ['match', ['get', 'role'], 'Origin', '#22d3ee', '#f59e0b'],
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#ffffff',
          },
        });

        map.addLayer({
          id: 'route-endpoints-labels',
          type: 'symbol',
          source: 'endpoints-src',
          layout: {
            'text-field': ['get', 'role'],
            'text-font': ['Noto Sans Regular'],
            'text-size': 11,
            'text-offset': [0, -1.4],
          },
          paint: {
            'text-color': '#ffffff',
            'text-halo-color': '#050b16',
            'text-halo-width': 1.4,
          },
        });

        map.on('click', 'routes-unselected', (e) => {
          const id = e.features?.[0]?.properties?.id;
          if (id) setSelectedId(id);
        });
      } else {
        map.getSource('routes-src')?.setData(routeGeoJson);
        map.getSource('endpoints-src')?.setData(endpointsGeoJson);
        map.getSource('route-hazards-src')?.setData(hazardsGeoJson);
      }
    },
    [routeGeoJson, endpointsGeoJson, hazardsGeoJson],
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (map.getSource('routes-src') || map.isStyleLoaded()) {
      syncRouteLayers(map);
    }
  }, [syncRouteLayers]);

  return (
    <div className="grid lg:h-[calc(100vh-3.5rem)] lg:grid-cols-[430px_1fr]">
      {/* Left Scrollable Planning & Intelligence Drawer */}
      <div className="space-y-4 overflow-y-auto border-b border-border bg-background p-4 lg:border-b-0 lg:border-r">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-foreground">Compare routes</h1>
          <p className="text-xs text-muted-foreground">
            Bangladesh-wide OSRM routing weighted by reported flood exposure. Never guaranteed safe.
          </p>
        </div>

        <Alert role="note" className="border-amber-500/40 bg-amber-500/10 py-2.5 text-amber-800 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
          <AlertDescription className="text-xs">
            <span className="font-semibold">Conditions change quickly.</span> No recent reports reflects low data coverage, not confirmed safety.
          </AlertDescription>
        </Alert>

        <Card>
          <CardHeader className="p-3.5 pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold">Origin, destination &amp; mode</CardTitle>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={handleSwapEndpoints}
                title="Swap origin and destination"
              >
                <ArrowUpDown className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                Swap
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 p-3.5 pt-1">
            <form onSubmit={handleSearchSubmit} className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="route-origin" className="text-xs">Origin</Label>
                  <div className="flex gap-1">
                    <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-[11px]" onClick={handleUseCurrentLocation}>
                      <Crosshair className="mr-1 h-3 w-3" aria-hidden="true" />
                      GPS
                    </Button>
                    <Button
                      type="button"
                      variant={activePinTarget === 'origin' ? 'default' : 'outline'}
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      onClick={() => setActivePinTarget(activePinTarget === 'origin' ? null : 'origin')}
                    >
                      <MapPin className="mr-1 h-3 w-3" aria-hidden="true" />
                      {activePinTarget === 'origin' ? 'Click map…' : 'Pin'}
                    </Button>
                  </div>
                </div>
                <LocationSearch
                  value={originInput}
                  onChangeText={setOriginInput}
                  onSelect={(item) => {
                    setOrigin({ lat: item.lat, lng: item.lng, label: item.name });
                    setOriginInput(item.name);
                  }}
                  placeholder="Origin (e.g. Agrabad, Dhaka)…"
                  ariaLabel="Route origin search"
                />
                {geoStatus && <p role="status" className="text-[11px] text-muted-foreground">{geoStatus}</p>}
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="route-destination" className="text-xs">Destination</Label>
                  <Button
                    type="button"
                    variant={activePinTarget === 'destination' ? 'default' : 'outline'}
                    size="sm"
                    className="h-6 px-2 text-[11px]"
                    onClick={() => setActivePinTarget(activePinTarget === 'destination' ? null : 'destination')}
                  >
                    <MapPin className="mr-1 h-3 w-3" aria-hidden="true" />
                    {activePinTarget === 'destination' ? 'Click map…' : 'Pin'}
                  </Button>
                </div>
                <LocationSearch
                  value={destInput}
                  onChangeText={setDestInput}
                  onSelect={(item) => {
                    setDestination({ lat: item.lat, lng: item.lng, label: item.name });
                    setDestInput(item.name);
                  }}
                  placeholder="Destination (e.g. GEC Circle, Gulshan)…"
                  ariaLabel="Route destination search"
                />
              </div>

              <div className="flex flex-wrap gap-1">
                {BANGLADESH_DIVISIONS.slice(0, 6).map((div) => (
                  <Button
                    key={div.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-6 px-2 text-[11px]"
                    onClick={() => {
                      setDestination({ lat: div.lat, lng: div.lng, label: div.name });
                      setDestInput(div.name);
                    }}
                  >
                    To {div.name}
                  </Button>
                ))}
              </div>

              <fieldset className="space-y-1">
                <legend className="text-xs font-medium">Travel mode</legend>
                <div className="grid grid-cols-3 gap-1.5">
                  {MODES.map((m) => {
                    const Icon = m.icon;
                    const active = mode === m.key;
                    return (
                      <Button
                        key={m.key}
                        type="button"
                        variant={active ? 'default' : 'outline'}
                        size="sm"
                        aria-pressed={active}
                        onClick={() => setMode(m.key)}
                        className="h-8 justify-start gap-1 px-2 text-xs"
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{m.label}</span>
                        {m.experimental && (
                          <Badge variant="outline" className="ml-auto border-amber-500/40 bg-amber-500/15 px-1 text-[9px] text-amber-700 dark:text-amber-300">
                            Exp
                          </Badge>
                        )}
                      </Button>
                    );
                  })}
                </div>
              </fieldset>

              {selectedModeMeta.experimental && (
                <p role="note" className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-800 dark:text-amber-200">
                  <span className="font-semibold">Experimental mode:</span>{' '}
                  {routeData?.mode_info?.advisory ||
                    `${selectedModeMeta.label} routing approximates geometry without vehicle-specific road restrictions.`}
                </p>
              )}

              <Button type="submit" size="sm" className="w-full" disabled={loading}>
                <Search className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                {loading ? 'Comparing routes…' : 'Compare routes'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {error && (
          <Alert variant="destructive" role="alert">
            <AlertDescription className="text-xs">{error}</AlertDescription>
          </Alert>
        )}

        {routeData?.data_warning && (
          <Alert role="note" className="border-amber-500/40 bg-amber-500/10">
            <AlertDescription className="text-xs text-amber-800 dark:text-amber-200">{routeData.data_warning}</AlertDescription>
          </Alert>
        )}

        <RouteComparison
          alternatives={alternatives}
          selectedId={selectedRoute?.id}
          onSelect={setSelectedId}
          modeInfo={routeData?.mode_info}
          loading={loading}
        />

        <AreaForecast
          forecast={forecastState.data}
          loading={forecastState.loading}
          error={forecastState.error}
        />

        <DepartureSuggestion
          suggestion={forecastState.data?.departure_suggestion}
          loading={forecastState.loading}
        />
      </div>

      {/* Right Full-Height 3D MapLibre Route Map */}
      <div className="relative h-[58vh] min-h-[420px] lg:h-full">
        {activePinTarget && (
          <div role="status" className="absolute left-3 top-3 z-20 flex items-center gap-2 rounded-lg border border-primary bg-card/95 px-3 py-1.5 text-xs font-medium text-foreground shadow-lg">
            <Navigation className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Click map to set {activePinTarget}</span>
            <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => setActivePinTarget(null)}>
              Cancel
            </Button>
          </div>
        )}

        <div className="pointer-events-none absolute bottom-6 left-3 z-20 hidden items-center gap-2.5 rounded-lg border border-border bg-card/95 px-3 py-1.5 text-xs text-foreground shadow-md sm:flex">
          <span className="fr-live-dot" aria-hidden="true" />
          <span className="font-mono text-primary">
            {telemetry.lat.toFixed(4)}, {telemetry.lng.toFixed(4)}
          </span>
          <span className="text-muted-foreground">· Z{telemetry.zoom.toFixed(1)}</span>
          <span className="font-semibold text-primary">{alternatives.length} alt.</span>
        </div>

        <MapLibreCanvas
          initialCenter={[BANGLADESH_CENTER.lng, BANGLADESH_CENTER.lat]}
          initialZoom={BANGLADESH_ZOOM}
          initialPitch={35}
          fitBoundsCoords={fitBoundsCoords}
          onClick={({ lat, lng }) => {
            const target = activePinRef.current;
            if (!target) return;
            const pt = { lat, lng, label: `${lat.toFixed(4)}, ${lng.toFixed(4)}` };
            if (target === 'origin') {
              setOrigin(pt);
              setOriginInput(pt.label);
            } else {
              setDestination(pt);
              setDestInput(pt.label);
            }
            setActivePinTarget(null);
          }}
          onMouseMove={(pos) => setTelemetry(pos)}
          onMapLoad={(map) => {
            mapRef.current = map;
            syncRouteLayers(map);
          }}
          ariaLabel="Bangladesh 3D route comparison map"
          className="h-full w-full"
        />
      </div>
    </div>
  );
}
