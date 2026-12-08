import type { ModifierDefinition } from '../types';
import type { Color, GameState, Move, Piece, Square } from '../../engine/types';
import { appendGameEvent, buildMove, cloneState, getValidPromotionTypes, isPromotionMove } from '../../engine/gameLoop';
import { getLegalMovesForPiece, isSquareAttacked, pieceAttackSquares } from '../../engine/moveGenerator';
import { pieceValue } from '../../engine/pieceValue';

/** Piece values as YOU DIED v2 shipped with them. The Grasshopper keeps its old 250, so YOU DIED games replay the same after the bot's value changed. */
const youDiedValue = (piece: Piece): number => (piece.type === 'grasshopper' ? 250 : pieceValue(piece));
import { statuePushTarget } from '../../engine/statue';
import { checkableKings, isFrozen } from '../../engine/team';
import { withoutHiddenPieces } from '../../engine/visibility';
import { validateMove } from '../../engine/moveValidator';
import { prngPickIndex } from '../../engine/prng';
import { MODIFIER_IDS } from '../ids';
import { rulesVersion } from '../../engine/rulesVersions';
import { affectsColor, ownMoveNumber } from '../owner';

const ID = MODIFIER_IDS.youDied;
/** Every 12th move of the owner is played by a piece on its own. */
export const YOU_DIED_INTERVAL = 12;
/** Rules version 1 (before 4 Dec 2026): every 7th move, any legal move. Kept so old games still replay. */
export const YOU_DIED_INTERVAL_V1 = 7;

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
 * (a King only takes undefended pieces). Kings that can be checked and Ghost
 * decoys are never counted. The check uses only what the mover can see.
 */
export function leavesPieceHanging(state: GameState, move: Move): boolean {
  const piece = state.pieces.get(move.from);
  if (!piece) return false;
  const me = piece.color;
  const next = cloneState(withoutHiddenPieces(state, me));
  const statueTo = statuePushTarget(next, move.from, move.to);
  if (!statueTo) {
    // A statue push leaves the piece where it is; treat the board as unchanged.
    next.pieces.delete(move.from);
    if (move.isEnPassant) next.pieces.delete(`${move.to[0]}${move.from.slice(1)}` as Square);
    next.pieces.set(move.to, { ...piece, square: move.to, type: move.promotion ?? piece.type });
    if (move.isCastle) {
      const r = move.from.slice(1);
      const [rookFrom, rookTo] = (move.isCastle === 'kingside' ? [`h${r}`, `f${r}`] : [`a${r}`, `d${r}`]) as [Square, Square];
      const rook = next.pieces.get(rookFrom);
      if (rook) {
        next.pieces.delete(rookFrom);
        next.pieces.set(rookTo, { ...rook, square: rookTo });
      }
    }
  }
  const royal = new Set(checkableKings(next, me).map(k => k.id));
  for (const enemy of next.pieces.values()) {
    if (enemy.color === me || isFrozen(next, enemy)) continue;
    for (const sq of pieceAttackSquares(next, enemy)) {
      const target = next.pieces.get(sq);
      if (!target || target.color !== me || target.isGhost || royal.has(target.id)) continue;
      if (enemy.type !== 'king' && youDiedValue(enemy) < youDiedValue(target)) return true;
      // Defended? Play the capture and see if the mover can take back.
      const probe = cloneState(next);
      probe.pieces.delete(enemy.square);
      probe.pieces.set(sq, { ...enemy, square: sq });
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
    // Old games replay under the rules they were played with (engine/rulesVersions.ts).
    const v1 = rulesVersion(state, ID) < 2;
    if (ownMoveNumber(state) % (v1 ? YOU_DIED_INTERVAL_V1 : YOU_DIED_INTERVAL) !== 0) return null;

    const moves = v1 ? allValidMoves(state) : youDiedPool(state);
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
