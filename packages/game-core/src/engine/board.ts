import type { BoardShape, GameState, Square } from './types';

/**
 * Board geometry. Standard chess is 8 files by 8 ranks. Other modes
 * (2v1, #256) use a wider board. Files run a to l, ranks 1 to 8.
 */
export type { BoardShape };

export const FILE_LETTERS = 'abcdefghijkl';
export const MAX_FILES = FILE_LETTERS.length;
export const MAX_RANKS = 8;

export const STANDARD_BOARD: Readonly<BoardShape> = Object.freeze({ files: 8, ranks: 8 });

/** The board's shape. A state with no shape is a standard 8x8 board. */
export function boardShape(state: Pick<GameState, 'board'>): BoardShape {
  return state.board ?? STANDARD_BOARD;
}

export function isStandardBoard(state: Pick<GameState, 'board'>): boolean {
  const shape = boardShape(state);
  return shape.files === 8 && shape.ranks === 8;
}

/**
 * Boards castling works on: 8 ranks and 8 to 10 files, and not 2v1. The Story
 * wide boards (9 and 10 files, engine/boons.ts) keep the King on e and the
 * rooks on a and h, so they castle as normal. The 12-file board does not.
 */
export function castlingAllowedOn(state: Pick<GameState, 'board' | 'seats'>): boolean {
  const shape = boardShape(state);
  return !state.seats && shape.ranks === 8 && shape.files >= 8 && shape.files <= 10;
}

/** File index, 0 for a. -1 when the letter is not a file. */
export function fileIndex(sq: string): number {
  return FILE_LETTERS.indexOf(sq[0]);
}

/** Rank index, 0 for rank 1. */
export function rankIndex(sq: string): number {
  return Number(sq.slice(1)) - 1;
}

export function isOnBoard(shape: BoardShape, f: number, r: number): boolean {
  return f >= 0 && f < shape.files && r >= 0 && r < shape.ranks;
}

/** The square at file `f`, rank `r` (0-based), or null off the board. */
export function squareAt(shape: BoardShape, f: number, r: number): Square | null {
  if (!isOnBoard(shape, f, r)) return null;
  return `${FILE_LETTERS[f]}${r + 1}` as Square;
}

/** The square at file `f`, rank `r` with no bounds check. For squares known to be on the board. */
export function squareOf(f: number, r: number): Square {
  return `${FILE_LETTERS[f]}${r + 1}` as Square;
}

/** Reads a square name like "l8". Null if it is not a square on this board. */
export function parseSquare(shape: BoardShape, name: string): Square | null {
  if (!/^[a-l][1-8]$/.test(name)) return null;
  return squareAt(shape, fileIndex(name), rankIndex(name));
}

/** Every square on the board, a1 first, file by file within each rank. */
export function allSquares(shape: BoardShape): Square[] {
  const result: Square[] = [];
  for (let r = 0; r < shape.ranks; r++) {
    for (let f = 0; f < shape.files; f++) result.push(squareOf(f, r));
  }
  return result;
}

/** The last rank index for white (where white promotes). Black promotes on index 0. */
export function lastRankIndex(shape: BoardShape): number {
  return shape.ranks - 1;
}

/** The rank index a side's pawns start on (and may double-step from). */
export function pawnStartRankIndex(shape: BoardShape, color: 'white' | 'black'): number {
  return color === 'white' ? 1 : shape.ranks - 2;
}

/** The rank index a side's back rank is on. */
export function homeRankIndex(shape: BoardShape, color: 'white' | 'black'): number {
  return color === 'white' ? 0 : shape.ranks - 1;
}
