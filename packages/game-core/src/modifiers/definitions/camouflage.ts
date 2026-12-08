import type { ModifierDefinition } from '../types';
import type { Color, GameState, Piece, Square } from '../../engine/types';
import { cloneState, revealHiddenPieces } from '../../engine/gameLoop';
import { isSquareAttacked } from '../../engine/moveGenerator';
import { prngPickIndex } from '../../engine/prng';
import { rulesVersion } from '../../engine/rulesVersions';
import { getVisibleSquares, shieldsOwnKing, withoutHiddenPieces } from '../../engine/visibility';
import { MODIFIER_IDS } from '../ids';
import { affectsColor, affectsPiece, draftedFor } from '../owner';
import { seatToMove } from '../../engine/seats';

const ID = MODIFIER_IDS.camouflage;
/** A piece blends in after staying still for this many of its owner's moves (rules version 2). */
export const CAMO_MOVES = 6;
/** The same under rules version 1 (old replays). */
export const CAMO_MOVES_V1 = 4;

interface Still {
  square: Square;
  /** The owner's moves since this piece last moved or was revealed. */
  count: number;
  /**
   * Rules version 2: this is the owner's one hidden piece. Set at the end of
   * the owner's move; cleared when it moves or shows. Version 1 has no flag:
   * every piece still for 4 moves hides.
   */
  hidden?: boolean;
}
type CamoState = Record<string, Still>;

function camo(state: GameState): CamoState {
  return (state.modifierState[ID] as CamoState | undefined) ?? {};
}

function owners(state: GameState): Color[] {
  return (['white', 'black'] as const).filter(color => affectsColor(state, ID, color));
}

/**
 * Owner's pieces that can blend in: never a King. In 2v1 only the pieces of
 * the friend who drafted it (and of the seat `seat`, when given).
 */
function candidates(state: GameState, color: Color, seat?: string | null) {
  return [...state.pieces.values()].filter(p => p.color === color && p.type !== 'king' && !p.isRealKing
    && (!state.seats || (affectsPiece(state, ID, p) && (!seat || p.seat === seat))));
}

/** How many more of its owner's moves this piece must stay still to blend in (0 when hidden). */
export function getCamouflageCountdown(state: GameState, pieceId: string): number | null {
  const entry = camo(state)[pieceId];
  if (!entry) return null;
  return Math.max(0, stillMoves(state) - entry.count);
}

/** True when this game plays the one-hidden-piece rules (version 2). */
function oneAtATime(state: GameState): boolean {
  return rulesVersion(state, ID) >= 2;
}

/** Still moves a piece needs to blend in: 6 on version 2, 4 on version 1. */
function stillMoves(state: GameState): number {
  return oneAtATime(state) ? CAMO_MOVES : CAMO_MOVES_V1;
}

/** The board as `color` sees it: enemy pieces hidden from it or in its fog taken off. */
function ownerView(state: GameState, color: Color): GameState {
  const view = withoutHiddenPieces(state, color);
  const visible = getVisibleSquares(state, color);
  if (!visible) return view;
  const pieces = new Map(view.pieces);
  for (const [sq, piece] of pieces) if (piece.color !== color && !visible.has(sq)) pieces.delete(sq);
  return { ...view, pieces };
}

/** True when an enemy piece `color` can see (`view`, from ownerView) attacks this square. */
function underAttack(view: GameState, color: Color, square: Square): boolean {
  return isSquareAttacked(view, square, color === 'white' ? 'black' : 'white');
}

/**
 * Version 2: a hidden piece shows when an enemy piece its owner can see
 * attacks it. Only attackers the owner can see count, so a reveal never gives
 * away a hidden or fogged enemy.
 */
function revealAttacked(state: GameState): GameState {
  const table = camo(state);
  const attacked: string[] = [];
  for (const piece of state.pieces.values()) {
    const entry = table[piece.id];
    if (entry?.hidden && entry.square === piece.square && underAttack(ownerView(state, piece.color), piece.color, piece.square)) attacked.push(piece.id);
  }
  return attacked.length > 0 ? revealHiddenPieces(state, attacked, 'An enemy piece attacks it.') : state;
}

/**
 * Version 2, at the end of the owner's move: if none of `mine` is hidden, the
 * one that has stood still longest (at least 6 moves, not under attack, and
 * not shielding its own King) blends in. A tie is broken with the game's seeded generator.
 */
function blendOne(state: GameState, color: Color, mine: Piece[]): GameState {
  const table = camo(state);
  // A hidden piece that now shields its King (an enemy opened a line) is shown by the
  // engine, so it does not hold the slot. If another piece blends in, it loses its flag.
  const held = mine.filter(p => table[p.id]?.hidden && table[p.id].square === p.square);
  if (held.some(p => !shieldsOwnKing(state, p))) return state;
  const still = mine.filter(p => {
    const entry = table[p.id];
    return entry && entry.square === p.square && entry.count >= CAMO_MOVES;
  });
  if (still.length === 0) return state;
  const view = ownerView(state, color);
  // A piece shielding its own King never hides (engine/visibility.ts), so it must not take the one slot.
  const ready = still.filter(p => !underAttack(view, color, p.square) && !shieldsOwnKing(state, p));
  if (ready.length === 0) return state;
  const best = Math.max(...ready.map(p => table[p.id].count));
  const tied = ready.filter(p => table[p.id].count === best).sort((a, b) => a.square.localeCompare(b.square));
  const next = cloneState(state);
  let pick = tied[0];
  if (tied.length > 1) {
    const [idx, prng] = prngPickIndex(next.prngState, tied.length);
    next.prngState = prng;
    pick = tied[idx];
  }
  const updated: CamoState = { ...table, [pick.id]: { ...table[pick.id], hidden: true } };
  // The shown shielding piece counts as revealed: its still-time starts again.
  for (const p of held) updated[p.id] = { square: p.square, count: 0 };
  next.modifierState = { ...next.modifierState, [ID]: updated };
  return next;
}

/**
 * MOD-D015: an owner's piece (never the King) that stays on its square for 4
 * of the owner's moves is hidden from the opponent. It shows again when it
 * moves, gives check (engine) or an enemy move bumps into it
 * (engine/visibility.ts). Then it must stay still for 4 more moves.
 *
 * Rules version 2 (2026-12-08): only one of the owner's pieces is hidden at a
 * time, chosen at the end of the owner's move, after 6 still moves (was 4),
 * and a hidden piece also shows when an enemy piece attacks it. Version 1 (every still piece hides, attacks
 * do not reveal) stays for old replays.
 */
export const camouflageDef: ModifierDefinition = {
  id: ID,
  name: 'Camouflage',
  category: 'D',
  pointCost: 3,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  onActivate(state) {
    const next = cloneState(state);
    const table: CamoState = { ...camo(state) };
    for (const color of owners(state)) {
      for (const piece of candidates(state, color)) if (!table[piece.id]) table[piece.id] = { square: piece.square, count: 0 };
    }
    next.modifierState = { ...next.modifierState, [ID]: table };
    return next;
  },

  onPostMove(state, move) {
    const color = move.playerColor;
    if (!affectsColor(state, ID, color)) return oneAtATime(state) ? revealAttacked(state) : state;
    // 2v1: the seat that moved. Only its pieces count this move; the partner's wait for their own.
    const seat = seatToMove(state);
    const mine = candidates(state, color, seat);
    const before = camo(state);
    const table: CamoState = {};
    const byId = new Map([...state.pieces.values()].map(p => [p.id, p]));
    const counted = new Set(mine.map(p => p.id));
    // Other owners' entries stay as they are.
    for (const [id, entry] of Object.entries(before)) {
      const piece = byId.get(id);
      if (piece && !counted.has(id) && (piece.color !== color || state.seats)) table[id] = entry;
    }
    for (const piece of mine) {
      const prev = before[piece.id];
      table[piece.id] = prev && prev.square === piece.square ? { ...prev, count: prev.count + 1 } : { square: piece.square, count: 0 };
    }
    const next = cloneState(state);
    next.modifierState = { ...next.modifierState, [ID]: table };
    if (!oneAtATime(state)) return next;
    return blendOne(revealAttacked(next), color, mine);
  },

  // Version 2: a piece can come under attack from a card's move at turn start.
  onTurnStart(state) {
    return oneAtATime(state) ? revealAttacked(state) : state;
  },

  // Online: only the viewer's own pieces are listed, so no hidden square is sent.
  redactState(state, viewer) {
    const own = new Set([...state.pieces.values()].filter(p => p.color === viewer).map(p => p.id));
    const table = camo(state);
    return Object.fromEntries(Object.entries(table).filter(([id]) => own.has(id)));
  },

  getHiddenPieces(state) {
    const table = camo(state);
    const one = oneAtATime(state);
    const ids: string[] = [];
    for (const piece of state.pieces.values()) {
      const entry = table[piece.id];
      if (!entry || entry.square !== piece.square || entry.count < stillMoves(state) || !draftedFor(state, ID, piece)) continue;
      if (one && !entry.hidden) continue;
      ids.push(piece.id);
    }
    return ids;
  },

  revealPieces(state, pieceIds) {
    const table = camo(state);
    if (!pieceIds.some(id => table[id])) return state;
    const next = cloneState(state);
    const updated: CamoState = { ...table };
    for (const id of pieceIds) if (updated[id]) updated[id] = { square: updated[id].square, count: 0 };
    next.modifierState = { ...next.modifierState, [ID]: updated };
    return next;
  },
};
