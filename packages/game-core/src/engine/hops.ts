import type { BoardShape, GameState, Piece, Square } from './types';
import { boardShape, fileIndex, rankIndex, squareAt } from './board';

/**
 * Hopping over pieces, shared by the Cannon (MOD-E013), the Grasshopper
 * (MOD-E012) and Leap Of Faith (MOD-C010).
 *
 * A line runs from a square in one direction until the board edge or a void
 * square (vents, the Storm, the Statue). Void squares are off the board: a
 * piece can never hop over one, and one is never a screen.
 */

export const ORTHOGONAL_DIRS: ReadonlyArray<readonly [number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const DIAGONAL_DIRS: ReadonlyArray<readonly [number, number]> = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
export const QUEEN_DIRS: ReadonlyArray<readonly [number, number]> = [...ORTHOGONAL_DIRS, ...DIAGONAL_DIRS];

function step(shape: BoardShape, sq: Square, df: number, dr: number): Square | null {
  return squareAt(shape, fileIndex(sq) + df, rankIndex(sq) + dr);
}

/** The squares from `from` (not included) in one direction, up to the edge or a void square. */
export function lineSquares(state: GameState, from: Square, df: number, dr: number): Square[] {
  const result: Square[] = [];
  const shape = boardShape(state);
  let sq = step(shape, from, df, dr);
  while (sq && !state.tiles.get(sq)?.isVoid) {
    result.push(sq);
    sq = step(shape, sq, df, dr);
  }
  return result;
}

/** The first piece on a line (the screen) and the squares behind it, or null if the line is empty. */
export function findScreen(
  state: GameState,
  from: Square,
  df: number,
  dr: number,
): { screen: Square; behind: Square[] } | null {
  const line = lineSquares(state, from, df, dr);
  const index = line.findIndex(sq => state.pieces.has(sq));
  if (index < 0) return null;
  return { screen: line[index], behind: line.slice(index + 1) };
}

/** The square right behind the first piece on a line, if there is one. */
export function hopLanding(state: GameState, from: Square, df: number, dr: number): Square | null {
  return findScreen(state, from, df, dr)?.behind[0] ?? null;
}

/**
 * Squares a Cannon threatens: past exactly one screen, every empty square up
 * to the next piece, and that piece if it is an enemy. A piece standing on
 * one of those empty squares could be taken, so they count for check and
 * castling.
 */
export function cannonAttacks(state: GameState, piece: Piece, enemiesOnly = false): Square[] {
  const result: Square[] = [];
  for (const [df, dr] of ORTHOGONAL_DIRS) {
    const found = findScreen(state, piece.square, df, dr);
    if (!found) continue;
    for (const sq of found.behind) {
      const occupant = state.pieces.get(sq);
      if (!occupant) {
        if (!enemiesOnly) result.push(sq);
        continue;
      }
      if (occupant.color !== piece.color) result.push(sq);
      break;
    }
  }
  return result;
}

/** Cannon moves: rook slides onto empty squares, and captures over exactly one screen. */
export function cannonMoves(state: GameState, piece: Piece): Square[] {
  const result: Square[] = [];
  for (const [df, dr] of ORTHOGONAL_DIRS) {
    for (const sq of lineSquares(state, piece.square, df, dr)) {
      if (state.pieces.has(sq)) break;
      result.push(sq);
    }
  }
  return [...result, ...cannonAttacks(state, piece, true)];
}

/**
 * Grasshopper moves: along any queen line, hop the first piece and land on
 * the square right behind it, capturing an enemy there. With nothing to hop,
 * it cannot move that way. Its moves are also the squares it threatens.
 * Under Hopscotch rules v2 it also slides like a rook (moveGenerator.ts).
 */
export function grasshopperMoves(state: GameState, piece: Piece): Square[] {
  const result: Square[] = [];
  for (const [df, dr] of QUEEN_DIRS) {
    const landing = hopLanding(state, piece.square, df, dr);
    if (!landing) continue;
    const occupant = state.pieces.get(landing);
    if (!occupant || occupant.color !== piece.color) result.push(landing);
  }
  return result;
}
