import { describe, expect, it } from 'vitest';
import { createEmptyPuzzle, validatePuzzle, type Puzzle } from '@pigeon-chess/game-core';
import { STARTER_PUZZLES } from './starterPuzzles';
import { draftReason, nextUnsolvedPuzzle } from './nextPuzzle';

const [a, b, c] = STARTER_PUZZLES;
const list = STARTER_PUZZLES.slice(0, 3);

describe('nextUnsolvedPuzzle', () => {
  it('takes the next unsolved one after the current puzzle', () => {
    expect(nextUnsolvedPuzzle(list, new Set([a.id]), a.id)?.id).toBe(b.id);
    expect(nextUnsolvedPuzzle(list, new Set([a.id, b.id]), a.id)?.id).toBe(c.id);
  });

  it('wraps round to the start of the list', () => {
    expect(nextUnsolvedPuzzle(list, new Set([c.id]), c.id)?.id).toBe(a.id);
  });

  it('never offers the puzzle just solved, and is null when all are solved', () => {
    expect(nextUnsolvedPuzzle(list, new Set([b.id, c.id]), a.id)?.id).toBe(undefined);
    expect(nextUnsolvedPuzzle(list, new Set(list.map(p => p.id)), a.id)).toBeNull();
  });

  it('skips drafts that cannot be played', () => {
    const draft: Puzzle = { ...createEmptyPuzzle('draft-1'), pieces: [] };
    expect(validatePuzzle(draft).length).toBeGreaterThan(0);
    expect(nextUnsolvedPuzzle([a, draft, b], new Set([a.id]), a.id)?.id).toBe(b.id);
  });

  it('skips a structurally valid position with no mate in one', () => {
    const draft = createEmptyPuzzle('valid-draft');
    expect(validatePuzzle(draft)).toEqual([]);
    expect(draftReason(draft)).toContain('No mate');
    expect(nextUnsolvedPuzzle([a, draft, b], new Set(), a.id)).toBe(b);
    expect(nextUnsolvedPuzzle([draft], new Set(), a.id)).toBeNull();
    expect(draftReason({ ...draft, goal: { type: 'checkmate', moves: 2 } })).toBeUndefined();
  });

  it('starts at the top when the current puzzle is not in the list (an editor test)', () => {
    expect(nextUnsolvedPuzzle(list, new Set(), 'not-listed')?.id).toBe(a.id);
  });
});
