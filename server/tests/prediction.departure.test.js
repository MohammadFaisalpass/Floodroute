import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateAreaPrediction, PILOT_AREA_METADATA } from '../src/services/prediction.service.js';
import { estimateDepartureWindow } from '../src/services/departureWindow.service.js';

describe('prediction.service', () => {
  const now = new Date('2026-12-04T12:00:00Z');

  it('returns insufficient_data when weather and recent reports are both missing', () => {
    const pred = evaluateAreaPrediction({
      area: PILOT_AREA_METADATA.agrabad,
      weather: { available: false, source: 'open-meteo-forecast', fetched_at: now.toISOString() },
      marine: { available: false, source: 'open-meteo-marine', fetched_at: now.toISOString() },
      recentReports: [],
      now,
    });

    assert.equal(pred.level, 'insufficient_data');
    assert.equal(pred.confidence, 'low');
    assert.ok(pred.explanation[0].toLowerCase().includes('unavailable'));
  });

  it('separates observed waterlogging from contextual forecast and explains warning level', () => {
    const pred = evaluateAreaPrediction({
      area: PILOT_AREA_METADATA.agrabad,
      weather: {
        available: true,
        source: 'open-meteo-forecast',
        fetched_at: now.toISOString(),
        valid_until: '2026-12-04T18:00:00Z',
        summary: { next_3h_mm: 24, next_6h_mm: 32, peak_hourly_mm: 14 },
      },
      marine: {
        available: true,
        source: 'open-meteo-marine',
        fetched_at: now.toISOString(),
        summary: { current_sea_level_m: 1.1, peak_sea_level_m: 1.8, elevated_coastal_tide: true },
      },
      recentReports: [
        { id: 'r1', depth_category: 'knee', status: 'active', observed_at: '2026-12-04T11:45:00Z' },
      ],
      now,
    });

    assert.equal(pred.level, 'high');
    assert.equal(pred.confidence, 'high');
    assert.equal(pred.observed_summary.active_reports, 1);
    assert.equal(pred.contextual_forecast.next_3h_mm, 24);
    assert.equal(pred.contextual_forecast.peak_sea_level_m, 1.8);
    assert.ok(pred.explanation.some((e) => e.includes('Observed waterlogging')));
  });
});

describe('departureWindow.service', () => {
  const now = new Date('2026-12-04T12:00:00Z');

  it('returns not_enough_data when forecast hours are below threshold', () => {
    const res = estimateDepartureWindow({
      weather: { available: true, hourly: [{ valid_for: '2026-12-04T12:00:00Z', precipitation_mm: 1 }] },
      recentReports: [],
      now,
    });

    assert.equal(res.status, 'not_enough_data');
    assert.equal(res.suggested_window, null);
    assert.ok(res.disclaimer.toLowerCase().includes('not a guarantee'));
  });

  it('suggests a later lower-rain window when near-term has heavier rain and fresh reports', () => {
    const weather = {
      available: true,
      fetched_at: now.toISOString(),
      hourly: [
        { valid_for: '2026-12-04T12:00:00Z', precipitation_mm: 8 },
        { valid_for: '2026-12-04T13:00:00Z', precipitation_mm: 6 },
        { valid_for: '2026-12-04T14:00:00Z', precipitation_mm: 1 },
        { valid_for: '2026-12-04T15:00:00Z', precipitation_mm: 0.5 },
        { valid_for: '2026-12-04T16:00:00Z', precipitation_mm: 0.5 },
        { valid_for: '2026-12-04T17:00:00Z', precipitation_mm: 0 },
      ],
    };
    const recentReports = [
      { id: 'r1', depth_category: 'knee', status: 'active', observed_at: '2026-12-04T11:45:00Z' },
    ];

    const res1 = estimateDepartureWindow({ weather, recentReports, now });
    const res2 = estimateDepartureWindow({ weather, recentReports, now });

    assert.equal(res1.status, 'suggested');
    assert.notEqual(res1.suggested_window.label, 'Next 2 hours');
    assert.deepEqual(res1.suggested_window, res2.suggested_window); // reproducible
    assert.ok(res1.disclaimer.toLowerCase().includes('not a guarantee'));
  });
});
