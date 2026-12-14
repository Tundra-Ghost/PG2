import type { ModifierDefinition } from '../types';
import { appendGameEvent, cloneState } from '../../engine/gameLoop';
import { isSwampSquare, SWAMP_SQUARES } from './swamp';
import { MODIFIER_IDS } from '../ids';
import { bootsReady } from '../../engine/relics';
import { useBoots } from '../boots';
import { rulesVersion } from '../../engine/rulesVersions';
import { getActiveAbility } from '../../engine/abilities';
import { lineSquares } from '../../engine/hops';
import type { GameState, Move, Piece, Square } from '../../engine/types';

const ID = MODIFIER_IDS.thisIsMySwamp;

// onTurnEnd ticks once at the end of the entry turn, so 3 ticks leave
// two full blocked turns for the knight (same pattern as Winter).
const KNIGHT_TRAP_TICKS = 3;

/**
 * Leapers cannot make a 1-square move, so the Swamp traps them instead
 * (MOD-E011 Camel and MOD-E012 Grasshopper too; every hop is at least 2 squares).
 * The MOD-E020 Elephant can step 1 square, so it is not trapped.
 */
const LEAPERS = new Set(['knight', 'pigeon', 'camel', 'grasshopper']);
/** MOD-E019 Nightriders are trapped like knights, and leave the Swamp with a single jump. */
const KNIGHT_JUMP_DISTANCE = 2;

/**
 * True when this piece moves like a leaper on this move. A Grasshopper under
 * Hopscotch rules v2 also slides like a rook: only its hops (a piece in between)
 * count as leaps. Its slides follow the 1-square rule and do not trap it.
 */
function leaps(state: GameState, piece: Piece, from: Square, to: Square): boolean {
  if (!LEAPERS.has(piece.type)) return false;
  if (piece.type !== 'grasshopper' || rulesVersion(state, MODIFIER_IDS.hopscotch) < 2) return true;
  const df0 = Math.abs(to.charCodeAt(0) - from.charCodeAt(0));
  const dr0 = Math.abs(Number(to[1]) - Number(from[1]));
  // Its rook moves are straight, so a diagonal move is always a hop.
  if (df0 !== 0 && dr0 !== 0) return true;
  // Straight: a hop has a piece in between. In onPostMove the hopped piece is normally still there,
  // since a hop never captures it. A card that removes it first would make the hop read as a slide.
  const df = Math.sign(to.charCodeAt(0) - from.charCodeAt(0));
  const dr = Math.sign(Number(to[1]) - Number(from[1]));
  for (const sq of lineSquares(state, from, df, dr)) {
    if (sq === to) return false;
    if (state.pieces.has(sq)) return true;
  }
  return false;
}

function distance(from: string, to: string): number {
  const df = Math.abs(from.charCodeAt(0) - to.charCodeAt(0));
  const dr = Math.abs(from.charCodeAt(1) - to.charCodeAt(1));
  return Math.max(df, dr);
}

/**
 * Rules version 2 (manager ruling, 2026-12-14): an ability that leaves its own piece where it is
 * (a shot, a declared confession, a pull: FOR THE EMPEROR, Forgive Me, GET OVER HERE!, and any
 * ability marked entersTarget false) is not a move out of the Swamp, so the 1-square rule does
 * not limit it. A piece stuck in the mud still cannot act.
 */
const IN_PLACE_ABILITIES = new Set<string>([MODIFIER_IDS.forTheEmperor, MODIFIER_IDS.forgiveMe, MODIFIER_IDS.getOverHere]);

function staysInPlace(state: GameState, move: Move): boolean {
  if (!move.ability || rulesVersion(state, ID) < 2) return false;
  return IN_PLACE_ABILITIES.has(move.ability) || getActiveAbility(state, move.ability, move.playerColor)?.entersTarget === false;
}

export const thisIsMySwampDef: ModifierDefinition = {
  id: ID,
  name: 'This Is My Swamp',
  category: 'A',
  pointCost: 2,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'shared',

  onActivate(state) {
    const next = cloneState(state);
    for (const square of SWAMP_SQUARES) {
      const tile = next.tiles.get(square) ?? { square, effects: [] };
      next.tiles.set(square, { ...tile, isSwamp: true });
    }
    return next;
  },

  onPreMoveValidate(state, move) {
    if (staysInPlace(state, move)) return { blocked: (state.pieces.get(move.from)?.cooldowns[ID] ?? 0) > 0, reason: 'That piece is stuck in the Swamp.' };
    const piece = state.pieces.get(move.from);
    if (!piece) return { blocked: false };

    if ((piece.cooldowns[ID] ?? 0) > 0) {
      return { blocked: true, reason: 'That piece is stuck in the Swamp.' };
    }

    // Knights cannot make a 1-square move, so once free they leap out normally.
    // Ability moves (a knight moving like a rook) get no such pass.
    const exempt = !move.ability && (
      leaps(state, piece, move.from, move.to)
      || (piece.type === 'nightrider' && distance(move.from, move.to) <= KNIGHT_JUMP_DISTANCE)
    );
    if (!exempt && isSwampSquare(move.from) && distance(move.from, move.to) > 1) {
      // Wellington Boots: the first time, the piece walks out (used up in onPostMove).
      if (bootsReady(state, piece.color)) return { blocked: false };
      return { blocked: true, reason: 'In the Swamp a piece moves only 1 square.' };
    }

    return { blocked: false };
  },

  onPostMove(state, move) {
    if (staysInPlace(state, move)) return state;
    // A long move out of the Swamp (an ability move too) only happens with the Boots: use them up.
    const mover = move.ability ? undefined : state.pieces.get(move.to);
    const exempt = !!mover && (leaps(state, mover, move.from, move.to) || (mover.type === 'nightrider' && distance(move.from, move.to) <= KNIGHT_JUMP_DISTANCE));
    if (!exempt && isSwampSquare(move.from) && distance(move.from, move.to) > 1 && bootsReady(state, move.playerColor)) {
      return useBoots(state, move.playerColor, move.from, 'Swamp');
    }
    const piece = state.pieces.get(move.to);
    if (!piece || (!leaps(state, piece, move.from, move.to) && piece.type !== 'nightrider')) return state;
    if (!isSwampSquare(move.to) || isSwampSquare(move.from)) return state;
    if (bootsReady(state, piece.color)) return useBoots(state, piece.color, move.to, 'Swamp');

    const next = cloneState(state);
    next.pieces.set(move.to, {
      ...piece,
      cooldowns: { ...piece.cooldowns, [ID]: KNIGHT_TRAP_TICKS },
    });
    return appendGameEvent(next, {
      ply: state.moveHistory.length + 1,
      type: 'modifier',
      modifierId: ID,
      title: 'Swamp',
      message: `The ${piece.color} ${piece.type} is stuck in the Swamp for 2 turns.`,
    });
  },

  onTurnEnd(state) {
    const next = cloneState(state);
    for (const [sq, piece] of next.pieces) {
      if (piece.color !== state.turn) continue;
      const cd = piece.cooldowns[ID] ?? 0;
      if (cd <= 0) continue;
      const cooldowns = { ...piece.cooldowns };
      if (cd <= 1) delete cooldowns[ID];
      else cooldowns[ID] = cd - 1;
      next.pieces.set(sq, { ...piece, cooldowns });
    }
    return next;
  },
};
