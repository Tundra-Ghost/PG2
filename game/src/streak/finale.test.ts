import { describe, expect, it } from 'vitest';
import { chessEngine, resign, STREAK_GOAL, withStreak } from '@pigeon-chess/game-core';
import { latestFeedLine } from '../matchFeed';
import { beatAt, endedByPayoff, fadeMs, finishAt } from './finale';
import { PAYOFF_NAME, RESULT_TAP_GUARD_MS, SKIP_AFTER_MS } from './streakText';

describe('streak ending', () => {
  it('takes its cue from a completed move, never a ready icon or a regular resignation', () => {
    const original = withStreak(chessEngine.getInitialState(), 'on');
    const ready = {
      ...original,
      streak: { ...original.streak!, ready: ['white'], count: { white: STREAK_GOAL } },
    };
    expect(endedByPayoff(ready)).toBe(false);
    expect(endedByPayoff(resign(ready, 'black'))).toBe(false);
    const after = chessEngine.applyMove(ready, { from: 'e1', to: 'e1', playerColor: 'white', nuke: true });
    expect(endedByPayoff(after)).toBe(true);
    expect(endedByPayoff({ ...after, streak: undefined })).toBe(false);
    expect(latestFeedLine(after, 'You', 'Other')).toContain(PAYOFF_NAME);
  });
  it('stays on the wall clock even after missed frames', () => {
    expect([-1, 0, 979, 1000, 2048, 3410, 4999, 5000].map((t) => beatAt(t).count)).toEqual([
      5, 5, 5, 4, 3, 2, 1, 0,
    ]);
    expect(beatAt(SKIP_AFTER_MS - 1).canSkip).toBe(false);
    expect(beatAt(SKIP_AFTER_MS).canSkip).toBe(true);
    expect(beatAt(finishAt)).toEqual({ count: 0, phase: 'bloom', canSkip: false });
    const shield = finishAt + fadeMs;
    expect(beatAt(shield).phase).toBe('guard');
    expect(beatAt(shield + RESULT_TAP_GUARD_MS - 1).phase).toBe('guard');
    expect(beatAt(shield + RESULT_TAP_GUARD_MS).phase).toBe('end');
  });
});
