import { it, expect } from 'vitest';
import { createEmptyPuzzle } from '@pigeon-chess/game-core';
import { workingCopies, storedExactly } from './workingCopies';

it('keeps incomplete boards and returns to the same work after reload', () => {
  const map = new Map<string, string>();
  const storage = () => ({
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, val: string) => {
      map.set(key, val);
    },
  });
  const first = workingCopies(storage);
  const original = createEmptyPuzzle('first');
  const edit = { ...original, pieces: [], title: 'Work in progress' };
  expect(first.keep(edit)).toBe(true);
  first.keep(createEmptyPuzzle('second'));
  const later = workingCopies(storage);
  expect(later.list().map((p) => p.id)).toEqual(['second', 'first']);
  expect(later.discard('second')).toEqual([edit]);
  expect(storedExactly(edit, [original])).toBe(false);
  expect(storedExactly(edit, later.list())).toBe(true);
  expect(workingCopies(storage).list()).toEqual([edit]);
});
it('survives browser Back without storage and lets the player discard', () => {
  const draft = workingCopies(() => {
    throw Error('Blocked');
  });
  const board = createEmptyPuzzle('demo');
  expect(draft.keep(board)).toBe(false);
  expect(draft.list()).toEqual([board]);
  expect(draft.discard(board.id)).toEqual([]);
  expect(storedExactly(board, [])).toBe(false);
});
