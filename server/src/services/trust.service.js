/**
 * Anti-gaming reporter trust calculator.
 *
 * Rules:
 * 1. Raw report volume NEVER increases trust (unverified reports contribute 0).
 * 2. Reciprocal confirmations (A confirms B and B confirms A) are down-weighted to 0.2x
 *    so pairs of accounts cannot farm trust.
 * 3. Moderation rejections ('rejected' status) apply a strong negative weight (2.0x per rejection).
 * 4. Bayesian smoothing (prior 2 positive / 2 negative -> 0.500) keeps new reporters neutral.
 */

export const TRUST_PRIOR_POSITIVE = 2;
export const TRUST_PRIOR_NEGATIVE = 2;
export const RECIPROCAL_CONFIRM_WEIGHT = 0.2;
export const MODERATION_REJECTION_WEIGHT = 2.0;

/**
 * Computes trust score in [0.100, 1.000] and a public-safe reliability tier
 * without exposing private account details.
 */
export function computeReporterTrust({
  independentConfirmations = 0,
  reciprocalConfirmations = 0,
  incorrectVotes = 0,
  rejectedReports = 0,
} = {}) {
  const indep = Math.max(0, Number(independentConfirmations) || 0);
  const recip = Math.max(0, Number(reciprocalConfirmations) || 0);
  const incorrect = Math.max(0, Number(incorrectVotes) || 0);
  const rejected = Math.max(0, Number(rejectedReports) || 0);

  const positive = indep + recip * RECIPROCAL_CONFIRM_WEIGHT;
  const negative = incorrect + rejected * MODERATION_REJECTION_WEIGHT;

  const raw = (positive + TRUST_PRIOR_POSITIVE) / (positive + negative + TRUST_PRIOR_POSITIVE + TRUST_PRIOR_NEGATIVE);
  const trustScore = Math.round(Math.max(0.1, Math.min(1.0, raw)) * 1000) / 1000;

  return {
    trust_score: trustScore,
    reliability_tier: reliabilityTierOf(trustScore, indep + recip + incorrect + rejected),
  };
}

export function reliabilityTierOf(trustScore, totalOutcomes = 0) {
  if (totalOutcomes === 0) return 'new';
  if (trustScore < 0.35) return 'low_reliability';
  if (trustScore >= 0.7) return 'established';
  return 'emerging';
}
