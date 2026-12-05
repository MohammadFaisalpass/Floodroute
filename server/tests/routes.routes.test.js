import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { createRoutesRouter } from '../src/routes/routes.routes.js';
import { createRouteAlternativesService } from '../src/services/routeAlternatives.service.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

function buildTestApp(service) {
  const app = express();
  app.use('/api/routes', createRoutesRouter({ service }));
  app.use(errorHandler);
  return app;
}

describe('GET /api/routes/alternatives', () => {
  it('validates coordinates and mode', async () => {
    const app = buildTestApp({ getAlternatives: async () => ({}) });

    const badOrigin = await request(app).get('/api/routes/alternatives?origin=999,91.8&destination=22.35,91.83');
    assert.equal(badOrigin.status, 400);
    assert.equal(badOrigin.body.error || badOrigin.body.code, 'validation_error');

    const badMode = await request(app).get(
      '/api/routes/alternatives?origin=22.32,91.80&destination=22.35,91.83&mode=helicopter',
    );
    assert.equal(badMode.status, 400);
  });

  it('ranks route alternatives using flood reports and explains why', async () => {
    const fakeAdapter = {
      getRouteAlternatives: async ({ mode }) => ({
        provider: 'osrm',
        cached: false,
        mode_info: { mode, experimental: mode === 'rickshaw' || mode === 'bus', advisory: 'Estimate only.' },
        routes: [
          {
            id: 'alt-short-flooded',
            distance_m: 1800,
            duration_s: 260,
            summary: 'Low Road',
            geometry: {
              type: 'LineString',
              coordinates: [
                [91.8091, 22.3237],
                [91.8150, 22.3300],
              ],
            },
          },
          {
            id: 'alt-longer-clear',
            distance_m: 2600,
            duration_s: 390,
            summary: 'Bypass Road',
            geometry: {
              type: 'LineString',
              coordinates: [
                [91.8091, 22.3237],
                [91.8250, 22.3237],
                [91.8250, 22.3400],
              ],
            },
          },
        ],
      }),
    };

    const now = new Date('2026-12-04T12:00:00Z');
    const service = createRouteAlternativesService({
      routingAdapter: fakeAdapter,
      now: () => now,
      loadReportsForBox: async () => ({
        reports: [
          {
            id: 'rep-1',
            latitude: 22.3268,
            longitude: 91.8120,
            depth_category: 'waist',
            status: 'active',
            observed_at: '2026-12-04T11:50:00Z',
            verifications: { confirm: 2, cleared: 0, incorrect: 0 },
            reporter_trust: 0.75,
          },
        ],
        warning: null,
      }),
    });

    const app = buildTestApp(service);
    const res = await request(app).get(
      '/api/routes/alternatives?origin=22.3237,91.8091&destination=22.3400,91.8250&mode=rickshaw',
    );

    assert.equal(res.status, 200);
    assert.equal(res.body.mode_info.experimental, true);
    assert.equal(res.body.alternatives.length, 2);
    assert.equal(res.body.alternatives[0].id, 'alt-longer-clear');
    assert.equal(res.body.alternatives[0].risk_band, 'no_recent_reports');
    assert.equal(res.body.alternatives[1].id, 'alt-short-flooded');
    assert.equal(res.body.alternatives[1].hazard_count, 1);
    assert.ok(res.body.alternatives[1].reasons.length > 0);
    assert.ok(res.body.advisory.toLowerCase().includes('never guaranteed safe'));
  });
});
