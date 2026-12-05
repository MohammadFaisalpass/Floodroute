import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { createVerificationsRouter } from '../src/routes/verifications.routes.js';
import { createVerificationService } from '../src/services/verification.service.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

const REPORT_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const AUTHOR_ID = '33333333-3333-4333-8333-333333333333';

function fakeRequireAuth(req, _res, next) {
  req.auth = { user: { id: USER_ID }, accessToken: 'fake-token' };
  next();
}

function buildFakeClients({ reportOwner = AUTHOR_ID, duplicate = false } = {}) {
  const rows = [];
  const adminClient = {
    from(table) {
      if (table === 'reports') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: REPORT_ID, user_id: reportOwner, status: 'approved' }, error: null }),
            }),
          }),
        };
      }
      if (table === 'report_verifications') {
        return {
          select: () => ({
            eq: async () => ({ data: rows, error: null }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };

  const userClient = {
    from() {
      return {
        insert: (payload) => ({
          select: () => ({
            single: async () => {
              if (duplicate) {
                return { data: null, error: { code: '23505', message: 'duplicate key value' } };
              }
              const row = { id: 'ver-1', ...payload, created_at: '2026-12-04T12:00:00Z' };
              rows.push(row);
              return { data: row, error: null };
            },
          }),
        }),
      };
    },
  };

  return { adminClientFor: () => adminClient, userClientFor: () => userClient };
}

describe('verifications API', () => {
  it('creates a verification vote and returns updated counts', async () => {
    const service = createVerificationService(buildFakeClients());
    const app = express();
    app.use('/api/verifications', createVerificationsRouter({ service, requireAuth: fakeRequireAuth }));
    app.use(errorHandler);

    const res = await request(app).post('/api/verifications').send({ report_id: REPORT_ID, vote: 'confirm' });
    assert.equal(res.status, 201);
    assert.equal(res.body.counts.confirm, 1);
    assert.equal(res.body.user_vote, 'confirm');
  });

  it('prevents duplicate verification by the same user with 409', async () => {
    const service = createVerificationService(buildFakeClients({ duplicate: true }));
    const app = express();
    app.use('/api/verifications', createVerificationsRouter({ service, requireAuth: fakeRequireAuth }));
    app.use(errorHandler);

    const res = await request(app).post('/api/verifications').send({ report_id: REPORT_ID, vote: 'confirm' });
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'duplicate_verification');
  });

  it('prevents self-verification of own report', async () => {
    const service = createVerificationService(buildFakeClients({ reportOwner: USER_ID }));
    const app = express();
    app.use('/api/verifications', createVerificationsRouter({ service, requireAuth: fakeRequireAuth }));
    app.use(errorHandler);

    const res = await request(app).post('/api/verifications').send({ report_id: REPORT_ID, vote: 'confirm' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'self_verification_not_allowed');
  });
});
