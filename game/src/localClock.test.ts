import { describe, expect, it } from 'vitest';
import { advanceClock, chessEngine, clockRemaining, createClock, type GameState } from '@pigeon-chess/game-core';
import { applyAction } from './savedBotReplay';
import { clockSnapshot, pauseClock, restoredClock, resumeLocalClock } from './localClock';

const start = chessEngine.beginTurn(chessEngine.getInitialState());

describe('local chess clock (#255)', () => {
  it('stops counting while paused and resumes for the side to move', () => {
    const afterE4 = applyAction(start, { t: 'move', move: { from: 'e2', to: 'e4', playerColor: 'white' } }) as GameState;
    let clock = advanceClock(createClock('blitz')!, start, afterE4, 0);
    clock = pauseClock(clock, 10_000);
    expect(clock.running).toBeNull();
    expect(clockRemaining(clock, 'black', 50_000)).toBe(170_000);
    clock = resumeLocalClock(clock, afterE4, 50_000);
    expect(clock.running).toBe('black');
    expect(clockRemaining(clock, 'black', 55_000)).toBe(165_000);
  });

  it('a flag action ends the game and replays the same way', () => {
    const flagged = applyAction(start, { t: 'flag', color: 'white' });
    expect(flagged?.status).toBe('timeout');
    expect(flagged?.timedOut).toBe('white');
    expect(applyAction(flagged!, { t: 'flag', color: 'black' })).toBeNull();
  });

  it('saves the time left and picks it up after a reload (#312)', () => {
    const afterE4 = applyAction(start, { t: 'move', move: { from: 'e2', to: 'e4', playerColor: 'white' } }) as GameState;
    // Black's time has run 9 s since the view was taken at t=1000.
    const view = { control: 'blitz' as const, remaining: { white: 171_000, black: 180_000 }, running: 'black' as const, serverNow: 1_000 };
    const saved = clockSnapshot({ id: 'g', view, at: 1_000 }, 10_000)!;
    expect(saved).toEqual({ control: 'blitz', remaining: { white: 171_000, black: 171_000 } });
    // Back after a reload: stopped until play resumes, then Black's time runs on from where it was.
    const clock = restoredClock(saved, afterE4);
    expect(clock.running).toBeNull();
    const resumed = resumeLocalClock(clock, afterE4, 500_000);
    expect(resumed.running).toBe('black');
    expect(clockRemaining(resumed, 'black', 505_000)).toBe(166_000);
    expect(clockRemaining(resumed, 'white', 505_000)).toBe(171_000);
  });

  it('saves nothing for an untimed game', () => {
    expect(clockSnapshot({ id: 'g', view: null, at: 0 }, 5)).toBeNull();
  });
});
