import { describe, expect, it } from 'vitest';
import { mapThemeFor, visitedNodes, wobblyPath } from './towerMapTheme';

describe('tower map theme', () => {
  it('draws Tower 1 in crayon and keeps the others plain', () => {
    expect(mapThemeFor(1)).toBe('crayon');
    for (const tower of [2, 3, 4, 5] as const) expect(mapThemeFor(tower)).toBe('classic');
  });

  it('lists the visited nodes in order', () => {
    expect(
      visitedNodes([
        { t: 'go', nodeId: 'f1n0' },
        { t: 'pick', id: 'x' } as never,
        { t: 'go', nodeId: 'f2n1' },
      ]),
    ).toEqual(['f1n0', 'f2n1']);
  });

  it('draws the same wobbly line every time and stops short of the circles', () => {
    const a = { x: 0, y: 100 };
    const b = { x: 0, y: 0 };
    const one = wobblyPath(a, b, 'f1n0>f2n0', 10);
    expect(one).toBe(wobblyPath(a, b, 'f1n0>f2n0', 10));
    expect(one.startsWith('M0 90 ')).toBe(true);
    expect(one.endsWith(' 0 10')).toBe(true);
  });
});
