import { describe, expect, it } from 'vitest';
import { buildMarkerSvg } from './markerSvg.js';

const shapeOf = (svg) => svg.match(/data-shape="(\w+)"/)[1];

describe('buildMarkerSvg', () => {
  it('uses a different shape and letter for each depth', () => {
    const out = ['ankle', 'knee', 'waist', 'unknown'].map((depth) => buildMarkerSvg({ depth }));
    expect(out.map(shapeOf)).toEqual(['circle', 'square', 'diamond', 'triangle']);
    expect(out[0]).toContain('>A</text>');
    expect(out[1]).toContain('>K</text>');
    expect(out[2]).toContain('>W</text>');
    expect(out[3]).toContain('>?</text>');
  });

  it('draws demo markers with a dashed outline and real markers with a solid one', () => {
    expect(buildMarkerSvg({ depth: 'knee', demo: true })).toContain('stroke-dasharray');
    expect(buildMarkerSvg({ depth: 'knee', demo: false })).not.toContain('stroke-dasharray');
    expect(buildMarkerSvg({ depth: 'knee', demo: true })).toContain('data-demo="true"');
  });

  it('adds a ring when selected and fades expired/cleared markers', () => {
    expect(buildMarkerSvg({ depth: 'knee', selected: true })).toContain('r="16.5"');
    expect(buildMarkerSvg({ depth: 'knee' })).not.toContain('r="16.5"');
    expect(buildMarkerSvg({ depth: 'knee', dim: true })).toContain('opacity:0.45');
    expect(buildMarkerSvg({ depth: 'knee' })).toContain('opacity:1');
  });

  it('falls back to the "unknown" marker for unexpected values and never injects them', () => {
    const svg = buildMarkerSvg({ depth: '"><script>alert(1)</script>' });
    expect(shapeOf(svg)).toBe('triangle');
    expect(svg).not.toContain('<script');
  });

  it('is hidden from assistive technology (the marker element carries the text label)', () => {
    expect(buildMarkerSvg({})).toContain('aria-hidden="true"');
  });
});
