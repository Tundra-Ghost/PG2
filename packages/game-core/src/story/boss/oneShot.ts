import type { Color, GameState, Move, Piece, Square } from '../../engine/types';
import { cloneState } from '../../engine/gameLoop';
import { isInCheck } from '../../engine/moveGenerator';
import { getActiveAbility } from '../../engine/abilities';
import { slidePieceSafely } from '../../engine/conveyor';
import { MODIFIER_IDS } from '../../modifiers/ids';
import type { MoveRule } from '../../modifiers/move-rules';
import { WATER_SQUARES } from '../../modifiers/definitions/tide';
import { isLunchPiece } from '../../modifiers/definitions/lunch-break';
import { turnRoundabout } from '../../modifiers/definitions/magic-roundabout';
import { getTaxedPawn } from '../../modifiers/definitions/death-and-taxes';
import { SECOND_HAND_NAME } from '../../modifiers/definitions/bullet-time';
import { isStuck } from '../../engine/boons';

/**
 * One-shot card effects (docs/story/README.md section 13, Track D item 3).
 * A boss runs a card's effect once, or for a set number of rounds, at a time
 * and on targets it picked, for one side or both. Each effect reuses the
 * card's own code, so the card's rulings (the King is sacred, no
 * self-check) come with it. The boss keeps the timing and the targets in its
 * own state; these helpers only do the effect.
 */

export { WATER_SQUARES };

function findPiece(state: GameState, id: string): Piece | undefined {
  for (const piece of state.pieces.values()) if (piece.id === id) return piece;
  return undefined;
}

/**
 * Tide Goes In, Tide Goes Out, for as long as the boss says: only knights and
 * Kings may stop on the flooded squares. Pieces still cross them. The reason
 * a move is blocked, or null.
 */
export function floodBlockReason(state: GameState, squares: readonly Square[], move: Move): string | null {
  if (!squares.includes(move.to)) return null;
  // Never for a side in check: a one-shot flood must not take away the answer to a check.
  if (isInCheck(state, move.playerColor)) return null;
  const piece = state.pieces.get(move.from);
  if (!piece || piece.type === 'knight' || piece.type === 'king') return null;
  if (move.ability && getActiveAbility(state, move.ability)?.entersTarget === false) return null;
  return 'The water is in: only knights and Kings can stop on ranks 4 and 5.';
}

/**
 * Lunch Break for every rook and Queen, as a move rule (modifiers/move-rules.ts).
 * The boss registers it with `registerMoveRule` under its id in RULE_ORDER and
 * returns it for each side it binds; the move-rule rulings then apply: never
 * in check, and never when it would take away the side's last move (core rule 4).
 */
export function closingTimeRule(reason = 'Closing time: rooks and Queens cannot move this turn.'): MoveRule {
  return { allows: (s, move) => isInCheck(s, move.playerColor) || !isLunchPiece(s, move), reason, demand: false };
}

/** The Magic Roundabout, one turn: d4, e4, e5 and d5 step clockwise. Never a capture or a King into check. */
export function pendulumOnce(state: GameState): { state: GameState; moved: Square[] } {
  return turnRoundabout(cloneState(state));
}

/**
 * Rubber Banding's snap-back to a stored square: the piece slides back if it
 * still exists, the square is empty, and neither side ends up in more check.
 * Never a King or a pawn (the boss picks those out when it marks the piece).
 */
export function snapBack(state: GameState, pieceId: string, to: Square): { state: GameState; done: boolean; reason: string } {
  const piece = findPiece(state, pieceId);
  if (!piece) return { state, done: false, reason: 'The marked piece is gone.' };
  if (piece.type === 'king' || piece.type === 'pawn') return { state, done: false, reason: 'Kings and pawns never snap back.' };
  if (piece.square === to) return { state, done: false, reason: 'It is already there.' };
  if (state.pieces.has(to)) return { state, done: false, reason: `${to} is taken.` };
  if (isStuck(state, piece)) return { state, done: false, reason: 'It has Sticky Feet. It does not budge.' };
  const next = cloneState(state);
  if (!slidePieceSafely(next, piece.square, to)) return { state, done: false, reason: 'Snapping back would open a line to a King.' };
  // Never onto a square that leaves either King in check, even one already in check.
  if (isInCheck(next, 'white') || isInCheck(next, 'black')) return { state, done: false, reason: 'Snapping back would leave a King in check.' };
  return { state: next, done: true, reason: '' };
}

/** Bullet Time for one side's knights until `clearDoubleJump` (the boss allows only its marked knight). No use limit. */
export { SECOND_HAND_NAME };

export function grantDoubleJump(state: GameState, color: Color): GameState {
  const next = cloneState(state);
  next.activeModifiers = [...next.activeModifiers, { id: MODIFIER_IDS.bulletTime, name: SECOND_HAND_NAME, activeFor: color, sourceColor: color }];
  return next;
}

export function clearDoubleJump(state: GameState): GameState {
  const at = state.activeModifiers.findIndex(m => m.id === MODIFIER_IDS.bulletTime && m.name === SECOND_HAND_NAME);
  if (at < 0) return state;
  const next = cloneState(state);
  next.activeModifiers = next.activeModifiers.filter((_, i) => i !== at);
  return next;
}

/** Death And Taxes' pick: the side's rearmost pawn whose removal leaves its King safe. */
export function rearmostPawn(state: GameState, color: Color): Piece | null {
  const square = getTaxedPawn(state, color);
  const piece = square ? state.pieces.get(square) : undefined;
  // A disguised piece shown as a pawn is never marked: the tax only takes real pawns.
  return piece?.type === 'pawn' ? piece : null;
}

/**
 * Death And Taxes, once, on pawns marked earlier: each marked pawn still on
 * the board goes, unless that leaves either King in check (a Footnote never
 * checks anyone by happening). A pawn that is gone is not replaced by another.
 */
export function taxMarkedPawns(state: GameState, pawnIds: readonly string[]): { state: GameState; taken: Square[]; missed: string[] } {
  const next = cloneState(state);
  const taken: Square[] = [];
  const missed: string[] = [];
  for (const id of pawnIds) {
    const pawn = findPiece(next, id);
    if (!pawn || pawn.type !== 'pawn') {
      missed.push(id);
      continue;
    }
    next.pieces.delete(pawn.square);
    if (isInCheck(next, 'white') || isInCheck(next, 'black')) {
      next.pieces.set(pawn.square, pawn);
      missed.push(id);
      continue;
    }
    taken.push(pawn.square);
  }
  if (taken.length && next.flags.enPassantSquare) next.flags = { ...next.flags, enPassantSquare: null };
  return { state: next, taken, missed };
}
