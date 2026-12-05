export const DEPARTURE_RULE_VERSION = 'departure-v1.0.0';
export const MIN_FORECAST_HOURS_REQUIRED = 4;

/**
 * Compares 2-hour forecast windows and recent report freshness to estimate a cautious
 * departure window. Returns 'not_enough_data' when evidence is below threshold.
 * Never promises a clear road.
 */
export function estimateDepartureWindow({
  weather,
  recentReports = [],
  now = new Date(),
} = {}) {
  const disclaimer =
    'Estimate only, not a guarantee of a clear road. Floodwater and drainage conditions can change rapidly.';

  const hasSufficientForecast =
    Boolean(weather?.available) &&
    Array.isArray(weather.hourly) &&
    weather.hourly.length >= MIN_FORECAST_HOURS_REQUIRED;

  if (!hasSufficientForecast) {
    return {
      status: 'not_enough_data',
      suggested_window: null,
      confidence: 'low',
      rule_version: DEPARTURE_RULE_VERSION,
      disclaimer,
      inputs: {
        weather_available: Boolean(weather?.available),
        forecast_hours: weather?.hourly?.length ?? 0,
        active_reports: recentReports.length,
      },
      explanation:
        'Not enough forecast data is available to compare departure windows safely.',
    };
  }

  const activeReports = recentReports.filter((r) => r.status === 'active' || r.status === 'approved');
  const freshSevereReports = activeReports.filter((r) => {
    const ageMin = Math.max(0, (now.getTime() - new Date(r.observed_at).getTime()) / 60_000);
    return ageMin <= 60 && (r.depth_category === 'waist' || r.depth_category === 'knee');
  });

  // Evaluate 2-hour windows over the next 6 hours (0-2h, 2-4h, 4-6h)
  const windows = [];
  for (let startIdx = 0; startIdx <= Math.min(4, weather.hourly.length - 2); startIdx += 2) {
    const slice = weather.hourly.slice(startIdx, startIdx + 2);
    const rainMm = Math.round(slice.reduce((s, h) => s + h.precipitation_mm, 0) * 10) / 10;
    // Current window (0-2h) carries full penalty from active fresh severe reports; later windows decay
    const reportPenalty = startIdx === 0 ? freshSevereReports.length * 12 : freshSevereReports.length * 4;
    const score = rainMm * 3 + reportPenalty;

    windows.push({
      label: startIdx === 0 ? 'Next 2 hours' : `In ${startIdx}–${startIdx + 2} hours`,
      start_at: slice[0].valid_for,
      end_at: new Date(new Date(slice[slice.length - 1].valid_for).getTime() + 3600_000).toISOString(),
      forecast_rain_mm: rainMm,
      score,
    });
  }

  const sorted = [...windows].sort((a, b) => a.score - b.score);
  const best = sorted[0];

  // If every window has heavy rain (>20mm per 2h), still return 'not_enough_data' / caution rather than recommending travel
  if (best.forecast_rain_mm >= 20) {
    return {
      status: 'not_enough_data',
      suggested_window: null,
      confidence: 'medium',
      rule_version: DEPARTURE_RULE_VERSION,
      disclaimer,
      inputs: {
        weather_fetched_at: weather.fetched_at,
        windows,
        fresh_severe_reports: freshSevereReports.length,
      },
      explanation:
        'Heavy rain is forecast across all upcoming windows; no lower-risk departure window can be suggested.',
    };
  }

  const confidence = activeReports.length > 0 ? 'medium' : 'low';

  return {
    status: 'suggested',
    suggested_window: {
      label: best.label,
      start_at: best.start_at,
      end_at: best.end_at,
      forecast_rain_mm: best.forecast_rain_mm,
    },
    confidence,
    rule_version: DEPARTURE_RULE_VERSION,
    disclaimer,
    inputs: {
      weather_fetched_at: weather.fetched_at,
      windows,
      fresh_severe_reports: freshSevereReports.length,
    },
    explanation:
      best.label === 'Next 2 hours'
        ? `Estimated lower rainfall (${best.forecast_rain_mm} mm) in the next 2 hours compared to later windows.`
        : `Waiting until ${best.label.toLowerCase()} avoids heavier near-term rain or fresh waterlogging reports (${best.forecast_rain_mm} mm forecast).`,
  };
}
