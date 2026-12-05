import { describe, expect, it } from 'vitest';
import { bySeverityThenAge, severityOf } from './severity.js';
import { describeArea, distanceKm } from './areas.js';

const r = (over) => ({ depth_category: 'knee', status: 'active', age_minutes: 10, ...over });

describe('severityOf', () => {
  it('maps active depths to yellow, orange and red, and unknown to grey', () => {
    expect(severityOf(r({ depth_category: 'ankle' }))).toBe('yellow');
    expect(severityOf(r({ depth_category: 'knee' }))).toBe('orange');
    expect(severityOf(r({ depth_category: 'waist' }))).toBe('red');
    expect(severityOf(r({ depth_category: 'unknown' }))).toBe('grey');
  });

  it('shows cleared reports as green and expired reports as grey, whatever the depth', () => {
    expect(severityOf(r({ depth_category: 'waist', status: 'cleared' }))).toBe('green');
    expect(severityOf(r({ depth_category: 'waist', status: 'expired' }))).toBe('grey');
  });

  it('sorts the worst first, then the newest first', () => {
    const rows = [
      r({ id: 'a', depth_category: 'ankle', age_minutes: 1 }),
      r({ id: 'b', depth_category: 'waist', age_minutes: 90 }),
      r({ id: 'c', depth_category: 'waist', age_minutes: 5 }),
    ];
    expect(rows.sort(bySeverityThenAge).map((x) => x.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('areas', () => {
  it('measures distance in kilometres', () => {
    expect(distanceKm(22.33, 91.8, 22.33, 91.8)).toBe(0);
    expect(distanceKm(22.0, 91.0, 23.0, 91.0)).toBeCloseTo(111.2, 0);
  });

  it('describes a spot by the nearest pilot area', () => {
    expect(describeArea(22.3569, 91.8123)).toMatch(/^(Near|\d+\.\d km from) /);
    expect(describeArea(23.8, 90.4)).toMatch(/km from /); // Dhaka is far from every pilot area
  });
});
