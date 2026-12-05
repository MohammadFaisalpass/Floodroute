import { SUPPORTED_MODES } from '../services/routing/osrm.service.js';

const DEMO_OPTIONS = ['include', 'exclude', 'only'];

function parseCoordinatePair(value, label) {
  if (typeof value !== 'string') return { error: `${label} is required as "lat,lng".` };
  const parts = value.split(',').map((p) => p.trim());
  if (parts.length !== 2 || parts[0] === '' || parts[1] === '') {
    return { error: `${label} must be in "lat,lng" format.` };
  }
  const lat = Number(parts[0]);
  const lng = Number(parts[1]);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    return { error: `${label} latitude must be between -90 and 90.` };
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    return { error: `${label} longitude must be between -180 and 180.` };
  }
  return { lat, lng };
}

export function validateRouteAlternativesQuery(query = {}) {
  const details = [];

  const originStr =
    query.origin ??
    (query.origin_lat !== undefined && query.origin_lng !== undefined
      ? `${query.origin_lat},${query.origin_lng}`
      : undefined);

  const destStr =
    query.destination ??
    (query.dest_lat !== undefined && query.dest_lng !== undefined
      ? `${query.dest_lat},${query.dest_lng}`
      : undefined);

  const origin = parseCoordinatePair(originStr, 'origin');
  if (origin.error) details.push({ field: 'origin', message: origin.error });

  const destination = parseCoordinatePair(destStr, 'destination');
  if (destination.error) details.push({ field: 'destination', message: destination.error });

  if (!origin.error && !destination.error) {
    if (Math.abs(origin.lat - destination.lat) < 1e-6 && Math.abs(origin.lng - destination.lng) < 1e-6) {
      details.push({ field: 'destination', message: 'Origin and destination must be different points.' });
    }
    if (Math.abs(origin.lat - destination.lat) > 8 || Math.abs(origin.lng - destination.lng) > 8) {
      details.push({
        field: 'destination',
        message: 'Origin and destination are too far apart (maximum 8 degrees span for nationwide routing).',
      });
    }
  }

  const mode = (query.mode ?? 'car').toString().trim().toLowerCase();
  if (!SUPPORTED_MODES.includes(mode)) {
    details.push({
      field: 'mode',
      message: `Mode must be one of: ${SUPPORTED_MODES.join(', ')}.`,
    });
  }

  const demo = (query.demo ?? 'include').toString().trim().toLowerCase();
  if (!DEMO_OPTIONS.includes(demo)) {
    details.push({
      field: 'demo',
      message: `Demo filter must be one of: ${DEMO_OPTIONS.join(', ')}.`,
    });
  }

  if (details.length > 0) {
    return { error: { code: 'validation_error', message: details[0].message, details } };
  }

  return {
    value: {
      origin: { lat: origin.lat, lng: origin.lng },
      destination: { lat: destination.lat, lng: destination.lng },
      mode,
      demo,
    },
  };
}
