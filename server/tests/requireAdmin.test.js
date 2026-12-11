import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequireAdmin } from '../src/middleware/requireAdmin.js';

function response() {
  return {
    statusCode: 200, body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

function clientWithRole(role, failure = null) {
  return { from(table) {
    assert.equal(table, 'profiles');
    return { select(columns) {
      assert.equal(columns, 'role');
      return { eq(column, id) {
        assert.equal(column, 'id');
        assert.equal(id, 'user-1');
        return { async maybeSingle() { return failure ? { data: null, error: failure } : { data: role ? { role } : null, error: null }; } };
      } };
    } };
  } };
}

test('requireAdmin rejects requests without verified auth', async () => {
  const middleware = createRequireAdmin(() => clientWithRole('admin'));
  const res = response();
  let called = false;
  await middleware({}, res, () => { called = true; });
  assert.equal(res.statusCode, 401);
  assert.equal(called, false);
});

test('requireAdmin rejects authenticated non-admin users', async () => {
  const middleware = createRequireAdmin(() => clientWithRole('citizen'));
  const req = { auth: { user: { id: 'user-1' } } };
  const res = response();
  let called = false;
  await middleware(req, res, () => { called = true; });
  assert.equal(res.statusCode, 403);
  assert.equal(called, false);
});

test('requireAdmin permits only the database admin role', async () => {
  const middleware = createRequireAdmin(() => clientWithRole('admin'));
  const req = { auth: { user: { id: 'user-1' } } };
  const res = response();
  let called = false;
  await middleware(req, res, () => { called = true; });
  assert.equal(called, true);
  assert.equal(req.auth.role, 'admin');
});

test('requireAdmin forwards database failures instead of granting access', async () => {
  const middleware = createRequireAdmin(() => clientWithRole(null, new Error('database unavailable')));
  const req = { auth: { user: { id: 'user-1' } } };
  const res = response();
  let forwarded = null;
  await middleware(req, res, (error) => { forwarded = error; });
  assert.match(forwarded.message, /database unavailable/);
});
