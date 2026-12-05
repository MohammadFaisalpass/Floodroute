import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeReporterTrust } from '../src/services/trust.service.js';

describe('trust.service', () => {
  it('does not increase trust from unverified report volume alone', () => {
    const newUser = computeReporterTrust({
      independentConfirmations: 0,
      reciprocalConfirmations: 0,
      incorrectVotes: 0,
      rejectedReports: 0,
    });
    assert.equal(newUser.trust_score, 0.5);
    assert.equal(newUser.reliability_tier, 'new');
  });

  it('down-weights reciprocal confirmations compared to independent confirmations', () => {
    const independent = computeReporterTrust({ independentConfirmations: 5 });
    const reciprocal = computeReporterTrust({ reciprocalConfirmations: 5 });

    assert.ok(independent.trust_score > reciprocal.trust_score);
    assert.equal(independent.reliability_tier, 'established');
    assert.equal(reciprocal.reliability_tier, 'emerging');
  });

  it('penalizes moderation rejections strongly', () => {
    const rejected = computeReporterTrust({
      independentConfirmations: 1,
      rejectedReports: 3,
    });
    assert.ok(rejected.trust_score < 0.35);
    assert.equal(rejected.reliability_tier, 'low_reliability');
  });
});
