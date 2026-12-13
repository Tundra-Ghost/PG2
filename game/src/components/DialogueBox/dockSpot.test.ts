import { describe, expect, it } from 'vitest';
import { bannerSpot, dockTop } from './dockSpot';

// The Flock fight on a 392x800 phone (#474): the board ends at 621, the box is 135 tall.
const flock = { viewportHeight: 800, remPx: 16, boxHeight: 135, boardTop: 282, boardBottom: 621, headerBottom: 52 };

describe('dockTop', () => {
  it('docks under the header when the bottom spot covers the board', () => {
    expect(dockTop(flock)).toBe(56);
  });

  it('keeps the bottom spot when it clears the board (Towers 2 to 4)', () => {
    expect(dockTop({ ...flock, boardTop: 200, boardBottom: 560 })).toBeNull();
  });

  it('keeps the bottom spot when the top spot would cover the board too', () => {
    expect(dockTop({ ...flock, boardTop: 150 })).toBeNull();
  });

  it('never docks over the header', () => {
    expect(dockTop({ ...flock, headerBottom: 120 })).toBe(124);
    expect(dockTop({ ...flock, headerBottom: 160 })).toBeNull();
  });

  it('stays on screen when the header has scrolled away', () => {
    expect(dockTop({ ...flock, headerBottom: -40, boardTop: 200, boardBottom: 600 })).toBe(4);
  });
});

describe('bannerSpot (#1019)', () => {
  // A bot match at 360x740: header to 53, the bot's banner 59 to 111, the board from 124.
  const phone = { slotTop: 59, slotLeft: 6, slotRight: 354, boardTop: 124, headerBottom: 53 };

  it("sits on the opponent's banner and grows down to the board, never onto it", () => {
    expect(bannerSpot(phone)).toEqual({ top: 59, left: 6, width: 348, maxHeight: 61 });
  });

  it('never covers the top bar (Menu and Settings)', () => {
    expect(bannerSpot({ ...phone, slotTop: 40 })!.top).toBe(57);
  });

  it('stays on screen when the header has scrolled away, and gives up without room for a line', () => {
    expect(bannerSpot({ ...phone, slotTop: -20, headerBottom: -60, boardTop: 70 })!.top).toBe(4);
    expect(bannerSpot({ ...phone, boardTop: 90 })).toBeNull();
  });
});
