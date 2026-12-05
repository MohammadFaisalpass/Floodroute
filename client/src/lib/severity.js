import { isLiveStatus } from './depth.js';
// Maps a report onto the dashboard's four severity colours (green, yellow, orange, red) plus grey.
// Colour is never the only signal: every badge also carries the depth's marker shape, letter and text label.
//   waist deep -> red, knee deep -> orange, ankle deep -> yellow,
//   cleared (water receded) -> green, depth not sure / expired -> grey.

const BY_DEPTH = { ankle: 'yellow', knee: 'orange', waist: 'red', unknown: 'grey' };

/** Class names are written out in full so Tailwind can see them. */
export const SEV_STYLE = {
  green: { badge: 'bg-sev-green-soft text-sev-green-ink', bar: 'bg-sev-green' },
  yellow: { badge: 'bg-sev-yellow-soft text-sev-yellow-ink', bar: 'bg-sev-yellow' },
  orange: { badge: 'bg-sev-orange-soft text-sev-orange-ink', bar: 'bg-sev-orange' },
  red: { badge: 'bg-sev-red-soft text-sev-red-ink', bar: 'bg-sev-red' },
  grey: { badge: 'bg-sev-grey-soft text-sev-grey-ink', bar: 'bg-sev-grey' },
};

export const SEVERITY_RANK = { red: 0, orange: 1, yellow: 2, grey: 3, green: 4 };

export function severityOf(report) {
  if (report.status === 'cleared') return 'green';
  if (!isLiveStatus(report.status)) return 'grey';
  return BY_DEPTH[report.depth_category] ?? 'grey';
}

/** Worst first, then newest first. */
export function bySeverityThenAge(a, b) {
  return (
    SEVERITY_RANK[severityOf(a)] - SEVERITY_RANK[severityOf(b)] ||
    Number(a.age_minutes) - Number(b.age_minutes)
  );
}
