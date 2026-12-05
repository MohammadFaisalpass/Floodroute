import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import AreaForecast from './AreaForecast.jsx';

describe('AreaForecast', () => {
  it('separates observed waterlogging from predicted rainfall and labels marine as contextual only', () => {
    render(
      <AreaForecast
        forecast={{
          area: { name: 'Agrabad' },
          weather: {
            available: true,
            source: 'open-meteo-forecast',
            fetched_at: '2026-12-04T12:00:00.000Z',
            valid_from: '2026-12-04T12:00:00.000Z',
            valid_until: '2026-12-04T18:00:00.000Z',
            summary: { next_3h_mm: 12.5, next_6h_mm: 18.0 },
          },
          marine: {
            available: true,
            source: 'open-meteo-marine',
            fetched_at: '2026-12-04T12:00:00.000Z',
            summary: { current_sea_level_m: 1.2, peak_sea_level_m: 1.6, elevated_coastal_tide: true },
            disclaimer:
              'Coastal sea-level height is regional marine context only and does not measure or predict street-level water depth.',
          },
          prediction: {
            level: 'elevated',
            confidence: 'high',
            model_version: 'rules-v1.0.0',
            observed_summary: { active_reports: 2, severe_reports: 1, latest_observed_at: '2026-12-04T11:50:00.000Z' },
            explanation: ['Moderate forecast rainfall (12.5 mm in next 3 h).'],
          },
        }}
      />,
    );

    expect(screen.getByText(/Observed waterlogging/i)).toBeInTheDocument();
    expect(screen.getByText(/2 active reports/i)).toBeInTheDocument();
    expect(screen.getByText(/Predicted rainfall context/i)).toBeInTheDocument();
    expect(screen.getByText(/12.5 mm \(next 3 h\)/i)).toBeInTheDocument();
    expect(screen.getByText(/does not measure or predict street-level water depth/i)).toBeInTheDocument();
  });
});
