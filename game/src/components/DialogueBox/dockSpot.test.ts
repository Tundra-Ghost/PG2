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
  // A bot match at 360x740: the bot's banner 59 to 111, the board from 124.
  const phone = { viewportHeight: 740, slotTop: 59, slotBottom: 111, slotLeft: 6, slotRight: 354, boardTop: 124 };

  it("sits on the opponent's banner and grows upward, clear of the board and your own banner", () => {
    expect(bannerSpot(phone)).toEqual({ bottom: 740 - 111, left: 6, width: 348, maxHeight: 107 });
  });

  it('never reaches below the top of the board', () => {
    expect(bannerSpot({ ...phone, slotBottom: 130 })!.bottom).toBe(740 - 120);
  });

  it('gives up when the banner is scrolled away or there is no room', () => {
    expect(bannerSpot({ ...phone, slotTop: -80, slotBottom: -20 })).toBeNull();
    expect(bannerSpot({ ...phone, slotBottom: 40, boardTop: 44 })).toBeNull();
  });
});
