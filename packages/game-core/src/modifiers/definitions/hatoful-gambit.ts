import type { ModifierDefinition } from '../types';
import { getHiddenPieceIds } from '../../engine/visibility';
import type { Color, GameState, Piece, Square } from '../../engine/types';
import { appendGameEvent, cloneState } from '../../engine/gameLoop';
import { getLegalMovesForPiece, isInCheck } from '../../engine/moveGenerator';
import { prngPickIndex } from '../../engine/prng';
import { affectsColor, getModifierOwner } from '../owner';
import { MODIFIER_IDS } from '../ids';
import { MATCH_RELICS, markRelicUsed, relicReady } from '../../engine/relics';

const ID = MODIFIER_IDS.hatofulGambit;
/** Pigeons hop every 5 rounds. */
export const PIGEON_HOP_PLIES = 10;
/** The hop square is announced this many plies before the hop. */
export const PIGEON_WARNING_PLIES = 2;

interface Flock {
  /** Pigeon id → announced hop square. */
  plans: Record<string, Square>;
  /** Story boss: plies between hops (default PIGEON_HOP_PLIES). */
  every?: number;
  /** Story boss: plies the hop schedule runs early. */
  shift?: number;
  /** Story boss: Margaret's id. Margaret's Feather then stops only her hops. */
  margaret?: string;
  /** Story boss: a new `every` that waits until the announced hop has landed. */
  nextEvery?: number;
}

function flock(state: GameState): Flock {
  return (state.modifierState[ID] as Flock | undefined) ?? { plans: {} };
}

/**
 * Story boss: changes how often the owner's Pigeons hop, and how early.
 * Mutates `state`: call it on a clone.
 */
export function setHopSchedule(state: GameState, schedule: { every: number; shift: number; margaret?: string }): void {
  const current = flock(state);
  // An announced hop keeps its timing: the new pace starts once it has landed.
  if (Object.keys(current.plans).length && schedule.every !== (current.every ?? PIGEON_HOP_PLIES)) {
    const { every, ...rest } = schedule;
    state.modifierState = { ...state.modifierState, [ID]: { ...current, ...rest, shift: current.shift ?? 0, nextEvery: every } satisfies Flock };
    return;
  }
  state.modifierState = { ...state.modifierState, [ID]: { ...current, ...schedule } satisfies Flock };
}

/** After a hop, a waiting pace starts: the next hop comes `nextEvery` plies later. */
function applyNextEvery(state: GameState, plies: number): void {
  const { nextEvery, ...rest } = flock(state);
  if (!nextEvery) return;
  state.modifierState = { ...state.modifierState, [ID]: { ...rest, every: nextEvery, shift: (nextEvery - (plies % nextEvery)) % nextEvery } satisfies Flock };
}

function plans(state: GameState): Record<string, Square> {
  return flock(state).plans;
}

function withPlans(state: GameState, next: Record<string, Square>): GameState {
  state.modifierState = { ...state.modifierState, [ID]: { ...flock(state), plans: next } satisfies Flock };
  return state;
}

/** The announced hop squares, for the board to show. */
export function getPigeonHops(state: GameState, viewer?: Color): Map<Square, Color> {
  const result = new Map<Square, Color>();
  const planned = plans(state);
  // A Pigeon hidden from the viewer (MOD-D009, MOD-D015) shows no planned hop.
  const hidden = viewer ? getHiddenPieceIds(state, viewer) : new Set<string>();
  for (const piece of state.pieces.values()) {
    if (hidden.has(piece.id)) continue;
    const to = planned[piece.id];
    if (to && piece.type === 'pigeon') result.set(to, piece.color);
  }
  return result;
}

function opponent(color: Color): Color {
  return color === 'white' ? 'black' : 'white';
}

/** Pigeon hops that never take a King or leave either King in check. */
export function safeHops(state: GameState, pigeon: Piece, mover: Color): Square[] {
  // A hop is always a knight jump, even for a Pigeon that may fly this turn.
  const { isFlying: _flying, ...walker } = pigeon;
  return getLegalMovesForPiece(state, walker).filter(to => {
    if (state.pieces.get(to)?.type === 'king') return false;
    const after = hop(cloneState(state), pigeon, to);
    return !isInCheck(after, pigeon.color) && !isInCheck(after, mover);
  });
}

function hop(state: GameState, pigeon: Piece, to: Square): GameState {
  state.pieces.delete(pigeon.square);
  state.pieces.set(to, { ...pigeon, square: to });
  return state;
}

/**
 * MOD-E001: the owner's knights become Pigeons. Every 5 rounds each Pigeon
 * announces a square, then hops there on its own one move later.
 */
export const hatofulGambitDef: ModifierDefinition = {
  id: ID,
  name: 'Hatoful Gambit',
  category: 'E',
  pointCost: 5,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  onActivate(state) {
    const owner = getModifierOwner(state, ID);
    const next = cloneState(state);
    for (const piece of next.pieces.values()) {
      if (piece.type !== 'knight' || (owner && piece.color !== owner)) continue;
      next.pieces.set(piece.square, { ...piece, type: 'pigeon' });
    }
    return next;
  },

  onPostMove(state) {
    const plies = state.moveHistory.length + 1;
    const mover = state.turn;
    const { every = PIGEON_HOP_PLIES, shift = 0, margaret } = flock(state);
    const phase = (plies + shift) % every;

    if (phase === every - PIGEON_WARNING_PLIES) {
      const next = cloneState(state);
      const planned: Record<string, Square> = {};
      const squares: Square[] = [];
      for (const piece of next.pieces.values()) {
        // Only a flock whose side drafted this card hops (Hatchery Pigeons stay put otherwise).
        if (piece.type !== 'pigeon' || !affectsColor(next, ID, piece.color)) continue;
        const options = safeHops(next, piece, mover);
        if (options.length === 0) continue;
        const [idx, prng] = prngPickIndex(next.prngState, options.length);
        next.prngState = prng;
        planned[piece.id] = options[idx];
        squares.push(options[idx]);
      }
      withPlans(next, planned);
      if (squares.length === 0) return next;
      return appendGameEvent(next, {
        ply: plies,
        type: 'modifier',
        modifierId: ID,
        title: 'Hatoful Gambit',
        // One event covers both flocks: no side, so each owner counts it.
        color: null,
        squares,
        message: `The pigeons eye ${squares.join(', ')}. They hop next move.`,
      });
    }

    if (phase !== 0) return state;
    const planned = plans(state);
    if (Object.keys(planned).length === 0) return state;

    let next = withPlans(cloneState(state), {});
    applyNextEvery(next, plies);
    const landed: Square[] = [];
    const notes: string[] = [];
    for (const piece of [...next.pieces.values()]) {
      const to = planned[piece.id];
      if (!to || piece.type !== 'pigeon') continue;
      if (!safeHops(next, piece, mover).includes(to)) {
        notes.push(`The ${piece.color} pigeon on ${piece.square} stays put.`);
        continue;
      }
      const victim = next.pieces.get(to);
      // Story relic: Margaret's Feather stops one hop that would take your piece.
      if (victim && victim.color !== piece.color && (!margaret || piece.id === margaret) && relicReady(next, victim.color, MATCH_RELICS.margaretsFeather)) {
        markRelicUsed(next, victim.color, MATCH_RELICS.margaretsFeather);
        notes.push(`Margaret's Feather stops the ${piece.color} pigeon on ${piece.square}. It stays put.`);
        continue;
      }
      next = hop(next, piece, to);
      landed.push(to);
      notes.push(victim
        ? `The ${piece.color} pigeon hops ${piece.square}-${to} and takes the ${opponent(piece.color)} ${victim.type.replace('_', ' ')}.`
        : `The ${piece.color} pigeon hops ${piece.square}-${to}.`);
    }
    if (notes.length === 0) return next;
    return appendGameEvent(next, {
      ply: plies,
      type: 'modifier',
      modifierId: ID,
      title: 'Hatoful Gambit',
      color: null,
      squares: landed,
      message: notes.join(' '),
    });
  },
};
