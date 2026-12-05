// Pure data builder for the Chattogram demo reports (no database access, easy to test).
// Every row is flagged is_demo = true, has no owner (user_id null) and a fixed UUID, so
// re-running the seed UPDATES these rows instead of creating duplicates.

/** Approximate area centres (from Wikipedia / published coordinates). Demo positions only. */
export const DEMO_AREAS = {
  agrabad: { name: 'Agrabad', latitude: 22.3237, longitude: 91.8091 },
  chawkbazar: { name: 'Chawkbazar', latitude: 22.3583, longitude: 91.8383 },
  halishahar: { name: 'Halishahar', latitude: 22.3367, longitude: 91.7749 },
  twoNoGate: { name: '2 No. Gate', latitude: 22.3673, longitude: 91.823 },
};

export const DEMO_LIVE_WINDOW_HOURS = 3; // keep equal to public.report_live_window() in SQL
const HOUR = 60 * 60 * 1000;
const MIN = 60 * 1000;

const demoId = (n) => `de000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// [number, area, dLat, dLng, depth, minutes ago observed, lifecycle]
// lifecycle: 'active' | 'expired' | 'cleared' | 'rejected'
const PLAN = [
  [1, 'agrabad', 0.0000, 0.0000, 'waist', 6, 'active'],
  [2, 'agrabad', 0.0021, -0.0018, 'knee', 22, 'active'],
  [3, 'chawkbazar', 0.0000, 0.0000, 'knee', 14, 'active'],
  [4, 'chawkbazar', -0.0017, 0.0024, 'ankle', 48, 'active'],
  [5, 'halishahar', 0.0000, 0.0000, 'ankle', 35, 'active'],
  [6, 'halishahar', 0.0030, 0.0020, 'unknown', 75, 'active'],
  [7, 'twoNoGate', 0.0000, 0.0000, 'waist', 58, 'active'],
  [8, 'twoNoGate', 0.0016, -0.0026, 'knee', 165, 'active'], // about to expire
  // History, kept in the database for audit but not shown as current:
  [9, 'agrabad', -0.0024, 0.0022, 'knee', 300, 'expired'],
  [10, 'chawkbazar', 0.0023, -0.0021, 'ankle', 420, 'expired'],
  [11, 'halishahar', -0.0019, -0.0023, 'waist', 95, 'cleared'],
  [12, 'twoNoGate', -0.0020, 0.0019, 'knee', 40, 'rejected'], // moderation example, never public
];

/**
 * @param {Date} now reference time; observed times are relative to it, so re-running the
 *                   seed "refreshes" the demo data to look current again.
 */
export function buildDemoReports(now = new Date()) {
  return PLAN.map(([n, areaKey, dLat, dLng, depth, minutesAgo, lifecycle]) => {
    const area = DEMO_AREAS[areaKey];
    const observed = new Date(now.getTime() - minutesAgo * MIN);
    const expires = new Date(observed.getTime() + DEMO_LIVE_WINDOW_HOURS * HOUR);
    const expiredAt = new Date(Math.min(expires.getTime(), now.getTime()));

    const row = {
      id: demoId(n),
      user_id: null,
      is_demo: true,
      latitude: Number((area.latitude + dLat).toFixed(6)),
      longitude: Number((area.longitude + dLng).toFixed(6)),
      depth_category: depth,
      description: `DEMO DATA, not a real report (approximate location near ${area.name}).`,
      observed_at: observed.toISOString(),
      expires_at: expires.toISOString(),
      status: lifecycle,
      expired_at: null,
      cleared_at: null,
      moderated_at: null,
      moderation_note: null,
    };

    if (lifecycle === 'expired') row.expired_at = expiredAt.toISOString();
    if (lifecycle === 'cleared') {
      row.cleared_at = new Date(now.getTime() - 30 * MIN).toISOString();
      row.moderated_at = row.cleared_at;
      row.moderation_note = 'Demo: water receded.';
    }
    if (lifecycle === 'rejected') {
      row.moderated_at = new Date(now.getTime() - 20 * MIN).toISOString();
      row.moderation_note = 'Demo: example of a rejected report.';
    }
    return row;
  });
}
