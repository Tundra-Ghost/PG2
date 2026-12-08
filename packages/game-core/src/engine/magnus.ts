import { withoutStreak } from './streak';
import type { Color, GameState, Move, Piece } from './types';
import { boardShape, fileIndex, rankIndex } from './board';
import { listBotMoves, onSeatView, pieceValue } from './bot';
import { iterativeSearch } from './search';
import { botRandom } from './prng';

/**
 * Magnus Carl-seed, the hard bot (docs/characters.md). A pigeon who refuses
 * all bread that is not artisanal. Stronger than Pigeon in three ways:
 *
 * - It searches deeper (as deep as its time allows, up to 6 plies).
 * - At the end of the search it keeps looking at captures until the position
 *   is quiet, so it does not stop in the middle of a trade.
 * - It knows more about a position: piece squares, a castled King, the
 *   bishop pair, rooks on open files and doubled pawns.
 *
 * Like every bot it plans on its own seat's view (onSeatView): under fog,
 * masks or disguises it knows only what a player in its seat would know.
 * Every move goes through the full rules, modifiers included.
 */

/** Deepest search. The time budget usually stops it first (about 4 to 5 plies on a laptop). */
export const DEFAULT_MAGNUS_DEPTH = 6;
export const MAGNUS_TIME_BUDGET_MS = 2500;
/**
 * Story fights (the Tower 5 gatekeeper): positions per move instead of a time, so he is as strong
 * on a slow phone as on a laptop. Measured 8 Dec 2026 at depth 4: median ~10,600, 99th percentile
 * ~29,000; 25,000 is about what a fast laptop searched in 2.5 s. The time is only a safety net.
 */
export const MAGNUS_STORY_NODE_BUDGET = 25_000;
export const MAGNUS_STORY_SAFETY_MS = 15_000;
/** Capture plies searched past the depth, so trades are seen to the end. */
const QUIET_PLIES = 4;
const MATE = 100_000;

export interface MagnusBotOptions {
  depth?: number;
  timeBudgetMs?: number;
  /** Most positions per move (Story: MAGNUS_STORY_NODE_BUDGET). Unset: only the time limit. */
  nodeBudget?: number;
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
    ...(options.nodeBudget !== undefined ? { maxNodes: options.nodeBudget } : {}),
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
