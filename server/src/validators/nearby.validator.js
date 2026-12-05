import { NEARBY_LIMITS, PUBLIC_STATUSES } from '../lib/lifecycleConstants.js';
import { DEPTH_CATEGORIES } from './report.validator.js';

const NUMBER_RE = /^-?\d+(\.\d+)?$/;
const DEMO_MODES = ['include', 'exclude', 'only'];

const toNumber = (raw) => (typeof raw === 'string' && NUMBER_RE.test(raw.trim()) ? Number(raw.trim()) : NaN);

/** Accepts "a,b", ["a","b"] or repeated params, and returns a clean lowercase list. */
function toList(raw) {
  if (raw === undefined || raw === null) return [];
  return (Array.isArray(raw) ? raw : [raw])
    .filter((v) => typeof v === 'string')
    .flatMap((v) => v.split(','))
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
}

function toInt(raw, { fallback, min, max, field, errors, label }) {
  if (raw === undefined || raw === '') return fallback;
  if (typeof raw !== 'string' || !/^\d+$/.test(raw.trim())) {
    errors.push({ field, message: `${label} must be a whole number.` });
    return fallback;
  }
  const n = Number(raw.trim());
  if (n < min || n > max) {
    errors.push({ field, message: `${label} must be between ${min} and ${max}.` });
    return fallback;
  }
  return n;
}

/**
 * Validates GET /api/reports/nearby query parameters.
 * Required: south, west, north, east. Optional: depth, status, demo, limit, page.
 */
export function validateNearbyQuery(query = {}) {
  const errors = [];
  const add = (field, message) => errors.push({ field, message });

  const bounds = {};
  for (const key of ['south', 'west', 'north', 'east']) {
    const n = toNumber(query[key]);
    if (Number.isNaN(n)) add(key, `${key} is required and must be a number.`);
    bounds[key] = n;
  }

  const allNumeric = Object.values(bounds).every((n) => !Number.isNaN(n));
  if (allNumeric) {
    if (bounds.south < -90 || bounds.south > 90 || bounds.north < -90 || bounds.north > 90) {
      add('bounds', 'south and north must be between -90 and 90.');
    }
    if (bounds.west < -180 || bounds.west > 180 || bounds.east < -180 || bounds.east > 180) {
      add('bounds', 'west and east must be between -180 and 180.');
    }
    if (bounds.south >= bounds.north) add('bounds', 'south must be less than north.');
    if (bounds.west >= bounds.east) {
      add('bounds', 'west must be less than east (viewports crossing the 180° meridian are not supported).');
    }
    if (bounds.north - bounds.south > NEARBY_LIMITS.MAX_SPAN_DEG || bounds.east - bounds.west > NEARBY_LIMITS.MAX_SPAN_DEG) {
      add('bounds', `The map area is too large. Zoom in to at most ${NEARBY_LIMITS.MAX_SPAN_DEG}° wide and tall.`);
    }
  }

  let depths = toList(query.depth);
  if (depths.length === 0) depths = [...DEPTH_CATEGORIES];
  else if (depths.some((d) => !DEPTH_CATEGORIES.includes(d))) {
    add('depth', `depth must be a comma-separated list of: ${DEPTH_CATEGORIES.join(', ')}.`);
  }

  let statuses = toList(query.status);
  if (statuses.length === 0) statuses = ['active'];
  else if (statuses.some((s) => !PUBLIC_STATUSES.includes(s))) {
    add('status', `status must be a comma-separated list of: ${PUBLIC_STATUSES.join(', ')}.`);
  }

  const demo = typeof query.demo === 'string' && query.demo.trim() !== '' ? query.demo.trim().toLowerCase() : 'include';
  if (!DEMO_MODES.includes(demo)) add('demo', `demo must be one of: ${DEMO_MODES.join(', ')}.`);

  const limit = toInt(query.limit, {
    fallback: NEARBY_LIMITS.DEFAULT_LIMIT, min: 1, max: NEARBY_LIMITS.MAX_LIMIT, field: 'limit', errors, label: 'limit',
  });
  const page = toInt(query.page, {
    fallback: 1, min: 1, max: NEARBY_LIMITS.MAX_PAGE, field: 'page', errors, label: 'page',
  });

  return {
    ok: errors.length === 0,
    errors,
    value: {
      bounds,
      depths: [...new Set(depths)],
      statuses: [...new Set(statuses)],
      demo,
      limit,
      page,
    },
  };
}
