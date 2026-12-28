import { readRecentReports, saveRecentReports } from './recentReportsCache.js';

const API_BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

/**
 * Submit a report as multipart/form-data using XMLHttpRequest so we can show upload progress.
 * Resolves with { status, body } for ANY HTTP response (the caller decides what 400/409/413 mean).
 * Rejects only on network failure.
 */
export function submitReport({ accessToken, fields, photo, onProgress, signal, idempotencyKey }) {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    Object.entries(fields).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') form.append(key, String(value));
    });
    if (photo) form.append('photo', photo); // must be appended last-ish; field name is "photo"

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/api/reports`);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    if (idempotencyKey) xhr.setRequestHeader('Idempotency-Key', idempotencyKey);
    xhr.responseType = 'json';

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.response ?? {} });
    xhr.onerror = () => reject(new Error('Network error. Check your connection and try again.'));
    xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));

    if (signal) {
      if (signal.aborted) return xhr.abort();
      signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }
    xhr.send(form);
  });
}

/** Public endpoint; the token is optional (owners can see their own non-public reports). */
export async function fetchReport(id, accessToken) {
  const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(id)}`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

/**
 * Reports inside a map viewport (public endpoint, no login needed).
 * Throws an Error with a user-friendly message when the request fails.
 */
export async function fetchNearbyReports({ bounds, depths, statuses, demo, limit, page = 1 }, signal) {
  const params = new URLSearchParams({
    south: bounds.south.toFixed(6),
    west: bounds.west.toFixed(6),
    north: bounds.north.toFixed(6),
    east: bounds.east.toFixed(6),
    limit: String(limit),
    page: String(page),
  });
  if (depths?.length) params.set('depth', depths.join(','));
  if (statuses?.length) params.set('status', statuses.join(','));
  if (demo) params.set('demo', demo);

  const cacheKey = params.toString();
  try {
    const res = await fetch(`${API_BASE}/api/reports/nearby?${params}`, { signal });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.details?.[0]?.message || body.message || `Could not load reports (error ${res.status}).`);
    try { await saveRecentReports(cacheKey, body); } catch { /* Cache is an enhancement only. */ }
    return { ...body, stale: false };
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    try {
      const cached = await readRecentReports(cacheKey);
      if (cached) return cached;
    } catch { /* IndexedDB may be unavailable. */ }
    throw error;
  }
}

/**
 * Fetch route alternatives with flood-risk scoring for a given origin, destination, and mode.
 */
export async function fetchRouteAlternatives({ origin, destination, mode = 'car', demo = 'include' }, signal) {
  const params = new URLSearchParams({
    origin: `${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}`,
    destination: `${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`,
    mode,
    demo,
  });

  const res = await fetch(`${API_BASE}/api/routes/alternatives?${params}`, { signal });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      body.error?.message ||
      body.details?.[0]?.message ||
      body.message ||
      `Could not load route alternatives (error ${res.status}).`;
    throw new Error(message);
  }
  return body;
}

/**
 * Fetch area rainfall/marine context, rule-based warning, and departure-window suggestion.
 */
export async function fetchAreaForecast({ area = 'chattogram', lat, lng } = {}, signal) {
  const params = new URLSearchParams();
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    params.set('lat', lat.toFixed(5));
    params.set('lng', lng.toFixed(5));
  } else {
    params.set('area', area);
  }

  const res = await fetch(`${API_BASE}/api/forecasts/area?${params}`, { signal });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error?.message || body.message || `Could not load area forecast (error ${res.status}).`);
  }
  return body;
}

/**
 * Fetch verification vote counts (and current user's vote if signed in) for a report.
 */
export async function fetchReportVerifications(reportId, accessToken, signal) {
  const res = await fetch(`${API_BASE}/api/verifications/report/${encodeURIComponent(reportId)}`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    signal,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error?.message || body.message || 'Could not load verification counts.');
  }
  return body;
}

/**
 * Submit a verification vote ('confirm' | 'cleared' | 'incorrect') for a report.
 */
export async function submitVerification({ reportId, vote, accessToken }) {
  const res = await fetch(`${API_BASE}/api/verifications`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ report_id: reportId, vote }),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

/**
 * GET /api/health: confirms the app can reach the Express server.
 * Called as getHealth({ signal }) by ServerStatus.jsx. Resolves with the JSON body
 * ({ service, environment, supabaseConfigured, ... }); throws an Error with a readable message otherwise.
 */
export async function getHealth({ signal } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}/api/health`, { signal });
  } catch (err) {
    if (err?.name === 'AbortError') throw err; // let useAsync ignore cancelled requests
    throw new Error('Could not reach the FloodRoute server. Is it running?');
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body?.error?.message || body?.message || `The server answered with an error (${res.status}).`);
  }
  return body;
}

/**
 * Search Bangladesh places via backend geocoding proxy (/api/geocode/search).
 */
export async function searchPlaces(query, signal) {
  const params = new URLSearchParams({ q: String(query || '').trim(), limit: '6' });
  const res = await fetch(`${API_BASE}/api/geocode/search?${params}`, { signal });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.message || 'Location search failed.');
  }
  return body;
}

/**
 * Reverse geocode coordinates via backend proxy (/api/geocode/reverse).
 */
export async function reverseGeocode(lat, lng, signal) {
  const params = new URLSearchParams({
    lat: Number(lat).toFixed(6),
    lng: Number(lng).toFixed(6),
  });
  const res = await fetch(`${API_BASE}/api/geocode/reverse?${params}`, { signal });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) return { available: false, lat, lng, place_name: null };
  return body;
}

export async function fetchVerifiedPlaces(type, signal) {
  const params = type ? `?type=${encodeURIComponent(type)}` : '';
  const res = await fetch(`${API_BASE}/api/places${params}`, { signal });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error?.message || body.message || 'Verified places are unavailable.');
  return body;
}

export async function simulateSos({ accessToken, latitude, longitude, message }) {
  const res = await fetch(`${API_BASE}/api/sos/simulate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ latitude, longitude, message }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error?.message || body.message || 'SOS simulation failed.');
  return body;
}

export async function fetchAdminOverview(accessToken, signal) {
  const res = await fetch(`${API_BASE}/api/admin/overview`, {
    headers: { Authorization: `Bearer ${accessToken}` }, signal,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error?.message || body.message || 'Admin dashboard unavailable.');
  return body;
}

export async function deleteReport({ accessToken, reportId }) {
  const res = await fetch(`${API_BASE}/api/admin/reports/${encodeURIComponent(reportId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error?.message || body.message || `Report could not be permanently deleted (error ${res.status}).`);
  if (body.deleted !== true) throw new Error('Server did not confirm permanent report deletion.');
  return body;
}

export async function moderateReport({ accessToken, reportId, action, note }) {
  const res = await fetch(`${API_BASE}/api/admin/reports/${encodeURIComponent(reportId)}/moderate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ action, note }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error?.message || body.message || 'Moderation action failed.');
  return body;
}

export async function createSimulation({ accessToken, scenario }) {
  const res = await fetch(`${API_BASE}/api/admin/simulations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify(scenario),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error?.message || body.message || 'Simulation could not be created.');
  return body;
}

export async function fetchAdminHeatmap(accessToken, signal) {
  const res = await fetch(`${API_BASE}/api/admin/heatmap`, { headers: { Authorization: `Bearer ${accessToken}` }, signal });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error?.message || body.message || 'Admin heatmap unavailable.');
  return body;
}

export async function fetchAdminTrends(accessToken, signal) {
  const res = await fetch(`${API_BASE}/api/admin/trends`, { headers: { Authorization: `Bearer ${accessToken}` }, signal });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error?.message || body.message || 'Admin trends unavailable.');
  return body;
}
export async function fetchModerationQueue(accessToken, signal) {
  const res = await fetch(`${API_BASE}/api/admin/moderation`, { headers: { Authorization: `Bearer ${accessToken}` }, signal });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error?.message || body.message || 'Moderation queue unavailable.');
  return body;
}

export async function deleteSimulation({ accessToken, scenarioId }) {
  const res = await fetch(`${API_BASE}/api/admin/simulations/${encodeURIComponent(scenarioId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error?.message || body.message || `Simulation could not be permanently deleted (error ${res.status}).`);
  if (body.deleted !== true) throw new Error('Server did not confirm permanent deletion.');
  return body;
}

export async function setSimulationActive({ accessToken, scenarioId, active }) {
  const res = await fetch(`${API_BASE}/api/admin/simulations/${encodeURIComponent(scenarioId)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ active }) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error?.message || body.message || 'Simulation update failed.');
  return body;
}

export async function createVerifiedPlace({ accessToken, place }) {
  const res = await fetch(`${API_BASE}/api/admin/places`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify(place) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error?.message || body.message || 'Facility could not be added.');
  return body;
}

