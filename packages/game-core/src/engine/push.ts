import type { Color, GameState, Piece, PieceType, Square } from './types';
import { boardShape } from './board';
import { isStuck } from './boons';

/**
 * Shared push and pull helpers: Get Off My Lawn (C017), YEET (C009),
 * GET OVER HERE! (C011) and the Gerald statue (A016) all move a piece or
 * tile one step along a line.
 */

/** The eight one-step directions: orthogonals first, then diagonals. */
export const ALL_DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1],
];
export const ORTHOGONAL_DIRECTIONS = ALL_DIRECTIONS.slice(0, 4);
export const DIAGONAL_DIRECTIONS = ALL_DIRECTIONS.slice(4);

/**
 * The square `df` files and `dr` ranks away, or null off the board. Pass the
 * board shape (boardShape(state)) on a bigger board; it defaults to 8x8.
 */
export function offset(sq: Square, df: number, dr: number, shape: { files: number; ranks: number } = { files: 8, ranks: 8 }): Square | null {
  const f = sq.charCodeAt(0) - 97 + df;
  const r = Number(sq[1]) - 1 + dr;
  if (f < 0 || f >= shape.files || r < 0 || r >= shape.ranks) return null;
  return `${String.fromCharCode(97 + f)}${r + 1}` as Square;
}

/**
 * The square of the pawn that can be taken en passant now: the `color` pawn that just
 * stepped two squares, one square past the en passant square. Null when there is none.
 */
export function enPassantPawnSquare(state: GameState, color: Color): Square | null {
  const ep = state.flags.enPassantSquare;
  if (!ep) return null;
  const at = offset(ep, 0, color === 'white' ? 1 : -1, boardShape(state));
  const pawn = at ? state.pieces.get(at) : undefined;
  return pawn && pawn.type === 'pawn' && pawn.color === color ? at : null;
}

export function isLavaSquare(state: GameState, sq: Square): boolean {
  return state.tiles.get(sq)?.effects.some(e => e.type === 'lava') ?? false;
}

/**
 * True if a pushed or pulled `piece` may land on `sq`: an empty, real square
 * (not void, storm or statue). A pawn never lands on rank 1 or 8, where it
 * could not stand. Lava is allowed only with `allowLava`. `shownType` is
 * the type the mover sees (Sus), so the pawn rule never gives a disguise away.
 */
export function canMovePieceTo(
  state: GameState,
  piece: Piece,
  sq: Square | null,
  { allowLava = false, shownType = piece.type }: { allowLava?: boolean; shownType?: PieceType } = {},
): sq is Square {
  // Void covers storm, the statue and walls (and used vents in old games). Inlined so this file imports nothing but Boons.
  if (!sq || state.pieces.has(sq) || state.tiles.get(sq)?.isVoid) return false;
  // Story Boon Sticky Feet: no push, pull or slide moves this piece.
  if (isStuck(state, piece)) return false;
  if (shownType === 'pawn' && (sq[1] === '1' || sq[1] === '8')) return false;
  return allowLava || !isLavaSquare(state, sq);
}

/**
 * Moves the piece on `from` to `to` on `next` (mutates it). A rook pushed or
 * pulled out of its corner has moved, so castling on that side ends.
 */
export function shiftPiece(next: GameState, from: Square, to: Square): void {
  const piece = next.pieces.get(from)!;
  next.pieces.delete(from);
  next.pieces.set(to, { ...piece, square: to });
  const home = piece.color === 'white' ? '1' : '8';
  if (piece.type === 'rook' && from[1] === home && (from[0] === 'a' || from[0] === 'h')) {
    const side = from[0] === 'h' ? 'kingSide' : 'queenSide';
    next.flags = {
      ...next.flags,
      castlingRights: { ...next.flags.castlingRights, [piece.color]: { ...next.flags.castlingRights[piece.color], [side]: false } },
    };
  }
}
