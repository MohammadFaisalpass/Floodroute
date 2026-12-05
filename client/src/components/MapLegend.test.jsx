import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import MapLegend from './MapLegend.jsx';

afterEach(cleanup);

describe('MapLegend', () => {
  it('explains all four depths in words, with shape and letter, not just colour', () => {
    render(<MapLegend />);
    expect(screen.getByRole('heading', { name: 'Map legend' })).toBeInTheDocument();
    expect(screen.getByText('Ankle deep')).toBeInTheDocument();
    expect(screen.getByText('Knee deep')).toBeInTheDocument();
    expect(screen.getByText('Waist deep')).toBeInTheDocument();
    expect(screen.getByText('Depth not sure')).toBeInTheDocument();
    expect(screen.getByText(/circle marker with “A”/)).toBeInTheDocument();
    expect(screen.getByText(/square marker with “K”/)).toBeInTheDocument();
    expect(screen.getByText(/diamond marker with “W”/)).toBeInTheDocument();
    expect(screen.getByText(/triangle marker with “\?”/)).toBeInTheDocument();
  });

  it('explains demo, faded and selected marker styles', () => {
    render(<MapLegend />);
    expect(screen.getByText(/DEMO data/)).toBeInTheDocument();
    expect(screen.getByText(/Faded marker/)).toBeInTheDocument();
    expect(screen.getByText(/Blue ring/)).toBeInTheDocument();
  });

  it('warns that reports are unverified', () => {
    render(<MapLegend />);
    expect(screen.getByText(/not verified and may be wrong or out of date/)).toBeInTheDocument();
  });
});
