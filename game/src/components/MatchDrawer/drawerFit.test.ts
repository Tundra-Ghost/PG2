import { describe, expect, it } from 'vitest';
import { DRAWER_MIN_PX, drawerFit } from './MatchDrawer';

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
