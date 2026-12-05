import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { reverseGeocode } from '../lib/api.js';
import { BANGLADESH_CENTER, BANGLADESH_ZOOM } from '../lib/bangladeshGeo.js';
import LocationSearch from './map/LocationSearch.jsx';
import MapLibreCanvas from './map/MapLibreCanvas.jsx';

/**
 * Shared MapLibre-powered location picker for Report.jsx.
 * Supports:
 * - Debounced Bangladesh-wide location search with autocomplete
 * - Direct click-to-select anywhere in Bangladesh with reverse geocoding
 * - Graceful fallback to raw coordinates when reverse geocoding is unavailable
 */
export default function LocationPicker({
  value,
  onChange,
  onPlaceNameChange,
  className = 'h-72 w-full rounded-xl border border-border',
}) {
  const mapRef = useRef(null);
  const reverseAbortRef = useRef(null);
  const [placeLabel, setPlaceLabel] = useState('');
  const [reversing, setReversing] = useState(false);

  const pinGeoJson = useMemo(
    () => ({
      type: 'FeatureCollection',
      features: value
        ? [
            {
              type: 'Feature',
              geometry: {
                type: 'Point',
                coordinates: [Number(value.lng), Number(value.lat)],
              },
            },
          ]
        : [],
    }),
    [value],
  );

  const syncPin = useCallback(
    (map) => {
      if (!map) return;
      if (!map.getSource('report-pin')) {
        map.addSource('report-pin', { type: 'geojson', data: pinGeoJson });
        map.addLayer({
          id: 'report-pin-halo',
          type: 'circle',
          source: 'report-pin',
          paint: {
            'circle-radius': 14,
            'circle-color': 'rgba(34, 211, 238, 0.25)',
            'circle-stroke-width': 1.5,
            'circle-stroke-color': '#22d3ee',
          },
        });
        map.addLayer({
          id: 'report-pin-dot',
          type: 'circle',
          source: 'report-pin',
          paint: {
            'circle-radius': 7,
            'circle-color': '#22d3ee',
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#ffffff',
          },
        });
      } else {
        map.getSource('report-pin').setData(pinGeoJson);
      }
    },
    [pinGeoJson],
  );

  useEffect(() => {
    if (mapRef.current && mapRef.current.isStyleLoaded()) {
      syncPin(mapRef.current);
    }
  }, [syncPin]);

  useEffect(() => () => reverseAbortRef.current?.abort(), []);

  const flyTarget = useMemo(
    () =>
      value
        ? {
            latitude: value.lat,
            longitude: value.lng,
            zoom: 15,
            pitch: 25,
          }
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [value?.lat, value?.lng],
  );

  const handleMapClick = async ({ lat, lng }) => {
    onChange?.({ lat, lng });
    reverseAbortRef.current?.abort();
    const controller = new AbortController();
    reverseAbortRef.current = controller;

    setReversing(true);
    setPlaceLabel('');
    try {
      const rev = await reverseGeocode(lat, lng, controller.signal);
      if (rev?.available && rev.place_name) {
        setPlaceLabel(rev.place_name);
        onPlaceNameChange?.(rev.place_name);
      } else {
        const fallback = `Selected coordinates (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
        setPlaceLabel(fallback);
        onPlaceNameChange?.(fallback);
      }
    } catch {
      const fallback = `Selected coordinates (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
      setPlaceLabel(fallback);
      onPlaceNameChange?.(fallback);
    } finally {
      setReversing(false);
    }
  };

  const handleSearchSelect = (item) => {
    setPlaceLabel(item.name);
    onPlaceNameChange?.(item.name);
    onChange?.({ lat: item.lat, lng: item.lng });
  };

  return (
    <div className="space-y-2.5">
      <LocationSearch
        value={placeLabel}
        onSelect={handleSearchSelect}
        placeholder="Search location (e.g. Agrabad, Dhanmondi, Sylhet)…"
        ariaLabel="Search flood location in Bangladesh"
      />

      <div className={`overflow-hidden ${className}`}>
        <MapLibreCanvas
          initialCenter={value ? [value.lng, value.lat] : [BANGLADESH_CENTER.lng, BANGLADESH_CENTER.lat]}
          initialZoom={value ? 15 : BANGLADESH_ZOOM}
          initialPitch={25}
          flyTarget={flyTarget}
          onClick={handleMapClick}
          onMapLoad={(map) => {
            mapRef.current = map;
            syncPin(map);
          }}
          ariaLabel="Map of Bangladesh. Click anywhere to place a flood report pin."
          className="h-full w-full"
        />
      </div>

      {(reversing || placeLabel) && (
        <p role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>{reversing ? 'Looking up nearest locality…' : placeLabel}</span>
        </p>
      )}
    </div>
  );
}
