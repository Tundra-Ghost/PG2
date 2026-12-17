import { encodePuzzle, type Puzzle } from '@pigeon-chess/game-core';
import { deletePuzzle, readPuzzles, savePuzzle } from './puzzleStore';

// The same validated wire format as the library, in this tab only. An
// incomplete position is legitimate here. App history never holds a board.
// If the browser blocks session storage, Back still works before a reload.
export function workingCopies(storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => sessionStorage) {
  const key = 'pigeon-chess:puzzle-workbench:1';
  let bytes: string | undefined;
  let temporary = false;
  const store = {
    getItem() {
      if (bytes !== undefined) return bytes;
      try {
        return storage().getItem(key);
      } catch {
        return null;
      }
    },
    setItem(_: string, value: string) {
      bytes = value;
      try {
        storage().setItem(key, value);
        temporary = false;
      } catch {
        temporary = true;
      }
    },
  };
  return {
    list: () => readPuzzles(store),
    keep(puzzle: Puzzle) {
      savePuzzle(puzzle, store);
      return !temporary;
    },
    discard(id: string) {
      return deletePuzzle(id, store);
    },
  };
}

export function storedExactly(puzzle: Puzzle, library: Puzzle[]) {
  const saved = library.find((p) => p.id === puzzle.id);
  return !!saved && encodePuzzle(saved) === encodePuzzle(puzzle);
}
export const drafts = workingCopies();
