import { withoutStreak } from './streak';
import { botPieceValue } from './pieceValue';
import type { Color, GameState, Move, Piece } from './types';
import { boardShape, fileIndex, rankIndex } from './board';
import { chessEngine } from './ChessEngine';
import { getAbilityOptions, performAbility } from './abilities';
import { applyMoveInternal, buildMove, cloneState, getValidPromotionTypes } from './gameLoop';
import { withBotSpoiler } from '../modifiers/definitions/spoiler-alert';
import { redactForViewer } from '../net/redact';
import { botRandom, seededRandom } from './prng';
import { MODIFIER_IDS } from '../modifiers/ids';
import { captureMoves } from './search';
import { isInCheck } from './moveGenerator';

/**
 * Chick Bot — depth-1 material evaluator.
 * Tries every legal move, picks the one that maximises material score for `color`.
 * About 30% of the time it plays a random legal move instead (CHICK_BLUNDER_RATE).
 * Ties and slips use the game PRNG, so replays get the same bot moves.
 */

/** The bots' piece values (pieceValue.ts `botPieceValue`). */
export { botPieceValue as pieceValue };

function materialScore(state: GameState, color: Color): number {
  let score = 0;
  for (const piece of state.pieces.values()) {
    const val = botPieceValue(piece);
    score += piece.color === color ? val : -val;
  }
  return score;
}

/**
 * Every move and ability `color` may play here, with promotions set to the
 * best piece the modifiers allow and modifier constraints (Gerald, pacifist,
 * frozen, etc.) respected.
 */
export function listBotMoves(state: GameState, color: Color): Move[] {
  const moves: Move[] = [];
  for (const piece of state.pieces.values()) {
    if (piece.color !== color) continue;
    for (const to of chessEngine.getCandidateMoves(state, piece.square)) {
      const move = buildMove(state, piece.square, to);
      move.playerColor = color;
      if (chessEngine.isPromotionMove(state, piece.square, to)) {
        const [best] = getValidPromotionTypes(state, piece.square, to);
        if (!best) continue;
        move.promotion = best;
      }
      if (chessEngine.validateMove(state, move).valid) moves.push(move);
    }
  }
  for (const piece of state.pieces.values()) {
    if (piece.color !== color) continue;
    for (const option of getAbilityOptions(state, piece.square)) {
      // A free ability keeps the turn, so it is not a move to search.
      if (option.free) continue;
      for (const to of option.targets) {
        moves.push({ from: piece.square, to, playerColor: color, ability: option.modifierId });
      }
    }
  }
  return moves;
}

/**
 * What a person in `color`'s seat may know: the same per-seat view the
 * server sends online (redactForViewer). Fogged and hidden enemy pieces are
 * off the board, cups, masks and Sus disguises show their shown type, card
 * secrets (mines, forecasts, undo snapshots) are dropped, and the random
 * seed is blanked so a search cannot foresee random events.
 *
 * One bend: enemy Kings stay on their real squares even in fog. Without
 * them the rules would read the enemy as stalemated or the game as over,
 * and the search would plan nonsense.
 */
export function botView(state: GameState, color: Color): GameState {
  const view = redactForViewer(state, color);
  if (view === state) return state;
  // With nothing hidden, the move list is public, so repetitions are too.
  if (view.flags === state.flags) view.positionHistory = state.positionHistory;
  for (const piece of state.pieces.values()) {
    if (piece.color === color || piece.type !== 'king' || view.pieces.has(piece.square)) continue;
    view.pieces.set(piece.square, { id: piece.id, type: 'king', color: piece.color, square: piece.square, cooldowns: {}, ...(piece.seat ? { seat: piece.seat } : {}) });
  }
  return view;
}

/**
 * Plans on the seat's view. A slide through a hidden piece is played as a
 * bump, as for a person. A plan the real board refuses (a piece in fog or a
 * disguise in the way) gives a seeded random legal move instead. It never
 * replans on the real board, which would read the hidden pieces.
 */
export function onSeatView(state: GameState, color: Color, random: () => number, pick: (view: GameState) => Move | null): Move | null {
  if (state.status !== 'active') return withBotSpoiler(state, pick(state));
  const view = botView(state, color);
  const move = pick(view);
  if (move && chessEngine.validateMove(state, move).valid) return withBotSpoiler(view, move);
  const legal = listBotMoves(state, color);
  return legal.length ? withBotSpoiler(state, legal[Math.floor(random() * legal.length)]) : null;
}

/** Chick: how often it plays a random legal move instead of its best one, so new players get chances. */
export const CHICK_BLUNDER_RATE = 0.3;

export interface ChickBotOptions {
  /** Chance per move of a random legal move instead of the best one. Defaults to CHICK_BLUNDER_RATE. */
  blunderRate?: number;
}

export function getChickBotMove(
  state: GameState,
  color: Color,
  random: () => number = botRandom(state),
  options: ChickBotOptions = {},
): Move | null {
  const blunderRate = options.blunderRate ?? CHICK_BLUNDER_RATE;
  return onSeatView(state, color, random, view => chickMove(view, color, random, blunderRate));
}

function chickMove(state: GameState, color: Color, random: () => number, blunderRate: number): Move | null {
  const moves = listBotMoves(state, color);
  // Seeded, so a save replays the same slip.
  if (blunderRate > 0 && moves.length && random() < blunderRate) return moves[Math.floor(random() * moves.length)];
  let bestScore = -Infinity;
  const bestMoves: Move[] = [];

  for (const move of moves) {
    // Use applyMoveInternal for eval — avoids firing hooks during search.
    // Active abilities (C cards) compete on the same material score.
    const sim = move.ability
      ? performAbility(cloneState(state), move).state
      : applyMoveInternal(cloneState(state), move);
    const score = materialScore(sim, color);

    if (score > bestScore) {
      bestScore = score;
      bestMoves.length = 0;
      bestMoves.push(move);
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }

  if (bestMoves.length === 0) return null;
  return bestMoves[Math.floor(random() * bestMoves.length)];
}

/**
 * Egg Bot: the easiest bot, below Chick. Mostly plays a random legal move.
 * Now and then it notices a capture that wins material and takes it. It
 * scores material only, so it never looks for mate. Seeded like Chick, on
 * the same per-seat view.
 */

/** Egg: chance per move that it looks for a capture that wins material. */
export const EGG_CAPTURE_RATE = 0.35;

export interface EggBotOptions {
  /** Chance per move that it looks for a winning capture. Defaults to EGG_CAPTURE_RATE. */
  captureRate?: number;
}

export function getEggBotMove(
  state: GameState,
  color: Color,
  random: () => number = botRandom(state),
  options: EggBotOptions = {},
): Move | null {
  const captureRate = options.captureRate ?? EGG_CAPTURE_RATE;
  return onSeatView(state, color, random, view => eggMove(view, color, random, captureRate));
}

function eggMove(state: GameState, color: Color, random: () => number, captureRate: number): Move | null {
  const moves = listBotMoves(state, color);
  if (!moves.length) return null;
  if (random() < captureRate) {
    const before = materialScore(state, color);
    let bestGain = 0;
    const best: Move[] = [];
    for (const move of moves) {
      // Only captures gain material, en passant included.
      if (move.ability) continue;
      const gain = materialScore(applyMoveInternal(cloneState(state), move), color) - before;
      if (gain > bestGain) {
        bestGain = gain;
        best.length = 0;
        best.push(move);
      } else if (gain === bestGain && gain > 0) {
        best.push(move);
      }
    }
    if (best.length) return best[Math.floor(random() * best.length)];
  }
  return moves[Math.floor(random() * moves.length)];
}

/**
 * Pigeon Bot — TDD §07 medium tier. Alpha-beta search a few plies deep that
 * plays every candidate through the full rules, modifier hooks included, so
 * it sees lava burns, freezes and abilities the way the game resolves them.
 */

const MATE_SCORE = 100_000;
const DEFAULT_PIGEON_DEPTH = 3;
/**
 * How much searching a move may do, in positions looked at. A count, not a time, so the
 * bot plays the same on a slow phone as on a fast laptop (Wren used to get easier on slow
 * phones when depth 2 missed a 900 ms budget). The time limit below is only a safety net.
 */
// Measured 8 Dec 2026 (bot-vs-bot, with and without cards): depth 2 needs at most ~1,300 positions,
// depth 3 a median of ~2,100 and a 99th percentile of ~7,500. 8,000 is what a fast laptop searched
// in the old 900 ms, so desktop play is unchanged and every device now plays the same moves.
export const DEFAULT_NODE_BUDGET = 8000;
/** Safety net only: past this, the deepest search that finished is used (depth 1 at worst). */
const DEFAULT_TIME_BUDGET_MS = 6000;

/** Positions the current search may still look at. Infinity outside a budgeted search. */
let nodesLeft = Infinity;
/** Positions the last `getPigeonBotMove` looked at, and the depth it finished (tests, tuning). */
export const lastPigeonSearch = { nodes: 0, depth: 0 };

function spendNode(deadline: number): void {
  lastPigeonSearch.nodes++;
  if (--nodesLeft < 0 || Date.now() > deadline) throw new OutOfTime();
}
/** Small nudges so quiet positions are not all equal: centre and pawn progress. */
const CENTRE_BONUS = 12;
const PAWN_STEP_BONUS = 6;

function positionalScore(state: GameState, color: Color): number {
  let score = 0;
  const shape = boardShape(state);
  const midFile = (shape.files - 1) / 2;
  const midRank = (shape.ranks - 1) / 2;
  for (const piece of state.pieces.values()) {
    const file = fileIndex(piece.square);
    const rank = rankIndex(piece.square);
    let bonus = 0;
    if (piece.type === 'knight' || piece.type === 'pigeon' || piece.type === 'bishop' || piece.type === 'archbishop' || piece.type === 'elephant' || piece.type === 'camel' || piece.type === 'nightrider' || piece.type === 'pawn') {
      const centreDistance = Math.max(Math.abs(file - midFile), Math.abs(rank - midRank));
      bonus += Math.round((Math.max(0, midRank - centreDistance)) * (CENTRE_BONUS / 3));
    }
    if (piece.type === 'pawn') {
      bonus += (piece.color === 'white' ? rank - 1 : shape.ranks - 2 - rank) * PAWN_STEP_BONUS;
    }
    score += piece.color === color ? bonus : -bonus;
  }
  return score;
}

/** Score from `color`'s side. Mates closer to the root score higher. */
function evaluate(state: GameState, color: Color, ply: number): number {
  if (state.status === 'checkmate') {
    // The side to move is the side that was mated.
    return state.turn === color ? -MATE_SCORE + ply : MATE_SCORE - ply;
  }
  if (state.status !== 'active') return 0;
  return materialScore(state, color) + positionalScore(state, color);
}

/** Captures and abilities first, so alpha-beta cuts off sooner. */
function orderMoves(state: GameState, moves: Move[]): Move[] {
  const value = (move: Move) => {
    if (move.ability) return 50;
    const victim = state.pieces.get(move.to);
    return victim ? botPieceValue(victim) : move.promotion ? 800 : 0;
  };
  return [...moves].sort((a, b) => value(b) - value(a));
}

/**
 * Bandersnatch Protocol mirrors moves, so both sides soon face matching pawn
 * walls. At the search's last ply every push looked like losing a pawn (the
 * recapture was past the horizon), the bots stopped moving pawns, and every
 * bot game ended in a 50-move draw. In those games the search follows
 * captures a few plies past the horizon, so an even trade reads as even.
 */
const ECHO_CAPTURE_PLIES = 4;

function followsCaptures(state: GameState): boolean {
  return state.activeModifiers.some(mod => mod.id === MODIFIER_IDS.bandersnatch);
}

/**
 * Captures only (en passant and capturing promotions included), from the side to move.
 * Standing pat is allowed unless the side to move is in check: then every reply is searched one ply.
 */
function captureSearch(state: GameState, color: Color, plies: number, ply: number, alpha: number, beta: number, deadline: number): number {
  spendNode(deadline);
  if (state.status !== 'active') return evaluate(state, color, ply);
  if (isInCheck(state, state.turn)) return search(state, color, 1, ply, alpha, beta, deadline, false);
  const standPat = evaluate(state, color, ply);
  if (plies === 0) return standPat;
  const maximizing = state.turn === color;
  if (maximizing ? standPat >= beta : standPat <= alpha) return standPat;
  if (maximizing) alpha = Math.max(alpha, standPat);
  else beta = Math.min(beta, standPat);
  let best = standPat;
  for (const move of orderMoves(state, captureMoves(state))) {
    const score = captureSearch(chessEngine.applyMove(state, move), color, plies - 1, ply + 1, alpha, beta, deadline);
    if (maximizing) {
      best = Math.max(best, score);
      alpha = Math.max(alpha, score);
    } else {
      best = Math.min(best, score);
      beta = Math.min(beta, score);
    }
    if (beta <= alpha) break;
  }
  return best;
}

/** Thrown inside the search when the time budget runs out. */
class OutOfTime extends Error {}

function search(
  state: GameState,
  color: Color,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  deadline: number,
  /** False for the cheap depth-1 pass that must always finish: leaves are scored as they stand. */
  follow = true,
): number {
  spendNode(deadline);
  if (depth === 0 && follow && state.status === 'active' && followsCaptures(state)) return captureSearch(state, color, ECHO_CAPTURE_PLIES, ply, alpha, beta, deadline);
  if (depth === 0 || state.status !== 'active') return evaluate(state, color, ply);
  const moves = listBotMoves(state, state.turn);
  if (moves.length === 0) return evaluate(state, color, ply);

  // Turns can be skipped or taken over by modifiers, so whose turn it is
  // decides max or min, not the ply count.
  const maximizing = state.turn === color;
  let best = maximizing ? -Infinity : Infinity;
  for (const move of orderMoves(state, moves)) {
    const score = search(chessEngine.applyMove(state, move), color, depth - 1, ply + 1, alpha, beta, deadline, follow);
    if (maximizing) {
      best = Math.max(best, score);
      alpha = Math.max(alpha, score);
    } else {
      best = Math.min(best, score);
      beta = Math.min(beta, score);
    }
    if (beta <= alpha) break;
  }
  return best;
}

/** The best root moves at one depth, all tied on score. */
function bestRootMoves(state: GameState, color: Color, moves: Move[], depth: number, deadline: number, follow = true): Move[] {
  let bestScore = -Infinity;
  const best: Move[] = [];
  for (const move of moves) {
    // Each root move gets a window just under the best so equal moves tie and the pick varies.
    const score = search(chessEngine.applyMove(state, move), color, depth - 1, 1, bestScore - 1, Infinity, deadline, follow);
    if (score > bestScore) {
      bestScore = score;
      best.length = 0;
      best.push(move);
    } else if (score === bestScore) {
      best.push(move);
    }
  }
  return best;
}

export interface PigeonBotOptions {
  /** Plies to search. TDD §07 sets 3 for Pigeon. */
  depth?: number;
  /**
   * Positions one move may look at (DEFAULT_NODE_BUDGET). Deepening stops at the deepest
   * search that fits, the same on every device.
   */
  nodeBudget?: number;
  /** Safety net: stop deepening after this long, so a very slow phone never freezes the table. */
  timeBudgetMs?: number;
  /** Tie-break source. Defaults to the game PRNG for this position. */
  random?: () => number;
  /**
   * Bot lean (Story, Tower 5): among moves scoring within `leanMargin` of the
   * best, play the one this scores highest. The bot never gives up more than
   * the margin for its lean.
   */
  lean?: (state: GameState, move: Move) => number;
  /** Centipawns the lean may cost. Default 50 (half a pawn). */
  leanMargin?: number;
}

export const DEFAULT_LEAN_MARGIN = 50;

/**
 * Searches one ply, then two, up to `depth`, and keeps the deepest search
 * that finished inside the time budget. One ply always finishes.
 */
export function getPigeonBotMove(state: GameState, color: Color, options: PigeonBotOptions = {}): Move | null {
  const random = options.random ?? botRandom(state);
  return onSeatView(withoutStreak(state), color, random, view => pigeonMove(view, color, { ...options, random }));
}

/** Every root move with its exact score at `depth` (no window, so near-best moves are scored too). */
function scoredRootMoves(state: GameState, color: Color, moves: Move[], depth: number, deadline: number, follow = true): { move: Move; score: number }[] {
  return moves.map(move => ({ move, score: search(chessEngine.applyMove(state, move), color, depth - 1, 1, -Infinity, Infinity, deadline, follow) }));
}

function pigeonMove(state: GameState, color: Color, options: PigeonBotOptions): Move | null {
  const { depth = DEFAULT_PIGEON_DEPTH, timeBudgetMs = DEFAULT_TIME_BUDGET_MS, random = botRandom(state) } = options;
  // A caller that gives unlimited time (balance runs, tests) gets the full depth: no position budget either.
  const nodeBudget = options.nodeBudget ?? (timeBudgetMs === Infinity ? Infinity : DEFAULT_NODE_BUDGET);
  const moves = orderMoves(state, listBotMoves(state, color));
  if (moves.length === 0) return null;
  const deadline = Date.now() + timeBudgetMs;
  if (options.lean) return budgeted(nodeBudget, () => leanMove(state, color, moves, depth, deadline, options.lean!, options.leanMargin ?? DEFAULT_LEAN_MARGIN, random));
  return budgeted(nodeBudget, () => {
    // Depth 1 without following captures always finishes; with Bandersnatch, depth 1 with them is tried in the budget.
    let best = withoutBudget(() => bestRootMoves(state, color, moves, 1, Infinity, false));
    lastPigeonSearch.depth = 1;
    for (let d = followsCaptures(state) ? 1 : 2; d <= depth; d++) {
      try {
        best = bestRootMoves(state, color, moves, d, deadline);
        lastPigeonSearch.depth = d;
      } catch (error) {
        if (error instanceof OutOfTime) break;
        throw error;
      }
    }
    return best[Math.floor(random() * best.length)] ?? null;
  });
}

/** Runs one move's search with `budget` positions to spend, then puts the counter back. */
function budgeted<T>(budget: number, run: () => T): T {
  const outer = nodesLeft;
  nodesLeft = budget;
  lastPigeonSearch.nodes = 0;
  lastPigeonSearch.depth = 0;
  try {
    return run();
  } finally {
    nodesLeft = outer;
  }
}

/** The fallback pass that must always finish: no budget, and it does not count. */
function withoutBudget<T>(run: () => T): T {
  const left = nodesLeft;
  nodesLeft = Infinity;
  try {
    return run();
  } finally {
    nodesLeft = left;
  }
}

function leanMove(state: GameState, color: Color, moves: Move[], depth: number, deadline: number, lean: NonNullable<PigeonBotOptions['lean']>, margin: number, random: () => number): Move | null {
  let scored = withoutBudget(() => scoredRootMoves(state, color, moves, 1, Infinity, false));
  for (let d = followsCaptures(state) ? 1 : 2; d <= depth; d++) {
    try {
      scored = scoredRootMoves(state, color, moves, d, deadline);
    } catch (error) {
      if (error instanceof OutOfTime) break;
      throw error;
    }
  }
  const top = Math.max(...scored.map(s => s.score));
  const near = scored.filter(s => s.score >= top - margin).map(s => ({ move: s.move, lean: lean(state, s.move) }));
  const bestLean = Math.max(...near.map(n => n.lean));
  const picks = near.filter(n => n.lean === bestLean);
  return picks[Math.floor(random() * picks.length)]?.move ?? null;
}

/** A bot's principal line: its own next moves and the replies it expects between them. */
export interface BotLine {
  /** The bot's own moves, in order. */
  own: Move[];
  /** The replies it expects: replies[i] comes after own[i]. */
  replies: Move[];
}

/**
 * Bot principal line (Story, Tower 2): the bot's own next `length` moves. It
 * plays its best move, expects the other side's best reply, and repeats, each
 * at `depth` with no time limit and seeded tie-breaks, so the same position
 * always gives the same line. Slow: call it from a worker or a test, never from
 * inside the rules. The line stops early if the game would end or a side has
 * an extra turn the line cannot follow.
 */
export function searchLine(state: GameState, color: Color, options: { depth?: number; length?: number } = {}): BotLine {
  const depth = options.depth ?? 2;
  const length = options.length ?? 3;
  const other: Color = color === 'white' ? 'black' : 'white';
  const line: BotLine = { own: [], replies: [] };
  let pos = state;
  for (let i = 0; i < length; i++) {
    if (pos.status !== 'active' || pos.turn !== color) break;
    const own = getPigeonBotMove(pos, color, { depth, timeBudgetMs: Infinity, random: seededRandom(Math.imul(pos.prngSeed, 0x2545f491) ^ Math.imul(pos.moveHistory.length + 1, 0x9e3779b9)) });
    if (!own) break;
    line.own.push(own);
    if (i === length - 1) break;
    pos = chessEngine.applyMove(pos, own);
    if (pos.status !== 'active' || pos.turn !== other) break;
    const reply = getPigeonBotMove(pos, other, { depth, timeBudgetMs: Infinity, random: seededRandom(Math.imul(pos.prngSeed, 0x2545f491) ^ Math.imul(pos.moveHistory.length + 1, 0x9e3779b9)) });
    if (!reply) break;
    line.replies.push(reply);
    pos = chessEngine.applyMove(pos, reply);
  }
  return line;
}

/**
 * A bot's small mistake: with chance `rate` it plays a random legal move.
 * Seeded from the game and the ply, so a replay slips the same way. Returns
 * null when it does not slip this move (Story opponents, e.g. Wren).
 */
export function botSlipMove(state: GameState, color: Color, rate: number): Move | null {
  if (rate <= 0) return null;
  const random = seededRandom(Math.imul(state.prngSeed, 0x27d4eb2d) ^ Math.imul(state.moveHistory.length + 1, 0x165667b1) ^ 0x5115);
  if (random() >= rate) return null;
  const moves = listBotMoves(state, color);
  return moves.length ? moves[Math.floor(random() * moves.length)] : null;
}
