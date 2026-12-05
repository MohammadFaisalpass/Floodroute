import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { boundingBox, haversineMeters } from '../src/lib/geo.js';

describe('geo helpers', () => {
  it('returns ~0 for identical points', () => {
    assert.ok(haversineMeters(22.35, 91.78, 22.35, 91.78) < 0.001);
  });

  it('measures ~111 km per degree of latitude', () => {
    const d = haversineMeters(0, 0, 1, 0);
    assert.ok(d > 110_000 && d < 112_000, `got ${d}`);
  });

  it('bounding box contains points inside the radius', () => {
    const box = boundingBox(22.35, 91.78, 50);
    const lat = 22.35 + 0.0003; // ~33 m north
    assert.ok(lat > box.minLat && lat < box.maxLat);
    assert.ok(91.78 > box.minLng && 91.78 < box.maxLng);
  });
});
