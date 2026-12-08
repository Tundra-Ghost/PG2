import type { Color, GameState, Piece, PieceType, Seat } from './types';

/**
 * 2v1 team rules (#256, docs/modes/2v1.md): HP, two kings, frozen pieces.
 * Pure board reads with no game-loop imports, so the move generator can use
 * them for check.
 */

export const FRIEND_SEATS: readonly Seat[] = ['A', 'B'];

/**
 * HP per piece type. Kings are 0. Fairy pieces were set from the bot's values,
 * rounded, and are now fixed (owner confirmed): the Grasshopper stays 3 though
 * Hopscotch rules v2 made it move like a rook.
 */
export const PIECE_HP: Readonly<Record<PieceType, number>> = {
  king: 0,
  pawn: 1,
  knight: 3,
  bishop: 3,
  rook: 5,
  queen: 9,
  pigeon: 3,
  camel: 3,
  grasshopper: 3,
  bodyguard: 3,
  royal_guard: 3,
  elephant: 2,
  egg: 2,
  nightrider: 5,
  cannon: 5,
  archbishop: 7,
  chancellor: 8,
};

/** An Amazon queen (MOD-E009) counts 12. A Ghost (MOD-D002) is a decoy, not material: it counts 0. */
export function pieceHP(piece: Piece): number {
  if (piece.isGhost) return 0;
  if (piece.type === 'queen' && piece.isAmazon) return 12;
  return PIECE_HP[piece.type] ?? 0;
}

/** True if the seat is out of the game. */
export function isSeatOut(state: Pick<GameState, 'seats'>, seat: Seat): boolean {
  return state.seats?.out.includes(seat) ?? false;
}

/** A frozen piece belongs to a friend who is out. It cannot move, attack or give check. */
export function isFrozen(state: Pick<GameState, 'seats'>, piece: Piece): boolean {
  return piece.seat !== undefined && isSeatOut(state, piece.seat);
}

/** The HP of a seat's pieces on this board, without the unseen part of a view. */
export function boardHP(state: GameState, seat: Seat): number {
  let hp = 0;
  for (const piece of state.pieces.values()) {
    if (piece.seat === seat) hp += pieceHP(piece);
  }
  return hp;
}

/**
 * A friend's HP: the sum of their non-king pieces on the board. On a redacted
 * view it still counts their unseen pieces (GameState.unseenHP).
 */
export function seatHP(state: GameState, seat: Seat): number {
  return Math.max(0, boardHP(state, seat) + (state.unseenHP?.[seat] ?? 0));
}

/** The kings a seat has on the board. */
export function seatKings(state: GameState, seat: Seat): Piece[] {
  return [...state.pieces.values()].filter(p => p.seat === seat && p.type === 'king');
}

/**
 * The kings check applies to for `color`. In a normal game, the side's first
 * king (as before). In 2v1, the bot's king, or each active friend's last king:
 * a friend with two kings is never in check.
 */
export function checkableKings(state: GameState, color: Color): Piece[] {
  if (!state.seats) {
    for (const piece of state.pieces.values()) {
      if (piece.color === color && piece.type === 'king') return [piece];
    }
    return [];
  }
  if (color === 'black') return [...state.pieces.values()].filter(p => p.color === 'black' && p.type === 'king');
  const result: Piece[] = [];
  for (const seat of FRIEND_SEATS) {
    if (isSeatOut(state, seat)) continue;
    const kings = seatKings(state, seat);
    if (kings.length === 1) result.push(kings[0]);
  }
  return result;
}
