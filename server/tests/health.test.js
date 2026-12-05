import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

// Environment must be set before the app (and its config) is imported.
process.env.NODE_ENV = 'test';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const { createApp } = await import('../src/app.js');

describe('FloodRoute API', () => {
  let server;
  let baseUrl;

  before(async () => {
    server = createApp().listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => new Promise((resolve) => server.close(resolve)));

  it('GET /api/health returns an ok status', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'floodroute-api');
    assert.equal(typeof body.timestamp, 'string');
    assert.equal(body.supabaseConfigured, false);
  });

  it('returns a consistent JSON 404 for unknown routes', async () => {
    const res = await fetch(`${baseUrl}/api/nope`);
    const body = await res.json();

    assert.equal(res.status, 404);
    assert.equal(body.status, 'error');
    assert.equal(body.error.code, 'NOT_FOUND');
  });

  it('returns a JSON 400 for malformed JSON bodies', async () => {
    const res = await fetch(`${baseUrl}/api/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ not valid json',
    });
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(body.error.code, 'INVALID_JSON');
  });

  it('rejects JSON bodies over the size limit with 413', async () => {
    const res = await fetch(`${baseUrl}/api/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filler: 'x'.repeat(200 * 1024) }),
    });
    const body = await res.json();

    assert.equal(res.status, 413);
    assert.equal(body.error.code, 'PAYLOAD_TOO_LARGE');
  });

  it('allows the configured frontend origin via CORS', async () => {
    const res = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'http://localhost:5173' },
    });

    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  });

  it('rejects other origins with a JSON 403', async () => {
    const res = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil.example' },
    });
    const body = await res.json();

    assert.equal(res.status, 403);
    assert.equal(body.error.code, 'CORS_ORIGIN_DENIED');
    assert.equal(res.headers.get('access-control-allow-origin'), null);
  });

  it('GET /api/health/db returns 503 when Supabase is not configured', async () => {
    const res = await fetch(`${baseUrl}/api/health/db`);
    const body = await res.json();

    assert.equal(res.status, 503);
    assert.equal(body.error.code, 'SUPABASE_NOT_CONFIGURED');
  });
});
