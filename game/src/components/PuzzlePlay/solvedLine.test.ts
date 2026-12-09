import { describe, expect, it } from 'vitest';
import { STARTER_PUZZLES } from '../../puzzles/starterPuzzles';
import { solvedLine } from './PuzzlePlay';

describe('the solved panel line', () => {
  it('says how many moves it took, or the rounds survived', () => {
    const mateInOne = STARTER_PUZZLES.find(puzzle => puzzle.id === 'starter-back-rank')!;
    expect(solvedLine(mateInOne, 1)).toBe('Solved in 1 move of 1.');
    expect(solvedLine({ ...mateInOne, goal: { type: 'checkmate', moves: 3 } }, 2)).toBe('Solved in 2 moves of 3.');
    expect(solvedLine({ ...mateInOne, goal: { type: 'survive', rounds: 4 } }, 4)).toBe('Survived 4 rounds.');
  });
});
