import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createOsrmRoutingAdapter } from '../src/services/routing/osrm.service.js';

describe('osrm.service', () => {
  const origin = { lat: 22.3237, lng: 91.8091 };
  const destination = { lat: 22.3583, lng: 91.8383 };

  it('returns normalized GeoJSON route alternatives and caches subsequent calls', async () => {
    let calls = 0;
    const adapter = createOsrmRoutingAdapter({
      baseUrl: 'http://osrm.local',
      cacheTtlMs: 60_000,
      fetchImpl: async () => {
        calls += 1;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            code: 'Ok',
            routes: [
              {
                distance: 4200,
                duration: 620,
                legs: [{ summary: 'Agrabad Access Rd' }],
                geometry: {
                  type: 'LineString',
                  coordinates: [
                    [91.8091, 22.3237],
                    [91.8383, 22.3583],
                  ],
                },
              },
            ],
          }),
        };
      },
    });

    const first = await adapter.getRouteAlternatives({ origin, destination, mode: 'car' });
    assert.equal(first.cached, false);
    assert.equal(first.routes.length, 1);
    assert.equal(first.routes[0].geometry.type, 'LineString');
    assert.equal(first.mode_info.experimental, false);

    const second = await adapter.getRouteAlternatives({ origin, destination, mode: 'car' });
    assert.equal(second.cached, true);
    assert.equal(calls, 1);
  });

  it('labels rickshaw and bus modes as experimental', async () => {
    const adapter = createOsrmRoutingAdapter({
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          code: 'Ok',
          routes: [
            {
              distance: 3000,
              duration: 500,
              legs: [],
              geometry: {
                type: 'LineString',
                coordinates: [
                  [91.8091, 22.3237],
                  [91.8383, 22.3583],
                ],
              },
            },
          ],
        }),
      }),
    });

    const rickshaw = await adapter.getRouteAlternatives({ origin, destination, mode: 'rickshaw' });
    const bus = await adapter.getRouteAlternatives({ origin, destination, mode: 'bus' });
    assert.equal(rickshaw.mode_info.experimental, true);
    assert.equal(bus.mode_info.experimental, true);
  });

  it('returns graceful 503 error when provider is unreachable', async () => {
    const adapter = createOsrmRoutingAdapter({
      fetchImpl: async () => {
        throw new Error('ECONNREFUSED');
      },
    });

    await assert.rejects(
      () => adapter.getRouteAlternatives({ origin, destination, mode: 'car' }),
      (err) => err.statusCode === 503 && err.code === 'routing_provider_unavailable',
    );
  });

  it('returns 404 when provider reports NoRoute', async () => {
    const adapter = createOsrmRoutingAdapter({
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({ code: 'NoRoute', routes: [] }),
      }),
    });

    await assert.rejects(
      () => adapter.getRouteAlternatives({ origin, destination, mode: 'foot' }),
      (err) => err.statusCode === 404 && err.code === 'no_route_found',
    );
  });
});
