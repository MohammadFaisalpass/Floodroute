import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Compass, LifeBuoy, MapPin, Mountain, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, FilterChip, StatusPill } from '@/components/ui/floodroute-primitives';
import AreaForecast from '../components/AreaForecast.jsx';
import LocationSearch from '../components/map/LocationSearch.jsx';
import MapLibreCanvas from '../components/map/MapLibreCanvas.jsx';
import MissionHeader from '../components/mission/MissionHeader.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { fetchAreaForecast, fetchVerifiedPlaces } from '../lib/api.js';
import SosSimulation from '../components/SosSimulation.jsx';
import { BANGLADESH_DIVISIONS } from '../lib/bangladeshGeo.js';

const CATEGORIES = [
  { key: 'all', label: 'All assistance', icon: LifeBuoy },
  { key: 'shelter', label: 'Shelters', icon: Building2 },
  { key: 'hospital', label: 'Hospitals', icon: Building2 },
  { key: 'high_ground', label: 'High ground', icon: Mountain },
];

export default function PlacesPage() {
  usePageTitle('Places');
  const [category, setCategory] = useState('all');
  const [searchValue, setSearchValue] = useState('');
  const [selectedPlace, setSelectedPlace] = useState({
    name: 'Dhaka',
    lat: 23.8103,
    lng: 90.4125,
    zoom: 11,
  });
  const [flyTarget, setFlyTarget] = useState(null);
  const [forecastState, setForecastState] = useState({ loading: true, data: null, error: '' });
  const [placesState, setPlacesState] = useState({ loading: true, places: [], error: '' });

  useEffect(() => {
    const controller = new AbortController();
    setForecastState({ loading: true, data: null, error: '' });
    fetchAreaForecast({ lat: selectedPlace.lat, lng: selectedPlace.lng }, controller.signal)
      .then((data) => setForecastState({ loading: false, data, error: '' }))
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setForecastState({ loading: false, data: null, error: err.message || 'Area forecast unavailable.' });
      });
    return () => controller.abort();
  }, [selectedPlace.lat, selectedPlace.lng]);

  useEffect(() => {
    const controller = new AbortController();
    setPlacesState({ loading: true, places: [], error: '' });
    fetchVerifiedPlaces(category === 'all' || category === 'high_ground' ? undefined : category, controller.signal)
      .then((data) => setPlacesState({ loading: false, places: data.places ?? [], error: '' }))
      .catch((error) => { if (error.name !== 'AbortError') setPlacesState({ loading: false, places: [], error: error.message }); });
    return () => controller.abort();
  }, [category]);

  const distanceKm = (place) => {
    const rad = (v) => v * Math.PI / 180;
    const dLat = rad(place.latitude - selectedPlace.lat);
    const dLng = rad(place.longitude - selectedPlace.lng);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(selectedPlace.lat)) * Math.cos(rad(place.latitude)) * Math.sin(dLng / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const handleSelectPlace = (place) => {
    const next = {
      name: place.name || place.label || 'Selected location',
      lat: place.lat,
      lng: place.lng,
      zoom: place.zoom ?? 13,
    };
    setSelectedPlace(next);
    setSearchValue(place.label || place.name || '');
    setFlyTarget({ latitude: next.lat, longitude: next.lng, zoom: next.zoom, key: `${next.name}-${Date.now()}` });
  };

  return (
    <div className="space-y-4 fr-enter">
      <MissionHeader
        eyebrow="Geographic Discovery · Bangladesh"
        title="Shelters & Emergency Assistance Places"
        description="Explore Bangladesh divisions, inspect local weather readiness, and review verified assistance dataset status."
        badge={<StatusPill status="online" label="Dataset Pending Phase 6" />}
        actions={
          <Button asChild size="sm" variant="outline" className="h-8">
            <Link to={`/map?lat=${selectedPlace.lat}&lng=${selectedPlace.lng}&zoom=13`}>
              Open in Live Map <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        }
      />

      {/* Category & Division Discovery Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/80 p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Assistance place category">
          {CATEGORIES.map(({ key, label, icon: Icon }) => (
            <FilterChip key={key} active={category === key} onClick={() => setCategory(key)}>
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </FilterChip>
          ))}
        </div>

        <div className="w-full sm:w-72">
          <LocationSearch
            value={searchValue}
            onChangeText={setSearchValue}
            onSelect={handleSelectPlace}
            placeholder="Locate city, upazila, or landmark…"
            ariaLabel="Search Bangladesh places"
          />
        </div>
      </div>

      {/* 12-Col Map-First Discovery Grid */}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        <Card className="overflow-hidden lg:col-span-7">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>{selectedPlace.name} Sector</span>
                </CardTitle>
                <CardDescription className="text-xs font-mono">
                  {selectedPlace.lat.toFixed(4)}, {selectedPlace.lng.toFixed(4)}
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-1">
                {BANGLADESH_DIVISIONS.map((div) => (
                  <Button
                    key={div.key}
                    type="button"
                    size="sm"
                    variant={selectedPlace.name === div.name ? 'default' : 'outline'}
                    className="h-6 px-2 text-[11px]"
                    onClick={() => handleSelectPlace(div)}
                  >
                    {div.name}
                  </Button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="h-[340px] w-full overflow-hidden rounded-lg border border-border sm:h-[430px]">
              <MapLibreCanvas
                initialCenter={[selectedPlace.lng, selectedPlace.lat]}
                initialZoom={selectedPlace.zoom}
                flyTarget={flyTarget}
                onClick={(coords) =>
                  handleSelectPlace({ name: 'Custom Pin', lat: coords.lat, lng: coords.lng, zoom: 14 })
                }
                ariaLabel="Interactive Bangladesh discovery map"
              />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Verified facilities</CardTitle>
              <CardDescription>Only directory records explicitly marked verified are shown. Distance is straight-line, not a route estimate. No opening-hours or capacity claims are made.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {placesState.loading && <p className="text-sm text-muted-foreground">Loading verified directory…</p>}
              {placesState.error && <p role="alert" className="text-sm text-red-600">{placesState.error}</p>}
              {!placesState.loading && !placesState.error && placesState.places.length === 0 && <EmptyState title="No verified facilities in this directory yet" description="No unverified locations are shown. Directory entries must be curated with a source and verification date by an administrator." />}
              {placesState.places.map((place) => (
                <div key={place.id} className="rounded-lg border border-border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div><p className="font-semibold">{place.name}</p><p className="text-xs text-muted-foreground">{place.type} · {place.address || 'Address not supplied'}</p></div>
                    <span className="shrink-0 rounded-full bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-700">VERIFIED</span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{distanceKm(place).toFixed(1)} km straight-line · Verified {new Date(place.last_verified_at).toLocaleDateString()}</p>
                  <p className="text-xs text-muted-foreground">Source: {place.source_name}{place.contact ? ' · ' + place.contact : ''}</p>
                  {place.source_url && <a className="text-xs text-primary underline" href={place.source_url} target="_blank" rel="noreferrer">Source details</a>}
                  <Button asChild size="sm" variant="outline" className="mt-2"><Link to={`/map?lat=${place.latitude}&lng=${place.longitude}&zoom=15`}>View location</Link></Button>
                </div>
              ))}
            </CardContent>
          </Card>
          <SosSimulation />

          <AreaForecast
            areaName={forecastState.data?.area?.name ?? selectedPlace.name}
            forecast={forecastState.data}
            loading={forecastState.loading}
            error={forecastState.error}
          />
        </div>
      </div>
    </div>
  );
}
