import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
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

  const baseForecast = (weather) => ({
    area: { name: 'Agrabad' },
    weather,
    marine: { available: false, error: 'Marine data unavailable.' },
    prediction: { level: 'low', confidence: 'low', observed_summary: { active_reports: 0, severe_reports: 0 } },
  });

  it('does not crash when weather is available but hourly data is missing', () => {
    render(
      <AreaForecast
        forecast={baseForecast({ available: true, summary: { next_3h_mm: 1.5, next_6h_mm: 2 } })}
      />,
    );
    expect(screen.getByText(/1.5 mm \(next 3 h\)/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Forecast hour scrubber')).not.toBeInTheDocument();
  });

  it.each([
    ['null', null],
    ['an object instead of an array', { 0: 'x' }],
    ['an empty array', []],
  ])('treats hourly data that is %s as no timeline', (_label, hourly) => {
    render(<AreaForecast forecast={baseForecast({ available: true, hourly, summary: { next_3h_mm: 0, next_6h_mm: 0 } })} />);
    expect(screen.getByText(/Predicted rainfall context/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Forecast hour scrubber')).not.toBeInTheDocument();
  });

  it('shows placeholders instead of crashing when summaries are missing', () => {
    render(<AreaForecast forecast={{ ...baseForecast({ available: true }), marine: { available: true } }} />);
    expect(screen.getByText(/– mm \(next 3 h\)/)).toBeInTheDocument();
    expect(screen.getByText(/Current: – m/)).toBeInTheDocument();
  });

  it('shows the rainfall error when the forecast is unavailable', () => {
    render(<AreaForecast forecast={baseForecast({ available: false, error: 'Upstream timed out.' })} />);
    expect(screen.getByText('Upstream timed out.')).toBeInTheDocument();
  });

  it('renders a scrubbable hourly timeline when hourly data exists', () => {
    const hourly = [0, 1, 2].map((h) => ({
      valid_for: `2026-12-04T${String(12 + h).padStart(2, '0')}:00:00.000Z`,
      precipitation_mm: h + 0.5,
      probability_pct: h === 1 ? null : 40,
    }));
    render(<AreaForecast forecast={baseForecast({ available: true, hourly, summary: { next_3h_mm: 3, next_6h_mm: 3 } })} />);

    const scrubber = screen.getByLabelText('Forecast hour scrubber');
    expect(scrubber).toHaveAttribute('max', '2');
    expect(screen.getByText(/0.5 mm \(40% prob.\)/)).toBeInTheDocument();

    fireEvent.change(scrubber, { target: { value: '1' } });
    const active = screen.getByText(/1.5 mm/);
    expect(active).not.toHaveTextContent('prob.');
    expect(active).not.toHaveTextContent('undefined');
  });
});
