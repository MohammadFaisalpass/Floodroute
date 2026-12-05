import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { createForecastsRouter } from '../src/routes/forecasts.routes.js';
import { createAreaForecastService } from '../src/services/areaForecast.service.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

describe('GET /api/forecasts/area', () => {
  it('validates pilot area and coordinates', async () => {
    const app = express();
    app.use('/api/forecasts', createForecastsRouter({ service: { getAreaForecast: async () => ({}) } }));
    app.use(errorHandler);

    const badArea = await request(app).get('/api/forecasts/area?area=atlantis');
    assert.equal(badArea.status, 400);

    const partialCoords = await request(app).get('/api/forecasts/area?lat=22.34');
    assert.equal(partialCoords.status, 400);
  });

  it('returns weather, contextual marine, prediction, and departure suggestion', async () => {
    const now = new Date('2026-12-04T12:00:00Z');
    const service = createAreaForecastService({
      now: () => now,
      weatherService: {
        getRainfallForecast: async () => ({
          available: true,
          source: 'open-meteo-forecast',
          fetched_at: now.toISOString(),
          valid_from: '2026-12-04T12:00:00.000Z',
          valid_until: '2026-12-04T17:00:00.000Z',
          summary: { next_3h_mm: 3, next_6h_mm: 5, peak_hourly_mm: 2 },
          hourly: [
            { valid_for: '2026-12-04T12:00:00.000Z', precipitation_mm: 2 },
            { valid_for: '2026-12-04T13:00:00.000Z', precipitation_mm: 1 },
            { valid_for: '2026-12-04T14:00:00.000Z', precipitation_mm: 1 },
            { valid_for: '2026-12-04T15:00:00.000Z', precipitation_mm: 1 },
          ],
        }),
      },
      marineService: {
        getMarineContext: async () => ({
          available: true,
          source: 'open-meteo-marine',
          fetched_at: now.toISOString(),
          contextual_only: true,
          predicts_street_depth: false,
          summary: { current_sea_level_m: 0.9, peak_sea_level_m: 1.1, elevated_coastal_tide: false },
          disclaimer: 'Regional marine context only.',
        }),
      },
      loadAreaReports: async () => [],
    });

    const app = express();
    app.use('/api/forecasts', createForecastsRouter({ service }));
    app.use(errorHandler);

    const res = await request(app).get('/api/forecasts/area?area=agrabad');
    assert.equal(res.status, 200);
    assert.equal(res.body.area.key, 'agrabad');
    assert.equal(res.body.marine.contextual_only, true);
    assert.equal(res.body.prediction.model_version, 'rules-v1.0.0');
    assert.equal(res.body.departure_suggestion.status, 'suggested');
  });
});
