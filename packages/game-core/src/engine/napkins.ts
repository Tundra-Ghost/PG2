import type { ModifierDefinition } from '../modifiers/types';
import type { Color, GameState, Move, Piece, Square } from './types';
import { appendGameEvent, buildMove, cloneState, passTurn } from './gameLoop';
import { validateMove } from './moveValidator';
import { capturedIds } from '../modifiers/captures';
import { getLegalMovesForPiece, isInCheck, isSquareAttacked } from './moveGenerator';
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
  stageWhisper: 'napkin:stage-whisper',
  sidestep: 'napkin:sidestep',
  pogoStick: 'napkin:pogo-stick',
  quickSwap: 'napkin:quick-swap',
  pocketPawn: 'napkin:pocket-pawn',
  freshInk: 'napkin:fresh-ink',
} as const;

/** Napkins that use Viktor's move: the board changes, then the turn passes. */
const USES_MOVE: ReadonlySet<string> = new Set([MATCH_NAPKINS.sidestep, MATCH_NAPKINS.pogoStick, MATCH_NAPKINS.quickSwap, MATCH_NAPKINS.pocketPawn]);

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
  if (e.id === MATCH_NAPKINS.pepTalk || e.id === MATCH_NAPKINS.stageWhisper) return state.turnNumber > e.at;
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
  [MATCH_NAPKINS.stageWhisper]: 'Stage Whisper',
  [MATCH_NAPKINS.sidestep]: 'Sidestep',
  [MATCH_NAPKINS.pogoStick]: 'Pogo Stick',
  [MATCH_NAPKINS.quickSwap]: 'Quick Swap',
  [MATCH_NAPKINS.pocketPawn]: 'Pocket Pawn',
  [MATCH_NAPKINS.freshInk]: 'Fresh Ink',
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
    case MATCH_NAPKINS.stageWhisper:
      if (targets.length) return 'Stage Whisper takes no target.';
      // The bot's reply is worked out on the real board, and a boss's plan is a boss effect.
      if (state.napkins!.boss) return 'Not in a boss fight.';
      return somethingHidden(state, side) ? 'Not while something is hidden.' : null;
    case MATCH_NAPKINS.freshInk:
      return one && one.color === side && coolestAbility(one) ? null : 'Pick one of your pieces with a card on cooldown.';
    default: {
      if (!USES_MOVE.has(id)) return 'That Napkin is not played in a match.';
      const change = boardNapkin(state, id, targets);
      return typeof change === 'string' ? change : null;
    }
  }
}

/** Fresh Ink: the card on this piece with the most turns of cooldown left, or null. */
function coolestAbility(piece: Piece): string | null {
  const waiting = Object.entries(piece.abilityCooldowns ?? {}).filter(([, left]) => left > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return waiting[0]?.[0] ?? null;
}

/** True for a square of this board written the one way the engine writes it. */
function onBoard(state: GameState, sq: Square | undefined): sq is Square {
  return typeof sq === 'string' && squareAt(boardShape(state), fileIndex(sq), rankIndex(sq)) === sq;
}

/** Fog or hidden pieces in Viktor's view: board Napkins would give them away, so they wait. */
function somethingHidden(state: GameState, side: Color): boolean {
  return getVisibleSquares(state, side) !== null || getHiddenPieceIds(state, side).size > 0;
}

/**
 * A square a Napkin may put a piece on: on the board, empty, and plain, as for
 * Respawn (no void, wall, statue, portal, water, ice, vent or tile effect). A
 * pawn never lands on a back rank or its own start rank (no second double step).
 */
function canLand(state: GameState, piece: Pick<Piece, 'type' | 'color'>, sq: Square | null, startRankOk = false): sq is Square {
  if (!sq || !onBoard(state, sq) || state.pieces.has(sq)) return false;
  const tile = state.tiles.get(sq);
  if (tile && (tile.isVoid || tile.isClosed || tile.barrier || tile.statue || tile.portal || tile.tide || tile.ice || tile.isVent || tile.effects.length > 0)) return false;
  if (piece.type === 'pawn') {
    const r = rankIndex(sq);
    const shape = boardShape(state);
    if (r === 0 || r === lastRankIndex(shape) || (!startRankOk && r === pawnStartRankIndex(shape, piece.color))) return false;
  }
  return true;
}

/** A piece a Napkin may move: one the rules let move now (not held by Gerald, frozen, swamped, a boss or a House Rule). */
function canMoveNow(state: GameState, piece: Piece): boolean {
  return getLegalMovesForPiece(state, piece).some(to => validateMove(state, { ...buildMove(state, piece.square, to), playerColor: piece.color }).valid);
}

function step(state: GameState, sq: Square, df: number, dr: number): Square | null {
  return squareAt(boardShape(state), fileIndex(sq) + df, rankIndex(sq) + dr);
}

/**
 * The board after a Napkin that uses the move (before the turn passes), or why
 * not. Never a King, never leaves Viktor in check, never gives check by itself.
 */
function boardNapkin(state: GameState, id: string, targets: readonly Square[]): GameState | string {
  const side = state.napkins!.side;
  const enemy: Color = side === 'white' ? 'black' : 'white';
  const own = (sq: Square | undefined) => {
    const p = sq ? state.pieces.get(sq) : undefined;
    return p && p.color === side && !isKing(p) ? p : undefined;
  };
  if ((id === MATCH_NAPKINS.sidestep || id === MATCH_NAPKINS.pogoStick || id === MATCH_NAPKINS.pocketPawn || id === MATCH_NAPKINS.quickSwap) && somethingHidden(state, side)) return 'Not while something is hidden.';
  if (targets.some(sq => !onBoard(state, sq))) return 'Pick squares on the board.';
  const movable = (p: Piece | undefined) => (p && canMoveNow(state, p) ? p : undefined);
  const next = cloneState(state);
  const place = (piece: Piece, to: Square) => {
    next.pieces.delete(piece.square);
    next.pieces.set(to, { ...piece, square: to });
  };
  switch (id) {
    case MATCH_NAPKINS.sidestep: {
      const piece = movable(own(targets[0]));
      if (!piece || targets.length !== 2) return 'Pick one of your pieces that can move, then the square beside it.';
      if (!isSquareAttacked(state, piece.square, enemy)) return 'Only a piece under attack can sidestep.';
      const to = targets[1];
      if (rankIndex(to) !== rankIndex(piece.square) || Math.abs(fileIndex(to) - fileIndex(piece.square)) !== 1 || !canLand(state, piece, to)) return 'Step one square left or right, onto an empty square.';
      place(piece, to);
      break;
    }
    case MATCH_NAPKINS.pogoStick: {
      const piece = movable(own(targets[0]));
      if (!piece || targets.length !== 2) return 'Pick one of your pieces that can move, then where it lands.';
      const df = fileIndex(targets[1]) - fileIndex(piece.square);
      const dr = rankIndex(targets[1]) - rankIndex(piece.square);
      const straight = (Math.abs(df) === 2 || df === 0) && (Math.abs(dr) === 2 || dr === 0) && (df !== 0 || dr !== 0);
      const over = straight ? step(state, piece.square, df / 2, dr / 2) : null;
      if (!over || !state.pieces.has(over)) return 'Jump over a piece next to it, in a straight line.';
      if (!canLand(state, piece, targets[1])) return 'Land on the empty square just beyond it.';
      place(piece, targets[1]);
      break;
    }
    case MATCH_NAPKINS.quickSwap: {
      const a = movable(own(targets[0]));
      const b = movable(own(targets[1]));
      if (!a || !b || targets.length !== 2 || a === b) return 'Pick two of your pieces next to each other that can both move.';
      if (Math.max(Math.abs(fileIndex(a.square) - fileIndex(b.square)), Math.abs(rankIndex(a.square) - rankIndex(b.square))) !== 1) return 'Pick two of your pieces next to each other.';
      next.pieces.delete(a.square);
      next.pieces.delete(b.square);
      if (!canLand(next, a, b.square) || !canLand(next, b, a.square)) return 'A pawn cannot go to a back rank or its start rank.';
      next.pieces.set(b.square, { ...a, square: b.square });
      next.pieces.set(a.square, { ...b, square: a.square });
      break;
    }
    case MATCH_NAPKINS.pocketPawn: {
      const sq = targets[0];
      const second = side === 'white' ? 1 : lastRankIndex(boardShape(state)) - 1;
      if (targets.length !== 1 || !sq || rankIndex(sq) !== second || !canLand(state, { type: 'pawn', color: side }, sq, true)) return 'Pick an empty square on your 2nd rank.';
      next.pieces.set(sq, { id: `napkin-pawn-${state.turnNumber}`, type: 'pawn', color: side, square: sq, cooldowns: {} } as Piece);
      break;
    }
    default:
      return 'That Napkin is not played in a match.';
  }
  // A rook that leaves its corner can no longer castle, as after a move.
  const home = side === 'white' ? 0 : lastRankIndex(boardShape(state));
  const rights = { ...next.flags.castlingRights[side] };
  for (const sq of targets) {
    const p = state.pieces.get(sq);
    if (p?.type !== 'rook' || p.color !== side || rankIndex(sq) !== home) continue;
    if (fileIndex(sq) === 0) rights.queenSide = false;
    if (fileIndex(sq) === 7) rights.kingSide = false;
  }
  next.flags = { ...next.flags, castlingRights: { ...next.flags.castlingRights, [side]: rights } };
  // A pawn moved or added cannot go back: the 50-move count starts again (passTurn adds 1).
  if (targets.some(sq => state.pieces.get(sq)?.type === 'pawn') || id === MATCH_NAPKINS.pocketPawn) next.flags = { ...next.flags, halfMoveClock: -1 };
  if (isInCheck(next, side)) return 'That would leave your King in check.';
  if (isInCheck(next, enemy)) return 'A Napkin never gives check.';
  return next;
}

/** Plays a Match Napkin. Null when it cannot be played now or on these targets. */
export function playMatchNapkin(state: GameState, id: string, targets: readonly Square[]): GameState | null {
  if (napkinBlocker(state) || napkinTargetError(state, id, targets)) return null;
  const side = state.napkins!.side;
  const piece = targets.length ? state.pieces.get(targets[0]) : undefined;
  const spent = (s: GameState): GameState => {
    s.napkins = { ...state.napkins!, played: id };
    return s;
  };
  const event = (s: GameState, message: string, squares: readonly Square[]) =>
    appendGameEvent(s, { ply: state.moveHistory.length + 1, type: 'modifier', modifierId: napkinEventId(id), title: NAMES[id] ?? id, message, squares: [...squares], color: side });
  if (USES_MOVE.has(id)) {
    const board = boardNapkin(state, id, targets) as GameState;
    const messages: Record<string, string> = {
      [MATCH_NAPKINS.sidestep]: `The ${piece?.type} sidesteps to ${targets[1]}.`,
      [MATCH_NAPKINS.pogoStick]: `The ${piece?.type} jumps to ${targets[1]}.`,
      [MATCH_NAPKINS.quickSwap]: `Two pieces swap places: ${targets[0]} and ${targets[1]}.`,
      [MATCH_NAPKINS.pocketPawn]: `A new pawn appears on ${targets[0]}.`,
    };
    // It uses the move: the turn passes, as after any move.
    return passTurn(event(spent(board), messages[id], targets));
  }
  if (id === MATCH_NAPKINS.freshInk) {
    const next = spent(cloneState(state));
    const card = coolestAbility(piece!)!;
    next.pieces.set(piece!.square, { ...piece!, abilityCooldowns: { ...piece!.abilityCooldowns, [card]: 0 } });
    return event(next, `The ${piece!.type} on ${targets[0]} may use its card again now.`, targets);
  }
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
    case MATCH_NAPKINS.stageWhisper:
      effect = { id, at: state.turnNumber };
      message = 'You can see how the enemy plans to answer each move this turn.';
      break;
    default:
      effect = { id, at: state.turnNumber };
      message = 'Everything hidden is shown until your next turn.';
  }
  const next = cloneState(state);
  next.napkins = { ...state.napkins!, played: id, effects: [...state.napkins!.effects, effect] };
  return appendGameEvent(next, { ply: state.moveHistory.length + 1, type: 'modifier', modifierId: napkinEventId(id), title: NAMES[id] ?? id, message, squares: [...targets], color: side });
}

/**
 * Stage Whisper: true while the screen may show the enemy's planned reply to
 * each of Viktor's moves (the bot's principal line, worked out by the screen).
 */
export function stageWhisperOn(state: GameState): boolean {
  return Boolean(effectOf(state, MATCH_NAPKINS.stageWhisper)) && state.turn === state.napkins?.side;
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
