import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateRouteRisk,
  rankRouteAlternatives,
  reporterTrustMultiplier,
  RISK_ENGINE_VERSION,
  scoreReportInfluence,
  timeDecayFactor,
  verificationMultiplier,
} from '../src/services/routeRisk.service.js';

describe('routeRisk.service', () => {
  const now = new Date('2026-12-04T12:00:00Z');

  it('decays influence over time with a 60-minute half-life', () => {
    const fresh = timeDecayFactor('2026-12-04T12:00:00Z', now);
    const oneHourOld = timeDecayFactor('2026-12-04T11:00:00Z', now);
    const twoHoursOld = timeDecayFactor('2026-12-04T10:00:00Z', now);

    assert.equal(fresh, 1);
    assert.ok(Math.abs(oneHourOld - 0.5) < 0.001);
    assert.ok(Math.abs(twoHoursOld - 0.25) < 0.001);
  });

  it('weights independently confirmed reports higher than disputed or cleared reports', () => {
    const confirmed = verificationMultiplier({ confirm: 3, cleared: 0, incorrect: 0 });
    const neutral = verificationMultiplier({ confirm: 0, cleared: 0, incorrect: 0 });
    const disputed = verificationMultiplier({ confirm: 0, cleared: 1, incorrect: 2 });

    assert.ok(confirmed > neutral);
    assert.ok(neutral > disputed);
  });

  it('gives old, cleared, and disputed reports less influence than recent confirmed reports', () => {
    const recentConfirmed = scoreReportInfluence(
      {
        depth_category: 'knee',
        status: 'active',
        observed_at: '2026-12-04T11:50:00Z',
        verifications: { confirm: 2, cleared: 0, incorrect: 0 },
        reporter_trust: 0.8,
      },
      { mode: 'car', now },
    );

    const oldDisputed = scoreReportInfluence(
      {
        depth_category: 'knee',
        status: 'expired',
        observed_at: '2026-12-04T09:00:00Z',
        verifications: { confirm: 0, cleared: 1, incorrect: 2 },
        reporter_trust: 0.3,
      },
      { mode: 'car', now },
    );

    const cleared = scoreReportInfluence(
      {
        depth_category: 'knee',
        status: 'cleared',
        observed_at: '2026-12-04T11:50:00Z',
        verifications: { confirm: 0, cleared: 2, incorrect: 0 },
        reporter_trust: 0.5,
      },
      { mode: 'car', now },
    );

    assert.ok(recentConfirmed.influence > oldDisputed.influence * 5);
    assert.ok(recentConfirmed.influence > cleared.influence * 5);
  });

  it('scales reporter trust within bounded multipliers', () => {
    assert.ok(reporterTrustMultiplier(0.9) > reporterTrustMultiplier(0.5));
    assert.ok(reporterTrustMultiplier(0.5) > reporterTrustMultiplier(0.2));
  });

  it('labels zero-report routes as no_recent_reports with low confidence, never safe', () => {
    const evaluated = evaluateRouteRisk({
      route: { id: 'alt-1', distance_m: 3200, duration_s: 480, geometry: { type: 'LineString', coordinates: [] } },
      matchResult: { matchedReports: [], hazardCount: 0, clearedCount: 0, lastReportTime: null, thresholdMeters: 75 },
      mode: 'car',
      now,
    });

    assert.equal(evaluated.risk_score, 0);
    assert.equal(evaluated.risk_band, 'no_recent_reports');
    assert.equal(evaluated.confidence, 'low');
    assert.equal(evaluated.data_coverage, 'none');
    assert.equal(evaluated.risk_engine_version, RISK_ENGINE_VERSION);
    assert.ok(evaluated.reasons[0].toLowerCase().includes('low data coverage'));
    assert.ok(!evaluated.risk_band.includes('safe'));
  });

  it('ranks a longer lower-risk route ahead of a shorter flooded route and explains why', () => {
    const shortFlooded = evaluateRouteRisk({
      route: { id: 'alt-short', distance_m: 2000, duration_s: 300, geometry: { type: 'LineString', coordinates: [] } },
      matchResult: {
        matchedReports: [
          {
            id: 'r1',
            latitude: 22.34,
            longitude: 91.81,
            depth_category: 'waist',
            status: 'active',
            observed_at: '2026-12-04T11:50:00Z',
            verifications: { confirm: 2, cleared: 0, incorrect: 0 },
            reporter_trust: 0.8,
            distance_to_route_m: 12,
          },
        ],
        hazardCount: 1,
        clearedCount: 0,
        lastReportTime: '2026-12-04T11:50:00Z',
        thresholdMeters: 75,
      },
      mode: 'car',
      now,
    });

    const longerDry = evaluateRouteRisk({
      route: { id: 'alt-long', distance_m: 3100, duration_s: 450, geometry: { type: 'LineString', coordinates: [] } },
      matchResult: {
        matchedReports: [],
        hazardCount: 0,
        clearedCount: 0,
        lastReportTime: null,
        thresholdMeters: 75,
      },
      mode: 'car',
      now,
    });

    const ranked = rankRouteAlternatives([shortFlooded, longerDry]);
    assert.equal(ranked[0].id, 'alt-long');
    assert.equal(ranked[0].rank, 1);
    assert.ok(ranked[0].comparison_note.includes('longer in distance'));
    assert.equal(ranked[1].id, 'alt-short');
    assert.equal(ranked[1].rank, 2);
  });

  it('applies higher ankle-depth weight for foot/bicycle than bus', () => {
    const ankleReport = {
      depth_category: 'ankle',
      status: 'active',
      observed_at: '2026-12-04T11:55:00Z',
      verifications: { confirm: 0, cleared: 0, incorrect: 0 },
      reporter_trust: 0.5,
    };

    const footScore = scoreReportInfluence(ankleReport, { mode: 'foot', now });
    const busScore = scoreReportInfluence(ankleReport, { mode: 'bus', now });
    assert.ok(footScore.influence > busScore.influence);
  });
});
