import type { ModifierDefinition } from '../types';
import type { Color, GameState, Piece, PieceType } from '../../engine/types';
import { appendGameEvent, cloneState } from '../../engine/gameLoop';
import { isInCheck, pieceAttackSquares } from '../../engine/moveGenerator';
import { prngPickIndex, prngStep } from '../../engine/prng';
import { rulesVersion } from '../../engine/rulesVersions';
import { MODIFIER_IDS } from '../ids';
import { affectsColor } from '../owner';
import { getShownType } from './sus';

const ID = MODIFIER_IDS.traitor;

/** Defection can start once both sides have made 10 moves. */
export const TRAITOR_EARLIEST_TURN = 21;
/** Chance per owner turn, once eligible, that a traitor is chosen. */
export const TRAITOR_CHANCE = 0.25;

type TraitorPhase = 'waiting' | 'warned' | 'done';
/** `hesitated`: rules version 4, a piece already stayed loyal once this game. */
type TraitorState = Partial<Record<Color, { phase: TraitorPhase; pieceId?: string; hesitated?: boolean }>>;

function readState(state: GameState): TraitorState {
  return (state.modifierState[ID] as TraitorState | undefined) ?? {};
}

function writeState(state: GameState, color: Color, value: TraitorState[Color]): void {
  // A hesitation is remembered for the whole game (rules version 4).
  const hesitated = readState(state)[color]?.hesitated;
  state.modifierState[ID] = { ...readState(state), [color]: hesitated && value ? { ...value, hesitated } : value };
}

function label(color: Color): string {
  return color === 'white' ? 'White' : 'Black';
}

/**
 * Never a traitor in rules version 2: the Queen (an Amazon too), rooks, the pieces
 * that replaced a rook, and the Bodyguard (a guard, not a light piece).
 */
const NEVER_V2 = new Set<PieceType>(['queen', 'rook', 'chancellor', 'cannon', 'grasshopper', 'bodyguard']);

/**
 * Rules version 2 (Phase 2 balance): a random knight, bishop or other light piece of
 * `color` (every piece but the King, a NEVER_V2 piece or a pawn: Pigeons, the
 * Archbishop, Camels, Elephants, Nightriders, Royal Guards). If none is left, a
 * random pawn. Version 1: any non-king, non-pawn piece, then a pawn.
 * Eggs and Ghosts are never picked.
 */
function pickTraitor(state: GameState, color: Color, prngState: number): [Piece | null, number] {
  const lightOnly = rulesVersion(state, ID) >= 2;
  const kingSafe = rulesVersion(state, ID) >= 3;
  const own = Array.from(state.pieces.values()).filter(p =>
    p.color === color && p.type !== 'king' && p.type !== 'egg' && !p.isGhost && !(lightOnly && NEVER_V2.has(p.type))
    && !(kingSafe && wouldCheck(state, p)));
  const pieces = own.filter(p => p.type !== 'pawn');
  const candidates = pieces.length > 0 ? pieces : own;
  if (candidates.length === 0) return [null, prngState];
  const [idx, next] = prngPickIndex(prngState, candidates.length);
  return [candidates[idx], next];
}

/**
 * Rules version 3 (manager ruling, 2026-12-14): a piece whose defection would check its old
 * side's King is never picked, and a warned piece that would check when its time comes stays
 * loyal and the search starts again (King rule: a card never checks a King on its own).
 */
function wouldCheck(state: GameState, piece: Piece): boolean {
  const next = cloneState(state);
  const opponent: Color = piece.color === 'white' ? 'black' : 'white';
  next.pieces.set(piece.square, { ...piece, color: opponent, isTraitor: false });
  if (!isInCheck(next, piece.color)) return false;
  // Already in check from the opponent's move: only a new checker counts.
  const before = checkers(state, piece.color);
  return [...checkers(next, piece.color)].some(id => !before.has(id));
}

/** Ids of the pieces attacking a King of `color`. */
function checkers(state: GameState, color: Color): Set<string> {
  const kings = [...state.pieces.values()].filter(p => p.color === color && p.type === 'king').map(p => p.square);
  const out = new Set<string>();
  for (const p of state.pieces.values()) {
    if (p.color !== color && pieceAttackSquares(state, p).some(sq => kings.includes(sq))) out.add(p.id);
  }
  return out;
}

function warn(state: GameState, color: Color): GameState {
  const [roll, afterRoll] = prngStep(state.prngState);
  const next = cloneState(state);
  next.prngState = afterRoll;
  if (roll >= TRAITOR_CHANCE) return next;

  const [traitor, afterPick] = pickTraitor(next, color, afterRoll);
  next.prngState = afterPick;
  if (!traitor) return next;

  next.pieces.set(traitor.square, { ...traitor, isTraitor: true });
  writeState(next, color, { phase: 'warned', pieceId: traitor.id });
  return appendGameEvent(next, {
    ply: state.moveHistory.length + 1,
    type: 'modifier',
    modifierId: ID,
    title: 'Traitor',
    // Name what the opponent sees, so a Sus disguise is not given away.
    message: `${label(color)}'s ${getShownType(state, traitor, color === 'white' ? 'black' : 'white')} on ${traitor.square} is acting sus. It defects next turn.`,
  });
}

function defect(state: GameState, color: Color, pieceId: string): GameState {
  const traitor = Array.from(state.pieces.values()).find(p => p.id === pieceId);
  const next = cloneState(state);
  if (!traitor || traitor.color !== color) {
    // Captured or traded before it could defect. Look for a new one later.
    writeState(next, color, { phase: 'waiting' });
    return next;
  }

  if (rulesVersion(state, ID) >= 3 && wouldCheck(state, traitor)) {
    // It would check the King it served: it stays loyal, the mark goes, and the search starts
    // again (so parking the King on its line cannot dodge the curse for good).
    next.pieces.set(traitor.square, { ...traitor, isTraitor: false });
    // Rules version 4 (balance, 2026-12-14): the search starts again only once. A second
    // hesitation ends the curse.
    const ends = rulesVersion(state, ID) >= 4 && readState(state)[color]?.hesitated === true;
    writeState(next, color, ends ? { phase: 'done' } : { phase: 'waiting', hesitated: true });
    const shown = getShownType(state, traitor, color === 'white' ? 'black' : 'white');
    return appendGameEvent(next, {
      ply: state.moveHistory.length + 1,
      type: 'modifier',
      modifierId: ID,
      title: 'Traitor',
      message: ends
        ? `${label(color)}'s ${shown} on ${traitor.square} hesitates again and stays loyal. The curse ends.`
        : `${label(color)}'s ${shown} on ${traitor.square} hesitates and stays loyal. The search for a traitor starts again.`,
    });
  }
  const opponent: Color = color === 'white' ? 'black' : 'white';
  next.pieces.set(traitor.square, { ...traitor, color: opponent, isTraitor: false });
  if (traitor.type === 'rook') {
    const homeRank = color === 'white' ? '1' : '8';
    if (traitor.square === `h${homeRank}`) next.flags.castlingRights[color].kingSide = false;
    if (traitor.square === `a${homeRank}`) next.flags.castlingRights[color].queenSide = false;
  }
  writeState(next, color, { phase: 'done' });

  const remaining = Array.from(next.pieces.values()).filter(p => p.color === color).length;
  return appendGameEvent(next, {
    ply: state.moveHistory.length + 1,
    type: 'modifier',
    modifierId: ID,
    title: 'Traitor',
    message: `${label(color)}'s ${traitor.type} was The Traitor. ${remaining} pieces remain.`,
  });
}

export const traitorDef: ModifierDefinition = {
  id: ID,
  name: 'They Were The Traitor',
  category: 'B',
  pointCost: -3,
  curseRating: 3,
  activeFor: 'both',
  draftScope: 'owned',

  onTurnStart(state) {
    const color = state.turn;
    if (!affectsColor(state, ID, color)) return state;

    const mine = readState(state)[color] ?? { phase: 'waiting' as const };
    if (mine.phase === 'done') return state;
    if (mine.phase === 'warned' && mine.pieceId) return defect(state, color, mine.pieceId);
    if (state.turnNumber < TRAITOR_EARLIEST_TURN) return state;
    return warn(state, color);
  },
};
