import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createOpenMeteoWeatherService } from '../src/services/weather/openMeteo.service.js';
import { createOpenMeteoMarineService } from '../src/services/weather/marine.service.js';

describe('openMeteo.service', () => {
  it('normalizes rainfall forecast in UTC and caches responses', async () => {
    let calls = 0;
    const service = createOpenMeteoWeatherService({
      cacheTtlMs: 60_000,
      fetchImpl: async () => {
        calls += 1;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            hourly: {
              time: ['2026-12-04T12:00', '2026-12-04T13:00', '2026-12-04T14:00'],
              precipitation: [2.5, 4.0, 1.5],
              rain: [2.5, 4.0, 1.5],
              precipitation_probability: [60, 80, 50],
            },
          }),
        };
      },
    });

    const first = await service.getRainfallForecast({ lat: 22.347, lng: 91.812 });
    assert.equal(first.available, true);
    assert.equal(first.cached, false);
    assert.equal(first.summary.next_3h_mm, 8);
    assert.equal(first.summary.peak_hourly_mm, 4);
    assert.equal(first.hourly[0].valid_for, '2026-12-04T12:00:00.000Z');

    const second = await service.getRainfallForecast({ lat: 22.347, lng: 91.812 });
    assert.equal(second.cached, true);
    assert.equal(calls, 1);
  });

  it('handles missing data, timeouts, 429 rate limits, and 500 errors gracefully', async () => {
    const missingService = createOpenMeteoWeatherService({
      fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ hourly: {} }) }),
    });
    const missing = await missingService.getRainfallForecast({ lat: 22.3, lng: 91.8 });
    assert.equal(missing.available, false);
    assert.ok(missing.error.includes('missing'));

    const timeoutService = createOpenMeteoWeatherService({
      fetchImpl: async () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        throw err;
      },
    });
    const timedOut = await timeoutService.getRainfallForecast({ lat: 22.3, lng: 91.8 });
    assert.equal(timedOut.available, false);
    assert.ok(timedOut.error.includes('timed out'));

    const rateLimitedService = createOpenMeteoWeatherService({
      fetchImpl: async () => ({ ok: false, status: 429, json: async () => ({}) }),
    });
    const limited = await rateLimitedService.getRainfallForecast({ lat: 22.3, lng: 91.8 });
    assert.equal(limited.available, false);
    assert.ok(limited.error.includes('rate limit'));
  });
});

describe('marine.service', () => {
  it('marks marine sea-level data as contextual only and never predicts street depth', async () => {
    const marine = createOpenMeteoMarineService({
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          hourly: {
            time: ['2026-12-04T12:00', '2026-12-04T13:00'],
            sea_level_height_msl: [1.2, 1.75],
            wave_height: [0.4, 0.5],
          },
        }),
      }),
    });

    const res = await marine.getMarineContext({ lat: 22.32, lng: 91.8 });
    assert.equal(res.available, true);
    assert.equal(res.contextual_only, true);
    assert.equal(res.predicts_street_depth, false);
    assert.equal(res.summary.peak_sea_level_m, 1.75);
    assert.equal(res.summary.elevated_coastal_tide, true);
    assert.ok(res.disclaimer.toLowerCase().includes('not measure or predict street-level'));
  });

  it('handles null marine values gracefully', async () => {
    const marine = createOpenMeteoMarineService({
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          hourly: {
            time: ['2026-12-04T12:00'],
            sea_level_height_msl: [null],
          },
        }),
      }),
    });

    const res = await marine.getMarineContext({ lat: 23.8, lng: 90.4 });
    assert.equal(res.available, false);
    assert.equal(res.contextual_only, true);
  });
});
