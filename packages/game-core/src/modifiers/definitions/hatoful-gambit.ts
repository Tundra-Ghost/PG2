import type { ModifierDefinition } from '../types';
import { getHiddenPieceIds, getVisibleSquares, withoutHiddenPieces } from '../../engine/visibility';
import type { Color, GameState, Piece, Square } from '../../engine/types';
import { appendGameEvent, cloneState } from '../../engine/gameLoop';
import { getLegalMovesForPiece, isInCheck, pieceAttackSquares } from '../../engine/moveGenerator';
import { rulesVersion } from '../../engine/rulesVersions';
import { prngPickIndex } from '../../engine/prng';
import { affectsColor, getModifierOwner } from '../owner';
import { MODIFIER_IDS } from '../ids';
import { MATCH_RELICS, markRelicUsed, relicReady } from '../../engine/relics';
import { quirkOf, quirkValue } from '../../collection/quirks';
import { isMasked } from './masquerade';
import { isCup } from './shell-game';
import { isLightsOut } from './jump-scare';
import { isStuck } from '../../engine/boons';
import { creditExtraCapture } from './moneyball';

const ID = MODIFIER_IDS.hatofulGambit;

/** Quirks (docs/design/modifier-upgrades.md 5.6), for the flock's owner. */
export const HATOFUL_QUIRKS = {
  carrierPigeon: 'quirk:hatoful_carrier',
  homing: 'quirk:hatoful_homing',
  loneBird: 'quirk:hatoful_lone_bird',
} as const;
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
    // A masked enemy Pigeon (MOD-D020), or one under a cup (MOD-D014), shows no ring either:
    // a ring a knight's move away would name it. With no viewer, every mask counts.
    if (isMasked(state, piece) && (!viewer || piece.color !== viewer)) continue;
    if (viewer && isCup(state, piece, viewer)) continue;
    // MOD-D016 Jump Scare: the viewer's own Pigeon is hidden in the dark round, and so is its ring.
    if (viewer && piece.color === viewer && !piece.isRealKing && isLightsOut(state)) continue;
    const to = planned[piece.id];
    if (to && piece.type === 'pigeon') result.set(to, piece.color);
  }
  return result;
}

/**
 * Plies between `color`'s hops: a Story boss's pace when set, else the Quirk's
 * (Homing and Lone Bird), else every 5 rounds.
 */
export function hopEvery(state: GameState, color: Color): number {
  const set = flock(state).every;
  if (set) return set;
  const quirk = quirkOf(state, ID, color);
  if (quirk === HATOFUL_QUIRKS.homing || quirk === HATOFUL_QUIRKS.loneBird || quirk === HATOFUL_QUIRKS.carrierPigeon) return quirkValue(quirk, 'everyRounds') * 2;
  return PIGEON_HOP_PLIES;
}

/** How far a square is from `color`'s back rank, in ranks. */
function fromHome(square: Square, color: Color): number {
  const rank = Number(square.slice(1));
  return color === 'white' ? rank - 1 : 8 - rank;
}

/**
 * The hops a Pigeon may take: safe ones. With Homing, never further from its
 * own back rank. With Carrier Pigeon, never a capture.
 */
function hopOptions(state: GameState, pigeon: Piece, mover: Color): Square[] {
  const options = safeHops(state, pigeon, mover);
  const quirk = quirkOf(state, ID, pigeon.color);
  if (quirk === HATOFUL_QUIRKS.carrierPigeon) return options.filter(to => !state.pieces.has(to));
  if (quirk !== HATOFUL_QUIRKS.homing) return options;
  return options.filter(to => fromHome(to, pigeon.color) <= fromHome(pigeon.square, pigeon.color));
}

/**
 * Carrier Pigeon: true while `color` may still choose its Pigeons' hop
 * squares. That is from the announcement until the owner's last move before
 * the hop, so the opponent always gets one move to see the choice.
 */
function carrierWindowOpen(state: GameState, color: Color): boolean {
  if (quirkOf(state, ID, color) !== HATOFUL_QUIRKS.carrierPigeon || state.turn !== color) return false;
  const { shift = 0 } = flock(state);
  // The move about to be played is ply moveHistory.length + 1. It must not be the hop's own ply.
  return (state.moveHistory.length + 1 + shift) % hopEvery(state, color) !== 0;
}

/** The board `color` sees: hidden enemy pieces and enemy pieces in fog taken off. */
function ownerView(state: GameState, color: Color): GameState {
  const board = withoutHiddenPieces(state, color);
  const visible = getVisibleSquares(board, color);
  if (!visible) return board;
  const next = cloneState(board);
  for (const [sq, p] of [...next.pieces]) if (p.color !== color && !visible.has(sq)) next.pieces.delete(sq);
  return next;
}

function opponent(color: Color): Color {
  return color === 'white' ? 'black' : 'white';
}

/**
 * Pigeon hops that never take a King or leave either King in check. Since rules version 2 a hop
 * never gives check either (manager ruling, 2026-12-14): a hop is the card's doing, so it must not
 * check a King the other side has not had a move to answer. The Pigeon picks another square, or
 * stays put when its announced square would now give check.
 */
export function safeHops(state: GameState, pigeon: Piece, mover: Color): Square[] {
  // Story Boon Sticky Feet: the hop is the card's doing, so a stuck Pigeon stays put.
  if (isStuck(state, pigeon)) return [];
  // A hop is always a knight jump, even for a Pigeon that may fly this turn.
  const { isFlying: _flying, ...walker } = pigeon;
  return getLegalMovesForPiece(state, walker).filter(to => {
    if (state.pieces.get(to)?.type === 'king') return false;
    const after = hop(cloneState(state), pigeon, to);
    if (isInCheck(after, pigeon.color) || isInCheck(after, mover)) return false;
    if (rulesVersion(state, ID) < 2) return true;
    const enemy = opponent(pigeon.color);
    if (!isInCheck(state, enemy)) return !isInCheck(after, enemy);
    // Already in check (the mover just gave it): the hop may not add a checker, the Pigeon or a
    // piece it uncovers.
    const before = checkers(state, enemy);
    return [...checkers(after, enemy)].every(id => before.has(id));
  });
}

/** Ids of the pieces attacking a King of `color`. */
function checkers(state: GameState, color: Color): Set<string> {
  const kings = [...state.pieces.values()].filter(p => p.color === color && p.type === 'king').map(p => p.square);
  const out = new Set<string>();
  for (const piece of state.pieces.values()) {
    if (piece.color === color) continue;
    if (pieceAttackSquares(state, piece).some(sq => kings.includes(sq))) out.add(piece.id);
  }
  return out;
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
  pointCost: 4,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  onActivate(state) {
    const owner = getModifierOwner(state, ID);
    const next = cloneState(state);
    const knights = [...next.pieces.values()].filter(piece => piece.type === 'knight' && (!owner || piece.color === owner));
    // Lone Bird: only the queen-side knight (the one nearest the a-file, then its own back rank).
    const lone = (color: Color) => quirkOf(next, ID, color) === HATOFUL_QUIRKS.loneBird;
    const queenSide = (color: Color) => knights
      .filter(piece => piece.color === color)
      .sort((a, b) => a.square.charCodeAt(0) - b.square.charCodeAt(0) || fromHome(a.square, color) - fromHome(b.square, color))[0];
    for (const piece of knights) {
      if (lone(piece.color) && queenSide(piece.color)?.id !== piece.id) continue;
      next.pieces.set(piece.square, { ...piece, type: 'pigeon' });
    }
    return next;
  },

  onPostMove(state) {
    const plies = state.moveHistory.length + 1;
    const mover = state.turn;
    const { shift = 0, margaret } = flock(state);
    // Each side's flock keeps its own pace (Homing and Lone Bird change it). Without Quirks both match.
    const phase = (color: Color) => (plies + shift) % hopEvery(state, color);
    const hopping = (['white', 'black'] as const).filter(color => phase(color) === 0);
    const planned0 = plans(state);
    const hasPlan = (color: Color) => [...state.pieces.values()].some(p => p.color === color && planned0[p.id]);
    // Carrier Pigeon: the hop is announced when its owner is next to move, so the owner can choose
    // the square before the opponent's last move. That is one ply earlier when the usual time would
    // fall after the owner's own move.
    const carrier = (color: Color) => quirkOf(state, ID, color) === HATOFUL_QUIRKS.carrierPigeon;
    const announcing = (['white', 'black'] as const).filter(color => carrier(color)
      ? (phase(color) === hopEvery(state, color) - PIGEON_WARNING_PLIES - 1 && mover !== color)
        || (phase(color) === hopEvery(state, color) - PIGEON_WARNING_PLIES && !hasPlan(color))
      : phase(color) === hopEvery(state, color) - PIGEON_WARNING_PLIES);
    let next = state;

    const planned = plans(state);
    // Runs whenever a side hops and any plan exists, as before Quirks: plans of captured Pigeons are cleared and a waiting pace starts.
    if (hopping.length > 0 && Object.keys(planned).length > 0) {
      next = cloneState(next);
      const left: Record<string, Square> = {};
      for (const [id, to] of Object.entries(planned)) {
        const piece = [...next.pieces.values()].find(p => p.id === id);
        if (piece && !hopping.includes(piece.color)) left[id] = to;
      }
      withPlans(next, left);
      applyNextEvery(next, plies);
      const landed: Square[] = [];
      const notes: string[] = [];
      const taken: { victim: Piece; by: Color }[] = [];
      for (const piece of [...next.pieces.values()]) {
        const to = planned[piece.id];
        if (!to || piece.type !== 'pigeon' || !hopping.includes(piece.color)) continue;
        if (!hopOptions(next, piece, mover).includes(to)) {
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
        if (victim) taken.push({ victim, by: piece.color });
        landed.push(to);
        notes.push(victim
          ? `The ${piece.color} pigeon hops ${piece.square}-${to} and takes the ${opponent(piece.color)} ${victim.type.replace('_', ' ')}.`
          : `The ${piece.color} pigeon hops ${piece.square}-${to}.`);
      }
      if (notes.length > 0) {
        next = appendGameEvent(next, {
          ply: plies,
          type: 'modifier',
          modifierId: ID,
          title: 'Hatoful Gambit',
          color: null,
          squares: landed,
          message: notes.join(' '),
        });
      }
      // Moneyball counts a piece a hop takes as lost (rules version 3), after the hop's own event.
      for (const { victim, by } of taken) next = creditExtraCapture(next, victim, by);
    }

    if (announcing.length > 0) {
      next = cloneState(next);
      const fresh: Record<string, Square> = {};
      const squares: Square[] = [];
      for (const piece of next.pieces.values()) {
        // Only a flock whose side drafted this card hops (Hatchery Pigeons stay put otherwise).
        if (piece.type !== 'pigeon' || !announcing.includes(piece.color) || !affectsColor(next, ID, piece.color)) continue;
        const options = hopOptions(next, piece, mover);
        if (options.length === 0) continue;
        const [idx, prng] = prngPickIndex(next.prngState, options.length);
        next.prngState = prng;
        fresh[piece.id] = options[idx];
        squares.push(options[idx]);
      }
      // A side announcing again drops its old plans; the other side's stay.
      const kept: Record<string, Square> = {};
      for (const [id, to] of Object.entries(plans(next))) {
        const piece = [...next.pieces.values()].find(p => p.id === id);
        if (piece && !announcing.includes(piece.color)) kept[id] = to;
      }
      withPlans(next, { ...kept, ...fresh });
      if (squares.length > 0) {
        next = appendGameEvent(next, {
          ply: plies,
          type: 'modifier',
          modifierId: ID,
          title: 'Hatoful Gambit',
          // One event covers both flocks: no side, so each owner counts it.
          color: null,
          squares,
          // The choice is offered only when the owner moves next (see carrierWindowOpen).
          message: announcing.some(color => carrier(color) && mover !== color)
            ? `The pigeons eye ${squares.join(', ')}. They hop soon. Carrier Pigeon: the owner may choose new squares first.`
            : `The pigeons eye ${squares.join(', ')}. They hop next move.`,
        });
      }
    }
    return next;
  },

  /**
   * Carrier Pigeon (Quirk): once a hop is announced, its owner may choose the
   * square from the Pigeon's knight moves, on their turn before the opponent's
   * last move. Never a capture. It does not use the move. Both players see it.
   */
  quirkAbility: {
    quirk: HATOFUL_QUIRKS.carrierPigeon,
    label: 'Carrier Pigeon',
    hint: 'Choose where this Pigeon hops. Never a capture. Does not use your move.',
    pieceTypes: ['pigeon'],
    cooldown: 0,
    startsCooldown: () => false,
    entersTarget: false,
    free: true,
    getTargets(state, piece) {
      const planned = plans(state)[piece.id];
      if (!planned || !carrierWindowOpen(state, piece.color)) return [];
      // Worked out on the board the owner sees, on the client and the server alike, so the
      // list never gives away a hidden or fogged piece. The hop itself is checked on the
      // real board when it comes; a square no longer open means the Pigeon stays put.
      const seen = ownerView(state, piece.color);
      return hopOptions(seen, piece, opponent(piece.color)).filter(to => to !== planned);
    },
    apply(state, move) {
      const piece = state.pieces.get(move.from)!;
      const next = cloneState(state);
      withPlans(next, { ...plans(state), [piece.id]: move.to });
      return {
        state: appendGameEvent(next, {
          // No move is added, so the event belongs to the last move played.
          ply: state.moveHistory.length,
          type: 'modifier',
          modifierId: ID,
          title: 'Carrier Pigeon',
          color: move.playerColor,
          // Both squares, so redaction blanks the line if the Pigeon itself is out of the opponent's sight.
          squares: [move.from, move.to],
          message: `Carrier Pigeon: the ${piece.color} pigeon on ${move.from} will hop to ${move.to}.`,
        }),
      };
    },
    notation: (_state, move) => `Carrier ${move.from}-${move.to}`,
    confirmText: (_state, move) => `Send the pigeon on ${move.from} to ${move.to}?`,
  },
};
