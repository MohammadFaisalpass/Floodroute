import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { createIpRateLimiter } from '../src/middleware/rateLimit.js';

test('IP limiter uses the trusted Vercel forwarded client address without proxy-header validation errors', async () => {
  const app = express();
  app.set('trust proxy', 1);
  app.use(createIpRateLimiter({ windowMs: 60_000, limit: 1 }));
  app.get('/', (req, res) => res.json({ ip: req.ip }));

  const first = await request(app)
    .get('/')
    .set('X-Forwarded-For', '198.51.100.10')
    .set('Forwarded', 'for=198.51.100.10;proto=https');
  assert.equal(first.status, 200);
  assert.equal(first.body.ip, '198.51.100.10');

  const repeated = await request(app)
    .get('/')
    .set('X-Forwarded-For', '198.51.100.10')
    .set('Forwarded', 'for=198.51.100.10;proto=https');
  assert.equal(repeated.status, 429);

  const otherClient = await request(app)
    .get('/')
    .set('X-Forwarded-For', '198.51.100.11')
    .set('Forwarded', 'for=198.51.100.11;proto=https');
  assert.equal(otherClient.status, 200);
});
