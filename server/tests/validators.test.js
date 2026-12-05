import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateCreateReport } from '../src/validators/report.validator.js';

const NOW = new Date('2026-11-13T10:00:00Z');
const valid = { latitude: 22.3569, longitude: 91.7832, depth_category: 'knee' };

describe('validateCreateReport', () => {
  it('accepts a minimal valid report and defaults observed_at to now', () => {
    const r = validateCreateReport(valid, NOW);
    assert.equal(r.ok, true);
    assert.equal(r.value.observed_at, NOW.toISOString());
    assert.equal(r.value.description, null);
  });

  it('accepts numeric strings from multipart forms', () => {
    const r = validateCreateReport({ ...valid, latitude: '22.35', longitude: '91.78' }, NOW);
    assert.equal(r.ok, true);
    assert.equal(r.value.latitude, 22.35);
  });

  for (const [label, patch, field] of [
    ['latitude too high', { latitude: 90.0001 }, 'latitude'],
    ['latitude too low', { latitude: -91 }, 'latitude'],
    ['longitude too high', { longitude: 180.5 }, 'longitude'],
    ['latitude not a number', { latitude: 'abc' }, 'latitude'],
    ['latitude hex string', { latitude: '0x10' }, 'latitude'],
    ['latitude missing', { latitude: undefined }, 'latitude'],
    ['invalid depth', { depth_category: 'chest' }, 'depth_category'],
    ['missing depth', { depth_category: undefined }, 'depth_category'],
    ['description too long', { description: 'x'.repeat(501) }, 'description'],
    ['malformed timestamp', { observed_at: 'yesterday' }, 'observed_at'],
    ['timestamp without timezone', { observed_at: '2026-11-13T09:00:00' }, 'observed_at'],
    ['impossible date', { observed_at: '2026-13-45T09:00:00Z' }, 'observed_at'],
    ['future timestamp', { observed_at: '2026-11-13T12:00:00Z' }, 'observed_at'],
    ['timestamp older than 24h', { observed_at: '2026-11-11T10:00:00Z' }, 'observed_at'],
  ]) {
    it(`rejects: ${label}`, () => {
      const r = validateCreateReport({ ...valid, ...patch }, NOW);
      assert.equal(r.ok, false);
      assert.ok(r.errors.some((e) => e.field === field), JSON.stringify(r.errors));
    });
  }

  it('accepts all four depth categories', () => {
    for (const depth_category of ['ankle', 'knee', 'waist', 'unknown']) {
      assert.equal(validateCreateReport({ ...valid, depth_category }, NOW).ok, true);
    }
  });

  it('ignores a user_id supplied in the body', () => {
    const r = validateCreateReport({ ...valid, user_id: 'attacker' }, NOW);
    assert.equal(r.ok, true);
    assert.equal('user_id' in r.value, false);
  });

  it('parses confirm_duplicate', () => {
    assert.equal(validateCreateReport({ ...valid, confirm_duplicate: 'true' }, NOW).value.confirm_duplicate, true);
    assert.equal(validateCreateReport(valid, NOW).value.confirm_duplicate, false);
  });
});
