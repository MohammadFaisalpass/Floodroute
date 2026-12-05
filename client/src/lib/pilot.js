import {
  BANGLADESH_BOUNDS,
  BANGLADESH_CENTER,
  BANGLADESH_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
} from './bangladeshGeo.js';

export { BANGLADESH_BOUNDS, BANGLADESH_CENTER, BANGLADESH_ZOOM, MAX_ZOOM, MIN_ZOOM };

// Kept for backward compatibility with existing Chattogram pilot references
export const PILOT_CENTER = [BANGLADESH_CENTER.lat, BANGLADESH_CENTER.lng];
export const PILOT_ZOOM = BANGLADESH_ZOOM;

export const CHATTOGRAM_BOUNDS = {
  south: 22.2,
  north: 22.55,
  west: 91.65,
  east: 92.05,
};

export const PILOT_LOCATIONS = [
  { key: 'bangladesh', name: 'All Bangladesh', latitude: BANGLADESH_CENTER.lat, longitude: BANGLADESH_CENTER.lng, zoom: 7 },
  { key: 'dhaka', name: 'Dhaka', latitude: 23.8103, longitude: 90.4125, zoom: 12 },
  { key: 'chattogram', name: 'Chattogram', latitude: 22.347, longitude: 91.812, zoom: 12 },
  { key: 'sylhet', name: 'Sylhet', latitude: 24.8949, longitude: 91.8687, zoom: 12 },
  { key: 'khulna', name: 'Khulna', latitude: 22.8456, longitude: 89.5403, zoom: 12 },
  { key: 'rajshahi', name: 'Rajshahi', latitude: 24.3745, longitude: 88.6042, zoom: 12 },
  { key: 'barishal', name: 'Barishal', latitude: 22.701, longitude: 90.3535, zoom: 12 },
  { key: 'rangpur', name: 'Rangpur', latitude: 25.7439, longitude: 89.2752, zoom: 12 },
  { key: 'mymensingh', name: 'Mymensingh', latitude: 24.7471, longitude: 90.4203, zoom: 12 },
];