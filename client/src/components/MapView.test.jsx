import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import MapView from './MapView.jsx';

vi.mock('./map/MapLibreCanvas.jsx', () => ({
  default: function FakeMapLibreCanvas({ ariaLabel }) {
    return <div role="region" aria-label={ariaLabel} data-testid="maplibre-canvas" />;
  },
}));

describe('MapView with MapLibre 3D engine', () => {
  it('renders the shared MapLibre canvas, layer control, and telemetry', () => {
    render(<MapView reports={[]} onSelect={() => {}} onBoundsChange={() => {}} flyTarget={null} />);

    expect(screen.getByTestId('maplibre-canvas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Layers/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Locate/i })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /Map base layer/i })).not.toBeInTheDocument();
  });
});
