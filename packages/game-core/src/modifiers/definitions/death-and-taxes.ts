import type { ModifierDefinition } from '../types';
import type { Color, GameState, Piece, Square } from '../../engine/types';
import { appendGameEvent, cloneState } from '../../engine/gameLoop';
import { isInCheck, pieceAttackSquares } from '../../engine/moveGenerator';
import { getHiddenPieceIds, getVisibleSquares } from '../../engine/visibility';
import { enPassantPawnSquare } from '../../engine/push';
import { rulesVersion } from '../../engine/rulesVersions';
import { MODIFIER_IDS } from '../ids';
import { affectsColor, ownMoveNumber } from '../owner';
import { getShownType } from './sus';
import { isCup } from './shell-game';

const ID = MODIFIER_IDS.deathAndTaxes;
/** The tax is collected after every this many of your moves. */
export const TAX_EVERY = 10;

/** How far a pawn has walked from its own side. */
function progress(pawn: Piece): number {
  const rank = Number(pawn.square[1]);
  return pawn.color === 'white' ? rank - 1 : 8 - rank;
}

/**
 * The pawn the tax office takes: the one furthest back, nearest the a-file
 * on a tie, skipping any whose removal would leave its King in check.
 * "Pawn" is what the opponent sees (Sus): a piece disguised as a pawn is
 * taxed like one, and a disguised pawn is never taken, so no disguise leaks.
 * A Shell Game cup (MOD-D014) is never taxed while it is a cup.
 */
export function getTaxedPawn(state: GameState, color: Color): Square | null {
  const opponent: Color = color === 'white' ? 'black' : 'white';
  const pawns = Array.from(state.pieces.values())
    .filter(p => p.color === color && getShownType(state, p, opponent) === 'pawn' && !isCup(state, p, opponent))
    .sort((a, b) => progress(a) - progress(b) || a.square.localeCompare(b.square));
  for (const pawn of pawns) {
    const after = cloneState(state);
    after.pieces.delete(pawn.square);
    if (isInCheck(after, color)) continue;
    return pawn.square;
  }
  return null;
}

/** Tax cycles already collected, per side. */
function collected(state: GameState): Partial<Record<Color, number>> {
  return (state.modifierState[ID] as { collected?: Partial<Record<Color, number>> } | undefined)?.collected ?? {};
}

/**
 * True when a tax is due after the move `color` makes now: its 10th, 20th,
 * ... move, or the first real move after one that was a pass (a pass runs
 * no onPostMove, so passing never dodges the tax).
 */
export function isTaxMove(state: GameState, color: Color): boolean {
  if (!affectsColor(state, ID, color)) return false;
  return Math.floor(ownMoveNumber(state, color) / TAX_EVERY) > (collected(state)[color] ?? 0);
}

/**
 * The pawn to mark on the board: on tax day (the move after which the tax
 * is taken), the pawn that would go if the board stayed as it is. Null on
 * other moves. Both players see it while the pawn is in sight, as both read the warning.
 */
export function getTaxDayPawn(state: GameState): Square | null {
  if (state.status !== 'active') return null;
  // Online the server works the mark out from the whole board (redactState below): the
  // viewer's copy may be missing pawns, and would mark the wrong one. It holds for that
  // position only.
  const view = (state.modifierState[ID] as { view?: TaxView } | undefined)?.view;
  if (view) return view.ply === state.moveHistory.length && view.turn === state.turnNumber ? view.pawn : null;
  if (!isTaxMove(state, state.turn)) return null;
  return getTaxedPawn(state, state.turn);
}

/** The Tax Day mark as the server sends it to one player (online). */
interface TaxView {
  ply: number;
  turn: number;
  pawn: Square | null;
}

function side(color: Color): string {
  return color === 'white' ? 'White' : 'Black';
}

/**
 * MOD-B013: after every 10 of your moves the tax office removes your
 * rearmost pawn. The feed warns at the start of that move. Once you have no
 * pawns, nothing more is taken.
 */
export const deathAndTaxesDef: ModifierDefinition = {
  id: ID,
  name: 'Death And Taxes',
  category: 'B',
  pointCost: -3,
  curseRating: 3,
  activeFor: 'both',
  draftScope: 'owned',

  // The warning: at the start of your 10th, 20th, ... move.
  onTurnStart(state) {
    const color = state.turn;
    if (state.status !== 'active' || !isTaxMove(state, color)) return state;
    // beginTurn can run twice for one turn (a reload); warn once.
    const mine = state.modifierState[ID] as { warnedAt?: number } | undefined;
    if (mine?.warnedAt === state.turnNumber) return state;
    // Always warn on tax day, even with nothing to take yet: the tax may
    // still be taken from the board as it stands after the move.
    // Once you have no pawns (as the opponent sees them) the curse is over.
    const opponent: Color = color === 'white' ? 'black' : 'white';
    const hasPawns = Array.from(state.pieces.values()).some(p => p.color === color && getShownType(state, p, opponent) === 'pawn' && !isCup(state, p, opponent));
    if (!hasPawns) return state;
    const pawn = getTaxedPawn(state, color);
    const next = cloneState(state);
    next.modifierState = { ...next.modifierState, [ID]: { ...mine, warnedAt: state.turnNumber } };
    return appendGameEvent(next, {
      ply: state.moveHistory.length + 1,
      type: 'modifier',
      modifierId: ID,
      title: 'TAX DAY',
      message: pawn
        ? `After this move the tax office takes ${side(color)}'s rearmost pawn (now ${pawn}).`
        : `After this move the tax office takes ${side(color)}'s rearmost pawn, if one can be taken.`,
      ...(pawn ? { squares: [pawn] } : {}),
    });
  },

  // The collection: right after that move, from the board as it now stands.
  onPostMove(state, move) {
    const color = move.playerColor;
    if (state.status !== 'active' || !isTaxMove(state, color)) return state;
    const next = cloneState(state);
    const mine = (state.modifierState[ID] as object | undefined) ?? {};
    const cycle = Math.floor(ownMoveNumber(state, color) / TAX_EVERY);
    next.modifierState = { ...next.modifierState, [ID]: { ...mine, collected: { ...collected(state), [color]: cycle } } };
    const pawn = getTaxedPawn(state, color);
    if (!pawn) return next;
    // A taxed pawn that just double-stepped can no longer be taken en passant. Rules v1
    // cleared en passant on any tax, even when another pawn had made the double step.
    const clearsEnPassant = rulesVersion(state, ID) < 2 ? !!state.flags.enPassantSquare : enPassantPawnSquare(state, color) === pawn;
    next.pieces.delete(pawn);
    if (clearsEnPassant) next.flags = { ...next.flags, enPassantSquare: null };
    return appendGameEvent(next, {
      ply: state.moveHistory.length + 1,
      type: 'modifier',
      modifierId: ID,
      title: 'TAXED',
      message: `The tax office collects ${side(color)}'s pawn on ${pawn}.`,
      squares: [pawn],
    });
  },

  // Online: the viewer's board may be missing pawns (fog, hidden pieces, Jump Scare's dark
  // round), so the server sends the mark. The opponent gets it only while that pawn is in sight.
  redactState(state, viewer) {
    const pawn = getTaxDayPawn(state);
    const piece = pawn ? state.pieces.get(pawn) : undefined;
    const visible = getVisibleSquares(state, viewer);
    // Sent the same way as the piece itself (net/redact.ts): a fogged piece giving check stays in view.
    const kings = [...state.pieces.values()].filter(p => p.color === viewer && p.type === 'king').map(p => p.square);
    const inSight =
      !!piece &&
      (piece.color === viewer ||
        (!getHiddenPieceIds(state, viewer).has(piece.id) &&
          (!visible || visible.has(piece.square) || pieceAttackSquares(state, piece).some(sq => kings.includes(sq)))));
    const view: TaxView = { ply: state.moveHistory.length, turn: state.turnNumber, pawn: inSight ? pawn : null };
    return { ...((state.modifierState[ID] as object | undefined) ?? {}), view };
  },
};
