import { describe, expect, it } from 'vitest';
import { cellAt, passedThreshold, toScene } from './drag';

const rect = { left: 100, top: 50, width: 400, height: 400 };

describe('drag geometry', () => {
  it('finds the cell under a point', () => {
    expect(cellAt(rect, 101, 51)).toBe(0);
    expect(cellAt(rect, 499, 449)).toBe(63);
    expect(cellAt(rect, 100 + 50 * 3 + 10, 50 + 50 * 2 + 10)).toBe(2 * 8 + 3);
  });

  it('is null off the board', () => {
    expect(cellAt(rect, 99, 60)).toBeNull();
    expect(cellAt(rect, 200, 451)).toBeNull();
    expect(cellAt({ ...rect, width: 0 }, 200, 200)).toBeNull();
  });

  it('maps to scene units and clamps', () => {
    expect(toScene(rect, 300, 250, 640)).toEqual({ x: 320, y: 320 });
    expect(toScene(rect, 0, 1000, 640)).toEqual({ x: 0, y: 640 });
  });

  it('finds cells on a 12x8 board', () => {
    const wide = { left: 0, top: 0, width: 600, height: 400 };
    expect(cellAt(wide, 1, 1, 12, 8)).toBe(0);
    expect(cellAt(wide, 599, 1, 12, 8)).toBe(11);
    expect(cellAt(wide, 599, 399, 12, 8)).toBe(95);
    expect(cellAt(wide, 601, 10, 12, 8)).toBeNull();
    expect(toScene(wide, 300, 200, 960, 640)).toEqual({ x: 480, y: 320 });
  });

  it('needs a longer travel on touch than with a mouse', () => {
    expect(passedThreshold(4, 3, 'mouse')).toBe(true);
    expect(passedThreshold(4, 3, 'touch')).toBe(false);
    expect(passedThreshold(8, 6, 'touch')).toBe(true);
  });
});
