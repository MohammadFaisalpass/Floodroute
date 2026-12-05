import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AlertTriangle, Compass, Loader2 } from 'lucide-react';
import { buildBangladesh3DStyle } from '../../lib/mapStyle.js';
import {
  BANGLADESH_BOUNDS,
  BANGLADESH_CENTER,
  BANGLADESH_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
} from '../../lib/bangladeshGeo.js';

export function isWebGLSupported() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl')),
    );
  } catch {
    return false;
  }
}

/**
 * Shared MapLibre GL JS 3D Canvas used across Map, Dashboard, Report, and Routes.
 * - Guards against missing WebGL
 * - Surfaces style/tile/auth errors visibly instead of a silent blank canvas
 * - Uses ResizeObserver so containers never render blank/white
 * - Cleans up map instance and event listeners on unmount
 */
export default function MapLibreCanvas({
  initialCenter = [BANGLADESH_CENTER.lng, BANGLADESH_CENTER.lat],
  initialZoom = BANGLADESH_ZOOM,
  initialPitch = 40,
  enableTerrain = true,
  flyTarget = null,
  fitBoundsCoords = null,
  onBoundsChange,
  onClick,
  onMouseMove,
  onMapLoad,
  className = 'h-full w-full',
  ariaLabel = 'Interactive 3D map of Bangladesh',
  children,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const loadedRef = useRef(false);
  const [webglError, setWebglError] = useState(false);
  const [mapError, setMapError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [is3D, setIs3D] = useState(initialPitch > 0);

  const onBoundsRef = useRef(onBoundsChange);
  const onClickRef = useRef(onClick);
  const onMoveRef = useRef(onMouseMove);
  const onLoadRef = useRef(onMapLoad);
  onBoundsRef.current = onBoundsChange;
  onClickRef.current = onClick;
  onMoveRef.current = onMouseMove;
  onLoadRef.current = onMapLoad;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    if (!isWebGLSupported()) {
      setWebglError(true);
      return undefined;
    }

    let map;
    try {
      map = new maplibregl.Map({
        container,
        style: buildBangladesh3DStyle({ enableTerrain }),
        center: initialCenter,
        zoom: initialZoom,
        minZoom: MIN_ZOOM,
        maxZoom: MAX_ZOOM,
        pitch: initialPitch,
        bearing: 0,
        maxPitch: 65,
        maxBounds: [
          [BANGLADESH_BOUNDS.west - 1.5, BANGLADESH_BOUNDS.south - 1.5],
          [BANGLADESH_BOUNDS.east + 1.5, BANGLADESH_BOUNDS.north + 1.5],
        ],
        attributionControl: true,
      });
    } catch (err) {
      setMapError(err?.message || 'Could not initialize 3D WebGL map.');
      return undefined;
    }

    mapRef.current = map;

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-right');

    const emitBounds = () => {
      if (!onBoundsRef.current) return;
      const b = map.getBounds();
      onBoundsRef.current({
        south: b.getSouth(),
        west: b.getWest(),
        north: b.getNorth(),
        east: b.getEast(),
        zoom: map.getZoom(),
      });
    };

    const handleLoad = () => {
      loadedRef.current = true;
      setLoaded(true);
      setMapError('');
      map.resize();
      emitBounds();
      onLoadRef.current?.(map);
    };

    const handleMoveEnd = () => emitBounds();

    const handleMouseMove = (e) => {
      onMoveRef.current?.({
        lat: e.lngLat.lat,
        lng: e.lngLat.lng,
        zoom: map.getZoom(),
      });
    };

    const handleClick = (e) => {
      onClickRef.current?.({
        lat: e.lngLat.lat,
        lng: e.lngLat.lng,
        point: e.point,
        map,
      });
    };

    const handleError = (e) => {
      const status = e?.error?.status;
      const msg = e?.error?.message || '';
      if (status === 401 || status === 403) {
        setMapError('Map provider authentication failed. Check your map tile configuration.');
      } else if (e?.sourceId === 'openmaptiles' || !loadedRef.current || /style|validation|operator/i.test(msg)) {
        setMapError(msg ? `Map error: ${msg}` : 'Map style or vector tiles failed to load.');
      }
    };

    try {
      emitBounds();
    } catch {
      // Ignore if map bounds are not ready until load
    }

    map.on('load', handleLoad);
    map.on('moveend', handleMoveEnd);
    map.on('mousemove', handleMouseMove);
    map.on('click', handleClick);
    map.on('error', handleError);

    const ro = new ResizeObserver(() => {
      map.resize();
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      map.off('load', handleLoad);
      map.off('moveend', handleMoveEnd);
      map.off('mousemove', handleMouseMove);
      map.off('click', handleClick);
      map.off('error', handleError);
      map.remove();
      mapRef.current = null;
      loadedRef.current = false;
      setLoaded(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTarget) return;
    const lng = Number(flyTarget.longitude ?? flyTarget.lng);
    const lat = Number(flyTarget.latitude ?? flyTarget.lat);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
    const reduced = prefersReducedMotion();
    map.flyTo({
      center: [lng, lat],
      zoom: flyTarget.zoom ?? 14,
      pitch: flyTarget.pitch ?? (is3D ? 45 : 0),
      duration: reduced ? 0 : 900,
      essential: !reduced,
    });
  }, [flyTarget, is3D]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !Array.isArray(fitBoundsCoords) || fitBoundsCoords.length < 2) return;
    const bounds = new maplibregl.LngLatBounds();
    for (const [lng, lat] of fitBoundsCoords) {
      bounds.extend([lng, lat]);
    }
    map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: prefersReducedMotion() ? 0 : 750 });
  }, [fitBoundsCoords]);

  const toggle3DPitch = () => {
    const map = mapRef.current;
    if (!map) return;
    const next = !is3D;
    setIs3D(next);
    map.easeTo({ pitch: next ? 50 : 0, duration: prefersReducedMotion() ? 0 : 500 });
  };

  if (webglError || mapError) {
    return (
      <div
        role="alert"
        className={`flex flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card p-6 text-center text-sm ${className}`}
      >
        <AlertTriangle className="h-6 w-6 text-amber-400" aria-hidden="true" />
        <p className="font-bold text-foreground">3D Map could not load</p>
        <p className="max-w-md text-xs text-muted-foreground">
          {mapError || 'WebGL is unavailable or disabled in this browser. Enable hardware acceleration or use the text list view.'}
        </p>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#050b16] ${className}`} style={{ minHeight: '240px' }} aria-label={ariaLabel}>
      <div ref={containerRef} className="h-full w-full" />

      {!loaded && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#050b16]/80 text-xs text-slate-300">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" aria-hidden="true" />
          <span>Loading 3D Bangladesh map…</span>
        </div>
      )}

      {loaded && (
        <button
          type="button"
          onClick={toggle3DPitch}
          aria-pressed={is3D}
          title={is3D ? 'Switch to 2D top-down view' : 'Switch to 3D tilted view'}
          className="absolute bottom-24 right-2.5 z-10 inline-flex items-center gap-1 rounded-lg border border-border bg-card/95 px-2.5 py-1.5 text-xs font-bold text-foreground shadow-md backdrop-blur-xs hover:bg-secondary"
        >
          <Compass className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>{is3D ? '3D' : '2D'}</span>
        </button>
      )}

      {children}
    </div>
  );
}
