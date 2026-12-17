import { describe, expect, it } from 'vitest';
import { validatePuzzle } from '@pigeon-chess/game-core';
import { STARTER_PUZZLES } from '../../puzzles/starterPuzzles';
import { begin, revise, startingPosition } from './workbench';

describe('Puzzle workbench', () => {
  const small = STARTER_PUZZLES.find(p => p.id === 'starter-small-world')!;
  it('restores the entire start position from a shaped board in one undoable step', () => {
    const full = revise(begin(small), startingPosition());
    expect(full.current.pieces).toHaveLength(32);
    expect(full.current.closed).toEqual([]);
    expect(validatePuzzle(full.current)).toEqual([]);
    const undone = revise(full, 'undo');
    expect(undone.current).toBe(small);
    expect(revise(undone, 'redo').current).toBe(full.current);
    expect(revise(undone, 'undo')).toBe(undone);
  });
  it('keeps redo across no-ops and drops it on a new branch', () => {
    const changed = revise(begin(small), { seed: 76543 });
    const restored = revise(changed, 'undo');
    expect(revise(restored, { seed: small.seed })).toBe(restored);
    const newSeed = revise(restored, { seed: 99876 });
    expect(revise(newSeed, 'redo')).toBe(newSeed);
    expect(revise(newSeed, 'undo').current).toBe(small);
  });
  it('limits the undo stack to 50 positions', () => {
    let history = begin(small);
    for (let i = 0; i < 75; i++) history = revise(history, { title: String(i) });
    expect(history.past).toHaveLength(50);
    for (let i = 0; i < 50; i++) history = revise(history, 'undo');
    expect(history.current.title).toBe('24');
  });
});
