import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { createReportsRouter } from '../src/routes/reports.routes.js';
import { createOptionalAuth, createRequireAuth } from '../src/middleware/requireAuth.js';
import { createReportRateLimiter } from '../src/middleware/rateLimit.js';
import { MAX_PHOTO_BYTES } from '../src/middleware/upload.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const REPORT_ID = '22222222-2222-4222-8222-222222222222';
const verify = async (t) => (t === 'valid-token' ? { id: USER_ID } : null);

function buildApp({ service, queryService, simulationService, limit = 1000 } = {}) {
  const calls = [];
  const fakeService = service ?? {
    async createReport(args) {
      calls.push(args);
      return { report: { id: REPORT_ID, ...args.input } };
    },
    async getReportById({ id }) {
      return id === REPORT_ID ? { id } : null;
    },
  };
  const app = express();
  app.use(
    '/api/reports',
    createReportsRouter({
      service: fakeService,
      queryService,
      simulationService,
      requireAuth: createRequireAuth(verify),
      optionalAuth: createOptionalAuth(verify),
      reportLimiter: createReportRateLimiter({ limit }),
    }),
  );
  return { app, calls };
}

const auth = { Authorization: 'Bearer valid-token' };
const body = { latitude: 22.35, longitude: 91.78, depth_category: 'waist' };
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 1)]);
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);

describe('GET /api/reports/nearby', () => {
  it('returns active training scenarios separately from real map reports', async () => {
    const { app } = buildApp({
      queryService: { async findNearby() { return { reports: [], pagination: { returned: 0 }, generated_at: '2026-12-12T00:00:00.000Z' }; } },
      simulationService: { async listActiveSimulations() { return [{ id: 'sim-1', name: 'Rain drill', area_name: 'Chattogram', scenario_type: 'fake_rain', payload: { rainfall_mm_per_hour: 35 }, is_active: true }]; } },
    });
    const res = await request(app).get('/api/reports/nearby?south=20&west=88&north=26&east=93&depth=ankle&status=active&limit=20&page=1');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.reports, []);
    assert.equal(res.body.simulations[0].id, 'sim-1');
    assert.equal(res.body.simulation_only, true);
  });
});

describe('POST /api/reports', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const { app, calls } = buildApp();
    const res = await request(app).post('/api/reports').send(body);
    assert.equal(res.status, 401);
    assert.equal(calls.length, 0);
  });

  it('rejects an invalid token with 401', async () => {
    const { app } = buildApp();
    const res = await request(app).post('/api/reports').set('Authorization', 'Bearer nope').send(body);
    assert.equal(res.status, 401);
  });

  it('creates a report (JSON) and uses the token user, ignoring body user_id', async () => {
    const { app, calls } = buildApp();
    const res = await request(app).post('/api/reports').set(auth).send({ ...body, user_id: 'attacker-id' });
    assert.equal(res.status, 201);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].user.id, USER_ID);
    assert.equal('user_id' in calls[0].input, false);
    assert.equal(calls[0].file, null);
  });

  it('creates a report with a real JPEG photo (multipart)', async () => {
    const { app, calls } = buildApp();
    const res = await request(app)
      .post('/api/reports').set(auth)
      .field('latitude', '22.35').field('longitude', '91.78').field('depth_category', 'ankle')
      .attach('photo', jpeg, { filename: 'p.jpg', contentType: 'image/jpeg' });
    assert.equal(res.status, 201);
    assert.equal(calls[0].file.mimetype, 'image/jpeg');
  });

  for (const [label, patch] of [
    ['latitude out of range', { latitude: 95 }],
    ['longitude out of range', { longitude: -181 }],
    ['invalid depth', { depth_category: 'neck' }],
    ['malformed timestamp', { observed_at: 'not-a-date' }],
    ['over-long description', { description: 'a'.repeat(501) }],
  ]) {
    it(`returns 400 for ${label}`, async () => {
      const { app, calls } = buildApp();
      const res = await request(app).post('/api/reports').set(auth).send({ ...body, ...patch });
      assert.equal(res.status, 400);
      assert.equal(res.body.error, 'validation_error');
      assert.ok(Array.isArray(res.body.details) && res.body.details.length > 0);
      assert.equal(calls.length, 0);
    });
  }

  it('returns 400 for malformed JSON', async () => {
    const { app } = buildApp();
    const res = await request(app).post('/api/reports').set(auth)
      .set('Content-Type', 'application/json').send('{"latitude": ');
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'invalid_json');
  });

  it('returns 413 for an oversized photo', async () => {
    const { app, calls } = buildApp();
    const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(MAX_PHOTO_BYTES + 10, 1)]);
    const res = await request(app)
      .post('/api/reports').set(auth)
      .field('latitude', '22.35').field('longitude', '91.78').field('depth_category', 'ankle')
      .attach('photo', big, { filename: 'big.jpg', contentType: 'image/jpeg' });
    assert.equal(res.status, 413);
    assert.equal(calls.length, 0);
  });

  it('returns 400 for a non-image MIME type', async () => {
    const { app, calls } = buildApp();
    const res = await request(app)
      .post('/api/reports').set(auth)
      .field('latitude', '22.35').field('longitude', '91.78').field('depth_category', 'ankle')
      .attach('photo', Buffer.from('hello'), { filename: 'a.txt', contentType: 'text/plain' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'invalid_file_type');
    assert.equal(calls.length, 0);
  });

  it('returns 400 when the MIME type is spoofed (bytes are not an image)', async () => {
    const { app, calls } = buildApp();
    const res = await request(app)
      .post('/api/reports').set(auth)
      .field('latitude', '22.35').field('longitude', '91.78').field('depth_category', 'ankle')
      .attach('photo', Buffer.from('<?php echo 1; ?> not really a picture'), { filename: 'x.jpg', contentType: 'image/jpeg' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'invalid_file_content');
    assert.equal(calls.length, 0);
  });

  it('returns 400 when bytes are PNG but declared as JPEG', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .post('/api/reports').set(auth)
      .field('latitude', '22.35').field('longitude', '91.78').field('depth_category', 'ankle')
      .attach('photo', png, { filename: 'x.jpg', contentType: 'image/jpeg' });
    assert.equal(res.status, 400);
  });

  it('returns 400 for a file in the wrong form field', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .post('/api/reports').set(auth)
      .field('latitude', '22.35').field('longitude', '91.78').field('depth_category', 'ankle')
      .attach('file', jpeg, { filename: 'x.jpg', contentType: 'image/jpeg' });
    assert.equal(res.status, 400);
  });

  it('returns 409 with a clear warning for duplicates', async () => {
    const { app } = buildApp({
      service: { async createReport() { return { duplicate: { id: REPORT_ID } }; } },
    });
    const res = await request(app).post('/api/reports').set(auth).send(body);
    assert.equal(res.status, 409);
    assert.equal(res.body.error, 'duplicate_report');
    assert.equal(res.body.existing_report_id, REPORT_ID);
  });

  it('passes confirm_duplicate through to the service', async () => {
    const { app, calls } = buildApp();
    await request(app).post('/api/reports').set(auth).send({ ...body, confirm_duplicate: true });
    assert.equal(calls[0].input.confirm_duplicate, true);
  });

  it('rate limits per user with 429', async () => {
    const { app } = buildApp({ limit: 2 });
    const statuses = [];
    for (let i = 0; i < 3; i += 1) {
      statuses.push((await request(app).post('/api/reports').set(auth).send(body)).status);
    }
    assert.deepEqual(statuses, [201, 201, 429]);
  });

  it('returns a generic 500 (no internals) for unexpected service errors', async () => {
    const { app } = buildApp({
      service: { async createReport() { throw new Error('secret db detail'); } },
    });
    const res = await request(app).post('/api/reports').set(auth).send(body);
    assert.equal(res.status, 500);
    assert.equal(res.body.error, 'internal_error');
    assert.doesNotMatch(JSON.stringify(res.body), /secret db detail/);
  });
});

describe('GET /api/reports/:id', () => {
  it('is public (no login needed) and returns 404 for unknown ids', async () => {
    const { app } = buildApp();
    assert.equal((await request(app).get(`/api/reports/${REPORT_ID}`)).status, 200);
    assert.equal((await request(app).get('/api/reports/33333333-3333-4333-8333-333333333333')).status, 404);
  });

  it('returns 400 for a non-UUID id', async () => {
    const { app } = buildApp();
    assert.equal((await request(app).get('/api/reports/abc')).status, 400);
  });
});
