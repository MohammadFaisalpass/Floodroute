import { PILOT_LOCATIONS } from './pilot.js';

// Public reports carry coordinates but no place name, so the dashboard shows the nearest pilot area.
// The pilot area centres are approximate, and so is this text.
const EARTH_KM = 6371;
const rad = (d) => (d * Math.PI) / 180;

export function distanceKm(aLat, aLng, bLat, bLng) {
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

export function nearestArea(latitude, longitude) {
  let best = null;
  for (const place of PILOT_LOCATIONS) {
    const km = distanceKm(Number(latitude), Number(longitude), place.latitude, place.longitude);
    if (!best || km < best.km) best = { name: place.name, km };
  }
  return best;
}

/** "Near Agrabad" or "2.4 km from Agrabad". */
export function describeArea(latitude, longitude) {
  const area = nearestArea(latitude, longitude);
  if (!area) return '';
  return area.km < 0.5 ? `Near ${area.name}` : `${area.km.toFixed(1)} km from ${area.name}`;
}
