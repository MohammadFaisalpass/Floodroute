import { isSupabaseConfigured, getSupabaseAdmin } from '../config/supabase.js';
import { getAnonClient } from '../lib/supabase.js';
import { osrmRoutingAdapter } from './routing/osrm.service.js';
import {
  DEFAULT_MATCH_THRESHOLD_METERS,
  matchReportsToRoute,
  routeBoundingBox,
} from './reportMatching.service.js';
import {
  evaluateRouteRisk,
  rankRouteAlternatives,
  RISK_ENGINE_VERSION,
} from './routeRisk.service.js';

function combineBoundingBoxes(routes, thresholdMeters) {
  let south = Infinity;
  let north = -Infinity;
  let west = Infinity;
  let east = -Infinity;

  for (const r of routes) {
    const box = routeBoundingBox(r.geometry.coordinates, thresholdMeters);
    if (box.south < south) south = box.south;
    if (box.north > north) north = box.north;
    if (box.west < west) west = box.west;
    if (box.east > east) east = box.east;
  }
  return { south, north, west, east };
}

/**
 * Fetches recent public reports inside the combined route bounding box and enriches them
 * with verification vote counts and anonymized reporter trust scores when Supabase is configured.
 */
async function defaultLoadReportsForBox({ box, demo }) {
  if (!isSupabaseConfigured()) {
    return { reports: [], warning: 'Database is not configured; route risk has no flood-report data.' };
  }

  try {
    const anon = getAnonClient();
    let query = anon
      .from('public_reports')
      .select('id, latitude, longitude, depth_category, observed_at, status, expires_at, is_demo, has_photo')
      .gte('latitude', box.south)
      .lte('latitude', box.north)
      .gte('longitude', box.west)
      .lte('longitude', box.east)
      .in('status', ['active', 'approved', 'expired', 'cleared'])
      .limit(500);

    if (demo === 'exclude') query = query.eq('is_demo', false);
    if (demo === 'only') query = query.eq('is_demo', true);

    const { data: rows, error } = await query;
    if (error) throw error;

    const reports = rows ?? [];
    if (reports.length === 0) return { reports: [], warning: null };

    const reportIds = reports.map((r) => r.id);
    const admin = getSupabaseAdmin();

    // Load verification counts (and optional reporter trust via admin without exposing user_id)
    const verificationsMap = new Map();
    const trustMap = new Map();

    if (admin) {
      const [{ data: verRows }, { data: ownerRows }] = await Promise.all([
        admin.from('report_verifications').select('report_id, vote').in('report_id', reportIds),
        admin.from('reports').select('id, user_id').in('id', reportIds),
      ]);

      for (const v of verRows ?? []) {
        const entry = verificationsMap.get(v.report_id) ?? { confirm: 0, cleared: 0, incorrect: 0 };
        if (v.vote in entry) entry[v.vote] += 1;
        verificationsMap.set(v.report_id, entry);
      }

      const userIds = Array.from(new Set((ownerRows ?? []).map((o) => o.user_id).filter(Boolean)));
      if (userIds.length > 0) {
        const { data: trustRows } = await admin
          .from('reporter_trust')
          .select('user_id, trust_score')
          .in('user_id', userIds);

        const userTrust = new Map((trustRows ?? []).map((t) => [t.user_id, Number(t.trust_score)]));
        for (const o of ownerRows ?? []) {
          if (o.user_id && userTrust.has(o.user_id)) {
            trustMap.set(o.id, userTrust.get(o.user_id));
          }
        }
      }
    }

    return {
      reports: reports.map((r) => ({
        ...r,
        verifications: verificationsMap.get(r.id) ?? { confirm: 0, cleared: 0, incorrect: 0 },
        reporter_trust: trustMap.get(r.id) ?? 0.5,
      })),
      warning: null,
    };
  } catch {
    return {
      reports: [],
      warning: 'Flood report history could not be loaded; route risk reflects no loaded reports.',
    };
  }
}

export function createRouteAlternativesService({
  routingAdapter = osrmRoutingAdapter,
  loadReportsForBox = defaultLoadReportsForBox,
  thresholdMeters = DEFAULT_MATCH_THRESHOLD_METERS,
  now = () => new Date(),
} = {}) {
  return {
    async getAlternatives({ origin, destination, mode, demo }) {
      const routingResult = await routingAdapter.getRouteAlternatives({ origin, destination, mode });
      const box = combineBoundingBoxes(routingResult.routes, thresholdMeters);
      const { reports, warning } = await loadReportsForBox({ box, demo });

      const t = now();
      const evaluated = routingResult.routes.map((route) => {
        const matchResult = matchReportsToRoute(route.geometry, reports, { thresholdMeters });
        return evaluateRouteRisk({ route, matchResult, mode, now: t });
      });

      const alternatives = rankRouteAlternatives(evaluated);

      return {
        alternatives,
        mode_info: routingResult.mode_info,
        provider: routingResult.provider,
        cached: Boolean(routingResult.cached),
        risk_engine_version: RISK_ENGINE_VERSION,
        match_threshold_meters: thresholdMeters,
        advisory:
          'Flood conditions can change quickly. Routes are ranked by lower reported risk, never guaranteed safe.',
        data_warning: warning,
        generated_at: t.toISOString(),
      };
    },
  };
}

export const routeAlternativesService = createRouteAlternativesService();
