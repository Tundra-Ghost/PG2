import type { ModifierDefinition } from '../modifiers/types';
import type { Color, GameState, Move, Piece, Square } from './types';
import { appendGameEvent, buildMove, cloneState } from './gameLoop';
import { validateMove } from './moveValidator';
import { capturedIds } from '../modifiers/captures';
import { getLegalMovesForPiece, isInCheck } from './moveGenerator';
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

/**
 * A Napkin effect in play. `at` is the turn number it was played on. Pep Talk
 * ends when the next turn starts (Viktor's move is made); the others when
 * Viktor's next turn starts after the enemy has had its turn. Counting turns,
 * not colours, keeps a tempo-token extra turn or a skipped turn right.
 */
export interface NapkinEffect {
  id: string;
  /** The piece it acts on, by id. */
  pieceId?: string;
  at: number;
}

function effectEnded(e: NapkinEffect, state: GameState, side: Color): boolean {
  if (e.id === MATCH_NAPKINS.pepTalk) return state.turnNumber > e.at;
  return state.turn === side && state.turnNumber >= e.at + 2;
}

export interface MatchNapkins {
  /** The side that may play Napkins (Viktor). */
  side: Color;
  /** A boss fight: no Napkin may change a boss effect, so Fog Lifter stays in the pocket. */
  boss?: boolean;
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

const isKing = (p: Piece) => p.type === 'king' || Boolean(p.isRealKing);

/** Turns Napkins on for `side` in a Story match. */
export function withNapkins(state: GameState, side: Color | undefined, options: { boss?: boolean } = {}): GameState {
  if (!side) return state;
  return { ...state, napkins: { side, played: null, effects: [], ...(options.boss ? { boss: true } : {}) } };
}

function effectOf(state: GameState, id: string): NapkinEffect | undefined {
  return state.napkins?.effects.find(e => e.id === id);
}

/** Extra blockers that bosses and House Rules add (No Tricks). Each returns a reason, or null. */
const ruleBlockers: ((state: GameState, side: Color) => string | null)[] = [];

export function registerNapkinBlocker(blocker: (state: GameState, side: Color) => string | null): void {
  ruleBlockers.push(blocker);
}

/** Why `side` may not play a match Napkin because of a boss or House Rule, or null. */
export function napkinRuleBlocker(state: GameState, side: Color): string | null {
  for (const blocker of ruleBlockers) {
    const reason = blocker(state, side);
    if (reason) return reason;
  }
  return null;
}

/** Why `side` cannot play a Napkin now, or null. */
export function napkinBlocker(state: GameState): string | null {
  const n = state.napkins;
  if (!n) return 'No Napkins in this match.';
  if (state.status !== 'active') return 'The match is over.';
  if (state.turn !== n.side) return 'Play a Napkin on your turn.';
  if (n.played) return 'One Napkin per match.';
  if (pendingBossChoice(state)) return 'Not now.';
  if (isInCheck(state, n.side)) return 'Not while in check.';
  return napkinRuleBlocker(state, n.side);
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
      // A boss's fog is a boss effect: no Napkin changes it.
      if (state.napkins!.boss) return 'Not in a boss fight.';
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
      effect = { id, pieceId: piece!.id, at: state.turnNumber };
      message = `The ${targets[0]} pawn may move one extra square forward this move.`;
      break;
    case MATCH_NAPKINS.shoelaceTie:
      effect = { id, pieceId: piece!.id, at: state.turnNumber };
      message = `The ${piece!.type} on ${targets[0]} cannot move on its next turn.`;
      break;
    case MATCH_NAPKINS.umbrella:
      effect = { id, pieceId: piece!.id, at: state.turnNumber };
      message = `The ${piece!.type} on ${targets[0]} cannot be captured on the next move.`;
      break;
    default:
      effect = { id, at: state.turnNumber };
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

/** Whether `color` has a valid board move that `napkinStops` does not stop. Those are skipped before validating, so this never loops. */
function otherMoveExists(state: GameState, color: Color, napkinStops: (move: Move) => boolean): boolean {
  for (const piece of state.pieces.values()) {
    if (piece.color !== color) continue;
    for (const to of getLegalMovesForPiece(state, piece)) {
      const move: Move = { ...buildMove(state, piece.square, to), playerColor: color };
      if (!napkinStops(move) && validateMove(state, move).valid) return true;
    }
  }
  return false;
}

/** The hidden definition that carries Napkin effects through the move pipeline. */
export const napkinRulesDef: ModifierDefinition = {
  id: 'STORY-NAPKINS',
  name: 'Napkins',
  category: 'E',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',

  onTurnStart(state) {
    const n = state.napkins;
    if (!n || !n.effects.some(e => effectEnded(e, state, n.side))) return state;
    return { ...state, napkins: { ...n, effects: n.effects.filter(e => !effectEnded(e, state, n.side)) } };
  },

  onPreMoveValidate(state, move) {
    const n = state.napkins;
    if (!n || move.playerColor === n.side) return { blocked: false };
    // Neither ever helps make checkmate: both lapse while their side is in check.
    if (isInCheck(state, move.playerColor)) return { blocked: false };
    const tie = effectOf(state, MATCH_NAPKINS.shoelaceTie);
    // A tie never costs a whole turn: it lapses when the tied piece is the only one that can move.
    const tied = (m: Move) => Boolean(tie) && state.pieces.get(m.from)?.id === tie!.pieceId;
    const umbrella = effectOf(state, MATCH_NAPKINS.umbrella);
    // Every way a move can capture: the target square, en passant, or what an ability removes.
    const covered = (m: Move) => Boolean(umbrella) && capturedIds(state, m).includes(umbrella!.pieceId ?? '');
    if (!tied(move) && !covered(move)) return { blocked: false };
    // Neither ever costs a whole turn: they lapse when they would leave no other move.
    if (!otherMoveExists(state, move.playerColor, m => tied(m) || covered(m))) return { blocked: false };
    return { blocked: true, reason: tied(move) ? 'Its shoelaces are tied.' : 'It is under an umbrella.' };
  },
};
