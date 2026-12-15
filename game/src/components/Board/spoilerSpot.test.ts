import { describe, expect, it } from 'vitest';
import { SIDE_MIN, spoilerShift, spoilerSpot } from './spoilerSpot';

describe('spoilerSpot', () => {
  it('goes under the board when it fits', () => {
    expect(spoilerSpot({ below: 120, left: 0, right: 0 }, 60)).toEqual({ place: 'below' });
  });

  it('goes beside the board on the wider side, no wider than the room', () => {
    expect(spoilerSpot({ below: 10, left: 400, right: 300 }, 60)).toEqual({ place: 'left', width: 220 });
    expect(spoilerSpot({ below: 10, left: 120, right: 210 }, 60)).toEqual({ place: 'right', width: 192 });
  });

  it('falls back to the board top only when nothing else fits', () => {
    expect(spoilerSpot({ below: 10, left: SIDE_MIN, right: 40 }, 60)).toEqual({ place: 'over' });
  });
});

describe('spoilerShift', () => {
  it('leaves a bar that fits where it is', () => {
    expect(spoilerShift(200, 300, 0, 400)).toBe(0);
  });

  it('moves a bar centred on a board pushed off the left back on screen', () => {
    // The 2v1 half view: the board's centre is at 110 on a 390 px screen.
    expect(spoilerShift(110, 320, 0, 390)).toBe(58);
  });

  it('moves it left when the board runs off the right', () => {
    expect(spoilerShift(300, 320, 0, 390)).toBe(-78);
  });
});
