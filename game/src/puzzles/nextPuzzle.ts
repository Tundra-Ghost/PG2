import { validatePuzzle, type Puzzle } from '@pigeon-chess/game-core';
import { mateInOne } from './mateInOne';

/** Testing and saving a draft are still allowed. Don't send a solver into
 * a position we already know has no solution. Longer goals stay unverified. */
export function draftReason(puzzle: Puzzle) {
  if (validatePuzzle(puzzle).length) return 'Draft · Open the editor to fix this position.';
  if (mateInOne(puzzle) === false) return 'Draft · No mate in one yet.';
}

/**
 * The puzzle "Next puzzle" opens after a solve: the first playable one not solved yet,
 * in list order (your puzzles, then the starters), starting after the one just solved
 * and wrapping round. Null when every playable puzzle is solved.
 */
export function nextUnsolvedPuzzle(
  list: readonly Puzzle[],
  solved: ReadonlySet<string>,
  currentId: string,
): Puzzle | null {
  const at = list.findIndex(puzzle => puzzle.id === currentId);
  const ordered = at < 0 ? list : [...list.slice(at + 1), ...list.slice(0, at)];
  return (
    ordered.find(puzzle => puzzle.id !== currentId && !solved.has(puzzle.id) && !draftReason(puzzle)) ?? null
  );
}
