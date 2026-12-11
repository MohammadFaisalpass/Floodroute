import test from 'node:test';
import assert from 'node:assert/strict';
import { createReportService } from '../src/services/report.service.js';

const USER = { id: '11111111-1111-4111-8111-111111111111' };
const KEY = '22222222-2222-4222-8222-222222222222';
const prior = {
  id: '33333333-3333-4333-8333-333333333333',
  latitude: 22.35, longitude: 91.78, depth_category: 'knee',
  description: null, observed_at: '2026-12-11T10:00:00Z',
  created_at: '2026-12-11T10:00:00Z', status: 'active',
  expires_at: '2026-12-11T13:00:00Z', photo_path: null, is_demo: false,
};

test('idempotency replay returns the first report without another insert', async () => {
  let inserted = false;
  const builder = {
    select() { return this; },
    eq() { return this; },
    async maybeSingle() { return { data: prior, error: null }; },
    insert() { inserted = true; return this; },
  };
  const client = { from() { return builder; } };
  const service = createReportService({ userClientFor: () => client });
  const result = await service.createReport({
    user: USER, token: 'verified-token',
    input: { latitude: prior.latitude, longitude: prior.longitude, depth_category: prior.depth_category, description: null, observed_at: prior.observed_at, confirm_duplicate: false },
    file: null, idempotencyKey: KEY,
  });
  assert.equal(result.replayed, true);
  assert.equal(result.report.id, prior.id);
  assert.equal(inserted, false);
});
