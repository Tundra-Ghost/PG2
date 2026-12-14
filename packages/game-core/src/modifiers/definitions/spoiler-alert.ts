import { isFreeAbility } from '../../engine/abilities';
import type { ModifierDefinition } from '../types';
import type { Color, GameState, Move, Piece, Square } from '../../engine/types';
import { appendGameEvent, buildMove } from '../../engine/gameLoop';
import { prngPickIndex } from '../../engine/prng';
import { rulesVersion } from '../../engine/rulesVersions';
import { chessEngine } from '../../engine/ChessEngine';
import { isInCheck } from '../../engine/moveGenerator';
import { getHiddenPieceIds, getVisibleSquares } from '../../engine/visibility';
import { MODIFIER_IDS } from '../ids';

const ID = MODIFIER_IDS.spoilerAlert;

/** Rules version 2: each side's chance that its move must mark a piece. */
export const SPOILER_START_CHANCE = 10;
/** Rules version 2: the chance grows by this much after each roll that did not fire. */
export const SPOILER_CHANCE_STEP = 5;

/** Rules version 2: each side's Spoiler chance (percent), whether its current move owes a mark, and the turn it last rolled. */
interface SpoilerRoll {
  chance?: Partial<Record<Color, number>>;
  due?: Partial<Record<Color, boolean>>;
  rolledTurn?: Partial<Record<Color, number>>;
}

/** The piece each side marked to move next, by id; rules version 2 adds the rolls. */
type SpoilerState = Partial<Record<Color, string>> & { roll?: SpoilerRoll };

function marks(state: GameState): SpoilerState {
  return (state.modifierState[ID] as SpoilerState | undefined) ?? {};
}

/** Rules version 2: a mark is owed only when that side's Spoiler fired. Version 1 marked with every move. */
function rolls(state: GameState): boolean {
  return rulesVersion(state, ID) >= 2;
}

function chanceOf(state: GameState, color: Color): number {
  return marks(state).roll?.chance?.[color] ?? SPOILER_START_CHANCE;
}

function isDue(state: GameState, color: Color): boolean {
  return marks(state).roll?.due?.[color] === true;
}

/**
 * Rules version 2: each side's current Spoiler chance (percent) and whether its Spoiler
 * has fired for the move it is about to make, for the status line. Null without the card
 * or on rules version 1, where every move marks.
 */
export function getSpoilerChances(state: GameState): Record<Color, { chance: number; due: boolean }> | null {
  if (!inPlay(state) || !rolls(state)) return null;
  return {
    white: { chance: chanceOf(state, 'white'), due: isDue(state, 'white') },
    black: { chance: chanceOf(state, 'black'), due: isDue(state, 'black') },
  };
}

function inPlay(state: GameState): boolean {
  return state.activeModifiers.some(mod => mod.id === ID);
}

function findPiece(state: GameState, id: string | undefined): Piece | null {
  if (!id) return null;
  for (const piece of state.pieces.values()) if (piece.id === id) return piece;
  return null;
}

/** True when Spoiler Alert asks the player to mark a piece with this move. */
export function needsSpoilerMark(state: GameState, move: Move): boolean {
  if (!inPlay(state) || state.status !== 'active') return false;
  if (isFreeAbility(state, move)) return false;
  // Rules version 2: only when this side's Spoiler fired at the start of its turn.
  return !rolls(state) || isDue(state, move.playerColor);
}

/**
 * The piece `color` must move this turn, or null when it is free: no mark,
 * the marked piece is gone, the side is in check (the mark is cancelled), or
 * the marked piece has no legal move.
 */
export function getSpoilerBinding(state: GameState, color: Color): Piece | null {
  if (!inPlay(state) || state.status !== 'active') return null;
  const piece = findPiece(state, marks(state)[color]);
  if (!piece || piece.color !== color || isInCheck(state, color)) return null;
  const free = { ...state, modifierState: { ...state.modifierState, [ID]: { ...marks(state), [color]: undefined } } };
  const canMove = chessEngine.getLegalMoves(state, piece.square).some(to =>
    chessEngine.validateMove(free, { ...buildMove(state, piece.square, to), playerColor: color }).valid,
  );
  return canMove ? piece : null;
}

/** Marked pieces `viewer` may see, with their side. */
export function getSpoilerMarks(state: GameState, viewer: Color | null): { square: Square; color: Color }[] {
  if (!inPlay(state) || state.status !== 'active') return [];
  const hidden = viewer ? getHiddenPieceIds(state, viewer) : new Set<string>();
  const visible = viewer ? getVisibleSquares(state, viewer) : null;
  const out: { square: Square; color: Color }[] = [];
  for (const color of ['white', 'black'] as const) {
    const piece = findPiece(state, marks(state)[color]);
    if (!piece || piece.color !== color || hidden.has(piece.id)) continue;
    if (viewer && piece.color !== viewer && visible && !visible.has(piece.square)) continue;
    out.push({ square: piece.square, color });
  }
  return out;
}

/**
 * Bots: mark the own piece (one already on the board) with the most moves
 * after this move, so a bot is not tied to the piece it just moved.
 */
export function withBotSpoiler(state: GameState, move: Move | null): Move | null {
  if (!move || move.spoiler !== undefined || !needsSpoilerMark(state, move)) return move;
  const after = chessEngine.applyMove(state, move);
  if (after.moveHistory.length === state.moveHistory.length) return move;
  const before = new Set([...state.pieces.values()].filter(p => p.color === move.playerColor).map(p => p.id));
  let best: { id: string; count: number } | null = null;
  for (const piece of after.pieces.values()) {
    if (!before.has(piece.id)) continue;
    const count = chessEngine.getLegalMoves(after, piece.square).length - (piece.type === 'king' ? 8 : 0);
    if (!best || count > best.count) best = { id: piece.id, count };
  }
  const square = best && [...state.pieces.values()].find(p => p.id === best.id)?.square;
  return square ? { ...move, spoiler: square } : move;
}

/**
 * MOD-D019: with each move a player marks the piece they will move next
 * (Move.spoiler, the piece's square before the move, so a replayed save or an
 * online move names the same piece; the card state then holds that piece's id). Both
 * players see the mark. The next move must be that piece, unless the side is
 * in check or the piece has no legal move. A move sent without a mark (bots,
 * a takeover, a timeout) marks the piece that moved.
 */
export const spoilerAlertDef: ModifierDefinition = {
  id: ID,
  name: 'Spoiler Alert',
  category: 'D',
  pointCost: 3,
  curseRating: 1,
  activeFor: 'both',
  draftScope: 'shared',

  // A marked piece must move: no turn spent without a move (shooing Gerald, the streak payoff).
  blocksPass(state) {
    const bound = getSpoilerBinding(state, state.turn);
    return bound ? `Spoiler Alert: you said you would move your ${bound.type.replace('_', ' ')} on ${bound.square}.` : null;
  },

  onPreMoveValidate(state, move) {
    // A Bandersnatch echo is the card's doing: the mark binds only the player's own move.
    if (move.echo) return { blocked: false };
    // Rules version 2: a mark still binds the next move even when this move owes no new one.
    const binds = rolls(state) && inPlay(state) && state.status === 'active' && !isFreeAbility(state, move);
    if (!binds && !needsSpoilerMark(state, move)) return { blocked: false };
    if (move.spoiler !== undefined && needsSpoilerMark(state, move)) {
      const marked = state.pieces.get(move.spoiler as Square);
      if (!marked || marked.color !== move.playerColor) return { blocked: true, reason: 'Spoiler Alert: mark one of your own pieces.' };
    }
    const bound = getSpoilerBinding(state, move.playerColor);
    if (bound && bound.square !== move.from) {
      return { blocked: true, reason: `Spoiler Alert: you said you would move your ${bound.type.replace('_', ' ')} on ${bound.square}.` };
    }
    return { blocked: false };
  },

  // Rules version 2: at the start of each turn the side to move rolls its Spoiler chance with
  // the match's seeded randomness. If it fires, this move must mark a piece and the chance
  // goes back to 10%; if not, the chance grows by 5 points. A side still owing a mark (its
  // turn was skipped) does not roll again, and a turn rolls once even if it starts twice (a reload).
  onTurnStart(state) {
    if (!rolls(state) || state.status !== 'active') return state;
    const color = state.turn;
    const current = marks(state);
    const roll = current.roll ?? {};
    if (isDue(state, color) || roll.rolledTurn?.[color] === state.turnNumber) return state;
    const [pick, prngState] = prngPickIndex(state.prngState, 100);
    const chance = chanceOf(state, color);
    const fired = pick < chance;
    const nextRoll: SpoilerRoll = {
      chance: { ...roll.chance, [color]: fired ? SPOILER_START_CHANCE : Math.min(100, chance + SPOILER_CHANCE_STEP) },
      due: { ...roll.due, [color]: fired },
      rolledTurn: { ...roll.rolledTurn, [color]: state.turnNumber },
    };
    const next: GameState = { ...state, prngState, modifierState: { ...state.modifierState, [ID]: { ...current, roll: nextRoll } } };
    if (!fired) return next;
    const side = color === 'white' ? 'White' : 'Black';
    return appendGameEvent(next, {
      ply: state.moveHistory.length + 1,
      type: 'modifier',
      modifierId: ID,
      title: 'Spoiler Alert',
      color,
      // One short line under the board at 360, with a player's name in place of the side (#1201).
      message: `${side} marks a piece.`,
    });
  },

  // A non-free ability is a move too, so its mark is stored (#238).
  preMoveApplyOnAbilities: true,
  onPreMoveApply(state, move) {
    if (rolls(state) && inPlay(state) && state.status === 'active' && !isFreeAbility(state, move)) {
      const color = move.playerColor;
      const current = marks(state);
      if (!isDue(state, color)) {
        // No Spoiler this move: a mark this move was bound by is used up.
        if (!current[color]) return { state, move };
        const { [color]: _used, ...rest } = current;
        return { state: { ...state, modifierState: { ...state.modifierState, [ID]: rest } }, move };
      }
      // The Spoiler fired: mark the piece (or, without a mark, the piece that moves) and settle the debt.
      const id = state.pieces.get((move.spoiler ?? move.from) as Square)?.id;
      const roll = { ...current.roll, due: { ...current.roll?.due, [color]: false } };
      const { [color]: _old, ...others } = current;
      // No piece to mark (a move sent without a square): the old, used mark goes anyway.
      const nextMarks: SpoilerState = { ...others, roll, ...(id ? { [color]: id } : {}) };
      return { state: { ...state, modifierState: { ...state.modifierState, [ID]: nextMarks } }, move };
    }
    if (!needsSpoilerMark(state, move)) return { state, move };
    // Without a mark, the piece that moves is marked.
    const id = state.pieces.get((move.spoiler ?? move.from) as Square)?.id;
    if (!id) return { state, move };
    return { state: { ...state, modifierState: { ...state.modifierState, [ID]: { ...marks(state), [move.playerColor]: id } } }, move };
  },

  // Online: an enemy mark on a piece the viewer cannot see is left out.
  redactState(state, viewer) {
    // The rolls (chances, who owes a mark) are public: both sides see them.
    const out: SpoilerState = marks(state).roll ? { roll: marks(state).roll } : {};
    const own = marks(state)[viewer];
    if (own) out[viewer] = own;
    const enemy: Color = viewer === 'white' ? 'black' : 'white';
    if (getSpoilerMarks(state, viewer).some(mark => mark.color === enemy)) out[enemy] = marks(state)[enemy];
    return out;
  },
};
