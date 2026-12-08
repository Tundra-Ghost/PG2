import type { ModifierDefinition } from '../types';
import type { Color, GameState, Move, PieceType } from '../../engine/types';
import { appendGameEvent, cloneState } from '../../engine/gameLoop';
import { MODIFIER_IDS } from '../ids';
import { affectsColor, ownMoveNumber } from '../owner';
import { getBindingMoveRule, moveRuleHooks, registerMoveRule } from '../move-rules';
import { rulesVersion } from '../../engine/rulesVersions';

const ID = MODIFIER_IDS.lunchBreak;
/** Lunch comes after every this many of your moves. */
export const LUNCH_EVERY = 10;
/** The Chancellor, the Cannon and the Grasshopper each replaced a rook, so they go to lunch too. */
const ROOK_TYPES = new Set<PieceType>(['rook', 'chancellor', 'cannon', 'grasshopper']);
/** Rules version 1 (before the Phase 2 balance change): the Queen went to lunch too. */
const ROOK_AND_QUEEN_TYPES = new Set<PieceType>([...ROOK_TYPES, 'queen']);
const REASON = 'Lunch Break: your rooks are at lunch. They cannot move this move.';
const REASON_V1 = 'Lunch Break: your rooks and Queen are at lunch. They cannot move this move.';

/** True when this game plays Lunch Break's version 1, where the Queen went to lunch too. */
function queenLunches(state: GameState): boolean {
  return rulesVersion(state, ID) < 2;
}

function lunchTypes(state: GameState): Set<PieceType> {
  return queenLunches(state) ? ROOK_AND_QUEEN_TYPES : ROOK_TYPES;
}

/** True when `color`'s current move is a lunch move (its 11th, 21st, ...). */
export function isLunchMove(state: GameState, color: Color): boolean {
  if (!affectsColor(state, ID, color)) return false;
  const n = ownMoveNumber(state, color);
  return n > LUNCH_EVERY && n % LUNCH_EVERY === 1;
}

/** True when lunch binds `color` this turn (not in check, and another piece can move). */
export function isAtLunch(state: GameState, color: Color): boolean {
  return getBindingMoveRule(state, color, ID) !== null;
}

/**
 * A move by a rook or a rook stand-in, castling included, and by a Queen when
 * `queen` is set. Lunch Break passes its rules version (the Queen lunched only
 * in version 1); the Archivist's Closing Time stops rooks and Queens.
 */
export function isLunchPiece(state: GameState, move: Move, queen = true): boolean {
  // Castling moves a rook too.
  if (move.isCastle) return true;
  const type = state.pieces.get(move.from)?.type;
  return type !== undefined && (queen ? ROOK_AND_QUEEN_TYPES : ROOK_TYPES).has(type);
}

registerMoveRule(ID, (state, color) => {
  if (!isLunchMove(state, color)) return null;
  const queen = queenLunches(state);
  return { allows: (s, move) => !isLunchPiece(s, move, queen), reason: queen ? REASON_V1 : REASON, demand: false };
});

/** MOD-B016 Lunch Break: every 10 of your moves, your rooks skip your next move (rules version 2; the Queen went too in version 1). */
export const lunchBreakDef: ModifierDefinition = {
  id: ID,
  name: 'Lunch Break',
  category: 'B',
  pointCost: -2,
  curseRating: 2,
  activeFor: 'both',
  draftScope: 'owned',
  ...moveRuleHooks(ID),

  // The sign goes up a round early, at the start of your 10th, 20th, ... move,
  // and the feed says so again when lunch starts.
  onTurnStart(state) {
    const color = state.turn;
    if (state.status !== 'active' || !affectsColor(state, ID, color)) return state;
    const n = ownMoveNumber(state, color);
    const sign = n % LUNCH_EVERY === 0;
    if (!sign && !isLunchMove(state, color)) return state;
    // beginTurn can run twice for one turn (a reload); post once.
    const posted = (state.modifierState[ID] as { signAt?: number } | undefined)?.signAt;
    if (posted === state.turnNumber) return state;
    const types = lunchTypes(state);
    const squares = Array.from(state.pieces.values())
      .filter(p => p.color === color && types.has(p.type))
      .map(p => p.square);
    if (squares.length === 0) return state;
    const side = color === 'white' ? 'White' : 'Black';
    const who = queenLunches(state) ? 'rooks and Queen' : 'rooks';
    const next = cloneState(state);
    next.modifierState = { ...next.modifierState, [ID]: { signAt: state.turnNumber } };
    return appendGameEvent(next, {
      ply: state.moveHistory.length + 1,
      type: 'modifier',
      modifierId: ID,
      title: 'LUNCH BREAK',
      message: sign
        ? `Lunch next move: ${side}'s ${who} cannot move, use abilities or castle on ${side}'s next move. Cancelled in check or if nothing else can move.`
        : `${side}'s ${who} are at lunch this move.`,
      squares,
    });
  },
};
