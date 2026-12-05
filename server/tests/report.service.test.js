import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createReportService, PHOTO_BUCKET } from '../src/services/report.service.js';

const USER = { id: '11111111-1111-4111-8111-111111111111' };
const FILE_ID = '44444444-4444-4444-8444-444444444444';
const NOW = new Date('2026-11-13T10:00:00Z');
const input = {
  latitude: 22.35, longitude: 91.78, depth_category: 'knee',
  description: null, observed_at: NOW.toISOString(), confirm_duplicate: false,
};

/** Minimal chainable fake of the supabase-js calls the service uses. */
function fakeClient({ nearby = [], insertResult, uploadError = null } = {}) {
  const log = { inserted: null, uploaded: null, removed: null, selects: 0 };
  const result = { data: insertResult?.data ?? null, error: insertResult?.error ?? null };
  const builder = {
    select() { log.selects += 1; return builder; },
    insert(row) { log.inserted = row; return builder; },
    eq() { return builder; }, gte() { return builder; }, lte() { return builder; },
    order() { return builder; },
    limit() { return Promise.resolve({ data: nearby, error: null }); },
    single() { return Promise.resolve(result); },
  };
  return {
    log,
    from: () => builder,
    storage: {
      from: (bucket) => ({
        upload: async (path, buf, opts) => { log.uploaded = { bucket, path, opts }; return { error: uploadError }; },
        remove: async (paths) => { log.removed = paths; return {}; },
      }),
    },
  };
}

const row = (extra = {}) => ({
  id: 'r1', latitude: 22.35, longitude: 91.78, depth_category: 'knee', description: null,
  observed_at: NOW.toISOString(), created_at: NOW.toISOString(), status: 'approved',
  expires_at: NOW.toISOString(), photo_path: null, ...extra,
});

const svc = (client) => createReportService({ userClientFor: () => client, now: () => NOW, newId: () => FILE_ID });

describe('report service', () => {
  it('flags a duplicate when a report by the same user is within 50 m', async () => {
    const client = fakeClient({ nearby: [{ id: 'old', latitude: 22.35002, longitude: 91.78002, created_at: NOW.toISOString() }] });
    const out = await svc(client).createReport({ user: USER, token: 't', input, file: null });
    assert.equal(out.duplicate.id, 'old');
    assert.equal(client.log.inserted, null);
  });

  it('does NOT flag reports inside the bounding box but farther than 50 m', async () => {
    const client = fakeClient({
      nearby: [{ id: 'far', latitude: 22.35 + 0.00045, longitude: 91.78 + 0.00045, created_at: NOW.toISOString() }],
      insertResult: { data: row() },
    });
    const out = await svc(client).createReport({ user: USER, token: 't', input, file: null });
    assert.ok(out.report);
  });

  it('skips the duplicate check when confirm_duplicate is true', async () => {
    const client = fakeClient({
      nearby: [{ id: 'old', latitude: 22.35, longitude: 91.78, created_at: NOW.toISOString() }],
      insertResult: { data: row() },
    });
    const out = await svc(client).createReport({ user: USER, token: 't', input: { ...input, confirm_duplicate: true }, file: null });
    assert.ok(out.report);
  });

  it('inserts with the verified user id and hides user_id/photo_path in the response', async () => {
    const client = fakeClient({ insertResult: { data: row({ photo_path: `${USER.id}/${FILE_ID}.jpg` }) } });
    const out = await svc(client).createReport({ user: USER, token: 't', input, file: null });
    assert.equal(client.log.inserted.user_id, USER.id);
    assert.equal('user_id' in out.report, false);
    assert.equal('photo_path' in out.report, false);
    assert.equal(out.report.has_photo, true);
  });

  it('stores photos under <userId>/<server uuid>.<ext> in the private bucket', async () => {
    const client = fakeClient({ insertResult: { data: row() } });
    const file = { buffer: Buffer.from('x'), mimetype: 'image/png', originalname: '../../etc/passwd' };
    await svc(client).createReport({ user: USER, token: 't', input, file });
    assert.equal(client.log.uploaded.bucket, PHOTO_BUCKET);
    assert.equal(client.log.uploaded.path, `${USER.id}/${FILE_ID}.png`);
    assert.equal(client.log.inserted.photo_path, `${USER.id}/${FILE_ID}.png`);
  });

  it('removes the uploaded photo if the database insert fails', async () => {
    const client = fakeClient({ insertResult: { error: { code: '23514', message: 'check violated' } } });
    const file = { buffer: Buffer.from('x'), mimetype: 'image/jpeg' };
    await assert.rejects(svc(client).createReport({ user: USER, token: 't', input, file }));
    assert.deepEqual(client.log.removed, [`${USER.id}/${FILE_ID}.jpg`]);
  });

  it('maps an RLS violation (42501) to a 403 ServiceError', async () => {
    const client = fakeClient({ insertResult: { error: { code: '42501' } } });
    await assert.rejects(svc(client).createReport({ user: USER, token: 't', input, file: null }), { status: 403 });
  });

  it('maps a storage failure to a 502 ServiceError and does not insert', async () => {
    const client = fakeClient({ uploadError: { message: 'nope' } });
    const file = { buffer: Buffer.from('x'), mimetype: 'image/jpeg' };
    await assert.rejects(svc(client).createReport({ user: USER, token: 't', input, file }), { status: 502 });
    assert.equal(client.log.inserted, null);
  });
});
