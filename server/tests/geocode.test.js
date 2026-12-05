import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { createGeocodeService } from '../src/services/geocode.service.js';
import { createGeocodeRouter } from '../src/routes/geocode.routes.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

describe('geocode.service & /api/geocode', () => {
  const service = createGeocodeService({
    // Simulate offline/rate-limited Nominatim to verify curated Bangladesh index + graceful fallback
    fetchImpl: async () => ({ ok: false, status: 429, json: async () => ({}) }),
  });

  it('resolves Agrabad, GEC Circle, Dhanmondi, Gulshan, Sylhet, and Khulna', async () => {
    const queries = [
      'Agrabad, Chattogram',
      'GEC Circle, Chattogram',
      'Dhanmondi, Dhaka',
      'Gulshan, Dhaka',
      'Sylhet',
      'Khulna',
    ];

    for (const q of queries) {
      const res = await service.search({ q, limit: 5 });
      assert.ok(res.results.length > 0, `Expected results for "${q}"`);
      assert.ok(Number.isFinite(res.results[0].lat));
      assert.ok(Number.isFinite(res.results[0].lng));
    }
  });

  it('handles reverse geocoding failure gracefully without throwing', async () => {
    const res = await service.reverse({ lat: 22.3237, lng: 91.8091 });
    assert.equal(res.available, false);
    assert.equal(res.lat, 22.3237);
    assert.equal(res.lng, 91.8091);
    assert.equal(res.place_name, null);
  });

  it('returns reverse-geocoded place_name when provider succeeds', async () => {
    const okService = createGeocodeService({
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          display_name: 'Agrabad Access Road, Agrabad, Chattogram, Bangladesh',
          address: { road: 'Agrabad Access Road', suburb: 'Agrabad', state_district: 'Chattogram' },
        }),
      }),
    });

    const app = express();
    app.use('/api/geocode', createGeocodeRouter({ service: okService }));
    app.use(errorHandler);

    const searchRes = await request(app).get('/api/geocode/search?q=Agrabad');
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.body.results.length > 0);

    const revRes = await request(app).get('/api/geocode/reverse?lat=22.3237&lng=91.8091');
    assert.equal(revRes.status, 200);
    assert.equal(revRes.body.available, true);
    assert.ok(revRes.body.place_name.includes('Agrabad'));
  });
});
