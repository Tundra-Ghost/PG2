import { validatePuzzle, type Puzzle } from '@pigeon-chess/game-core';

/**
 * The puzzle "Next puzzle" opens after a solve: the first playable one not solved yet,
 * in list order (your puzzles, then the starters), starting after the one just solved
 * and wrapping round. Null when every playable puzzle is solved.
 */
export function nextUnsolvedPuzzle(list: readonly Puzzle[], solved: ReadonlySet<string>, currentId: string): Puzzle | null {
  const at = list.findIndex(puzzle => puzzle.id === currentId);
  const ordered = at < 0 ? list : [...list.slice(at + 1), ...list.slice(0, at)];
  return ordered.find(puzzle => puzzle.id !== currentId && !solved.has(puzzle.id) && validatePuzzle(puzzle).length === 0) ?? null;
}
