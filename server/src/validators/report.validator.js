import { LIVE_WINDOW_HOURS, LIVE_WINDOW_MS } from '../lib/lifecycleConstants.js';

export const DEPTH_CATEGORIES = ['ankle', 'knee', 'waist', 'unknown'];

export const LIMITS = {
  DESCRIPTION_MAX: 500,
  MAX_FUTURE_MS: 5 * 60 * 1000, // allow small clock drift
  MAX_AGE_MS: LIVE_WINDOW_MS, // older than the live window would never be shown, so reject it
};

const NUMBER_RE = /^-?\d+(\.\d+)?$/;
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value) => typeof value === 'string' && UUID_RE.test(value);

function parseCoordinate(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
  if (typeof raw === 'string' && NUMBER_RE.test(raw.trim())) return Number(raw.trim());
  return NaN;
}

/**
 * Validates the body of POST /api/reports (JSON or multipart text fields).
 * Any user_id in the body is ignored on purpose: identity comes from the verified token.
 * Returns { ok, errors: [{field, message}], value }.
 */
export function validateCreateReport(body = {}, now = new Date()) {
  const errors = [];
  const add = (field, message) => errors.push({ field, message });

  const latitude = parseCoordinate(body.latitude);
  if (Number.isNaN(latitude)) add('latitude', 'Latitude is required and must be a number.');
  else if (latitude < -90 || latitude > 90) add('latitude', 'Latitude must be between -90 and 90.');

  const longitude = parseCoordinate(body.longitude);
  if (Number.isNaN(longitude)) add('longitude', 'Longitude is required and must be a number.');
  else if (longitude < -180 || longitude > 180) add('longitude', 'Longitude must be between -180 and 180.');

  const depth = typeof body.depth_category === 'string' ? body.depth_category.trim().toLowerCase() : '';
  if (!DEPTH_CATEGORIES.includes(depth)) {
    add('depth_category', `Depth must be one of: ${DEPTH_CATEGORIES.join(', ')}.`);
  }

  let description = null;
  if (body.description !== undefined && body.description !== null && body.description !== '') {
    if (typeof body.description !== 'string') {
      add('description', 'Description must be text.');
    } else {
      const trimmed = body.description.trim();
      if (trimmed.length > LIMITS.DESCRIPTION_MAX) {
        add('description', `Description must be ${LIMITS.DESCRIPTION_MAX} characters or fewer.`);
      } else {
        description = trimmed.length > 0 ? trimmed : null;
      }
    }
  }

  let observedAt = now;
  if (body.observed_at !== undefined && body.observed_at !== null && body.observed_at !== '') {
    const raw = body.observed_at;
    const parsed = typeof raw === 'string' && ISO_RE.test(raw.trim()) ? new Date(raw.trim()) : null;
    if (!parsed || Number.isNaN(parsed.getTime())) {
      add('observed_at', 'observed_at must be an ISO 8601 timestamp with a timezone, e.g. 2026-11-13T09:30:00Z.');
    } else if (parsed.getTime() - now.getTime() > LIMITS.MAX_FUTURE_MS) {
      add('observed_at', 'observed_at cannot be in the future.');
    } else if (now.getTime() - parsed.getTime() > LIMITS.MAX_AGE_MS) {
      add('observed_at', `observed_at is too old. Only conditions seen in the last ${LIVE_WINDOW_HOURS} hours can be reported.`);
    } else {
      observedAt = parsed;
    }
  }

  const confirmDuplicate = body.confirm_duplicate === true || body.confirm_duplicate === 'true';

  return {
    ok: errors.length === 0,
    errors,
    value: {
      latitude,
      longitude,
      depth_category: depth,
      description,
      observed_at: observedAt.toISOString(),
      confirm_duplicate: confirmDuplicate,
    },
  };
}
