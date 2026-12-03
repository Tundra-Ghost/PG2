import { describe, expect, it } from 'vitest';
import { mapThemeFor, romanHour, visitedNodes, wobblyPath } from './towerMapTheme';

describe('tower map theme', () => {
  it('draws Tower 1 in crayon, Tower 2 as clockwork, Tower 3 as a garden, Tower 4 as the Mirror Palace and keeps Tower 5 plain', () => {
    expect(mapThemeFor(1)).toBe('crayon');
    expect(mapThemeFor(2)).toBe('clockwork');
    expect(mapThemeFor(3)).toBe('garden');
    expect(mapThemeFor(4)).toBe('mirror');
    expect(mapThemeFor(5)).toBe('classic');
  });

  it('names each Clocktower floor by its hour', () => {
    expect(romanHour(1)).toBe('I');
    expect(romanHour(4)).toBe('IV');
    expect(romanHour(11)).toBe('XI');
    expect(romanHour(12)).toBe('XII');
    expect(romanHour(13)).toBe('I');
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

describe('Masked nodes', () => {
  it('stay hidden until Viktor arrives, has been there, or the map may show them', async () => {
    const { isMaskHidden } = await import('./TowerMap');
    const node = { id: 'f5n1', masked: true };
    expect(isMaskHidden(node, 'f4n0', [], false)).toBe(true);
    expect(isMaskHidden(node, 'f5n1', [], false)).toBe(false);
    expect(isMaskHidden(node, 'f6n0', ['f5n1'], false)).toBe(false);
    expect(isMaskHidden(node, 'f4n0', [], true)).toBe(false);
    expect(isMaskHidden({ id: 'f5n0' }, 'f4n0', [], false)).toBe(false);
  });
});
