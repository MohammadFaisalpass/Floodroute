import { HISTORY_WINDOW_MS } from './lifecycleConstants.js';

export function ageMinutes(observedAt, now = new Date()) {
  return Math.max(0, Math.floor((now.getTime() - new Date(observedAt).getTime()) / 60000));
}

/** Status as the public should see it: an active report past expires_at is already 'expired'. */
export function effectiveStatus({ status, expires_at: expiresAt }, now = new Date()) {
  if (status === 'active' && new Date(expiresAt).getTime() <= now.getTime()) return 'expired';
  return status;
}

/** Same rule as the public_reports SQL view. */
export function isPubliclyVisible(row, now = new Date()) {
  const status = effectiveStatus(row, now);
  if (status === 'rejected') return false;
  if (status === 'active') return true;
  return now.getTime() - new Date(row.observed_at).getTime() < HISTORY_WINDOW_MS;
}

/** Freshness label for the UI: fresh (<=30 min), recent (<=90 min), aging, expired, cleared. */
export function freshnessOf(status, ageMin) {
  if (status === 'cleared') return 'cleared';
  if (status === 'expired') return 'expired';
  if (ageMin <= 30) return 'fresh';
  if (ageMin <= 90) return 'recent';
  return 'aging';
}

/**
 * Conservative confidence label. There is no verification or corroboration yet, so reports are
 * never "verified"; a photo only makes a report "photo_supported".
 */
export function confidenceOf(hasPhoto) {
  return hasPhoto ? 'photo_supported' : 'unverified';
}
