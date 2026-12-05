// Shared labels and symbols for flood depth. Colour is NEVER the only signal:
// each depth also has its own marker shape, a letter, and a text label.

export const DEPTH_ORDER = ['ankle', 'knee', 'waist', 'unknown'];

export const DEPTH_META = {
  ankle: { label: 'Ankle deep', short: 'A', shape: 'circle', color: '#8a5a00', hint: 'Up to about 15 cm' },
  knee: { label: 'Knee deep', short: 'K', shape: 'square', color: '#c2410c', hint: 'About 15–50 cm' },
  waist: { label: 'Waist deep', short: 'W', shape: 'diamond', color: '#b3261e', hint: 'About 50 cm or more' },
  unknown: { label: 'Depth not sure', short: '?', shape: 'triangle', color: '#4b5563', hint: 'The reporter could not judge the depth' },
};

export const STATUS_LABELS = {
  active: 'Active',
  expired: 'Expired',
  cleared: 'Cleared (water receded)',
  rejected: 'Rejected',
};

export const FRESHNESS_LABELS = {
  fresh: 'Fresh (under 30 min old)',
  recent: 'Recent (under 90 min old)',
  aging: 'Getting old',
  expired: 'Expired, probably out of date',
  cleared: 'Cleared, water has receded',
};

export const CONFIDENCE_LABELS = {
  photo_supported: 'Photo attached, not verified',
  unverified: 'Unverified community report',
};

export function formatAge(minutes) {
  const m = Math.max(0, Math.floor(Number(minutes) || 0));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h} h ${rest} min ago` : `${h} h ago`;
}

/** Accessible name for a marker or list item. */
export function reportLabel(report) {
  const depth = DEPTH_META[report.depth_category]?.label ?? 'Flooding';
  const parts = [depth];
  if (report.is_demo) parts.push('demo data');
  if (!isLiveStatus(report.status)) parts.push(STATUS_LABELS[report.status]?.toLowerCase() ?? report.status);
  parts.push(`observed ${formatAge(report.age_minutes)}`);
  return parts.join(', ');
}

export function isLiveStatus(status) {
  return status === 'active' || status === 'approved';
}
