import { getAnonClient } from '../lib/supabase.js';
import { ageMinutes, confidenceOf, freshnessOf } from '../lib/freshness.js';
import { LIVE_WINDOW_HOURS } from '../lib/lifecycleConstants.js';

// public_reports is a SQL view that already hides user_id, description and storage paths,
// so this service only needs the anon key (no service-role bypass).
const COLUMNS = 'id, latitude, longitude, depth_category, observed_at, status, expires_at, is_demo, has_photo';

/** Public-safe shape for the map: no owner, no free text, no storage path. */
export function toMapReport(row, now = new Date()) {
  const age = ageMinutes(row.observed_at, now);
  return {
    id: row.id,
    latitude: row.latitude,
    longitude: row.longitude,
    depth_category: row.depth_category,
    observed_at: row.observed_at,
    status: row.status,
    expires_at: row.expires_at,
    is_demo: row.is_demo,
    has_photo: row.has_photo,
    age_minutes: age,
    freshness: freshnessOf(row.status, age),
    confidence: confidenceOf(row.has_photo),
  };
}

export function createReportQueryService({ clientFor = getAnonClient, now = () => new Date() } = {}) {
  return {
    /**
     * Reports inside a map viewport. Fetches limit + 1 rows so it can tell whether more pages
     * exist without an expensive COUNT.
     */
    async findNearby({ bounds, depths, statuses, demo, limit, page }) {
      const effectiveStatuses = Array.from(
        new Set(
          statuses.includes('active') ? [...statuses, 'approved'] : statuses,
        ),
      );

      let query = clientFor()
        .from('public_reports')
        .select(COLUMNS)
        .gte('latitude', bounds.south)
        .lte('latitude', bounds.north)
        .gte('longitude', bounds.west)
        .lte('longitude', bounds.east)
        .in('status', effectiveStatuses)
        .in('depth_category', depths);

      if (demo === 'exclude') query = query.eq('is_demo', false);
      if (demo === 'only') query = query.eq('is_demo', true);

      const from = (page - 1) * limit;
      const { data, error } = await query
        .order('observed_at', { ascending: false })
        .order('id', { ascending: true })
        .range(from, from + limit); // inclusive range => limit + 1 rows

      if (error) throw error;

      const rows = data ?? [];
      const t = now();
      const shown = rows.slice(0, limit);
      return {
        reports: shown.map((row) => toMapReport(row, t)),
        pagination: { page, limit, returned: shown.length, has_more: rows.length > limit },
        generated_at: t.toISOString(),
        live_window_hours: LIVE_WINDOW_HOURS,
      };
    },
  };
}

export const reportQueryService = createReportQueryService();