import type { ModifierDefinition } from '../types';
import type { Color, GameState, Square } from '../../engine/types';
import { appendGameEvent, boardEventRemovals, cloneState } from '../../engine/gameLoop';
import { MODIFIER_IDS } from '../ids';
import { affectsColor } from '../owner';
import { respawnSquare } from './respawn';

const ID = MODIFIER_IDS.whackAMole;
/** The opponent gets a pawn for every this many enemy pieces you capture. */
export const MOLE_EVERY = 3;

interface SideState {
  /** Enemy piece ids on the board at the start of this side's turn. */
  enemies?: string[];
  /** Enemy pieces this side has captured this game. */
  captured: number;
  /** Pawns handed to the opponent so far. */
  given: number;
}

type MoleState = Partial<Record<Color, SideState>>;

function read(state: GameState): MoleState {
  return (state.modifierState[ID] as MoleState | undefined) ?? {};
}

function opponent(color: Color): Color {
  return color === 'white' ? 'black' : 'white';
}

function side(color: Color): string {
  return color === 'white' ? 'White' : 'Black';
}

/** Real enemy pieces (no Ghosts) on the board. */
function enemyIds(state: GameState, color: Color): string[] {
  return [...state.pieces.values()].filter(p => p.color === opponent(color) && !p.isGhost).map(p => p.id);
}

/** Enemy pieces `color` has captured so far. */
export function getMoleCaptures(state: GameState, color: Color): number {
  return read(state)[color]?.captured ?? 0;
}

/** Captures left until the next pawn pops up for the opponent: 1 to 3. */
export function capturesToNextMole(state: GameState, color: Color): number {
  return MOLE_EVERY - (getMoleCaptures(state, color) % MOLE_EVERY);
}

/**
 * MOD-B021 Whack-A-Mole: every 3rd enemy piece you capture, your opponent
 * gets a pawn on the first empty square of their second rank, from the
 * d-file outward (d, e, c, f, b, g, a, h). It never gives check; with no safe
 * square, none appears that time. A capture is an enemy piece that leaves the
 * board on your move (as for the capture streak); Ghosts never count.
 */
export const whackAMoleDef: ModifierDefinition = {
  id: ID,
  name: 'Whack-A-Mole',
  category: 'B',
  pointCost: -3,
  curseRating: 3,
  activeFor: 'both',
  draftScope: 'owned',
  // After every other card, so a burn or a mine on this move counts too.
  postMoveLast: true,

  // Note the enemy pieces just before the owner's move, after every turn-start effect.
  preMoveApplyOnAbilities: true,
  onPreMoveApply(state, move) {
    const color = move.playerColor;
    if (!affectsColor(state, ID, color)) return { state, move };
    const data = read(state);
    const mine = data[color] ?? { captured: 0, given: 0 };
    const next = { ...state, modifierState: { ...state.modifierState, [ID]: { ...data, [color]: { ...mine, enemies: enemyIds(state, color) } } } };
    return { state: next, move };
  },

  // Online: the enemy id lists stay on the server (they would show hidden pieces). Counts are public.
  redactState(state) {
    const data = read(state);
    const counts = (side?: SideState) => (side ? { captured: side.captured, given: side.given } : undefined);
    return { white: counts(data.white), black: counts(data.black) };
  },

  onPostMove(state, move) {
    const color = move.playerColor;
    if (!affectsColor(state, ID, color)) return state;
    const data = read(state);
    const mine = data[color] ?? { captured: 0, given: 0 };
    const onBoard = new Set([...state.pieces.values()].map(p => p.id));
    // An enemy piece gone from the board altogether (a bribe keeps it on the board),
    // and not taken by a board event (The Storm, Gravity), which is nobody's capture.
    const boardEvents = boardEventRemovals();
    const taken = (mine.enemies ?? []).filter(id => !onBoard.has(id) && !boardEvents.has(id)).length;
    let next = cloneState(state);
    let given = mine.given;
    const captured = mine.captured + taken;
    // No pawn appears once the game is over.
    const due = state.status === 'active' ? Math.floor(captured / MOLE_EVERY) - Math.floor(mine.captured / MOLE_EVERY) : 0;
    const popped: Square[] = [];
    let missed = 0;
    for (let i = 0; i < due; i++) {
      // The opponent moves next: the new pawn may never give check to the mover.
      const sq = respawnSquare(next, opponent(color));
      if (!sq) {
        missed++;
        continue;
      }
      given++;
      next.pieces.set(sq, { id: `mole-${opponent(color)}-${given}`, type: 'pawn', color: opponent(color), square: sq, cooldowns: {} });
      popped.push(sq);
    }
    next.modifierState = { ...next.modifierState, [ID]: { ...data, [color]: { captured, given, enemies: enemyIds(next, color) } } };
    if (popped.length === 0 && missed === 0) return next;
    next = appendGameEvent(next, {
      ply: state.moveHistory.length + 1,
      type: 'modifier',
      modifierId: ID,
      title: 'Whack-A-Mole',
      message: popped.length
        ? `A ${side(opponent(color))} pawn pops up on ${popped.join(', ')}.`
        : `No room on ${side(opponent(color))}'s second rank. No pawn pops up.`,
      ...(popped.length ? { squares: popped } : {}),
    });
    return next;
  },
};
