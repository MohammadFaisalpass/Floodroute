import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import DepthGauge from './DepthGauge.jsx';

afterEach(cleanup);

describe('DepthGauge', () => {
  it('describes the whole scale to screen readers and names the highlighted depth', () => {
    render(<DepthGauge level="knee" />);
    const gauge = screen.getByRole('img');
    expect(gauge).toHaveAccessibleName(/ankle deep is up to about 15 cm/i);
    expect(gauge).toHaveAccessibleName(/knee deep is highlighted/i);
  });

  it('shows each depth with its letter and name, so colour is never the only cue', () => {
    const { container } = render(<DepthGauge level="waist" />);
    const text = container.textContent;
    for (const word of ['Ankle', 'Knee', 'Waist', 'A', 'K', 'W']) expect(text).toContain(word);
  });

  it('can be hidden from screen readers when the same facts are shown as text beside it', () => {
    const { container } = render(<DepthGauge decorative />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
