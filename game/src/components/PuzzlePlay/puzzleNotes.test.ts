import { describe, expect, it } from 'vitest';
import {
  buildPuzzleState,
  chessEngine,
  getPuzzleProgress,
  type GameState,
  type Square,
} from '@pigeon-chess/game-core';
import { STARTER_PUZZLES } from '../../puzzles/starterPuzzles';
import { checkAdvice, failureReason, liveGoal, recentLava, starterHint } from './puzzleNotes';

function move(state: GameState, from: Square, to: Square) {
  expect(chessEngine.getLegalMoves(state, from)).toContain(to);
  return chessEngine.applyMove(state, { from, to, playerColor: state.turn });
}
const hot = STARTER_PUZZLES.find((p) => p.id === 'starter-hot-floor')!;
const fork = STARTER_PUZZLES.find((p) => p.id === 'starter-royal-fork')!;

describe('Puzzle advice', () => {
  it('follows the original target after the queen takes the rook on e8', () => {
    const start = buildPuzzleState(fork);
    expect(liveGoal(fork, start, start)).toContain('queen on c8');
    const reply = move(move(start, 'e1', 'e8'), 'c8', 'e8');
    expect(liveGoal(fork, start, reply)).toContain('queen on e8');
    expect(liveGoal(fork, start, reply)).not.toContain('c8');
    expect(starterHint(fork.id, start, reply)).toContain('slipped away');
  });

  it('keeps the lava casualty through the mate and explains the final move', () => {
    const start = buildPuzzleState(hot);
    const burned = move(start, 'a2', 'a1');
    const mated = move(burned, 'h8', 'h1');
    expect(recentLava(start)).toBeUndefined();
    expect(recentLava(burned)).toContain('rook on a1 burns');
    expect(recentLava(mated)).toBe(recentLava(burned));
    expect(getPuzzleProgress(hot, start, mated).status).toBe('failed');
    expect(failureReason(mated, '')).toContain('Checkmate after the rook moved to h1');
  });

  it('points to the actual escape in check, clearing the advice after escape', () => {
    const start = buildPuzzleState(hot);
    const inCheck = move(move(start, 'e1', 'd1'), 'h8', 'h1');
    expect(checkAdvice(hot, start)).toBeUndefined();
    expect(checkAdvice(hot, inCheck)).toContain('king from d1 to c2');
    expect(checkAdvice(hot, move(inCheck, 'd1', 'c2'))).toBeUndefined();
  });

  it('only offers authored hints for the four original positions', () => {
    for (const puzzle of STARTER_PUZZLES) {
      const start = buildPuzzleState(puzzle);
      expect(starterHint(puzzle.id, start, start)).toBeTruthy();
      expect(starterHint(null, start, start)).toBeUndefined();
    }
  });
});
