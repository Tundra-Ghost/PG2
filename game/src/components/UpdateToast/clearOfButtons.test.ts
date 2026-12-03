import { describe, expect, it } from 'vitest';
import { liftClearOf } from './clearOfButtons';

const pill = { x: 12, y: 680, width: 255, height: 46 };

describe('liftClearOf (Update ready pill)', () => {
  it('stays put when no button is under it', () => {
    expect(liftClearOf(pill, [{ x: 300, y: 680, width: 60, height: 40 }], 100)).toBe(0);
  });

  it('climbs above New Game on a phone bot match', () => {
    const newGame = { x: 18, y: 655, width: 355, height: 32 };
    const lift = liftClearOf(pill, [newGame], 100)!;
    expect(pill.y - lift + pill.height).toBeLessThanOrEqual(newGame.y);
  });

  it('keeps climbing past a stack of buttons', () => {
    const buttons = [
      { x: 18, y: 655, width: 355, height: 32 },
      { x: 18, y: 600, width: 355, height: 44 },
    ];
    const lift = liftClearOf(pill, buttons, 100)!;
    expect(pill.y - lift + pill.height).toBeLessThanOrEqual(600);
  });

  it('gives up rather than climbing past the limit', () => {
    expect(liftClearOf(pill, [{ x: 0, y: 120, width: 400, height: 600 }], 100)).toBeNull();
  });
});
