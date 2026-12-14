import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startFakeBeat } from './fakeDotBeat';

const game = (id: string, plies: number) => ({ id, moveHistory: Array.from({ length: plies }) });

describe('the beat before a fake-dot pick passes the turn', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('passes once, after the beat', () => {
    const pass = vi.fn();
    const beat = startFakeBeat(game('g', 4), () => game('g', 4), () => true, pass, 420);
    vi.advanceTimersByTime(419);
    expect(pass).not.toHaveBeenCalled();
    expect(beat.active).toBe(true);
    vi.advanceTimersByTime(1);
    expect(pass).toHaveBeenCalledTimes(1);
    expect(beat.active).toBe(false);
    beat.flush();
    expect(pass).toHaveBeenCalledTimes(1);
  });

  it('passes at once when the board goes away mid-beat, so leaving does not make the pick free', () => {
    const pass = vi.fn();
    const beat = startFakeBeat(game('g', 4), () => game('g', 4), () => true, pass, 420);
    beat.flush();
    expect(pass).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(500);
    expect(pass).toHaveBeenCalledTimes(1);
  });

  it('does not pass after an Undo, in a new game, or when the rules no longer allow it', () => {
    const pass = vi.fn();
    startFakeBeat(game('g', 4), () => game('g', 2), () => true, pass, 420);
    startFakeBeat(game('g', 4), () => game('rematch', 4), () => true, pass, 420);
    startFakeBeat(game('g', 4), () => game('g', 4), () => false, pass, 420);
    vi.advanceTimersByTime(420);
    expect(pass).not.toHaveBeenCalled();
  });
});
