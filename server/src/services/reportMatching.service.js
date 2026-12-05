/**
 * Maps flood reports to route LineString geometry using a documented distance threshold.
 *
 * Design notes:
 * - Threshold: DEFAULT_MATCH_THRESHOLD_METERS = 75 m (accounts for GPS drift + road width).
 * - Deduplication: Each report is counted AT MOST ONCE per route, keeping its minimum
 *   perpendicular distance to any segment of that route.
 * - Projection: Local equirectangular projection at segment midpoint latitude, accurate
 *   within <0.1% for road segments and fast enough to run per-request without PostGIS.
 */

export const DEFAULT_MATCH_THRESHOLD_METERS = 75;
const METERS_PER_DEG_LAT = 111_320;

export function pointToSegmentDistanceMeters(pLat, pLng, aLng, aLat, bLng, bLat) {
  const midLatRad = (((aLat + bLat) / 2) * Math.PI) / 180;
  const metersPerDegLng = METERS_PER_DEG_LAT * Math.max(0.01, Math.cos(midLatRad));

  const ax = aLng * metersPerDegLng;
  const ay = aLat * METERS_PER_DEG_LAT;
  const bx = bLng * metersPerDegLng;
  const by = bLat * METERS_PER_DEG_LAT;
  const px = pLng * metersPerDegLng;
  const py = pLat * METERS_PER_DEG_LAT;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) {
    return Math.hypot(px - ax, py - ay);
  }

  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;

  return Math.hypot(px - projX, py - projY);
}

export function routeBoundingBox(coordinates, paddingMeters = DEFAULT_MATCH_THRESHOLD_METERS) {
  let south = Infinity;
  let north = -Infinity;
  let west = Infinity;
  let east = -Infinity;

  for (const [lng, lat] of coordinates) {
    if (lat < south) south = lat;
    if (lat > north) north = lat;
    if (lng < west) west = lng;
    if (lng > east) east = lng;
  }

  const dLat = paddingMeters / METERS_PER_DEG_LAT;
  const midLat = (south + north) / 2;
  const dLng = dLat / Math.max(0.01, Math.cos((midLat * Math.PI) / 180));

  return {
    south: south - dLat,
    north: north + dLat,
    west: west - dLng,
    east: east + dLng,
  };
}

export function pointToRouteDistanceMeters(report, coordinates) {
  if (!Array.isArray(coordinates) || coordinates.length < 2) return Infinity;
  let minDistance = Infinity;

  for (let i = 0; i < coordinates.length - 1; i += 1) {
    const [aLng, aLat] = coordinates[i];
    const [bLng, bLat] = coordinates[i + 1];
    const dist = pointToSegmentDistanceMeters(report.latitude, report.longitude, aLng, aLat, bLng, bLat);
    if (dist < minDistance) {
      minDistance = dist;
    }
  }
  return minDistance;
}

/**
 * Matches unique reports to a GeoJSON LineString route within `thresholdMeters`.
 * Avoids counting the same report multiple times along overlapping or winding segments.
 */
export function matchReportsToRoute(
  geometry,
  reports = [],
  { thresholdMeters = DEFAULT_MATCH_THRESHOLD_METERS } = {},
) {
  const coordinates = geometry?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length < 2 || reports.length === 0) {
    return {
      matchedReports: [],
      hazardCount: 0,
      clearedCount: 0,
      lastReportTime: null,
      thresholdMeters,
    };
  }

  const box = routeBoundingBox(coordinates, thresholdMeters);
  const seenIds = new Set();
  const matchedReports = [];

  for (const report of reports) {
    if (!report || report.status === 'rejected') continue;
    const id = report.id ?? `${report.latitude}:${report.longitude}:${report.observed_at}`;
    if (seenIds.has(id)) continue;

    if (
      report.latitude < box.south ||
      report.latitude > box.north ||
      report.longitude < box.west ||
      report.longitude > box.east
    ) {
      continue;
    }

    const distance = pointToRouteDistanceMeters(report, coordinates);
    if (distance <= thresholdMeters) {
      seenIds.add(id);
      matchedReports.push({
        ...report,
        distance_to_route_m: Math.round(distance * 10) / 10,
      });
    }
  }

  let lastReportMs = 0;
  let hazardCount = 0;
  let clearedCount = 0;

  for (const r of matchedReports) {
    if (r.status === 'cleared') {
      clearedCount += 1;
    } else {
      hazardCount += 1;
    }
    const ms = new Date(r.observed_at).getTime();
    if (Number.isFinite(ms) && ms > lastReportMs) {
      lastReportMs = ms;
    }
  }

  return {
    matchedReports,
    hazardCount,
    clearedCount,
    lastReportTime: lastReportMs > 0 ? new Date(lastReportMs).toISOString() : null,
    thresholdMeters,
  };
}
