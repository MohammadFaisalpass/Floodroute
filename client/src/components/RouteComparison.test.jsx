import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import RouteComparison from './RouteComparison.jsx';

describe('RouteComparison', () => {
  const alternatives = [
    {
      id: 'alt-1',
      rank: 1,
      summary: 'Bypass Road',
      distance_m: 3400,
      duration_s: 540,
      risk_score: 0,
      risk_band: 'no_recent_reports',
      confidence: 'low',
      data_coverage: 'none',
      hazard_count: 0,
      cleared_count: 0,
      last_report_time: null,
      comparison_note: 'This route is longer in distance, but has fewer or less severe reported flood hazards than shorter alternatives.',
      reasons: ['No recent flood reports within 75 m of this route. Low data coverage does not mean the route is safe.'],
    },
    {
      id: 'alt-2',
      rank: 2,
      summary: 'Low Road',
      distance_m: 2100,
      duration_s: 360,
      risk_score: 68,
      risk_band: 'high_reported_risk',
      confidence: 'high',
      data_coverage: 'good',
      hazard_count: 2,
      cleared_count: 0,
      last_report_time: '2026-12-04T11:50:00Z',
      comparison_note: null,
      reasons: ['2 reported flood points within 75 m (1 waist-deep, 1 knee-deep).'],
    },
  ];

  it('renders route alternatives with careful risk wording and experimental badge', () => {
    const onSelect = vi.fn();
    render(
      <RouteComparison
        alternatives={alternatives}
        selectedId="alt-1"
        onSelect={onSelect}
        modeInfo={{ mode: 'rickshaw', label: 'Rickshaw', experimental: true }}
      />,
    );

    expect(screen.getByText(/Route 1: Bypass Road/i)).toBeInTheDocument();
    expect(screen.getByText('No recent reports')).toBeInTheDocument();
    expect(screen.getByText('High reported risk')).toBeInTheDocument();
    expect(screen.getAllByText(/Experimental \(Rickshaw\)/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/longer in distance/i)).toBeInTheDocument();
    expect(screen.queryByText(/safe route/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByText(/Route 2: Low Road/i));
    expect(onSelect).toHaveBeenCalledWith('alt-2');
  });
});
