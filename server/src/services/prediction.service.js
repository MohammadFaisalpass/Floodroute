export const PREDICTION_MODEL_VERSION = 'rules-v1.0.0';

/**
 * Pilot low-lying area metadata for Chattogram.
 * Used as a contextual modifier in rule-based area warnings.
 */
export const PILOT_AREA_METADATA = Object.freeze({
  chattogram: { key: 'chattogram', name: 'All Chattogram', lat: 22.347, lng: 91.812, lowLying: true },
  agrabad: { key: 'agrabad', name: 'Agrabad', lat: 22.3237, lng: 91.8091, lowLying: true },
  chawkbazar: { key: 'chawkbazar', name: 'Chawkbazar', lat: 22.3583, lng: 91.8383, lowLying: true },
  halishahar: { key: 'halishahar', name: 'Halishahar', lat: 22.3367, lng: 91.7749, lowLying: true },
  'two-no-gate': { key: 'two-no-gate', name: '2 No. Gate', lat: 22.3673, lng: 91.823, lowLying: false },
});

/**
 * Builds a rule-based area flood context warning from:
 * - rainfall forecast (Open-Meteo)
 * - available marine sea-level context (Open-Meteo Marine, contextual only)
 * - low-lying area metadata
 * - recent observed waterlogging reports (kept strictly separate from predicted risk)
 */
export function evaluateAreaPrediction({
  area = PILOT_AREA_METADATA.chattogram,
  weather,
  marine,
  recentReports = [],
  now = new Date(),
} = {}) {
  const generatedAt = now.toISOString();
  const validFor = weather?.valid_until || new Date(now.getTime() + 6 * 3600_000).toISOString();

  const activeReports = recentReports.filter((r) => r.status === 'active' || r.status === 'approved');
  const waistOrKneeCount = activeReports.filter(
    (r) => r.depth_category === 'waist' || r.depth_category === 'knee',
  ).length;

  const observedSummary = {
    active_reports: activeReports.length,
    severe_reports: waistOrKneeCount,
    latest_observed_at:
      activeReports.length > 0
        ? activeReports
            .map((r) => r.observed_at)
            .sort()
            .at(-1)
        : null,
  };

  const hasWeather = Boolean(weather?.available && weather?.summary);
  const hasMarine = Boolean(marine?.available && marine?.summary);
  const hasObserved = activeReports.length > 0;

  // Insufficient evidence: do not emit a false prediction
  if (!hasWeather && !hasObserved) {
    return {
      prediction_type: 'area_flood_context',
      area_key: area.key,
      area_name: area.name,
      generated_at: generatedAt,
      valid_for: validFor,
      level: 'insufficient_data',
      confidence: 'low',
      model_version: PREDICTION_MODEL_VERSION,
      observed_summary: observedSummary,
      contextual_forecast: {
        rainfall_available: false,
        marine_available: hasMarine,
      },
      explanation: [
        'Rainfall forecast data is currently unavailable and no recent active waterlogging reports were found for this area.',
        'Insufficient data to estimate flood risk — check local conditions directly.',
      ],
      inputs: {
        low_lying: Boolean(area.lowLying),
        weather_source: weather?.source ?? null,
        weather_fetched_at: weather?.fetched_at ?? null,
        marine_source: marine?.source ?? null,
        marine_fetched_at: marine?.fetched_at ?? null,
        active_report_count: 0,
      },
    };
  }

  let score = 0;
  const explanation = [];

  const next3h = hasWeather ? weather.summary.next_3h_mm : 0;
  const next6h = hasWeather ? weather.summary.next_6h_mm : 0;
  const peakHourly = hasWeather ? weather.summary.peak_hourly_mm : 0;

  if (hasWeather) {
    if (next3h >= 20 || peakHourly >= 12) {
      score += 45;
      explanation.push(`Heavy forecast rainfall (${next3h} mm in next 3 h; peak ${peakHourly} mm/h).`);
    } else if (next3h >= 8 || next6h >= 15) {
      score += 25;
      explanation.push(`Moderate forecast rainfall (${next3h} mm in next 3 h, ${next6h} mm in 6 h).`);
    } else if (next6h > 0) {
      score += 8;
      explanation.push(`Light forecast rainfall (${next6h} mm in next 6 h).`);
    } else {
      explanation.push('Little to no rainfall forecast in the next 6 hours.');
    }
  } else {
    explanation.push('Rainfall forecast is unavailable; assessment relies on observed reports only.');
  }

  if (hasMarine) {
    if (marine.summary.elevated_coastal_tide) {
      score += 15;
      explanation.push(
        `Contextual marine sea-level height reaches ${marine.summary.peak_sea_level_m} m (coastal tide context only, not street depth).`,
      );
    } else {
      explanation.push(
        `Contextual marine sea-level height is ${marine.summary.current_sea_level_m} m (coastal context only).`,
      );
    }
  }

  if (area.lowLying && (next3h >= 8 || hasObserved)) {
    score += 10;
    explanation.push(`${area.name} is tagged as a low-lying area where drainage can back up during rain.`);
  }

  if (hasObserved) {
    score += Math.min(35, activeReports.length * 10 + waistOrKneeCount * 8);
    explanation.push(
      `Observed waterlogging: ${activeReports.length} active community report${activeReports.length === 1 ? '' : 's'} (${waistOrKneeCount} knee/waist deep).`,
    );
  } else {
    explanation.push('Observed waterlogging: no active community reports in this area right now.');
  }

  let level = 'low';
  if (score >= 65) level = 'high';
  else if (score >= 40) level = 'elevated';
  else if (score >= 20) level = 'moderate';

  let confidence = 'low';
  if (hasWeather && hasObserved && hasMarine) confidence = 'high';
  else if (hasWeather && (hasMarine || hasObserved)) confidence = 'medium';

  return {
    prediction_type: 'area_flood_context',
    area_key: area.key,
    area_name: area.name,
    generated_at: generatedAt,
    valid_for: validFor,
    level,
    confidence,
    model_version: PREDICTION_MODEL_VERSION,
    observed_summary: observedSummary,
    contextual_forecast: {
      rainfall_available: hasWeather,
      next_3h_mm: hasWeather ? next3h : null,
      next_6h_mm: hasWeather ? next6h : null,
      marine_available: hasMarine,
      peak_sea_level_m: hasMarine ? marine.summary.peak_sea_level_m : null,
    },
    explanation,
    inputs: {
      low_lying: Boolean(area.lowLying),
      weather_source: weather?.source ?? null,
      weather_fetched_at: weather?.fetched_at ?? null,
      marine_source: marine?.source ?? null,
      marine_fetched_at: marine?.fetched_at ?? null,
      active_report_count: activeReports.length,
      waist_or_knee_count: waistOrKneeCount,
    },
  };
}
