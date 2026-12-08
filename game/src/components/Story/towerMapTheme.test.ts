import { describe, expect, it } from 'vitest';
import { flockDrift, hourTag, mapThemeFor, romanHour, sanctumFloor, visitedNodes, wobblyPath } from './towerMapTheme';

describe('sanctumFloor on the longer map', () => {
  it('keeps the named floors, with the Choir Loft as the added Landing', () => {
    expect(sanctumFloor(18, true).name).toBe('The Sanctum');
    expect(sanctumFloor(15, true).name).toBe('Old Friends');
    expect(sanctumFloor(10, true).name).toBe('The Choir Loft');
    expect(sanctumFloor(9, true).name).toBe('Stairwell');
    expect(sanctumFloor(15).name).toBe('The Sanctum');
  });
});

describe('tower map theme', () => {
  it('draws Tower 1 in crayon, Tower 2 as clockwork, Tower 3 as a garden, Tower 4 as the Mirror Palace and Tower 5 as a murmuration', () => {
    expect(mapThemeFor(1)).toBe('crayon');
    expect(mapThemeFor(2)).toBe('clockwork');
    expect(mapThemeFor(3)).toBe('garden');
    expect(mapThemeFor(4)).toBe('mirror');
    expect(mapThemeFor(5)).toBe('murmuration');
  });

  it('names each Clocktower floor by its hour', () => {
    expect(romanHour(1)).toBe('I');
    expect(romanHour(4)).toBe('IV');
    expect(romanHour(11)).toBe('XI');
    expect(romanHour(12)).toBe('XII');
    expect(romanHour(13)).toBe('I');
    // The longer map: added floors are quarter hours after VII, the boss is still XII.
    expect([7, 8, 9, 10, 11, 15].map(f => romanHour(f, true))).toEqual(['VII', 'VII\u00bc', 'VII\u00bd', 'VII\u00be', 'VIII', 'XII']);
    // The map tag writes the quarters as minutes on a second line (#848).
    expect([7, 8, 9, 10, 11, 15].map(f => hourTag(f, true))).toEqual([
      { hour: 'VII' }, { hour: 'VII', minutes: ':15' }, { hour: 'VII', minutes: ':30' }, { hour: 'VII', minutes: ':45' }, { hour: 'VIII' }, { hour: 'XII' },
    ]);
    expect(hourTag(4)).toEqual({ hour: 'IV' });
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

describe('the Tower 5 murmuration', () => {
  it("names every floor in the brass directory, with the spec's fixed floors", () => {
    expect(sanctumFloor(4).name).toBe('The Bread Stall');
    expect(sanctumFloor(7).name).toBe('The Nave');
    expect(sanctumFloor(8)).toEqual({ name: 'The Bell Chamber', note: 'Visitors with hands, please do not ring.' });
    expect(sanctumFloor(11).name).toBe('The Bread Stall');
    expect(sanctumFloor(14).name).toBe('The Gallery Steps');
    expect(sanctumFloor(15).name).toBe('The Sanctum');
    for (let floor = 1; floor <= 15; floor++) {
      const { name, note } = sanctumFloor(floor);
      expect(name.length).toBeGreaterThan(0);
      expect(`${name} ${note ?? ''}`).not.toMatch(/[–—]/);
    }
  });

  it('keeps passed floors, the current floor and the next floor still', () => {
    expect(flockDrift('f3n0', 3, 5)).toBeNull();
    expect(flockDrift('f5n1', 5, 5)).toBeNull();
    expect(flockDrift('f6n0', 6, 5)).toBeNull();
    expect(flockDrift('f1n0', 1, 0)).toBeNull();
  });

  it('lets higher floors drift slowly, a little, and the same way every time', () => {
    for (let floor = 2; floor <= 15; floor++) {
      for (const n of [0, 1, 2]) {
        const drift = flockDrift(`f${floor}n${n}`, floor, 0)!;
        expect(drift).not.toBeNull();
        expect(drift.dur).toBeGreaterThanOrEqual(8);
        expect(drift.dur).toBeLessThanOrEqual(14);
        expect(Math.abs(drift.dx)).toBeLessThanOrEqual(6);
        expect(Math.abs(drift.dy)).toBeLessThanOrEqual(6);
        expect(Math.abs(drift.rot)).toBeLessThanOrEqual(4);
        expect(drift.delay).toBeLessThanOrEqual(0);
        expect(flockDrift(`f${floor}n${n}`, floor, 0)).toEqual(drift);
      }
    }
    // Not all in step.
    const delays = new Set([2, 3, 4, 5, 6].map(f => flockDrift(`f${f}n0`, f, 0)!.delay));
    expect(delays.size).toBeGreaterThan(1);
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
