import type { ModifierDefinition } from '../types';
import type { Color, GameState, Move } from '../../engine/types';
import { appendGameEvent, buildMove, cloneState, getValidPromotionTypes, isPromotionMove } from '../../engine/gameLoop';
import { getLegalMovesForPiece, isSquareAttacked, pieceAttackSquares } from '../../engine/moveGenerator';
import { pieceValue } from '../../engine/bot';
import { validateMove } from '../../engine/moveValidator';
import { prngPickIndex } from '../../engine/prng';
import { MODIFIER_IDS } from '../ids';
import { affectsColor, ownMoveNumber } from '../owner';

const ID = MODIFIER_IDS.youDied;
/** Every 10th move of the owner is played by a piece on its own. */
export const YOU_DIED_INTERVAL = 10;

/** Every fully valid normal move for the side to move (no abilities). */
export function allValidMoves(state: GameState): Move[] {
  const moves: Move[] = [];
  for (const piece of state.pieces.values()) {
    if (piece.color !== state.turn || piece.isGhost) continue;
    for (const to of getLegalMovesForPiece(state, piece)) {
      const move = buildMove(state, piece.square, to);
      if (isPromotionMove(state, piece.square, to)) {
        const [best] = getValidPromotionTypes(state, piece.square, to);
        if (!best) continue;
        move.promotion = best;
      }
      if (validateMove(state, move).valid) moves.push(move);
    }
  }
  return moves;
}

/**
 * After this move, could the opponent take one of the mover's pieces for free?
 * Free means the piece is undefended, or an enemy worth less attacks it
 * (the King only takes undefended pieces). The real King is never counted.
 */
export function leavesPieceHanging(state: GameState, move: Move): boolean {
  const next = cloneState(state);
  const piece = next.pieces.get(move.from);
  if (!piece) return false;
  const me = piece.color;
  next.pieces.delete(move.from);
  if (move.isEnPassant) next.pieces.delete(`${move.to[0]}${move.from.slice(1)}` as Move['to']);
  next.pieces.set(move.to, { ...piece, square: move.to, type: move.promotion ?? piece.type });
  if (move.isCastle) {
    const r = move.from.slice(1);
    const [rookFrom, rookTo] = move.isCastle === 'kingside' ? [`h${r}`, `f${r}`] : [`a${r}`, `d${r}`];
    const rook = next.pieces.get(rookFrom as Move['to']);
    if (rook) {
      next.pieces.delete(rookFrom as Move['to']);
      next.pieces.set(rookTo as Move['to'], { ...rook, square: rookTo as Move['to'] });
    }
  }
  for (const enemy of next.pieces.values()) {
    if (enemy.color === me) continue;
    for (const sq of pieceAttackSquares(next, enemy)) {
      const target = next.pieces.get(sq);
      if (!target || target.color !== me || target.type === 'king') continue;
      if (enemy.type !== 'king' && pieceValue(enemy) < pieceValue(target)) return true;
      const probe = cloneState(next);
      probe.pieces.delete(sq);
      if (!isSquareAttacked(probe, sq, me)) return true;
    }
  }
  return false;
}

/** The moves YOU DIED may pick: those that leave no piece hanging, or every move if none do. */
export function youDiedPool(state: GameState): Move[] {
  const all = allValidMoves(state);
  const safe = all.filter(m => !leavesPieceHanging(state, m));
  return safe.length ? safe : all;
}

function label(color: Color): string {
  return color === 'white' ? 'White' : 'Black';
}

export const youDiedDef: ModifierDefinition = {
  id: ID,
  name: 'YOU DIED',
  category: 'B',
  pointCost: -3,
  curseRating: 3,
  activeFor: 'both',
  draftScope: 'owned',

  takeOverTurn(state) {
    if (!affectsColor(state, ID, state.turn)) return null;
    if (ownMoveNumber(state) % YOU_DIED_INTERVAL !== 0) return null;

    const moves = youDiedPool(state);
    if (moves.length === 0) return null;

    const [idx, prng] = prngPickIndex(state.prngState, moves.length);
    const move = moves[idx];
    const piece = state.pieces.get(move.from)!;
    const next = appendGameEvent({ ...state, prngState: prng }, {
      ply: state.moveHistory.length + 1,
      type: 'modifier',
      modifierId: ID,
      title: 'A PIECE MOVED',
      message: `${label(state.turn)}'s ${piece.type} on ${move.from} decided to go to ${move.to}. Nobody asked it to.`,
    });
    return { state: next, move };
  },
};
