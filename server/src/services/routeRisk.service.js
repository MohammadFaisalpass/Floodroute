import { DEFAULT_MATCH_THRESHOLD_METERS } from './reportMatching.service.js';

export const RISK_ENGINE_VERSION = 'v1.0.0';

/**
 * Transparent, versioned risk-engine configuration.
 * Matches the v1.0.0 entry in supabase/migrations/*_phase4_trust_risk_routing.sql
 * so route scores can be reproduced and audited after weights evolve.
 */
export const RISK_ENGINE_CONFIG = Object.freeze({
  version: RISK_ENGINE_VERSION,
  matchThresholdMeters: DEFAULT_MATCH_THRESHOLD_METERS,
  depthWeights: Object.freeze({
    ankle: 0.3,
    knee: 0.65,
    waist: 1.0,
    unknown: 0.45,
  }),
  timeDecayHalfLifeMinutes: 60,
  statusMultipliers: Object.freeze({
    active: 1.0,
    approved: 1.0,
    expired: 0.25,
    cleared: 0.08,
    rejected: 0,
  }),
  vehicleDepthMultipliers: Object.freeze({
    car: Object.freeze({ ankle: 0.5, knee: 1.15, waist: 1.6, unknown: 0.9 }),
    bicycle: Object.freeze({ ankle: 0.9, knee: 1.45, waist: 1.75, unknown: 1.1 }),
    foot: Object.freeze({ ankle: 1.0, knee: 1.5, waist: 1.8, unknown: 1.15 }),
    rickshaw: Object.freeze({ ankle: 0.8, knee: 1.35, waist: 1.7, unknown: 1.05 }),
    bus: Object.freeze({ ankle: 0.35, knee: 0.85, waist: 1.4, unknown: 0.8 }),
  }),
  confirmationBoostPerVote: 0.15,
  maxConfirmationBoostVotes: 5,
  minDisputeMultiplier: 0.15,
  reporterTrustBounds: Object.freeze({ min: 0.4, max: 1.3, defaultTrust: 0.5 }),
  saturationScale: 2.2,
});

export function timeDecayFactor(observedAt, now = new Date(), halfLifeMinutes = RISK_ENGINE_CONFIG.timeDecayHalfLifeMinutes) {
  const obsMs = new Date(observedAt).getTime();
  if (!Number.isFinite(obsMs)) return 0.5;
  const ageMin = Math.max(0, (now.getTime() - obsMs) / 60_000);
  return Math.pow(0.5, ageMin / halfLifeMinutes);
}

export function verificationMultiplier(verifications = {}) {
  const confirm = Math.max(0, Number(verifications.confirm) || 0);
  const cleared = Math.max(0, Number(verifications.cleared) || 0);
  const incorrect = Math.max(0, Number(verifications.incorrect) || 0);

  const cappedConfirms = Math.min(confirm, RISK_ENGINE_CONFIG.maxConfirmationBoostVotes);
  const boost = 1 + cappedConfirms * RISK_ENGINE_CONFIG.confirmationBoostPerVote;

  const negativeVotes = cleared + incorrect;
  if (negativeVotes === 0) return boost;

  const ratio = negativeVotes / (negativeVotes + confirm + 1);
  const penalty = Math.max(RISK_ENGINE_CONFIG.minDisputeMultiplier, 1 - ratio * 0.95);
  return boost * penalty;
}

export function reporterTrustMultiplier(reporterTrustScore) {
  const { min, max, defaultTrust } = RISK_ENGINE_CONFIG.reporterTrustBounds;
  const raw = Number.isFinite(Number(reporterTrustScore)) ? Number(reporterTrustScore) : defaultTrust;
  const clamped = Math.max(0.1, Math.min(1.0, raw));
  // Maps trust [0.1 .. 1.0] linearly to [min .. max], with 0.5 -> ~0.8
  return min + ((clamped - 0.1) / 0.9) * (max - min);
}

/**
 * Computes the individual risk contribution of one matched report.
 */
export function scoreReportInfluence(report, { mode = 'car', now = new Date() } = {}) {
  const depth = report.depth_category in RISK_ENGINE_CONFIG.depthWeights ? report.depth_category : 'unknown';
  const depthBase = RISK_ENGINE_CONFIG.depthWeights[depth];
  const vehicleWeights = RISK_ENGINE_CONFIG.vehicleDepthMultipliers[mode] ?? RISK_ENGINE_CONFIG.vehicleDepthMultipliers.car;
  const vehicleFactor = vehicleWeights[depth] ?? 1.0;

  const statusFactor = RISK_ENGINE_CONFIG.statusMultipliers[report.status] ?? 0.5;
  const ageFactor = timeDecayFactor(report.observed_at, now);
  const voteFactor = verificationMultiplier(report.verifications);
  const trustFactor = reporterTrustMultiplier(report.reporter_trust);

  const influence = depthBase * vehicleFactor * statusFactor * ageFactor * voteFactor * trustFactor;

  return {
    influence,
    components: {
      depthBase,
      vehicleFactor,
      statusFactor,
      ageFactor: Math.round(ageFactor * 1000) / 1000,
      voteFactor: Math.round(voteFactor * 1000) / 1000,
      trustFactor: Math.round(trustFactor * 1000) / 1000,
    },
  };
}

function buildReasons({ matchedReports, hazardCount, clearedCount, mode, thresholdMeters }) {
  const reasons = [];

  if (matchedReports.length === 0) {
    reasons.push(
      `No recent flood reports within ${thresholdMeters} m of this route. Low data coverage does not mean the route is safe.`,
    );
    return reasons;
  }

  const byDepth = { waist: 0, knee: 0, ankle: 0, unknown: 0 };
  let confirmedCount = 0;
  let disputedCount = 0;
  let expiredCount = 0;

  for (const r of matchedReports) {
    if (r.status === 'cleared') continue;
    const d = r.depth_category in byDepth ? r.depth_category : 'unknown';
    byDepth[d] += 1;
    if ((r.verifications?.confirm ?? 0) > 0) confirmedCount += 1;
    if ((r.verifications?.incorrect ?? 0) + (r.verifications?.cleared ?? 0) > (r.verifications?.confirm ?? 0)) {
      disputedCount += 1;
    }
    if (r.status === 'expired') expiredCount += 1;
  }

  const depthParts = [];
  if (byDepth.waist) depthParts.push(`${byDepth.waist} waist-deep`);
  if (byDepth.knee) depthParts.push(`${byDepth.knee} knee-deep`);
  if (byDepth.ankle) depthParts.push(`${byDepth.ankle} ankle-deep`);
  if (byDepth.unknown) depthParts.push(`${byDepth.unknown} unknown-depth`);

  if (hazardCount > 0) {
    reasons.push(
      `${hazardCount} reported flood point${hazardCount === 1 ? '' : 's'} within ${thresholdMeters} m (${depthParts.join(', ')}).`,
    );
  }
  if (confirmedCount > 0) {
    reasons.push(`${confirmedCount} report${confirmedCount === 1 ? ' has' : 's have'} independent community confirmations.`);
  }
  if (disputedCount > 0) {
    reasons.push(`${disputedCount} report${disputedCount === 1 ? ' was' : 's were'} disputed or marked cleared by voters (reduced weight).`);
  }
  if (expiredCount > 0) {
    reasons.push(`${expiredCount} older expired report${expiredCount === 1 ? ' had' : 's had'} reduced influence due to age.`);
  }
  if (clearedCount > 0) {
    reasons.push(`${clearedCount} cleared report${clearedCount === 1 ? '' : 's'} along this route had minimal residual weight.`);
  }
  if (mode === 'foot' || mode === 'bicycle' || mode === 'rickshaw') {
    reasons.push(`Mode weighting (${mode}) increases sensitivity to ankle- and knee-deep water.`);
  }

  return reasons;
}

function determineConfidence({ matchedReports, hazardCount }) {
  if (matchedReports.length === 0) {
    return { confidence: 'low', data_coverage: 'none' };
  }
  const hasConfirmed = matchedReports.some((r) => (r.verifications?.confirm ?? 0) > 0 && r.status !== 'cleared');
  const hasPhoto = matchedReports.some((r) => r.has_photo);
  const hasActive = matchedReports.some((r) => r.status === 'active' || r.status === 'approved');

  if (hasConfirmed && hasActive) {
    return { confidence: 'high', data_coverage: 'good' };
  }
  if ((hasPhoto || hazardCount >= 2) && hasActive) {
    return { confidence: 'medium', data_coverage: 'moderate' };
  }
  return { confidence: 'low', data_coverage: 'limited' };
}

/**
 * Evaluates a single route alternative against matched flood reports.
 */
export function evaluateRouteRisk({
  route,
  matchResult,
  mode = 'car',
  now = new Date(),
}) {
  const { matchedReports, hazardCount, clearedCount, lastReportTime, thresholdMeters } = matchResult;

  let totalInfluence = 0;
  const scoredReports = matchedReports.map((report) => {
    const { influence, components } = scoreReportInfluence(report, { mode, now });
    totalInfluence += influence;
    return {
      id: report.id,
      latitude: report.latitude,
      longitude: report.longitude,
      depth_category: report.depth_category,
      status: report.status,
      observed_at: report.observed_at,
      has_photo: Boolean(report.has_photo),
      is_demo: Boolean(report.is_demo),
      distance_to_route_m: report.distance_to_route_m,
      verifications: report.verifications ?? { confirm: 0, cleared: 0, incorrect: 0 },
      influence: Math.round(influence * 1000) / 1000,
      components,
    };
  });

  const riskScore =
    matchedReports.length === 0
      ? 0
      : Math.min(100, Math.round(100 * (1 - Math.exp(-totalInfluence / RISK_ENGINE_CONFIG.saturationScale))));

  let riskBand = 'no_recent_reports';
  if (matchedReports.length > 0) {
    if (riskScore < 25) riskBand = 'low_reported_risk';
    else if (riskScore < 60) riskBand = 'moderate_reported_risk';
    else riskBand = 'high_reported_risk';
  }

  const { confidence, data_coverage } = determineConfidence({ matchedReports, hazardCount });
  const reasons = buildReasons({ matchedReports, hazardCount, clearedCount, mode, thresholdMeters });

  return {
    ...route,
    risk_score: riskScore,
    risk_band: riskBand,
    confidence,
    data_coverage,
    hazard_count: hazardCount,
    cleared_count: clearedCount,
    last_report_time: lastReportTime,
    reasons,
    matched_reports: scoredReports,
    risk_engine_version: RISK_ENGINE_VERSION,
  };
}

/**
 * Ranks route alternatives by lowest reported risk score first, then shortest duration.
 * Annotates longer routes that rank ahead of shorter ones so the UI can explain why.
 */
export function rankRouteAlternatives(evaluatedRoutes) {
  const sorted = [...evaluatedRoutes].sort((a, b) => {
    if (a.risk_score !== b.risk_score) return a.risk_score - b.risk_score;
    return a.duration_s - b.duration_s;
  });

  const minDistance = Math.min(...sorted.map((r) => r.distance_m));

  return sorted.map((route, idx) => {
    const isLongerButLowerRisk =
      idx === 0 &&
      route.distance_m > minDistance &&
      sorted.some((other) => other.distance_m < route.distance_m && other.risk_score > route.risk_score);

    return {
      ...route,
      rank: idx + 1,
      comparison_note: isLongerButLowerRisk
        ? 'This route is longer in distance, but has fewer or less severe reported flood hazards than shorter alternatives.'
        : null,
    };
  });
}
