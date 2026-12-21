import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';

test('local Admin API preflight accepts the common localhost:3000 frontend origin', async () => {
  const response = await request(createApp())
    .options('/api/admin/simulations')
    .set('Origin', 'http://localhost:3000')
    .set('Access-Control-Request-Method', 'POST')
    .set('Access-Control-Request-Headers', 'authorization,content-type');

  assert.equal(response.status, 204);
  assert.equal(response.headers['access-control-allow-origin'], 'http://localhost:3000');
  assert.match(response.headers['access-control-allow-headers'], /authorization/i);
});

test('local Admin API preflight continues to accept the default Vite port', async () => {
  const response = await request(createApp())
    .options('/api/admin/simulations')
    .set('Origin', 'http://localhost:5173')
    .set('Access-Control-Request-Method', 'POST')
    .set('Access-Control-Request-Headers', 'authorization,content-type');

  assert.equal(response.status, 204);
  assert.equal(response.headers['access-control-allow-origin'], 'http://localhost:5173');
});

test('local Admin API CORS still rejects unrelated origins', async () => {
  const response = await request(createApp())
    .options('/api/admin/simulations')
    .set('Origin', 'https://untrusted.example')
    .set('Access-Control-Request-Method', 'POST')
    .set('Access-Control-Request-Headers', 'authorization,content-type');

  assert.equal(response.status, 403);
});

test('local Admin API preflight accepts the loopback IPv4 frontend origin', async () => {
  const response = await request(createApp())
    .options('/api/admin/simulations')
    .set('Origin', 'http://127.0.0.1:3000')
    .set('Access-Control-Request-Method', 'POST')
    .set('Access-Control-Request-Headers', 'authorization,content-type');

  assert.equal(response.status, 204);
  assert.equal(response.headers['access-control-allow-origin'], 'http://127.0.0.1:3000');
});

test('report submission preflight allows the Idempotency-Key header', async () => {
  const response = await request(createApp())
    .options('/api/reports')
    .set('Origin', 'http://localhost:5173')
    .set('Access-Control-Request-Method', 'POST')
    .set('Access-Control-Request-Headers', 'authorization,content-type,idempotency-key');

  assert.equal(response.status, 204);
  assert.equal(response.headers['access-control-allow-origin'], 'http://localhost:5173');
  assert.match(response.headers['access-control-allow-headers'], /idempotency-key/i);
});

test('Vercel FloodRoute preview frontend preflight accepts admin moderation POST', async () => {
  const origin = 'https://floodroute-git-fix-invite-resend-production-links-faisal3-7f41.vercel.app';
  const response = await request(createApp())
    .options('/api/admin/reports/49fef9b2-1bf1-4c7e-8365-ae6eae3b2f93/moderate')
    .set('Origin', origin)
    .set('Access-Control-Request-Method', 'POST')
    .set('Access-Control-Request-Headers', 'authorization,content-type');

  assert.equal(response.status, 204);
  assert.equal(response.headers['access-control-allow-origin'], origin);
  assert.match(response.headers['access-control-allow-methods'], /POST/);
  assert.match(response.headers['access-control-allow-headers'], /authorization/i);
});

test('Vercel FloodRoute preview frontend preflight accepts permanent report DELETE', async () => {
  const origin = 'https://floodroute-git-fix-invite-resend-production-links-faisal3-7f41.vercel.app';
  const response = await request(createApp())
    .options('/api/admin/reports/49fef9b2-1bf1-4c7e-8365-ae6eae3b2f93')
    .set('Origin', origin)
    .set('Access-Control-Request-Method', 'DELETE')
    .set('Access-Control-Request-Headers', 'authorization');

  assert.equal(response.status, 204);
  assert.equal(response.headers['access-control-allow-origin'], origin);
  assert.match(response.headers['access-control-allow-methods'], /DELETE/);
});

test('CORS does not allow unrelated Vercel projects', async () => {
  const response = await request(createApp())
    .options('/api/admin/reports/example/moderate')
    .set('Origin', 'https://unrelated-project-faisal3-7f41.vercel.app')
    .set('Access-Control-Request-Method', 'POST');

  assert.equal(response.headers['access-control-allow-origin'], undefined);
});
