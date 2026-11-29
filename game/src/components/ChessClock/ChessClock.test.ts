import { describe, expect, it } from 'vitest';
import type { ClockView } from '@pigeon-chess/game-core';
import { liveRemaining } from './ChessClock';

const view: ClockView = { control: 'blitz', remaining: { white: 60_000, black: 30_000 }, running: 'white', serverNow: 0 };

describe('liveRemaining', () => {
  it('counts down only the running side, from when the view arrived', () => {
    expect(liveRemaining(view, 'white', 1_000, 3_500)).toBe(57_500);
    expect(liveRemaining(view, 'black', 1_000, 3_500)).toBe(30_000);
    expect(liveRemaining(view, 'white', 0, 90_000)).toBe(0);
    // A tick from before the view arrived.
    expect(liveRemaining(view, 'white', 5_000, 4_900)).toBe(60_000);
  });
});
