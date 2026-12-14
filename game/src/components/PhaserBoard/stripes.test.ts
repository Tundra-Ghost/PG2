import { describe, expect, it } from 'vitest';
import { stripeSegments } from './stripes';

describe('stripeSegments', () => {
  for (const slope of [1, -1] as const) {
    it(`keeps every "${slope === 1 ? '/' : '\\'}" segment inside the padded square`, () => {
      const segments = stripeSegments(80, 11, slope, 2.5);
      expect(segments.length).toBeGreaterThan(5);
      for (const [x0, y0, x1, y1] of segments) {
        for (const n of [x0, y0, x1, y1]) {
          expect(n).toBeGreaterThanOrEqual(2.5 - 1e-9);
          expect(n).toBeLessThanOrEqual(77.5 + 1e-9);
        }
        // Still a diagonal of the asked slope.
        expect((y1 - y0) / (x1 - x0)).toBeCloseTo(slope === 1 ? -1 : 1);
      }
    });
  }

  it('padding only shortens stripes: each stays on its unpadded line', () => {
    for (const slope of [1, -1] as const) {
      const line = ([x0, y0]: number[]) => y0 + slope * x0;
      const plain = stripeSegments(80, 11, slope).map(line);
      for (const seg of stripeSegments(80, 11, slope, 2.5)) {
        expect(plain.some(c => Math.abs(c - line(seg)) < 1e-9)).toBe(true);
      }
    }
  });

  it('with no pad, reaches the square edge as before', () => {
    const segments = stripeSegments(80, 10, 1);
    const ends = segments.flat();
    expect(Math.min(...ends)).toBe(0);
    expect(Math.max(...ends)).toBe(80);
  });
});
