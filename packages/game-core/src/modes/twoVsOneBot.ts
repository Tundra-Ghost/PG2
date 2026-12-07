import { withoutStreak } from '../engine/streak';
import type { GameState, Move, Piece } from '../engine/types';
import { chessEngine } from '../engine/ChessEngine';
import { iterativeSearch } from '../engine/search';
import { botView, listBotMoves } from '../engine/bot';
import { botRandom, seededRandom } from '../engine/prng';
import { boardShape, fileIndex, rankIndex } from '../engine/board';
import { seatToMove } from '../engine/seats';
import { ownMovesMade } from '../engine/ownMoves';
import { FRIEND_SEATS, isFrozen, isSeatOut, seatHP, seatKings } from '../engine/team';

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

/** Deepest search. Time usually stops it first. */
export const TWO_VS_ONE_BOT_DEPTH = 6;
/** Capture plies past the depth, so trades are seen to the end. */
const TWO_VS_ONE_QUIET_PLIES = 3;
/** The last search's depth and size (speed profile, tests). */
export const twoVsOneStats = { depth: 0, nodes: 0 };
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

/**
 * A knockout now beats the same knockout later: each ply a friend stays in
 * costs this much. Without it the search, seeing a knockout it can make any
 * time, puts it off for a pawn and may never make it.
 */
const KNOCKOUT_DELAY_COST = 100;

function knockoutDelay(state: GameState, rootPly: number): number {
  let cost = 0;
  for (let i = state.eventHistory.length - 1; i >= 0; i--) {
    const event = state.eventHistory[i];
    if (event.ply <= rootPly) break;
    if (event.modifierId === 'ENGINE' && event.title === 'Friend out') cost += (event.ply - rootPly) * KNOCKOUT_DELAY_COST;
  }
  return cost;
}

/** For ordering captures: a friend's king can be taken while they have a spare, so it comes first. */
function orderValue(piece: Piece): number {
  return piece.type === 'king' ? 1000 : value(piece);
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
  /** Capture plies past the depth (default TWO_VS_ONE_QUIET_PLIES). Fewer makes a weaker bot. */
  quietPlies?: number;
  /**
   * Chance per move of a seeded random legal move instead of the best one (a
   * slip, like Story opponents). Default 0; live games pass TWO_VS_ONE_BOT_SLIP.
   */
  slip?: number;
}

/**
 * The live bot's slip rate: the chance per move that it plays a random legal
 * move. The new search is much stronger than two friends; slips bring the
 * friends back near half the games (docs/balance-report.md).
 */
export const TWO_VS_ONE_BOT_SLIP = 0.2;

/**
 * Whether the bot slips on this move, and the random source for the slip.
 * Seeded from the game and the ply (not the search's tie-break source), so the
 * same game and move always slip the same way and a slip never depends on how
 * long the search ran.
 */
function slipRandom(state: GameState): () => number {
  return seededRandom(Math.imul(state.prngSeed, 0x2c1b3c6d) ^ Math.imul(state.moveHistory.length + 1, 0x297a2d39) ^ 0x2f1);
}

/**
 * The bot's move in a 2v1 game, or null when it is not the bot's turn or it
 * has no move. Plans on the bot's own view (fog and hidden pieces redacted).
 */
export function getTwoVsOneBotMove(state: GameState, options: TwoVsOneBotOptions = {}): Move | null {
  if (state.status !== 'active' || seatToMove(state) !== 'bot') return null;
  const { depth = TWO_VS_ONE_BOT_DEPTH, timeBudgetMs = TWO_VS_ONE_BOT_TIME_MS, random = botRandom(state), now = Date.now, slip = 0 } = options;
  // The budget covers the whole think, listing moves included. One ply always finishes.
  const deadline = now() + timeBudgetMs;
  const view = withoutStreak(botView(state, 'black'));
  const moves = listBotMoves(view, 'black');
  if (moves.length === 0) return null;
  if (slip > 0) {
    const roll = slipRandom(state);
    if (roll() < slip) {
      // A random move from the bot's own view that the real board allows (never a hidden piece found by trying).
      const legal = moves.filter(move => chessEngine.validateMove(state, move).valid);
      if (legal.length) return legal[Math.floor(roll() * legal.length)];
    }
  }
  // Both friends are one opponent: the bot maximises, either friend minimises.
  const rootPly = view.moveHistory.length;
  const result = iterativeSearch(view, moves, {
    // A finished game keeps its plain score, so a win stays in the mate range.
    evaluate: (s, ply) => (s.status === 'active' ? evaluateTwoVsOne(s, ply) - knockoutDelay(s, rootPly) : evaluateTwoVsOne(s, ply)),
    // The delay depends on when a knockout happened, so it is part of the table key.
    keyExtra: s => {
      const delay = knockoutDelay(s, rootPly);
      return delay ? String(delay) : '';
    },
    maximizing: s => s.turn === 'black',
    value: orderValue,
    maxDepth: Math.max(1, depth),
    quietPlies: options.quietPlies ?? TWO_VS_ONE_QUIET_PLIES,
    checkExtension: true,
    deadline,
    now,
    // The small server runs several games at once: keep each search's table small.
    tableLimit: 15_000,
  });
  twoVsOneStats.depth = result.depth;
  twoVsOneStats.nodes = result.nodes;
  const best = result.best;
  const pick = best[Math.floor(random() * best.length)] ?? null;
  if (pick && chessEngine.validateMove(state, pick).valid) return pick;
  // The view hid something the real board does not allow: a seeded legal move instead.
  const legal = listBotMoves(state, 'black');
  return legal.length ? legal[Math.floor(random() * legal.length)] : null;
}
