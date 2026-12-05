import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MATCH_THRESHOLD_METERS,
  matchReportsToRoute,
  pointToSegmentDistanceMeters,
} from '../src/services/reportMatching.service.js';

describe('reportMatching.service', () => {
  const straightRoute = {
    type: 'LineString',
    coordinates: [
      [91.8100, 22.3400],
      [91.8150, 22.3400],
      [91.8200, 22.3400],
    ],
  };

  it('computes ~0m for a point directly on a segment', () => {
    const dist = pointToSegmentDistanceMeters(22.3400, 91.8125, 91.8100, 22.3400, 91.8150, 22.3400);
    assert.ok(dist < 1, `expected < 1m, got ${dist}`);
  });

  it('matches reports within threshold and ignores far reports', () => {
    const nearReport = {
      id: 'r-near',
      latitude: 22.3403, // ~33m north
      longitude: 91.8125,
      depth_category: 'knee',
      status: 'active',
      observed_at: '2026-12-04T10:00:00Z',
    };
    const farReport = {
      id: 'r-far',
      latitude: 22.3450, // ~550m north
      longitude: 91.8125,
      depth_category: 'waist',
      status: 'active',
      observed_at: '2026-12-04T10:00:00Z',
    };

    const res = matchReportsToRoute(straightRoute, [nearReport, farReport]);
    assert.equal(res.thresholdMeters, DEFAULT_MATCH_THRESHOLD_METERS);
    assert.equal(res.matchedReports.length, 1);
    assert.equal(res.matchedReports[0].id, 'r-near');
    assert.equal(res.hazardCount, 1);
    assert.ok(res.matchedReports[0].distance_to_route_m <= 75);
  });

  it('counts a single report only once even when near multiple segments of a winding route', () => {
    const windingRoute = {
      type: 'LineString',
      coordinates: [
        [91.8100, 22.3400],
        [91.8110, 22.3400],
        [91.8110, 22.3402],
        [91.8100, 22.3402],
      ],
    };
    const report = {
      id: 'r-dup',
      latitude: 22.3401,
      longitude: 91.8105,
      depth_category: 'ankle',
      status: 'active',
      observed_at: '2026-12-04T10:05:00Z',
    };

    const res = matchReportsToRoute(windingRoute, [report, { ...report }]);
    assert.equal(res.matchedReports.length, 1);
    assert.equal(res.hazardCount, 1);
  });

  it('tracks cleared reports separately from active hazardCount and ignores rejected reports', () => {
    const reports = [
      {
        id: 'r-cleared',
        latitude: 22.3401,
        longitude: 91.812,
        depth_category: 'knee',
        status: 'cleared',
        observed_at: '2026-12-04T09:00:00Z',
      },
      {
        id: 'r-rejected',
        latitude: 22.3401,
        longitude: 91.814,
        depth_category: 'waist',
        status: 'rejected',
        observed_at: '2026-12-04T10:00:00Z',
      },
    ];

    const res = matchReportsToRoute(straightRoute, reports);
    assert.equal(res.matchedReports.length, 1);
    assert.equal(res.hazardCount, 0);
    assert.equal(res.clearedCount, 1);
  });
});
