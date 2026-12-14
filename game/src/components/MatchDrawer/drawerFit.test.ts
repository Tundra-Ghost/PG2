import { describe, expect, it } from 'vitest';
import { boardSqueeze, DRAWER_MIN_PX, drawerFit, MAX_BOARD_SQUEEZE_PX, refitsOnResize } from './MatchDrawer';

describe('the phone match drawer never covers the board (#177)', () => {
  it('takes the room under the board, less the bar', () => {
    // 360x740: board ends at 464, the bar is 57 tall.
    expect(drawerFit({ viewport: 740, boardBottom: 464, bar: 57, max: 740 * 0.46 })).toEqual({ height: 219, scroll: 0 });
  });

  it('never grows past its cap', () => {
    expect(drawerFit({ viewport: 1000, boardBottom: 300, bar: 57, max: 460 })).toEqual({ height: 460, scroll: 0 });
  });

  it('on a short phone, takes the minimum and scrolls the page up by the rest', () => {
    // 360x640: only 119 px under the board.
    expect(drawerFit({ viewport: 640, boardBottom: 464, bar: 57, max: 640 * 0.46 })).toEqual({ height: DRAWER_MIN_PX, scroll: DRAWER_MIN_PX - 119 });
  });
});

describe('a phone match keeps New Game above the bottom bar (#1122)', () => {
  it('shrinks the board by however much the page overflows', () => {
    expect(boardSqueeze(0, 14)).toBe(14);
    // A legend line appears: the overflow adds to what is squeezed already.
    expect(boardSqueeze(14, 38)).toBe(52);
  });

  it('gives the room back when the extra goes, never below nothing, never past the cap', () => {
    expect(boardSqueeze(52, -38)).toBe(14);
    expect(boardSqueeze(14, -200)).toBe(0);
    expect(boardSqueeze(200, 500)).toBe(MAX_BOARD_SQUEEZE_PX);
  });
});

describe('the phone board never changes size mid-game for the address bar (#1122)', () => {
  it('fits again only for a new width, such as turning the phone', () => {
    expect(refitsOnResize(360, 360)).toBe(false);
    expect(refitsOnResize(360, 360.4)).toBe(false);
    expect(refitsOnResize(360, 740)).toBe(true);
  });
});

