import type { Puzzle, Square } from '@pigeon-chess/game-core';

export function begin(puzzle: Puzzle) {
  return { current: puzzle, past: [] as Puzzle[], future: [] as Puzzle[] };
}

// Closed squares, pieces, goal and seed travel together. Undoing back to
// the last save returns the same object so the draft clears automatically.
export function revise(
  history: ReturnType<typeof begin>,
  change: Partial<Puzzle> | 'undo' | 'redo',
): ReturnType<typeof begin> {
  const { current, past, future } = history;
  if (change === 'undo')
    return past.length
      ? { current: past[past.length - 1], past: past.slice(0, -1), future: [current, ...future] }
      : history;
  if (change === 'redo')
    return future.length
      ? { current: future[0], past: [...past, current], future: future.slice(1) }
      : history;
  if ((Object.keys(change) as (keyof Puzzle)[]).every(key => current[key] === change[key])) return history;
  return { current: { ...current, ...change }, past: [...past.slice(-49), current], future: [] };
}

// A standard start always occupies the full board, including both back
// ranks. Keep custom rules, details and the solver when restoring it.
export function startingPosition(): Pick<Puzzle, 'pieces' | 'closed'> {
  const row = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'] as const;
  return {
    closed: [],
    pieces: [...'abcdefgh'].flatMap((file, i) => [
      { square: (file + '1') as Square, type: row[i], color: 'white' as const },
      { square: (file + '2') as Square, type: 'pawn' as const, color: 'white' as const },
      { square: (file + '7') as Square, type: 'pawn' as const, color: 'black' as const },
      { square: (file + '8') as Square, type: row[i], color: 'black' as const },
    ]),
  };
}
