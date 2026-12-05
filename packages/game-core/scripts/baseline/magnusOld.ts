/** Frozen copy of Magnus before the shared search (bot-strength and bot-bench baselines). Offline only. */
import { withoutStreak } from '../../src/engine/streak';
import type { Color, GameState, Move, Piece } from '../../src/engine/types';
import { boardShape, fileIndex, rankIndex } from '../../src/engine/board';
import { chessEngine } from '../../src/engine/ChessEngine';
import { listBotMoves, onSeatView, pieceValue } from '../../src/engine/bot';
import { buildMove, getValidPromotionTypes } from '../../src/engine/gameLoop';
import { isInCheck } from '../../src/engine/moveGenerator';
import { botRandom } from '../../src/engine/prng';

/**
 * Magnus Carl-seed, the hard bot (docs/characters.md). A pigeon who refuses
 * all bread that is not artisanal. Stronger than Pigeon in three ways:
 *
 * - It searches deeper (4 plies by default, at least 2 always).
 * - At the end of the search it keeps looking at captures until the position
 *   is quiet, so it does not stop in the middle of a trade.
 * - It knows more about a position: piece squares, a castled King, the
 *   bishop pair, rooks on open files and doubled pawns.
 *
 * Like every bot it plans on its own seat's view (onSeatView): under fog,
 * masks or disguises it knows only what a player in its seat would know.
 * Every move goes through the full rules, modifiers included.
 */

export const DEFAULT_MAGNUS_DEPTH = 4;
export const MAGNUS_TIME_BUDGET_MS = 2500;
/** Capture plies searched past the depth, so trades are seen to the end. */
const QUIET_PLIES = 4;
const MATE = 100_000;

export interface MagnusBotOptions {
  depth?: number;
  timeBudgetMs?: number;
  random?: () => number;
}

// ── Evaluation ──────────────────────────────────────────────────────────────

/** Bonus by distance from the centre (0 = centre, 3 = edge), per piece. */
const CENTRE: Record<string, readonly number[]> = {
  knight: [24, 12, -4, -28],
  bishop: [14, 10, 2, -10],
  queen: [6, 4, 0, -6],
  king: [0, 0, 0, 0],
};

function centreDistance(piece: Piece, files: number, ranks: number): number {
  const f = fileIndex(piece.square);
  const r = rankIndex(piece.square);
  const d = Math.max(Math.abs(f - (files - 1) / 2), Math.abs(r - (ranks - 1) / 2));
  return Math.min(3, Math.floor(d));
}

/** How far a pawn has come, 0 to ranks - 2. */
function pawnSteps(piece: Piece, ranks: number): number {
  const r = rankIndex(piece.square);
  return piece.color === 'white' ? r - 1 : ranks - 2 - r;
}

function sideScore(state: GameState, color: Color, endgame: boolean, ownKing: boolean): number {
  const { files, ranks } = boardShape(state);
  let score = 0;
  let bishops = 0;
  const pawnFiles = new Map<number, number>();
  const otherPawnFiles = new Set<number>();
  for (const p of state.pieces.values()) {
    if (p.type === 'pawn') {
      if (p.color === color) pawnFiles.set(fileIndex(p.square), (pawnFiles.get(fileIndex(p.square)) ?? 0) + 1);
      else otherPawnFiles.add(fileIndex(p.square));
    }
  }
  for (const p of state.pieces.values()) {
    if (p.color !== color) continue;
    score += pieceValue(p);
    const d = centreDistance(p, files, ranks);
    switch (p.type) {
      case 'pawn': {
        const steps = pawnSteps(p, ranks);
        score += steps * (endgame ? 14 : 6);
        // Centre pawns are worth a little more.
        const f = fileIndex(p.square);
        if (f >= 2 && f <= files - 3 && steps >= 2) score += 8;
        break;
      }
      case 'knight':
      case 'bishop':
      case 'queen':
        score += CENTRE[p.type][d];
        // Pieces still on the back rank after the opening are lazy.
        if (p.type !== 'queen' && pawnSteps(p, ranks) === -1 && !endgame && state.moveHistory.length > 12) score -= 12;
        if (p.type === 'bishop') bishops++;
        break;
      case 'rook': {
        const f = fileIndex(p.square);
        if (!pawnFiles.has(f)) score += otherPawnFiles.has(f) ? 10 : 20;
        break;
      }
      case 'king': {
        // Only his own King's square counts: under fog the enemy King's real square is kept for the rules only.
        if (!ownKing) break;
        if (endgame) score += [20, 10, 0, -15][d];
        else {
          // A King tucked on its wing and its home rank is safer.
          const f = fileIndex(p.square);
          const home = p.color === 'white' ? rankIndex(p.square) === 0 : rankIndex(p.square) === ranks - 1;
          // The castled squares, c and g, count on any width (Story boards have 9 or 10 files).
          if (home && (f <= 2 || f >= Math.min(6, files - 2))) score += 30;
          if (!home) score -= 20;
        }
        break;
      }
      default:
        score += CENTRE.knight[d] / 2;
    }
  }
  if (bishops >= 2) score += 30;
  for (const n of pawnFiles.values()) if (n > 1) score -= 12 * (n - 1);
  return score;
}

/** Few pieces left: Kings come out and pawns run. */
function isEndgame(state: GameState): boolean {
  let heavy = 0;
  for (const p of state.pieces.values()) if (p.type !== 'pawn' && p.type !== 'king') heavy += pieceValue(p);
  return heavy <= 2600;
}

/** Score from `color`'s side; mates nearer the root score higher. */
export function magnusEvaluate(state: GameState, color: Color, ply = 0): number {
  if (state.status === 'checkmate') return state.turn === color ? -MATE + ply : MATE - ply;
  if (state.status !== 'active') return 0;
  const endgame = isEndgame(state);
  const other: Color = color === 'white' ? 'black' : 'white';
  return sideScore(state, color, endgame, true) - sideScore(state, other, endgame, false);
}

// ── Search ──────────────────────────────────────────────────────────────────

class OutOfTime extends Error {}

function victimValue(state: GameState, move: Move): number {
  const victim = state.pieces.get(move.to);
  return victim && victim.color !== move.playerColor ? pieceValue(victim) : 0;
}

/** Captures first, best victim with the cheapest attacker; then promotions, then abilities. */
function order(state: GameState, moves: Move[], first?: Move): Move[] {
  const key = (m: Move) => {
    if (first && m.from === first.from && m.to === first.to && m.ability === first.ability) return 1e9;
    const victim = victimValue(state, m);
    if (victim) return 10_000 + victim * 10 - pieceValue(state.pieces.get(m.from)!) / 10;
    if (m.promotion) return 9_000;
    return m.ability ? 50 : 0;
  };
  return [...moves].sort((a, b) => key(b) - key(a));
}

/** Captures only (en passant included), built without listing every move and ability. */
function captureMoves(state: GameState): Move[] {
  const side = state.turn;
  const out: Move[] = [];
  for (const piece of state.pieces.values()) {
    if (piece.color !== side) continue;
    for (const to of chessEngine.getLegalMoves(state, piece.square)) {
      const victim = state.pieces.get(to);
      const ep = piece.type === 'pawn' && to === state.flags.enPassantSquare;
      if (!(victim && victim.color !== side) && !ep) continue;
      const move = buildMove(state, piece.square, to);
      move.playerColor = side;
      if (chessEngine.isPromotionMove(state, piece.square, to)) {
        const [best] = getValidPromotionTypes(state, piece.square, to);
        if (!best) continue;
        move.promotion = best;
      }
      if (chessEngine.validateMove(state, move).valid) out.push(move);
    }
  }
  return out;
}

function quiet(state: GameState, color: Color, ply: number, alpha: number, beta: number, left: number, deadline: number): number {
  if (Date.now() > deadline) throw new OutOfTime();
  const stand = magnusEvaluate(state, color, ply);
  if (left === 0 || state.status !== 'active') return stand;
  // In check there is no standing pat: every reply is searched (one ply, then quiet again).
  if (isInCheck(state, state.turn)) return search(state, color, 1, ply, alpha, beta, deadline, left - 1);
  const maximizing = state.turn === color;
  // Standing pat: the side to move may decline every capture.
  if (maximizing) {
    if (stand >= beta) return stand;
    alpha = Math.max(alpha, stand);
  } else {
    if (stand <= alpha) return stand;
    beta = Math.min(beta, stand);
  }
  const captures = captureMoves(state);
  let best = stand;
  for (const move of order(state, captures)) {
    const score = quiet(chessEngine.applyMove(state, move), color, ply + 1, alpha, beta, left - 1, deadline);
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

function search(state: GameState, color: Color, depth: number, ply: number, alpha: number, beta: number, deadline: number, quietLeft = QUIET_PLIES): number {
  if (Date.now() > deadline) throw new OutOfTime();
  if (state.status !== 'active') return magnusEvaluate(state, color, ply);
  if (depth === 0) return quietLeft > 0 ? quiet(state, color, ply, alpha, beta, quietLeft, deadline) : magnusEvaluate(state, color, ply);
  const moves = listBotMoves(state, state.turn);
  if (!moves.length) return magnusEvaluate(state, color, ply);
  // Modifiers can skip or take over turns, so the side to move decides max or min.
  const maximizing = state.turn === color;
  let best = maximizing ? -Infinity : Infinity;
  for (const move of order(state, moves)) {
    const score = search(chessEngine.applyMove(state, move), color, depth - 1, ply + 1, alpha, beta, deadline, quietLeft);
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

/** The root moves tied for best at one depth, and the first of them for the next ordering. */
function rootBest(state: GameState, color: Color, moves: Move[], depth: number, deadline: number, quietLeft = QUIET_PLIES): Move[] {
  let bestScore = -Infinity;
  const best: Move[] = [];
  for (const move of moves) {
    const score = search(chessEngine.applyMove(state, move), color, depth - 1, 1, bestScore - 1, Infinity, deadline, quietLeft);
    if (score > bestScore) {
      bestScore = score;
      best.length = 0;
      best.push(move);
    } else if (score === bestScore) best.push(move);
  }
  return best;
}

/** Depth the last search finished (bench). */
export const oldMagnusStats = { depth: 0 };

function magnusMove(state: GameState, color: Color, options: MagnusBotOptions): Move | null {
  oldMagnusStats.depth = 1;
  const { depth = DEFAULT_MAGNUS_DEPTH, timeBudgetMs = MAGNUS_TIME_BUDGET_MS, random = botRandom(state) } = options;
  let moves = order(state, listBotMoves(state, color));
  if (!moves.length) return null;
  const deadline = Date.now() + timeBudgetMs;
  // One quick ply always finishes, so a slow phone always gets a move; the rest runs under the budget.
  let best = rootBest(state, color, moves, 1, Infinity, 0);
  for (let d = 2; d <= depth; d++) {
    moves = order(state, moves, best[0]);
    try {
      best = rootBest(state, color, moves, d, deadline);
      oldMagnusStats.depth = d;
    } catch (error) {
      if (error instanceof OutOfTime) break;
      throw error;
    }
  }
  return best[Math.floor(random() * best.length)] ?? null;
}

/** Magnus's move, planned on his own seat's view. */
export function getMagnusBotMove(state: GameState, color: Color, options: MagnusBotOptions = {}): Move | null {
  const random = options.random ?? botRandom(state);
  return onSeatView(withoutStreak(state), color, random, view => magnusMove(view, color, { ...options, random }));
}
