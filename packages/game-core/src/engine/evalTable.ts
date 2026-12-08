import type { Color, GameState, Piece, Square } from './types';
import { boardShape, fileIndex, rankIndex } from './board';
import { botPieceValue as pieceValue } from './pieceValue';
import { EVAL_WEIGHTS } from './evalWeights';

/**
 * Not in play yet: Magnus still uses his hand-set score (magnus.ts). A fit on
 * 1,200 self-play games did not beat it in a match (docs/bot-engine.md), so
 * this waits for a bigger data run.
 *
 * A position score as one small table of weights
 * (evalWeights.ts), fitted to self-play games (scripts/bot-texel-*).
 * Every term is a count times a weight, so the same code both scores a
 * position and lists its terms for the fitting script.
 *
 * Each weight comes in two: one for the middlegame and one for the endgame.
 * The score blends them by how much material is left (the phase).
 *
 * Works on any board size: squares are read as "ranks from my own side"
 * (scaled to 8) and "files from the nearest edge" (0 to 3), so Story and 2v1
 * boards use the same table. Card pieces (Archbishop, Camel and so on) count
 * their catalog value and share the knight's square rows (the hand-set score
 * gives them half the knight's centre bonus, and the Amazon the queen's: a
 * known gap, so fitting the squares would also move card pieces).
 */

/** Pieces with their own rows in the table. Every other type uses `pieceValue` and the knight's squares. */
const TUNED = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'] as const;
type Tuned = (typeof TUNED)[number];
const TUNED_INDEX: Record<string, number> = { pawn: 0, knight: 1, bishop: 2, rook: 3, queen: 4, king: 5 };

/** Square rows per piece: 8 ranks from the own side, 4 files from the edge. */
const SQUARES = 32;

// Feature layout (each is one middlegame and one endgame weight).
export const F_MATERIAL = 0; // 5: pawn..queen
export const F_SQUARE = 5; // 6 * 32
export const F_BISHOP_PAIR = F_SQUARE + 6 * SQUARES;
export const F_DOUBLED = F_BISHOP_PAIR + 1;
export const F_ISOLATED = F_DOUBLED + 1;
export const F_PASSED = F_ISOLATED + 1; // 8: by rank from own side
export const F_ROOK_OPEN = F_PASSED + 8;
export const F_ROOK_HALF_OPEN = F_ROOK_OPEN + 1;
export const F_SHIELD = F_ROOK_HALF_OPEN + 1; // own pawns in front of the King
export const F_KING_OPEN_FILE = F_SHIELD + 1; // no own pawn on the King's file or one next to it
export const F_MOBILITY = F_KING_OPEN_FILE + 1; // 4: knight, bishop, rook, queen squares reached
export const F_TEMPO = F_MOBILITY + 4;
export const FEATURE_COUNT = F_TEMPO + 1;

/** Names for the weights file and the fitting report. */
export function featureName(i: number): string {
  if (i < F_SQUARE) return `material.${TUNED[i - F_MATERIAL]}`;
  if (i < F_BISHOP_PAIR) {
    const k = i - F_SQUARE;
    const sq = k % SQUARES;
    return `square.${TUNED[Math.floor(k / SQUARES)]}.r${Math.floor(sq / 4)}e${sq % 4}`;
  }
  if (i >= F_PASSED && i < F_ROOK_OPEN) return `passed.r${i - F_PASSED}`;
  if (i >= F_MOBILITY && i < F_TEMPO) return `mobility.${['knight', 'bishop', 'rook', 'queen'][i - F_MOBILITY]}`;
  return ({ [F_BISHOP_PAIR]: 'bishopPair', [F_DOUBLED]: 'doubledPawn', [F_ISOLATED]: 'isolatedPawn', [F_ROOK_OPEN]: 'rookOpenFile', [F_ROOK_HALF_OPEN]: 'rookHalfOpenFile', [F_SHIELD]: 'kingShield', [F_KING_OPEN_FILE]: 'kingOpenFile', [F_TEMPO]: 'tempo' } as Record<number, string>)[i] ?? `f${i}`;
}

/** Phase points per piece; 24 is a full army of minor and major pieces. */
const PHASE: Record<string, number> = { knight: 1, bishop: 1, rook: 2, queen: 4 };
const FULL_PHASE = 24;

function phasePoints(piece: Piece): number {
  if (piece.type === 'pawn' || piece.type === 'king') return 0;
  return PHASE[piece.type] ?? Math.floor(pieceValue(piece) / 300);
}

/** Ranks from `color`'s own side, scaled to 0..7. */
function ownRank(rank: number, ranks: number, color: Color): number {
  const r = color === 'white' ? rank : ranks - 1 - rank;
  return ranks === 8 ? r : Math.round((r * 7) / (ranks - 1));
}

/** Files from the nearest edge, 0..3. */
function edgeDistance(file: number, files: number): number {
  return Math.min(3, file, files - 1 - file);
}

const KNIGHT_STEPS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const ROOK_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BISHOP_DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * Collects terms. `add(i, mg, eg)` gets the white-minus-black count for
 * feature i, split by phase weight; scoring and listing share this.
 */
interface Sink {
  add(i: number, count: number): void;
}

export interface EvalOptions {
  /** Leave out the other side's King terms (its square, shield): under fog its real square is kept for the rules only. */
  blindKing?: Color;
}

function collect(state: GameState, sink: Sink, sideToMove: Color, options: EvalOptions): number {
  const { files, ranks } = boardShape(state);
  const blind = options.blindKing;
  // A King the side cannot see is not on its board: rays pass through its square.
  const occupied = (f: number, r: number) => {
    const piece = state.pieces.get(squareName(f, r) as Square);
    return piece && blind && piece.type === 'king' && piece.color === blind ? undefined : piece;
  };
  const pawnsOnFile: Record<Color, number[]> = { white: new Array(files).fill(0), black: new Array(files).fill(0) };
  const pawnRanks: Record<Color, number[][]> = { white: Array.from({ length: files }, () => []), black: Array.from({ length: files }, () => []) };
  let phase = 0;
  const bishops = { white: 0, black: 0 };
  let untuned = 0;
  for (const p of state.pieces.values()) {
    phase += phasePoints(p);
    if (p.type === 'pawn') {
      const f = fileIndex(p.square);
      pawnsOnFile[p.color][f]++;
      pawnRanks[p.color][f].push(rankIndex(p.square));
    }
  }
  for (const p of state.pieces.values()) {
    const sign = p.color === 'white' ? 1 : -1;
    const f = fileIndex(p.square);
    const r = rankIndex(p.square);
    const t = TUNED_INDEX[p.type];
    const own = ownRank(r, ranks, p.color);
    const edge = edgeDistance(f, files);
    if (p.type === 'king' && options.blindKing === p.color) continue;
    if (t === undefined || (p.type === 'queen' && p.isAmazon)) {
      // Card pieces: catalog value, knight squares.
      untuned += sign * pieceValue(p);
      sink.add(F_SQUARE + 1 * SQUARES + own * 4 + edge, sign);
      continue;
    }
    if (t < 5) sink.add(F_MATERIAL + t, sign);
    sink.add(F_SQUARE + t * SQUARES + own * 4 + edge, sign);
    switch (p.type as Tuned) {
      case 'pawn': {
        // A file with n pawns counts n - 1 (spread over its pawns), like the hand-set score.
        if (pawnsOnFile[p.color][f] > 1) sink.add(F_DOUBLED, (sign * (pawnsOnFile[p.color][f] - 1)) / pawnsOnFile[p.color][f]);
        if ((f === 0 || !pawnsOnFile[p.color][f - 1]) && (f === files - 1 || !pawnsOnFile[p.color][f + 1])) sink.add(F_ISOLATED, sign);
        const other: Color = p.color === 'white' ? 'black' : 'white';
        let passed = true;
        for (let df = -1; df <= 1 && passed; df++) {
          const ff = f + df;
          if (ff < 0 || ff >= files) continue;
          for (const er of pawnRanks[other][ff]) if (p.color === 'white' ? er > r : er < r) passed = false;
        }
        if (passed) sink.add(F_PASSED + own, sign);
        break;
      }
      case 'bishop':
        bishops[p.color]++;
        sink.add(F_MOBILITY + 1, sign * rays(occupied, p, f, r, BISHOP_DIRS, files, ranks));
        break;
      case 'knight': {
        let n = 0;
        for (const [df, dr] of KNIGHT_STEPS) {
          const ff = f + df;
          const rr = r + dr;
          if (ff < 0 || ff >= files || rr < 0 || rr >= ranks) continue;
          const o = occupied(ff, rr);
          if (!o || o.color !== p.color) n++;
        }
        sink.add(F_MOBILITY, sign * n);
        break;
      }
      case 'rook': {
        if (!pawnsOnFile[p.color][f]) sink.add(pawnsOnFile[p.color === 'white' ? 'black' : 'white'][f] ? F_ROOK_HALF_OPEN : F_ROOK_OPEN, sign);
        sink.add(F_MOBILITY + 2, sign * rays(occupied, p, f, r, ROOK_DIRS, files, ranks));
        break;
      }
      case 'queen':
        sink.add(F_MOBILITY + 3, sign * rays(occupied, p, f, r, [...ROOK_DIRS, ...BISHOP_DIRS], files, ranks));
        break;
      case 'king': {
        const ahead = p.color === 'white' ? 1 : -1;
        let shield = 0;
        let open = 0;
        for (let df = -1; df <= 1; df++) {
          const ff = f + df;
          if (ff < 0 || ff >= files) continue;
          for (const dr of [ahead, 2 * ahead]) {
            const o = occupied(ff, r + dr);
            if (o && o.type === 'pawn' && o.color === p.color) shield++;
          }
          if (!pawnsOnFile[p.color][ff]) open++;
        }
        sink.add(F_SHIELD, sign * shield);
        sink.add(F_KING_OPEN_FILE, sign * open);
        break;
      }
    }
  }
  if (bishops.white >= 2) sink.add(F_BISHOP_PAIR, 1);
  if (bishops.black >= 2) sink.add(F_BISHOP_PAIR, -1);
  sink.add(F_TEMPO, sideToMove === 'white' ? 1 : -1);
  sinkPhase = Math.min(1, phase / FULL_PHASE);
  return untuned;
}

/** Phase of the last collect: 1 = full middlegame, 0 = bare endgame. */
let sinkPhase = 1;

function rays(occupied: (f: number, r: number) => Piece | undefined, p: Piece, f: number, r: number, dirs: number[][], files: number, ranks: number): number {
  let n = 0;
  for (const [df, dr] of dirs) {
    let ff = f + df;
    let rr = r + dr;
    while (ff >= 0 && ff < files && rr >= 0 && rr < ranks) {
      const o = occupied(ff, rr);
      if (o) {
        if (o.color !== p.color) n++;
        break;
      }
      n++;
      ff += df;
      rr += dr;
    }
  }
  return n;
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const NAMES: string[][] = [];
function squareName(f: number, r: number): string {
  const row = (NAMES[f] ??= []);
  return (row[r] ??= `${LETTERS[f]}${r + 1}`);
}

/** Score in centipawns from `color`'s side, from the weights table. */
export function tableEvaluate(state: GameState, color: Color, options: EvalOptions = {}, weights: { mg: readonly number[]; eg: readonly number[] } = EVAL_WEIGHTS): number {
  let mg = 0;
  let eg = 0;
  const untuned = collect(state, { add: (i, c) => { mg += weights.mg[i] * c; eg += weights.eg[i] * c; } }, state.turn, options);
  const white = untuned + mg * sinkPhase + eg * (1 - sinkPhase);
  // Round once, then flip, so the two sides' scores always add up to 0.
  const rounded = Math.round(white);
  return (color === 'white' ? rounded : -rounded) || 0;
}

/** The terms of a position (white minus black), its phase and the untuned material, for the fitting script. */
export function evalFeatures(state: GameState): { counts: Map<number, number>; phase: number; untuned: number } {
  const counts = new Map<number, number>();
  const untuned = collect(state, { add: (i, c) => counts.set(i, (counts.get(i) ?? 0) + c) }, state.turn, {});
  return { counts, phase: sinkPhase, untuned };
}
