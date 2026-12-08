import type { GameState, Move, Piece } from './types';
import { chessEngine } from './ChessEngine';
import { listBotMoves } from './bot';
import { buildMove, getValidPromotionTypes, positionKey } from './gameLoop';
import { isInCheck } from './moveGenerator';

/**
 * The shared search for the stronger bots (Magnus, the 2v1 bot). Alpha-beta
 * with:
 * - iterative deepening that keeps the best move found when time runs out,
 *   even part way through a depth;
 * - a transposition table (positions already scored), capped in size so the
 *   small server and phones never run short of memory;
 * - move ordering: the table's best move, captures by value, killer moves
 *   and a history score for quiet moves;
 * - a capture search at the end (quiescence), so it never stops mid-trade;
 * - a one-ply extension when a side is in check.
 *
 * Every line is played through the full rules (chessEngine.applyMove), so
 * modifier cards, extra turns and 2v1 turn order all work. Whose turn it is
 * decides max or min, not the ply count.
 */

export const MATE = 100_000;
/** Scores past this are mates. */
const MATE_BOUND = MATE - 1000;
/** Positions kept by default. Keys are short (card state is hashed): about 400 bytes each, so 30,000 is about 12 MB. */
export const DEFAULT_TABLE_LIMIT = 30_000;
/** Plies of check extension one line may use. */
const MAX_EXTENSIONS = 2;

export interface SearchSpec {
  /** Score of a position from the searcher's side. Mates nearer the root should score higher. */
  evaluate(state: GameState, ply: number): number;
  /** True when the side to move plays for the searcher. */
  maximizing(state: GameState): boolean;
  /** A piece's value, for ordering captures. */
  value(piece: Piece): number;
  /** Deepest full-width depth. */
  maxDepth: number;
  /** Capture plies past the depth. 0 turns the capture search off. */
  quietPlies: number;
  /** Extend a line one ply when the side to move is in check. */
  checkExtension: boolean;
  /** Time the search must stop by (on `now`). */
  deadline: number;
  /** Most positions the search may play through (Story: the same on every device). Unset: no cap. */
  maxNodes?: number;
  now: () => number;
  /** Most positions kept in the table. */
  tableLimit?: number;
  /** Part of the table key for a score that depends on the path, not just the position. Empty when it does not. */
  keyExtra?: (state: GameState) => string;
}

export interface SearchResult {
  /** The best root moves, tied, in the order given. */
  best: Move[];
  score: number;
  /** Deepest depth that finished (or partly finished with a better move). */
  depth: number;
  /** Positions played through the rules. */
  nodes: number;
}

class OutOfTime extends Error {}

const EXACT = 0;
const LOWER = 1;
const UPPER = 2;

interface Entry {
  depth: number;
  score: number;
  flag: number;
  move: string | null;
}

export function moveKey(move: Move): string {
  return `${move.from}${move.to}${move.promotion ?? ''}${move.ability ?? ''}`;
}

/** A short fixed-size hash (two 32-bit FNV-1a runs), so card keys stay small in memory. */
function hash(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x5bd1e995);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

/**
 * The table key. Plain chess: the position key (pieces, turn, castling, en
 * passant). With cards, boons, napkins or relics, a hash of everything else
 * that can change how the game goes on: the cards' state, the turn number
 * (cards that act every few turns), every piece's flags and timers, the
 * tiles and their effects, and the tokens. Two boards that look alike but
 * play differently never share a score. `extra` is the caller's own part
 * (a path-dependent term in its score).
 */
function tableKey(state: GameState, extra: string): string {
  const key = extra ? `${positionKey(state)}~${extra}` : positionKey(state);
  if (!state.activeModifiers.length && !state.boons && !state.napkins && !state.relics) return key;
  const pieces: Piece[] = [...state.pieces.values()];
  return `${key}|${hash(JSON.stringify([state.modifierState, state.turnNumber, state.tempoTokens, state.mercTokens, pieces, [...state.tiles.values()]]))}`;
}

/** Captures only (en passant included), built without listing every move and ability. */
export function captureMoves(state: GameState): Move[] {
  const side = state.turn;
  const out: Move[] = [];
  for (const piece of state.pieces.values()) {
    if (piece.color !== side) continue;
    for (const to of chessEngine.getCandidateMoves(state, piece.square)) {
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

class Searcher {
  nodes = 0;
  private table = new Map<string, Entry>();
  private killers: (string | null)[][] = [];
  private history = new Map<string, number>();
  private readonly limit: number;

  constructor(private readonly spec: SearchSpec) {
    this.limit = spec.tableLimit ?? DEFAULT_TABLE_LIMIT;
  }

  private tick(): void {
    // The clock is read every few positions: reading it costs more than a check.
    if (++this.nodes > (this.spec.maxNodes ?? Infinity)) throw new OutOfTime();
    if ((this.nodes & 15) === 0 && this.spec.now() > this.spec.deadline) throw new OutOfTime();
  }

  play(state: GameState, move: Move): GameState {
    this.tick();
    return chessEngine.applyMove(state, move);
  }

  /** Best first: the table's move, captures (big victim, small attacker), promotions, killers, abilities, then history. */
  order(state: GameState, moves: Move[], ply: number, first: string | null): Move[] {
    const killers = this.killers[ply];
    const keyed = moves.map(move => {
      const key = moveKey(move);
      let score: number;
      if (key === first) score = 1e9;
      else {
        const victim = state.pieces.get(move.to);
        if (!move.ability && victim && victim.color !== move.playerColor) {
          const attacker = state.pieces.get(move.from);
          score = 1e7 + this.spec.value(victim) * 10 - (attacker ? this.spec.value(attacker) / 10 : 0);
        } else if (move.isEnPassant) score = 1e7 + 1000;
        else if (move.promotion) score = 9e6;
        else if (killers && (killers[0] === key || killers[1] === key)) score = killers[0] === key ? 8e6 : 7.9e6;
        else if (move.ability) score = 1e6;
        else score = this.history.get(key) ?? 0;
      }
      return { move, score };
    });
    keyed.sort((a, b) => b.score - a.score);
    return keyed.map(k => k.move);
  }

  private remember(key: string, entry: Entry): void {
    if (this.table.size >= this.limit && !this.table.has(key)) {
      // Full: start a fresh table rather than grow. The killers and history carry on.
      this.table.clear();
    }
    this.table.set(key, entry);
  }

  private cutoff(move: Move, key: string, depth: number, ply: number): void {
    if (move.ability) return;
    // A quiet move that cut: try it early in sibling positions.
    const killers = (this.killers[ply] ??= [null, null]);
    if (killers[0] !== key) {
      killers[1] = killers[0];
      killers[0] = key;
    }
    this.history.set(key, (this.history.get(key) ?? 0) + depth * depth);
  }

  /** Score of `state` searched `depth` plies, within the window. */
  search(state: GameState, depth: number, ply: number, alpha: number, beta: number, extensions: number, quietLeft = this.spec.quietPlies): number {
    if (state.status !== 'active') return this.spec.evaluate(state, ply);
    let checked = false;
    if (this.spec.checkExtension && extensions < MAX_EXTENSIONS && depth <= 1) {
      checked = isInCheck(state, state.turn);
      if (checked) {
        depth++;
        extensions++;
      }
    }
    if (depth <= 0) return this.quiet(state, ply, alpha, beta, quietLeft);

    const key = tableKey(state, this.spec.keyExtra?.(state) ?? '');
    const entry = this.table.get(key);
    if (entry && entry.depth >= depth) {
      const score = fromTable(entry.score, ply);
      if (entry.flag === EXACT) return score;
      if (entry.flag === LOWER && score >= beta) return score;
      if (entry.flag === UPPER && score <= alpha) return score;
    }

    const moves = listBotMoves(state, state.turn);
    if (moves.length === 0) return this.spec.evaluate(state, ply);
    const maximizing = this.spec.maximizing(state);
    const alpha0 = alpha;
    const beta0 = beta;
    let best = maximizing ? -Infinity : Infinity;
    let bestKey: string | null = null;
    for (const move of this.order(state, moves, ply, entry?.move ?? null)) {
      const score = this.search(this.play(state, move), depth - 1, ply + 1, alpha, beta, extensions, quietLeft);
      if (maximizing ? score > best : score < best) {
        best = score;
        bestKey = moveKey(move);
      }
      if (maximizing) alpha = Math.max(alpha, score);
      else beta = Math.min(beta, score);
      if (beta <= alpha) {
        if (!state.pieces.get(move.to) || state.pieces.get(move.to)!.color === move.playerColor) this.cutoff(move, moveKey(move), depth, ply);
        break;
      }
    }
    const flag = best <= alpha0 ? UPPER : best >= beta0 ? LOWER : EXACT;
    this.remember(key, { depth, score: toTable(best, ply), flag, move: bestKey });
    return best;
  }

  /** Captures only, until the position is quiet or `left` runs out. The side to move may stand pat. */
  quiet(state: GameState, ply: number, alpha: number, beta: number, left: number): number {
    const stand = this.spec.evaluate(state, ply);
    if (left <= 0 || state.status !== 'active') return stand;
    // In check there is no standing pat: every reply is searched (one ply, then quiet again).
    if (isInCheck(state, state.turn)) return this.search(state, 1, ply, alpha, beta, MAX_EXTENSIONS, left - 1);
    const maximizing = this.spec.maximizing(state);
    if (maximizing) {
      if (stand >= beta) return stand;
      alpha = Math.max(alpha, stand);
    } else {
      if (stand <= alpha) return stand;
      beta = Math.min(beta, stand);
    }
    let best = stand;
    for (const move of this.order(state, captureMoves(state), ply, null)) {
      const score = this.quiet(this.play(state, move), ply + 1, alpha, beta, left - 1);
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

  /**
   * One root depth. Each move gets a window just under the best so equal
   * moves tie (the caller picks among ties). Out of time part way, `partial`
   * holds the moves scored so far.
   */
  root(state: GameState, moves: Move[], depth: number, quietPlies: number, partial: { move: Move; score: number }[]): void {
    let bestScore = -Infinity;
    for (const move of moves) {
      const next = this.play(state, move);
      const score = depth - 1 <= 0 && quietPlies === 0
        ? this.spec.evaluate(next, 1)
        : this.search(next, depth - 1, 1, bestScore - 1, Infinity, 0);
      partial.push({ move, score });
      bestScore = Math.max(bestScore, score);
    }
  }
}

function toTable(score: number, ply: number): number {
  if (score > MATE_BOUND) return score + ply;
  if (score < -MATE_BOUND) return score - ply;
  return score;
}

function fromTable(score: number, ply: number): number {
  if (score > MATE_BOUND) return score - ply;
  if (score < -MATE_BOUND) return score + ply;
  return score;
}

function topMoves(scored: { move: Move; score: number }[]): { best: Move[]; score: number } {
  const score = Math.max(...scored.map(s => s.score));
  return { best: scored.filter(s => s.score === score).map(s => s.move), score };
}

/**
 * Iterative deepening from `moves` (the searcher's legal moves at the root).
 * Depth 1 always finishes, with no capture search and no clock, so a slow
 * phone always gets a move. Deeper depths run under the deadline; a depth cut
 * off part way still counts when a move it finished beats the last best
 * (the last best is searched first). The best moves come back in the order
 * of `moves`, so a seeded tie-break picks the same move every time.
 */
export function iterativeSearch(state: GameState, moves: Move[], spec: SearchSpec): SearchResult {
  const searcher = new Searcher({ ...spec, deadline: Infinity, maxNodes: Infinity });
  const index = new Map(moves.map((move, i) => [move, i]));
  const inOrder = (best: Move[]) => [...best].sort((a, b) => index.get(a)! - index.get(b)!);
  let scored: { move: Move; score: number }[] = [];
  searcher.root(state, searcher.order(state, moves, 0, null), 1, 0, scored);
  let { best, score } = topMoves(scored);
  let depth = 1;
  const timed = new Searcher(spec);
  timed.nodes = searcher.nodes;
  for (let d = 2; d <= spec.maxDepth; d++) {
    if (Math.abs(score) > MATE_BOUND && score > 0) break;
    const last = new Map(scored.map(s => [s.move, s.score]));
    const ordered = [...moves].sort((a, b) => (last.get(b) ?? -Infinity) - (last.get(a) ?? -Infinity));
    const partial: { move: Move; score: number }[] = [];
    try {
      timed.root(state, ordered, d, spec.quietPlies, partial);
      scored = partial;
      ({ best, score } = topMoves(scored));
      depth = d;
    } catch (error) {
      if (!(error instanceof OutOfTime)) throw error;
      // The last best was searched first: if it finished, the deeper scores so far beat the shallower ones.
      if (partial.length > 0) {
        const top = topMoves(partial);
        best = top.best;
        score = top.score;
        depth = d;
      }
      break;
    }
  }
  return { best: inOrder(best), score, depth, nodes: timed.nodes };
}
