import { buildPuzzleState, chessEngine, getPuzzleProgress, type Puzzle } from '@pigeon-chess/game-core';

/**
 * The editor accepts unfinished drafts. For a valid, unmodified mate in one
 * we can give the author a definite answer without running a search tree.
 * A card could provide an extra action, so never infer failure for those.
 */
export function mateInOne(puzzle: Puzzle): boolean | undefined {
  if (puzzle.goal.type !== 'checkmate' || puzzle.goal.moves !== 1 || puzzle.modifiers.length) return;
  const start = buildPuzzleState(puzzle);
  const playerColor = puzzle.toMove;
  for (const [from, piece] of start.pieces) {
    if (piece.color !== playerColor) continue;
    for (const to of chessEngine.getLegalMoves(start, from)) {
      const options = chessEngine.isPromotionMove(start, from, to)
        ? (['queen', 'rook', 'bishop', 'knight'] as const)
        : [undefined];
      for (const promotion of options) {
        const after = chessEngine.applyMove(start, { from, to, playerColor, promotion });
        if (getPuzzleProgress(puzzle, start, after).status === 'solved') return true;
      }
    }
  }
  return false;
}
