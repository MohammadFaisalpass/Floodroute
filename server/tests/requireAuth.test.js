import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createOptionalAuth, createRequireAuth } from '../src/middleware/requireAuth.js';

function run(mw, headers = {}) {
  return new Promise((resolve) => {
    const req = { headers };
    const res = {
      statusCode: 200,
      headersSent: {},
      status(code) { this.statusCode = code; return this; },
      set(k, v) { this.headersSent[k] = v; return this; },
      json(body) { resolve({ req, res: this, body, nexted: false }); return this; },
    };
    mw(req, res, (err) => resolve({ req, res, nexted: true, err }));
  });
}

const verify = async (token) => (token === 'good' ? { id: 'user-1' } : null);

describe('requireAuth', () => {
  it('401 without Authorization header', async () => {
    const out = await run(createRequireAuth(verify));
    assert.equal(out.res.statusCode, 401);
    assert.equal(out.nexted, false);
  });

  it('401 for non-bearer schemes and malformed headers', async () => {
    for (const h of ['Basic abc', 'Bearer', 'Bearer a b', 'good']) {
      const out = await run(createRequireAuth(verify), { authorization: h });
      assert.equal(out.res.statusCode, 401, h);
    }
  });

  it('401 for an invalid token', async () => {
    const out = await run(createRequireAuth(verify), { authorization: 'Bearer bad' });
    assert.equal(out.res.statusCode, 401);
  });

  it('sets req.auth for a valid token', async () => {
    const out = await run(createRequireAuth(verify), { authorization: 'Bearer good' });
    assert.equal(out.nexted, true);
    assert.deepEqual(out.req.auth, { user: { id: 'user-1' }, token: 'good' });
  });

  it('passes verifier crashes to next(err)', async () => {
    const boom = async () => { throw new Error('boom'); };
    const out = await run(createRequireAuth(boom), { authorization: 'Bearer x' });
    assert.equal(out.nexted, true);
    assert.equal(out.err.message, 'boom');
  });

  it('optionalAuth lets anonymous and bad tokens through without req.auth', async () => {
    const anon = await run(createOptionalAuth(verify));
    assert.equal(anon.nexted, true);
    assert.equal(anon.req.auth, undefined);
    const bad = await run(createOptionalAuth(verify), { authorization: 'Bearer bad' });
    assert.equal(bad.nexted, true);
    assert.equal(bad.req.auth, undefined);
  });
});
