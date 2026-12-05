// Integration test against a REAL Supabase project. Skipped unless explicitly enabled.
//
//   RUN_RLS_TESTS=true SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npm test
//
// Use a DEV/test project, never production. It creates two throw-away users and removes them afterwards.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const { RUN_RLS_TESTS, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const enabled = RUN_RLS_TESTS === 'true' && SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

describe('RLS policies (real Supabase)', { skip: !enabled && 'set RUN_RLS_TESTS=true and Supabase env vars to run' }, () => {
  const admin = enabled ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, opts) : null;
  const anon = enabled ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, opts) : null;
  const users = {};
  let reportA;

  async function makeUser(label) {
    const email = `rls-${label}-${randomUUID()}@example.test`;
    const password = `Pw-${randomUUID()}`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    assert.ifError(error);
    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, opts);
    const signIn = await client.auth.signInWithPassword({ email, password });
    assert.ifError(signIn.error);
    return { id: data.user.id, client };
  }

  const reportRow = (userId) => ({
    user_id: userId, latitude: 22.35, longitude: 91.78, depth_category: 'knee',
    observed_at: new Date().toISOString(),
  });

  before(async () => {
    users.a = await makeUser('a');
    users.b = await makeUser('b');
    const { data, error } = await users.a.client.from('reports').insert(reportRow(users.a.id)).select('id').single();
    assert.ifError(error);
    reportA = data.id;
  });

  after(async () => {
    for (const u of Object.values(users)) await admin.auth.admin.deleteUser(u.id);
  });

  it('creates a profile automatically on signup', async () => {
    const { data } = await admin.from('profiles').select('id').eq('id', users.a.id).maybeSingle();
    assert.equal(data?.id, users.a.id);
  });

  it('blocks writing a report as another user', async () => {
    const { error } = await users.b.client.from('reports').insert(reportRow(users.a.id));
    assert.ok(error, 'expected an RLS violation');
  });

  it('blocks clients from setting status or expires_at', async () => {
    const { error } = await users.a.client.from('reports').insert({ ...reportRow(users.a.id), status: 'approved' });
    assert.ok(error, 'expected a column-privilege error');
  });

  it("does not let user B delete user A's report", async () => {
    await users.b.client.from('reports').delete().eq('id', reportA);
    const { data } = await admin.from('reports').select('id').eq('id', reportA).maybeSingle();
    assert.equal(data?.id, reportA, 'report must still exist');
  });

  it("does not let user B update user A's report", async () => {
    const { error } = await users.b.client.from('reports').update({ description: 'hacked' }).eq('id', reportA);
    assert.ok(error, 'UPDATE is not granted to authenticated users');
    const { data } = await admin.from('reports').select('description').eq('id', reportA).single();
    assert.notEqual(data.description, 'hacked');
  });

  it("hides user A's rows from user B on the base table", async () => {
    const { data } = await users.b.client.from('reports').select('id').eq('id', reportA);
    assert.deepEqual(data ?? [], []);
  });

  it('denies anonymous access to the base table', async () => {
    const { data, error } = await anon.from('reports').select('id').limit(1);
    assert.ok(error || (data ?? []).length === 0);
  });

  it('lets anonymous users read approved reports through public_reports, without user_id', async () => {
    const { data, error } = await anon.from('public_reports').select('*').eq('id', reportA);
    assert.ifError(error);
    assert.equal(data.length, 1);
    assert.equal('user_id' in data[0], false);
  });

  it("blocks uploading into another user's storage folder", async () => {
    const bytes = new Blob([Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])], { type: 'image/jpeg' });
    const { error } = await users.b.client.storage.from('report-photos').upload(`${users.a.id}/${randomUUID()}.jpg`, bytes);
    assert.ok(error, 'expected a storage policy violation');
  });

  it('allows uploading into your own folder, but not reading it as anonymous', async () => {
    const path = `${users.a.id}/${randomUUID()}.jpg`;
    const bytes = new Blob([Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])], { type: 'image/jpeg' });
    const up = await users.a.client.storage.from('report-photos').upload(path, bytes, { contentType: 'image/jpeg' });
    assert.ifError(up.error);
    const dl = await anon.storage.from('report-photos').download(path);
    assert.ok(dl.error, 'bucket must be private');
  });
});
