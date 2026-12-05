import type { ModifierDefinition } from '../modifiers/types';
import type { Color, GameState, Piece, Square } from './types';
import { appendGameEvent, cloneState } from './gameLoop';
import { isInCheck } from './moveGenerator';
import { boardShape, fileIndex, lastRankIndex, pawnStartRankIndex, rankIndex, squareAt } from './board';
import { pendingBossChoice } from './bossChoice';
import { getHiddenPieceIds, getVisibleSquares } from './visibility';

/**
 * Story Match Napkins (docs/design/story-run-shop.md section 3): one-use tricks
 * Viktor plays during a match, on his turn, before his move. A match only has
 * them when the Story setup turns them on (`withNapkins`), so no other mode can
 * meet one. A played Napkin is the replay action `{ t: 'napkin', id, targets }`.
 *
 * Rules for all: one per match; not while in check; never touches a King; never
 * gives check by itself; does not use the move unless its rule says so.
 */

export const MATCH_NAPKINS = {
  pepTalk: 'napkin:pep-talk',
  shoelaceTie: 'napkin:shoelace-tie',
  umbrella: 'napkin:umbrella',
  fogLifter: 'napkin:fog-lifter',
} as const;

/** A Napkin effect in play. It ends when `endsOn`'s next turn starts. */
export interface NapkinEffect {
  id: string;
  /** The piece it acts on, by id. */
  pieceId?: string;
  endsOn: Color;
}

export interface MatchNapkins {
  /** The side that may play Napkins (Viktor). */
  side: Color;
  /** The Napkin played this match, if any. One per match. */
  played: string | null;
  effects: NapkinEffect[];
}

/** Event ids in the feed: `NAPKIN-<id>`. */
export const napkinEventId = (id: string) => `NAPKIN-${id}`;

const NAMES: Record<string, string> = {
  [MATCH_NAPKINS.pepTalk]: 'Pep Talk',
  [MATCH_NAPKINS.shoelaceTie]: 'Shoelace Tie',
  [MATCH_NAPKINS.umbrella]: 'Umbrella',
  [MATCH_NAPKINS.fogLifter]: 'Fog Lifter',
};

/** Match Napkins the engine can play. */
export const ENGINE_NAPKINS: ReadonlySet<string> = new Set(Object.values(MATCH_NAPKINS));

const other = (c: Color): Color => (c === 'white' ? 'black' : 'white');
const isKing = (p: Piece) => p.type === 'king' || Boolean(p.isRealKing);

/** Turns Napkins on for `side` in a Story match. */
export function withNapkins(state: GameState, side: Color | undefined): GameState {
  if (!side) return state;
  return { ...state, napkins: { side, played: null, effects: [] } };
}

function effectOf(state: GameState, id: string): NapkinEffect | undefined {
  return state.napkins?.effects.find(e => e.id === id);
}

/** Why `side` cannot play a Napkin now, or null. Bosses and House Rules may add blockers later. */
export function napkinBlocker(state: GameState): string | null {
  const n = state.napkins;
  if (!n) return 'No Napkins in this match.';
  if (state.status !== 'active') return 'The match is over.';
  if (state.turn !== n.side) return 'Play a Napkin on your turn.';
  if (n.played) return 'One Napkin per match.';
  if (pendingBossChoice(state)) return 'Not now.';
  if (isInCheck(state, n.side)) return 'Not while in check.';
  return null;
}

/** Why this Napkin cannot go on these targets, or null. */
export function napkinTargetError(state: GameState, id: string, targets: readonly Square[]): string | null {
  const side = state.napkins!.side;
  const one = targets.length === 1 ? state.pieces.get(targets[0]) : undefined;
  switch (id) {
    case MATCH_NAPKINS.pepTalk:
      return one && one.color === side && one.type === 'pawn' ? null : 'Pick one of your pawns.';
    case MATCH_NAPKINS.shoelaceTie:
      return one && one.color !== side && !isKing(one) ? null : 'Pick an enemy piece that is not the King.';
    case MATCH_NAPKINS.umbrella:
      return one && one.color === side && !isKing(one) ? null : 'Pick one of your pieces that is not the King.';
    case MATCH_NAPKINS.fogLifter: {
      if (targets.length) return 'Fog Lifter takes no target.';
      const fogged = getVisibleSquares(state, side) !== null || getHiddenPieceIds(state, side).size > 0;
      return fogged ? null : 'Nothing is hidden.';
    }
    default:
      return 'That Napkin is not played in a match.';
  }
}

/** Plays a Match Napkin. Null when it cannot be played now or on these targets. */
export function playMatchNapkin(state: GameState, id: string, targets: readonly Square[]): GameState | null {
  if (napkinBlocker(state) || napkinTargetError(state, id, targets)) return null;
  const side = state.napkins!.side;
  const piece = targets.length ? state.pieces.get(targets[0]) : undefined;
  let effect: NapkinEffect;
  let message: string;
  switch (id) {
    case MATCH_NAPKINS.pepTalk:
      effect = { id, pieceId: piece!.id, endsOn: other(side) };
      message = `The ${targets[0]} pawn may move one extra square forward this move.`;
      break;
    case MATCH_NAPKINS.shoelaceTie:
      effect = { id, pieceId: piece!.id, endsOn: side };
      message = `The ${piece!.type} on ${targets[0]} cannot move on its next turn.`;
      break;
    case MATCH_NAPKINS.umbrella:
      effect = { id, pieceId: piece!.id, endsOn: side };
      message = `The ${piece!.type} on ${targets[0]} cannot be captured on the next move.`;
      break;
    default:
      effect = { id, endsOn: side };
      message = 'Everything hidden is shown until your next turn.';
  }
  const next = cloneState(state);
  next.napkins = { ...state.napkins!, played: id, effects: [...state.napkins!.effects, effect] };
  return appendGameEvent(next, { ply: state.moveHistory.length + 1, type: 'modifier', modifierId: napkinEventId(id), title: NAMES[id] ?? id, message, squares: [...targets], color: side });
}

/** Fog Lifter: `viewer` sees everything right now. */
export function fogLifted(state: GameState, viewer: Color): boolean {
  return state.napkins?.side === viewer && Boolean(effectOf(state, MATCH_NAPKINS.fogLifter));
}

/**
 * Pep Talk: the chosen pawn's extra forward step. One square past its normal
 * reach (2, or 3 from its starting rank), every square on the way empty,
 * never onto its last rank.
 */
export function napkinMoves(state: GameState, piece: Piece): Square[] {
  const pep = effectOf(state, MATCH_NAPKINS.pepTalk);
  if (!pep || pep.pieceId !== piece.id || piece.type !== 'pawn') return [];
  const shape = boardShape(state);
  const dir = piece.color === 'white' ? 1 : -1;
  const reach = (rankIndex(piece.square) === pawnStartRankIndex(shape, piece.color) ? 2 : 1) + 1;
  const file = fileIndex(piece.square);
  let rank = rankIndex(piece.square);
  for (let step = 1; step <= reach; step++) {
    rank += dir;
    const sq = squareAt(shape, file, rank);
    if (!sq || state.pieces.has(sq) || state.tiles.get(sq)?.isVoid) return [];
  }
  const last = piece.color === 'white' ? lastRankIndex(shape) : 0;
  if (rank === last) return [];
  return [squareAt(shape, file, rank)!];
}

/** The hidden definition that carries Napkin effects through the move pipeline. */
export const napkinRulesDef: ModifierDefinition = {
  id: 'STORY-NAPKINS',
  name: 'Napkins',
  category: 'E',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',

  // Effects end when their side's next turn starts.
  onTurnStart(state) {
    const n = state.napkins;
    if (!n || !n.effects.some(e => e.endsOn === state.turn)) return state;
    return { ...state, napkins: { ...n, effects: n.effects.filter(e => e.endsOn !== state.turn) } };
  },

  onPreMoveValidate(state, move) {
    const n = state.napkins;
    if (!n || move.playerColor === n.side) return { blocked: false };
    const tie = effectOf(state, MATCH_NAPKINS.shoelaceTie);
    // A tie never holds a piece its side needs to answer check.
    if (tie && state.pieces.get(move.from)?.id === tie.pieceId && !isInCheck(state, move.playerColor)) return { blocked: true, reason: 'Its shoelaces are tied.' };
    const umbrella = effectOf(state, MATCH_NAPKINS.umbrella);
    if (umbrella) {
      const target = state.pieces.get(move.to);
      if (target?.id === umbrella.pieceId && target?.color === n.side) return { blocked: true, reason: 'It is under an umbrella.' };
      // En passant takes the pawn beside the landing square.
      const mover = state.pieces.get(move.from);
      if (mover?.type === 'pawn' && move.to === state.flags.enPassantSquare && move.to[0] !== move.from[0]) {
        const passed = state.pieces.get(`${move.to[0]}${move.from.slice(1)}` as Square);
        if (passed?.id === umbrella.pieceId) return { blocked: true, reason: 'It is under an umbrella.' };
      }
    }
    return { blocked: false };
  },
};
