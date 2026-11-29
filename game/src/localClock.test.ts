import { describe, expect, it } from 'vitest';
import { advanceClock, chessEngine, clockRemaining, createClock, type GameState } from '@pigeon-chess/game-core';
import { applyAction } from './savedBotReplay';
import { pauseClock, resumeLocalClock } from './localClock';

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
});
