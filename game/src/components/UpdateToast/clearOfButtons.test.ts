import { describe, expect, it } from 'vitest';
import { liftClearOf } from './clearOfButtons';

const pill = { x: 12, y: 680, width: 255, height: 46 };

describe('liftClearOf (Update ready pill)', () => {
  it('stays put when no button is under it', () => {
    expect(liftClearOf(pill, [{ x: 300, y: 680, width: 60, height: 40 }], 200)).toBe(0);
  });

  it('climbs above New Game on a phone bot match', () => {
    const newGame = { x: 18, y: 655, width: 355, height: 32 };
    const lift = liftClearOf(pill, [newGame], 200)!;
    expect(pill.y - lift + pill.height).toBeLessThanOrEqual(newGame.y);
  });

  it('keeps climbing past a stack of buttons', () => {
    const buttons = [
      { x: 18, y: 655, width: 355, height: 32 },
      { x: 18, y: 600, width: 355, height: 44 },
    ];
    const lift = liftClearOf(pill, buttons, 200)!;
    expect(pill.y - lift + pill.height).toBeLessThanOrEqual(600);
  });

  it('gives up rather than climbing into the middle of the page', () => {
    expect(liftClearOf(pill, [{ x: 0, y: 120, width: 400, height: 600 }], 120)).toBeNull();
    // A grid of cards under the corner (the draft screen) is no bar to step over.
    const grid = Array.from({ length: 8 }, (_, i) => ({ x: 10, y: 100 * i, width: 370, height: 90 }));
    expect(liftClearOf(pill, grid, 120)).toBeNull();
  });
});
