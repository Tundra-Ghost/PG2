import { withoutStreak } from './streak';
import type { Color, GameState, Move } from './types';
import { listBotMoves, onSeatView, pieceValue } from './bot';
import { iterativeSearch } from './search';
import { tableEvaluate } from './evalTable';
import { getVisibleSquares } from './visibility';
import { botRandom } from './prng';

/**
 * Magnus Carl-seed, the hard bot (docs/characters.md). A pigeon who refuses
 * all bread that is not artisanal. Stronger than Pigeon in three ways:
 *
 * - It searches deeper (as deep as its time allows, up to 6 plies).
 * - At the end of the search it keeps looking at captures until the position
 *   is quiet, so it does not stop in the middle of a trade.
 * - It knows more about a position: a table of weights fitted to self-play
 *   games (evalTable.ts): piece squares, King shelter, mobility, the bishop
 *   pair, rooks on open files and pawn structure.
 *
 * Like every bot it plans on its own seat's view (onSeatView): under fog,
 * masks or disguises it knows only what a player in its seat would know.
 * Every move goes through the full rules, modifiers included.
 */

/** Deepest search. The time budget usually stops it first (about 4 to 5 plies on a laptop). */
export const DEFAULT_MAGNUS_DEPTH = 6;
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

/**
 * Score from `color`'s side; mates nearer the root score higher. The rest is
 * the fitted weights table (evalTable.ts). Under fog the enemy King's real
 * square is kept on the view for the rules only, so its terms are left out.
 */
export function magnusEvaluate(state: GameState, color: Color, ply = 0): number {
  if (state.status === 'checkmate') return state.turn === color ? -MATE + ply : MATE - ply;
  if (state.status !== 'active') return 0;
  const other: Color = color === 'white' ? 'black' : 'white';
  const fogged = state.activeModifiers.length > 0 && getVisibleSquares(state, color) !== null;
  return tableEvaluate(state, color, fogged ? { blindKing: other } : {});
}

// ── Search ──────────────────────────────────────────────────────────────────

/** The last search's depth and size, for the speed profile and tests. */
export const magnusStats = { depth: 0, nodes: 0 };

function magnusMove(state: GameState, color: Color, options: MagnusBotOptions): Move | null {
  const { depth = DEFAULT_MAGNUS_DEPTH, timeBudgetMs = MAGNUS_TIME_BUDGET_MS, random = botRandom(state) } = options;
  const moves = listBotMoves(state, color);
  if (!moves.length) return null;
  const now = Date.now;
  const result = iterativeSearch(state, moves, {
    evaluate: (s, ply) => magnusEvaluate(s, color, ply),
    maximizing: s => s.turn === color,
    value: pieceValue,
    maxDepth: Math.max(1, depth),
    quietPlies: QUIET_PLIES,
    checkExtension: true,
    deadline: now() + timeBudgetMs,
    now,
  });
  magnusStats.depth = result.depth;
  magnusStats.nodes = result.nodes;
  return result.best[Math.floor(random() * result.best.length)] ?? null;
}

/** Magnus's move, planned on his own seat's view. */
export function getMagnusBotMove(state: GameState, color: Color, options: MagnusBotOptions = {}): Move | null {
  const random = options.random ?? botRandom(state);
  return onSeatView(withoutStreak(state), color, random, view => magnusMove(view, color, { ...options, random }));
}
