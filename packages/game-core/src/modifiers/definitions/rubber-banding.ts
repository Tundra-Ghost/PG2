import type { ModifierDefinition } from '../types';
import type { CastlingRights, Color, GameState, Square } from '../../engine/types';
import { appendGameEvent, cloneState } from '../../engine/gameLoop';
import { isInCheck } from '../../engine/moveGenerator';
import { MODIFIER_IDS } from '../ids';
import { affectsColor, ownMoveNumber } from '../owner';
import { capturedIds } from '../captures';
import { getShownType } from './sus';
import { isStuck } from '../../engine/boons';
import { rulesVersion } from '../../engine/rulesVersions';
import { freePiecesNow } from './you-died';

const ID = MODIFIER_IDS.rubberBanding;
/** Every this many of your moves, one lags. */
export const LAG_EVERY = 12;
/** Rules version 1 (before 8 Dec 2026): every 7th move, and the snap never checked for a piece left free to take. Kept so old games still replay. */
export const LAG_EVERY_V1 = 7;

/** How often this game lags: every 12th move, or every 7th for a game played under rules version 1. */
function lagEvery(state: GameState): number {
  return rulesVersion(state, ID) < 2 ? LAG_EVERY_V1 : LAG_EVERY;
}

interface PendingLag {
  pieceId: string;
  from: Square;
  castlingRights: CastlingRights;
  halfMoveClock: number;
}

interface LagState {
  /** Lags already spent, per side. */
  lagged?: Partial<Record<Color, number>>;
  /** Set by onPreMoveApply for the move being played, cleared by onPostMove. */
  pending?: PendingLag;
}

function read(state: GameState): LagState {
  return (state.modifierState[ID] as LagState | undefined) ?? {};
}

/**
 * True when `color`'s move now is due to lag: its 12th, 24th, ... move, or a
 * later one if that move could not lag (the every-N counter of Death And
 * Taxes, modifiers/owner.ts). A lag that cannot happen waits; it is never lost.
 */
export function isLagDue(state: GameState, color: Color): boolean {
  if (!affectsColor(state, ID, color)) return false;
  return Math.floor(ownMoveNumber(state, color) / lagEvery(state)) > (read(state).lagged?.[color] ?? 0);
}

/** The ping counter: own moves until `color`'s next lag, 0 meaning this move. Null without the card. */
export function movesUntilLag(state: GameState, color: Color): number | null {
  if (!affectsColor(state, ID, color)) return null;
  if (isLagDue(state, color)) return 0;
  const next = ((read(state).lagged?.[color] ?? 0) + 1) * lagEvery(state);
  return Math.max(1, next - ownMoveNumber(state, color));
}

/** True when the snapped board has a free piece of `color` that the board with the move standing does not. */
function snapHangsPiece(stood: GameState, snapped: GameState, color: Color): boolean {
  const before = freePiecesNow(stood, color);
  for (const id of freePiecesNow(snapped, color)) if (!before.has(id)) return true;
  return false;
}

function side(color: Color): string {
  return color === 'white' ? 'White' : 'Black';
}

/**
 * MOD-B018: every 12th move of the owner lags. The piece moves, then snaps
 * back to where it started; the turn still passes. Captures, castling,
 * promotions, abilities and moves made in check never lag: the lag waits for
 * the next move that can. A snap that would leave the owner's King in check
 * does not happen either; the lag waits the same way. A snap that would leave
 * one of the owner's pieces free to take, when it would not be if the move
 * stood, does not happen, and that lag is spent. Rules version 1: every 7th
 * move, no free-piece check.
 */
export const rubberBandingDef: ModifierDefinition = {
  id: ID,
  name: 'Rubber Banding',
  category: 'B',
  pointCost: -3,
  curseRating: 2,
  activeFor: 'both',
  draftScope: 'owned',
  // Snap after every other card has seen the move land (mines, vents, portals).
  postMoveLast: true,

  // Abilities skip onPreMoveApply, so they never lag.
  onPreMoveApply(state, move) {
    const color = move.playerColor;
    if (!isLagDue(state, color)) return { state, move };
    if (move.isCastle || move.promotion || isInCheck(state, color)) return { state, move };
    if (capturedIds(state, move).length > 0) return { state, move };
    const piece = state.pieces.get(move.from);
    if (!piece) return { state, move };
    const pending: PendingLag = {
      pieceId: piece.id,
      from: move.from,
      castlingRights: state.flags.castlingRights[color],
      halfMoveClock: state.flags.halfMoveClock,
    };
    return { state: { ...state, modifierState: { ...state.modifierState, [ID]: { ...read(state), pending } } }, move };
  },

  onPostMove(state, move) {
    const mine = read(state);
    const pending = mine.pending;
    if (!pending) return state;
    const color = move.playerColor;
    let next = cloneState(state);
    next.modifierState = { ...next.modifierState, [ID]: { lagged: mine.lagged } satisfies LagState };
    const piece = next.pieces.get(move.to);
    // Something else moved or removed it on the way (a vent, lava, a mine): no snap, the lag waits.
    if (!piece || piece.id !== pending.pieceId || next.pieces.has(pending.from)) return next;
    // Story Boon Sticky Feet: the piece does not snap back.
    if (isStuck(next, piece)) return next;
    const snapped = cloneState(next);
    snapped.pieces.delete(move.to);
    snapped.pieces.set(pending.from, { ...piece, square: pending.from });
    if (isInCheck(snapped, color)) return next;
    // The piece never really left: castling rights come back and a double step gives no en passant.
    // Only the mover's rights: another card may have changed the other side's this move.
    snapped.flags = {
      ...snapped.flags,
      castlingRights: { ...snapped.flags.castlingRights, [color]: pending.castlingRights },
      enPassantSquare: null,
      halfMoveClock: pending.halfMoveClock + 1,
    };
    // Rules version 2: never snap into a position where the snap itself leaves one of the owner's
    // pieces free to take (YOU DIED's check): a piece free after the snap that would not be free
    // if the move stood. A piece already hanging either way does not count, so leaving one hanging
    // does not dodge the lag. The move stands and this lag is spent: the next one is on the next
    // multiple of 12.
    if (rulesVersion(state, ID) >= 2 && snapHangsPiece(next, snapped, color)) {
      next.modifierState = { ...next.modifierState, [ID]: { lagged: { ...mine.lagged, [color]: (mine.lagged?.[color] ?? 0) + 1 } } satisfies LagState };
      // Say why the ping counter jumped. No squares: the event must not point at a piece the opponent cannot see.
      return appendGameEvent(next, {
        ply: state.moveHistory.length + 1,
        type: 'modifier',
        modifierId: ID,
        title: 'LAG SKIPPED',
        message: `${side(color)}'s lag was skipped: the snap would have left a piece free to take.`,
      });
    }
    snapped.modifierState = { ...snapped.modifierState, [ID]: { lagged: { ...mine.lagged, [color]: (mine.lagged?.[color] ?? 0) + 1 } } satisfies LagState };
    // Named as the opponent sees it (Sus, Shell Game), so the feed never gives a disguise away.
    const shownAs = getShownType(state, piece, color === 'white' ? 'black' : 'white');
    next = appendGameEvent(snapped, {
      ply: state.moveHistory.length + 1,
      type: 'modifier',
      modifierId: ID,
      title: 'LAG',
      message: `${side(color)}'s ${shownAs} went to ${move.to}, then snapped back to ${pending.from}. The turn still passes.`,
      squares: [pending.from, move.to],
    });
    return next;
  },
};
