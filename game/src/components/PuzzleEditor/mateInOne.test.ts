import { describe, expect, it } from 'vitest';
import { createEmptyPuzzle, validatePuzzle, type Puzzle } from '@pigeon-chess/game-core';
import { STARTER_PUZZLES } from '../../puzzles/starterPuzzles';
import { mateInOne } from '../../puzzles/mateInOne';

describe('Editor mate-in-one check', () => {
  it('recognises two kings as an unfinished but still valid draft', () => {
    const empty = createEmptyPuzzle('draft');
    expect(validatePuzzle(empty)).toEqual([]);
    expect(mateInOne(empty)).toBe(false);
  });
  it('finds real mates on full and cropped boards', () => {
    expect(mateInOne(STARTER_PUZZLES[0])).toBe(true);
    expect(mateInOne(STARTER_PUZZLES[3])).toBe(true);
  });
  it('includes promotions and works for Black', () => {
    const black: Puzzle = {
      ...createEmptyPuzzle('promotion'),
      toMove: 'black',
      pieces: [
        { square: 'g1', type: 'king', color: 'white' },
        { square: 'f2', type: 'pawn', color: 'white' },
        { square: 'g2', type: 'pawn', color: 'white' },
        { square: 'h2', type: 'pawn', color: 'white' },
        { square: 'a2', type: 'pawn', color: 'black' },
        { square: 'b8', type: 'king', color: 'black' },
      ],
    };
    expect(validatePuzzle(black)).toEqual([]);
    expect(mateInOne(black)).toBe(true);
  });
  it('leaves cards, other goals and multi-turn positions unverified', () => {
    const empty = createEmptyPuzzle('draft');
    expect(mateInOne({ ...empty, modifiers: STARTER_PUZZLES[2].modifiers })).toBeUndefined();
    expect(mateInOne({ ...empty, goal: { type: 'checkmate', moves: 2 } })).toBeUndefined();
    expect(mateInOne(STARTER_PUZZLES[1])).toBeUndefined();
  });
});
