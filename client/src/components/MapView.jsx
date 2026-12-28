import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Crosshair,
  Flame,
  Layers,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { LayerToggle } from '@/components/ui/floodroute-primitives';
import MapLibreCanvas from './map/MapLibreCanvas.jsx';
import { BANGLADESH_CENTER, BANGLADESH_ZOOM } from '../lib/bangladeshGeo.js';

function reportsToGeoJson(reports, selectedId) {
  return {
    type: 'FeatureCollection',
    features: (reports ?? []).map((r) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [Number(r.longitude), Number(r.latitude)],
      },
      properties: {
        id: r.id,
        depth: r.depth_category || 'unknown',
        status: r.status || 'active',
        has_photo: Boolean(r.has_photo),
        is_demo: Boolean(r.is_demo),
        selected: r.id === selectedId,
        weight: r.depth_category === 'waist' ? 1.0 : r.depth_category === 'knee' ? 0.7 : 0.4,
      },
    })),
  };
}

export default function MapView({
  reports = [],
  simulationAreas = [],
  selectedId,
  onSelect,
  onBoundsChange,
  flyTarget,
  searchedPlace = null,
  fullViewport = false,
}) {
  const mapRef = useRef(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const [fullscreen, setFullscreen] = useState(false);
  const [layerMenuOpen, setLayerMenuOpen] = useState(false);
  const [layers, setLayers] = useState({
    reports: true,
    verifiedOnly: false,
    heatmap: false,
  });

  const [telemetry, setTelemetry] = useState({
    lat: BANGLADESH_CENTER.lat,
    lng: BANGLADESH_CENTER.lng,
    zoom: BANGLADESH_ZOOM,
  });
  const [userPos, setUserPos] = useState(null);
  const [localFly, setLocalFly] = useState(null);
  const [locateMessage, setLocateMessage] = useState('');

  const filteredReports = useMemo(() => {
    if (!layers.reports) return [];
    if (layers.verifiedOnly) return reports.filter((r) => r.has_photo);
    return reports;
  }, [reports, layers.reports, layers.verifiedOnly]);

  const geojson = useMemo(
    () => reportsToGeoJson(filteredReports, selectedId),
    [filteredReports, selectedId],
  );

  const simulationGeoJson = useMemo(() => ({
    type: 'FeatureCollection',
    features: simulationAreas.filter((scenario) => Number.isFinite(Number(scenario.latitude)) && Number.isFinite(Number(scenario.longitude))).map((scenario) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [Number(scenario.longitude), Number(scenario.latitude)] },
      properties: {
        id: scenario.id,
        name: scenario.name,
        scenario_type: scenario.scenario_type,
        area_name: scenario.area_name,
        rainfall_mm_per_hour: scenario.payload?.rainfall_mm_per_hour ?? null,
        tide_level: scenario.payload?.tide_level ?? null,
        waterlogging_level: scenario.payload?.waterlogging_level ?? null,
      },
    })),
  }), [simulationAreas]);

  const toggleLayer = (key) => setLayers((prev) => ({ ...prev, [key]: !prev[key] }));

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    ) {
      return undefined;
    }
    let rafId;
    let lastTick = 0;
    const animatePulse = (now) => {
      const map = mapRef.current;
      if (map && now - lastTick > 33) {
        lastTick = now;
        const phase = (now % 2200) / 2200;
        if (map.getLayer('reports-pulse')) {
          map.setPaintProperty('reports-pulse', 'circle-radius', 10 + phase * 12);
          map.setPaintProperty('reports-pulse', 'circle-opacity', 0.42 * (1 - phase));
        }
        if (map.getLayer('simulation-zones')) {
          map.setPaintProperty('simulation-zones', 'circle-radius', 26 + phase * 22);
          map.setPaintProperty('simulation-zones', 'circle-opacity', 0.28 + (1 - phase) * 0.18);
        }
      }
      rafId = requestAnimationFrame(animatePulse);
    };
    rafId = requestAnimationFrame(animatePulse);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const syncSourcesAndLayers = useCallback(
    (map) => {
      if (!map) return;

      if (!map.getSource('flood-reports')) {
        map.addSource('flood-reports', {
          type: 'geojson',
          data: geojson,
          cluster: true,
          clusterMaxZoom: 13,
          clusterRadius: 46,
        });

        // Heatmap source (unclustered)
        map.addSource('flood-heatmap-src', {
          type: 'geojson',
          data: geojson,
        });

        // Training scenarios are a separate visual layer and never enter report/risk data.
        map.addSource('simulation-zones', { type: 'geojson', data: simulationGeoJson });
        map.addLayer({
          id: 'simulation-zones',
          type: 'circle',
          source: 'simulation-zones',
          paint: {
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 20, 10, 34, 14, 48],
            'circle-color': '#a855f7',
            'circle-opacity': 0.34,
            'circle-stroke-width': 3,
            'circle-stroke-color': '#d8b4fe',
          },
        });
        map.addLayer({
          id: 'simulation-labels',
          type: 'symbol',
          source: 'simulation-zones',
          layout: {
            'text-field': ['concat', 'SIMULATION · ', ['get', 'name']],
            'text-font': ['Noto Sans Regular'],
            'text-size': 11,
            'text-offset': [0, 1.8],
            'text-allow-overlap': false,
          },
          paint: {
            'text-color': '#f5d0fe',
            'text-halo-color': '#581c87',
            'text-halo-width': 1.5,
          },
        });

        map.addLayer({
          id: 'reports-heatmap',
          type: 'heatmap',
          source: 'flood-heatmap-src',
          maxzoom: 15,
          layout: { visibility: layers.heatmap ? 'visible' : 'none' },
          paint: {
            'heatmap-weight': ['get', 'weight'],
            'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 6, 0.7, 14, 2.0],
            'heatmap-color': [
              'interpolate',
              ['linear'],
              ['heatmap-density'],
              0,
              'rgba(0,0,0,0)',
              0.25,
              'rgba(34,211,238,0.4)',
              0.5,
              'rgba(245,158,11,0.65)',
              0.8,
              'rgba(249,115,22,0.8)',
              1,
              'rgba(239,68,68,0.92)',
            ],
            'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 6, 14, 14, 28],
            'heatmap-opacity': 0.8,
          },
        });

        map.addLayer({
          id: 'reports-clusters',
          type: 'circle',
          source: 'flood-reports',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': [
              'step',
              ['get', 'point_count'],
              '#0ea5e9',
              10,
              '#f59e0b',
              25,
              '#ef4444',
            ],
            'circle-radius': ['step', ['get', 'point_count'], 18, 10, 22, 25, 26],
            'circle-stroke-width': 2,
            'circle-stroke-color': '#050b16',
          },
        });

        map.addLayer({
          id: 'reports-cluster-count',
          type: 'symbol',
          source: 'flood-reports',
          filter: ['has', 'point_count'],
          layout: {
            'text-field': ['get', 'point_count_abbreviated'],
            'text-font': ['Noto Sans Regular'],
            'text-size': 12,
          },
          paint: {
            'text-color': '#ffffff',
          },
        });

        map.addLayer({
          id: 'reports-pulse',
          type: 'circle',
          source: 'flood-reports',
          filter: ['all', ['!', ['has', 'point_count']], ['in', ['get', 'status'], ['literal', ['active', 'approved']]]],
          paint: {
            'circle-color': [
              'match',
              ['get', 'depth'],
              'waist',
              '#ef4444',
              'knee',
              '#f97316',
              'ankle',
              '#f59e0b',
              '#22d3ee',
            ],
            'circle-radius': 14,
            'circle-opacity': 0.25,
          },
        });

        map.addLayer({
          id: 'reports-unclustered',
          type: 'circle',
          source: 'flood-reports',
          filter: ['!', ['has', 'point_count']],
          paint: {
            'circle-color': [
              'match',
              ['get', 'depth'],
              'waist',
              '#ef4444',
              'knee',
              '#f97316',
              'ankle',
              '#f59e0b',
              '#64748b',
            ],
            'circle-radius': ['case', ['==', ['get', 'selected'], true], 10, 7],
            'circle-opacity': ['case', ['in', ['get', 'status'], ['literal', ['active', 'approved']]], 0.95, 0.45],
            'circle-stroke-width': ['case', ['==', ['get', 'selected'], true], 3, 2],
            'circle-stroke-color': ['case', ['==', ['get', 'selected'], true], '#22d3ee', '#ffffff'],
          },
        });

        // Searched location marker source
        map.addSource('searched-place', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'searched-place-halo',
          type: 'circle',
          source: 'searched-place',
          paint: {
            'circle-radius': 15,
            'circle-color': 'rgba(56, 189, 248, 0.25)',
            'circle-stroke-width': 2,
            'circle-stroke-color': '#38bdf8',
          },
        });
        map.addLayer({
          id: 'searched-place-dot',
          type: 'circle',
          source: 'searched-place',
          paint: {
            'circle-radius': 7,
            'circle-color': '#38bdf8',
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#ffffff',
          },
        });

        // User GPS point source
        map.addSource('user-gps', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'user-gps-point',
          type: 'circle',
          source: 'user-gps',
          paint: {
            'circle-radius': 8,
            'circle-color': '#22d3ee',
            'circle-stroke-width': 3,
            'circle-stroke-color': '#ffffff',
          },
        });

        // Cluster click -> zoom into cluster
        map.on('click', 'reports-clusters', (e) => {
          const features = map.queryRenderedFeatures(e.point, { layers: ['reports-clusters'] });
          const clusterId = features[0]?.properties?.cluster_id;
          const source = map.getSource('flood-reports');
          if (!source || clusterId === undefined) return;
          source.getClusterExpansionZoom(clusterId).then((zoom) => {
            map.easeTo({
              center: features[0].geometry.coordinates,
              zoom,
              duration: 500,
            });
          });
        });

        // Unclustered report click -> select report
        map.on('click', 'reports-unclustered', (e) => {
          const id = e.features?.[0]?.properties?.id;
          if (id) onSelectRef.current?.(id);
        });

        map.on('mouseenter', 'reports-clusters', () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'reports-clusters', () => {
          map.getCanvas().style.cursor = '';
        });
        map.on('mouseenter', 'reports-unclustered', () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'reports-unclustered', () => {
          map.getCanvas().style.cursor = '';
        });
      } else {
        map.getSource('flood-reports')?.setData(geojson);
        map.getSource('flood-heatmap-src')?.setData(geojson);
        map.getSource('simulation-zones')?.setData(simulationGeoJson);
        if (map.getLayer('reports-heatmap')) {
          map.setLayoutProperty('reports-heatmap', 'visibility', layers.heatmap ? 'visible' : 'none');
        }
      }
    },
    [geojson, simulationGeoJson, layers.heatmap],
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (map.getSource('flood-reports') || map.isStyleLoaded()) {
      syncSourcesAndLayers(map);
    }
  }, [syncSourcesAndLayers]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getSource('searched-place')) return;
    map.getSource('searched-place').setData({
      type: 'FeatureCollection',
      features: searchedPlace
        ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [searchedPlace.lng, searchedPlace.lat] } }]
        : [],
    });
  }, [searchedPlace]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getSource('user-gps')) return;
    map.getSource('user-gps').setData({
      type: 'FeatureCollection',
      features: userPos
        ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [userPos.lng, userPos.lat] } }]
        : [],
    });
  }, [userPos]);

  const handleLocate = () => {
    if (!navigator.geolocation) {
      setLocateMessage('Location is unavailable in this browser.');
      return;
    }
    setLocateMessage('Requesting location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          zoom: 15,
          key: `gps-${Date.now()}`,
        };
        setUserPos(coords);
        setLocalFly(coords);
        setLocateMessage('');
      },
      (err) => {
        if (err.code === 1) {
          setLocateMessage('Location permission denied. Pan or use the area jump menu instead.');
        } else {
          setLocateMessage('Could not determine your location.');
        }
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const containerClass = fullscreen
    ? 'fixed inset-0 z-50 bg-background'
    : fullViewport
      ? 'relative h-[calc(100vh-3.5rem)] w-full overflow-hidden'
      : 'relative h-[430px] overflow-hidden rounded-xl border border-border shadow-md';

  return (
    <div className={fullViewport ? 'h-full w-full' : 'space-y-2'}>
      <div className={containerClass}>
        {/* Floating Layer & Location Controls (NO map-style selector) */}
        <div className="pointer-events-none absolute right-3 top-3 z-20 flex flex-wrap items-center justify-end gap-1.5">
          <div className="pointer-events-auto relative">
            <LayerToggle
              active={layerMenuOpen}
              onClick={() => setLayerMenuOpen((v) => !v)}
              icon={Layers}
              label="Layers"
            />
            {layerMenuOpen && (
              <div
                role="dialog"
                aria-label="Map data layers"
                className="absolute right-0 mt-2 w-60 space-y-2 rounded-xl border border-border bg-popover p-3 text-xs text-popover-foreground shadow-2xl"
              >
                <p className="font-bold">3D Flood Layers</p>
                <div className="flex flex-wrap gap-1.5">
                  <LayerToggle active={layers.reports} onClick={() => toggleLayer('reports')} label="Flood reports" />
                  <LayerToggle
                    active={layers.verifiedOnly}
                    onClick={() => toggleLayer('verifiedOnly')}
                    icon={CheckCircle2}
                    label="Photo-supported"
                  />
                  <LayerToggle
                    active={layers.heatmap}
                    onClick={() => toggleLayer('heatmap')}
                    icon={Flame}
                    label="Risk heatmap"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <LayerToggle active={Boolean(userPos)} onClick={handleLocate} icon={Crosshair} label="Locate" />
            {!fullViewport && (
              <LayerToggle
                active={fullscreen}
                onClick={() => setFullscreen((v) => !v)}
                icon={fullscreen ? Minimize2 : Maximize2}
                label={fullscreen ? 'Exit' : 'Expand'}
              />
            )}
          </div>
        </div>

        {/* Bottom-left live telemetry pill */}
        <div
          className={`pointer-events-none absolute left-3 z-20 hidden items-center gap-2.5 rounded-lg border border-border bg-card/95 px-3 py-1.5 text-xs text-foreground shadow-md backdrop-blur-xs sm:flex ${
            fullViewport ? 'bottom-16' : 'bottom-4'
          }`}
        >
          <span className="fr-live-dot" aria-hidden="true" />
          <span className="font-mono text-primary">
            {telemetry.lat.toFixed(4)}, {telemetry.lng.toFixed(4)}
          </span>
          <span className="text-muted-foreground">· Z{telemetry.zoom.toFixed(1)}</span>
          <span className="font-semibold text-primary">{filteredReports.length} reports</span>
        </div>

        <MapLibreCanvas
          initialCenter={[BANGLADESH_CENTER.lng, BANGLADESH_CENTER.lat]}
          initialZoom={BANGLADESH_ZOOM}
          initialPitch={40}
          flyTarget={localFly ?? flyTarget}
          onBoundsChange={(b) => {
            setTelemetry((t) => ({ ...t, zoom: b.zoom ?? t.zoom }));
            onBoundsChange?.(b);
          }}
          onMouseMove={(pos) => setTelemetry(pos)}
          onMapLoad={(map) => {
            mapRef.current = map;
            syncSourcesAndLayers(map);
          }}
          className="h-full w-full"
        />
      </div>

      {locateMessage && (
        <p
          role="status"
          className={
            fullViewport
              ? 'pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 rounded-lg border border-border bg-card/95 px-3 py-1.5 text-xs font-medium text-foreground shadow-md'
              : 'text-xs font-medium text-muted-foreground'
          }
        >
          {locateMessage}
        </p>
      )}
    </div>
  );
}
