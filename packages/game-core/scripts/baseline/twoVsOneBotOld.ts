/** Frozen copy of the 2v1 bot before the shared search (bot-strength baseline). Offline only. */
import { withoutStreak } from '../../src/engine/streak';
import type { GameState, Move, Piece } from '../../src/engine/types';
import { chessEngine } from '../../src/engine/ChessEngine';
import { botView, listBotMoves } from '../../src/engine/bot';
import { botRandom } from '../../src/engine/prng';
import { boardShape, fileIndex, rankIndex } from '../../src/engine/board';
import { seatToMove } from '../../src/engine/seats';
import { ownMovesMade } from '../../src/engine/ownMoves';
import { FRIEND_SEATS, isFrozen, isSeatOut, seatHP, seatKings } from '../../src/engine/team';

/**
 * The 2v1 bot (#256, docs/modes/2v1.md, The bot). It plays black against
 * both friends as one opponent. The search follows the real turn order
 * (A, Bot, B, Bot) because it plays every line through applyMove, so it
 * knows a friend moves between its two turns. Kept apart from engine/bot.ts,
 * which the 1v1 tiers use.
 */

const MATE_SCORE = 100_000;
const PIECE_VALUE: Record<string, number> = {
  king: 0, queen: 900, chancellor: 800, archbishop: 650, royal_guard: 250, elephant: 200, camel: 270, nightrider: 450, egg: 150, cannon: 450, grasshopper: 250, bodyguard: 300, rook: 500, bishop: 320, knight: 310, pigeon: 300, pawn: 100,
};
/** A friend's king while they still have two: free to take, and one step closer to check. */
const SPARE_KING_VALUE = 350;
/** A friend out of the game. Worth more than any material. */
const FRIEND_OUT_VALUE = 3000;
/** Per HP a friend is below LOW_HP: pushing a friend toward 0 HP (out). */
const LOW_HP = 10;
const LOW_HP_BONUS = 40;
const CENTRE_BONUS = 4;
const PAWN_STEP_BONUS = 5;

export const TWO_VS_ONE_BOT_DEPTH = 2;
export const TWO_VS_ONE_BOT_TIME_MS = 900;

function value(piece: Piece): number {
  return (PIECE_VALUE[piece.type] ?? 0) + (piece.isAmazon && piece.type === 'queen' ? 300 : 0);
}

/** Score from the bot's side. */
export function evaluateTwoVsOne(state: GameState, ply = 0): number {
  if (state.status === 'checkmate') return state.turn === 'black' ? -MATE_SCORE + ply : MATE_SCORE - ply;
  if (state.status === 'resigned') return state.resignedBy === 'black' ? -MATE_SCORE : MATE_SCORE;
  if (state.status !== 'active') return 0;
  const shape = boardShape(state);
  const midFile = (shape.files - 1) / 2;
  const midRank = (shape.ranks - 1) / 2;
  let score = 0;
  for (const piece of state.pieces.values()) {
    // Frozen pieces count for nobody: the friend who owns them is out.
    if (isFrozen(state, piece)) continue;
    let v = value(piece);
    if (piece.type !== 'king' && piece.type !== 'queen' && piece.type !== 'rook') {
      const f = fileIndex(piece.square);
      const r = rankIndex(piece.square);
      v += Math.round(Math.max(0, midRank - Math.max(Math.abs(f - midFile) / 2, Math.abs(r - midRank))) * CENTRE_BONUS);
    }
    if (piece.type === 'pawn') v += (piece.color === 'white' ? rankIndex(piece.square) - 1 : shape.ranks - 2 - rankIndex(piece.square)) * PAWN_STEP_BONUS;
    score += piece.color === 'black' ? v : -v;
  }
  for (const seat of FRIEND_SEATS) {
    if (isSeatOut(state, seat)) {
      score += FRIEND_OUT_VALUE;
      continue;
    }
    const kings = seatKings(state, seat).length;
    if (kings >= 2) score -= SPARE_KING_VALUE;
    score += Math.max(0, LOW_HP - seatHP(state, seat)) * LOW_HP_BONUS;
  }
  return score;
}

class OutOfTime extends Error {}

function ordered(state: GameState, moves: Move[]): Move[] {
  const gain = (move: Move) => {
    if (move.ability) return 50;
    const victim = state.pieces.get(move.to);
    if (victim?.type === 'king') return 1000;
    return victim ? value(victim) : move.promotion ? 800 : 0;
  };
  return [...moves].sort((a, b) => gain(b) - gain(a));
}

function search(state: GameState, depth: number, ply: number, alpha: number, beta: number, expired: () => boolean): number {
  if (expired()) throw new OutOfTime();
  if (depth === 0 || state.status !== 'active') return evaluateTwoVsOne(state, ply);
  const moves = listBotMoves(state, state.turn);
  if (moves.length === 0) return evaluateTwoVsOne(state, ply);
  // Both friends are one opponent: the bot maximises, either friend minimises.
  const maximizing = state.turn === 'black';
  let best = maximizing ? -Infinity : Infinity;
  for (const move of ordered(state, moves)) {
    const score = search(chessEngine.applyMove(state, move), depth - 1, ply + 1, alpha, beta, expired);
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

interface RootResult {
  /** The best moves found, tied. */
  best: Move[];
  /** Each searched root move's score, in search order. */
  scored: { move: Move; score: number }[];
}

/**
 * Scores the root moves in order. Out of time part way, `partial` gets what was searched so far,
 * so the caller can still use it (the first move searched is the last depth's best).
 */
function bestRoot(state: GameState, moves: Move[], depth: number, expired: () => boolean, partial?: RootResult): RootResult {
  const result: RootResult = partial ?? { best: [], scored: [] };
  let bestScore = -Infinity;
  for (const move of moves) {
    const score = search(chessEngine.applyMove(state, move), depth - 1, 1, bestScore - 1, Infinity, expired);
    result.scored.push({ move, score });
    if (score > bestScore) {
      bestScore = score;
      result.best.length = 0;
      result.best.push(move);
    } else if (score === bestScore) {
      result.best.push(move);
    }
  }
  return result;
}

/** Root moves best first by the last depth's scores, so a cut-off deeper search still looks at the strongest moves. */
function byLastScores(moves: Move[], last: RootResult): Move[] {
  const score = new Map(last.scored.map(entry => [entry.move, entry.score]));
  return [...moves].sort((a, b) => (score.get(b) ?? -Infinity) - (score.get(a) ?? -Infinity));
}

/** Ties back in move-list order, so the seeded tie-break picks the same move whatever order the search used. */
function inListOrder(best: Move[], moves: Move[]): Move[] {
  const index = new Map(moves.map((move, i) => [move, i]));
  return [...best].sort((a, b) => index.get(a)! - index.get(b)!);
}

/** The first bot moves of a game count as the opening, where the board is full and search is slowest. */
export const TWO_VS_ONE_OPENING_BOT_MOVES = 8;
/** The opening's think time. Most of a full-board search fits; what does not keeps its partial result. */
export const TWO_VS_ONE_OPENING_TIME_MS = 450;

/** The bot's think time for this position: shorter in the opening, so early moves come quickly. */
export function twoVsOneBotTimeMs(state: GameState, budgetMs = TWO_VS_ONE_BOT_TIME_MS): number {
  return ownMovesMade(state).black < TWO_VS_ONE_OPENING_BOT_MOVES ? Math.min(budgetMs, TWO_VS_ONE_OPENING_TIME_MS) : budgetMs;
}

export interface TwoVsOneBotOptions {
  /** Plies to search. The friends' moves count as plies. */
  depth?: number;
  /** The whole think stops deepening after this long. One ply always finishes. */
  timeBudgetMs?: number;
  /** Tie-break source. Defaults to the game PRNG for this position. */
  random?: () => number;
  /** The clock the budget is measured on (tests). */
  now?: () => number;
}

/**
 * The bot's move in a 2v1 game, or null when it is not the bot's turn or it
 * has no move. Plans on the bot's own view (fog and hidden pieces redacted).
 */
export function getTwoVsOneBotMove(state: GameState, options: TwoVsOneBotOptions = {}): Move | null {
  if (state.status !== 'active' || seatToMove(state) !== 'bot') return null;
  const { depth = TWO_VS_ONE_BOT_DEPTH, timeBudgetMs = TWO_VS_ONE_BOT_TIME_MS, random = botRandom(state), now = Date.now } = options;
  // The budget covers the whole think, listing moves included. One ply always finishes.
  const deadline = now() + timeBudgetMs;
  const expired = () => now() > deadline;
  const view = withoutStreak(botView(state, 'black'));
  const moves = ordered(view, listBotMoves(view, 'black'));
  if (moves.length === 0) return null;
  let last = bestRoot(view, moves, 1, () => false);
  let best = last.best;
  for (let d = 2; d <= depth; d++) {
    const partial: RootResult = { best: [], scored: [] };
    try {
      last = bestRoot(view, byLastScores(moves, last), d, expired, partial);
      best = last.best;
    } catch (error) {
      if (!(error instanceof OutOfTime)) throw error;
      // Cut off: the deeper scores so far beat the shallower ones (the last best was searched first).
      if (partial.best.length > 0) best = partial.best;
      break;
    }
  }
  best = inListOrder(best, moves);
  const pick = best[Math.floor(random() * best.length)] ?? null;
  if (pick && chessEngine.validateMove(state, pick).valid) return pick;
  // The view hid something the real board does not allow: a seeded legal move instead.
  const legal = listBotMoves(state, 'black');
  return legal.length ? legal[Math.floor(random() * legal.length)] : null;
}
