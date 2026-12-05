import { describe, expect, it } from 'vitest';
import { DEPTH_META, DEPTH_ORDER, formatAge, reportLabel } from './depth.js';

describe('formatAge', () => {
  it.each([
    [0, 'just now'],
    [1, '1 min ago'],
    [59, '59 min ago'],
    [60, '1 h ago'],
    [75, '1 h 15 min ago'],
    [180, '3 h ago'],
  ])('%i minutes -> %s', (minutes, text) => expect(formatAge(minutes)).toBe(text));

  it('copes with bad input', () => {
    expect(formatAge(-5)).toBe('just now');
    expect(formatAge(undefined)).toBe('just now');
  });
});

describe('depth metadata', () => {
  it('gives every depth its own shape, letter and colour (colour is never the only cue)', () => {
    expect(DEPTH_ORDER).toEqual(['ankle', 'knee', 'waist', 'unknown']);
    for (const key of ['shape', 'short', 'color', 'label']) {
      expect(new Set(DEPTH_ORDER.map((d) => DEPTH_META[d][key])).size).toBe(4);
    }
  });
});

describe('reportLabel', () => {
  const base = { depth_category: 'knee', status: 'active', is_demo: false, age_minutes: 12 };
  it('describes a live report', () => expect(reportLabel(base)).toBe('Knee deep, observed 12 min ago'));
  it('mentions demo data and non-active status', () => {
    expect(reportLabel({ ...base, is_demo: true, status: 'expired' })).toBe(
      'Knee deep, demo data, expired, observed 12 min ago',
    );
  });
});
