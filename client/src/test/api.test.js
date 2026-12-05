import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchAreaForecast,
  fetchNearbyReports,
  fetchRouteAlternatives,
  getHealth,
  searchPlaces,
  submitVerification,
} from '../lib/api.js';

afterEach(() => vi.unstubAllGlobals());

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('api client', () => {
  it('getHealth fetches /api/health and returns parsed JSON', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ status: 'ok', service: 'floodroute-api' })));
    await expect(getHealth()).resolves.toEqual({ status: 'ok', service: 'floodroute-api' });
  });

  it('fetchNearbyReports sends viewport bounds and filters in query params', async () => {
    const fetchMock = vi.fn(async () => json({ reports: [], pagination: { has_more: false } }));
    vi.stubGlobal('fetch', fetchMock);

    await fetchNearbyReports({
      bounds: { south: 22.3, west: 91.75, north: 22.4, east: 91.88 },
      depths: ['knee', 'waist'],
      statuses: ['active'],
      demo: 'include',
      limit: 50,
    });

    const [url] = fetchMock.mock.calls[0];
    expect(url).toContain('/api/reports/nearby?');
    // The API (server/src/validators/nearby.validator.js) reads `depth` and `status`, so the client must send them.
    const params = new URL(url, 'http://localhost').searchParams;
    expect(params.get('depth')).toBe('knee,waist');
    expect(params.has('depths')).toBe(false);
    expect(params.get('status')).toBe('active');
    expect(params.get('demo')).toBe('include');
    expect(params.get('limit')).toBe('50');
    expect(params.get('south')).toBe('22.300000');
  });

  it('fetchRouteAlternatives throws readable error on non-2xx responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ status: 'error', error: { message: 'OSRM unavailable.' } }, 503)),
    );

    await expect(
      fetchRouteAlternatives({
        origin: { lat: 22.35, lng: 91.81 },
        destination: { lat: 22.37, lng: 91.83 },
      }),
    ).rejects.toThrow('OSRM unavailable.');
  });

  it('fetchAreaForecast supports area or lat/lng lookup', async () => {
    const fetchMock = vi.fn(async () => json({ area: { name: 'Dhaka' }, weather: { available: true } }));
    vi.stubGlobal('fetch', fetchMock);

    await fetchAreaForecast({ lat: 23.8103, lng: 90.4125 });
    const [url] = fetchMock.mock.calls[0];
    expect(url).toContain('/api/forecasts/area?');
    expect(url).toContain('lat=23.81030');
    expect(url).toContain('lng=90.41250');
  });

  it('searchPlaces queries /api/geocode/search', async () => {
    const fetchMock = vi.fn(async () => json({ results: [{ name: 'Agrabad', lat: 22.32, lng: 91.81 }] }));
    vi.stubGlobal('fetch', fetchMock);

    const data = await searchPlaces('Agrabad');
    expect(data.results).toHaveLength(1);
    expect(fetchMock.mock.calls[0][0]).toContain('/api/geocode/search?q=Agrabad');
  });

  it('submitVerification sends POST with bearer token', async () => {
    const fetchMock = vi.fn(async () => json({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);

    await submitVerification({ reportId: 'rep-1', vote: 'still_flooded', accessToken: 'tok-123' });
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toContain('/api/verifications');
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe('Bearer tok-123');
    expect(options.body).toBe(JSON.stringify({ report_id: 'rep-1', vote: 'still_flooded' }));
  });
});
