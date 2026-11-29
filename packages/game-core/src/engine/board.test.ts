import { describe, expect, it } from 'vitest';
import { chessEngine } from './ChessEngine';
import { allSquares, boardShape, fileIndex, parseSquare, rankIndex, squareAt, STANDARD_BOARD } from './board';
import { isPromotionMove } from './gameLoop';
import { seededRandom } from './prng';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import type { BoardShape, GameState, Piece, PieceType, Square } from './types';

const WIDE: BoardShape = { files: 12, ranks: 8 };

function wideState(pieces: Piece[], shape: BoardShape = WIDE): GameState {
  const state = makeEmptyState(pieces);
  state.board = { ...shape };
  return state;
}

function legal(state: GameState, from: Square): Square[] {
  return chessEngine.getLegalMoves(state, from).sort();
}

describe('board shape', () => {
  it('a state with no shape is a standard 8x8 board', () => {
    const state = chessEngine.getInitialState();
    expect(state.board).toBeUndefined();
    expect(boardShape(state)).toEqual(STANDARD_BOARD);
    expect(allSquares(boardShape(state))).toHaveLength(64);
  });

  it('prints and parses every square on 12x8', () => {
    const squares = allSquares(WIDE);
    expect(squares).toHaveLength(96);
    expect(new Set(squares).size).toBe(96);
    for (const sq of squares) {
      expect(parseSquare(WIDE, sq)).toBe(sq);
      expect(squareAt(WIDE, fileIndex(sq), rankIndex(sq))).toBe(sq);
    }
    expect(squares[0]).toBe('a1');
    expect(squares[95]).toBe('l8');
  });

  it('rejects squares off the board', () => {
    expect(parseSquare(STANDARD_BOARD, 'i1')).toBeNull();
    expect(parseSquare(WIDE, 'm1')).toBeNull();
    expect(parseSquare(WIDE, 'a9')).toBeNull();
    expect(squareAt(WIDE, 12, 0)).toBeNull();
    expect(squareAt(WIDE, 0, 8)).toBeNull();
    expect(squareAt(STANDARD_BOARD, 8, 0)).toBeNull();
  });
});

describe('pieces on a 12x8 board', () => {
  const kings = [makePiece('king', 'white', 'a3'), makePiece('king', 'black', 'l6')];

  it('a rook on a1 reaches l1', () => {
    const state = wideState([...kings, makePiece('rook', 'white', 'a1')]);
    const moves = legal(state, 'a1');
    expect(moves).toContain('l1');
    expect(moves.filter(sq => sq[1] === '1')).toHaveLength(11);
  });

  it('a knight on l1 has 2 moves', () => {
    const state = wideState([...kings, makePiece('knight', 'white', 'l1')]);
    expect(legal(state, 'l1')).toEqual(['j2', 'k3']);
  });

  it('a bishop on a1 reaches h8 and stops', () => {
    const state = wideState([...kings.map(k => k.color === 'white' ? makePiece('king', 'white', 'l1') : k), makePiece('bishop', 'white', 'a1')]);
    const moves = legal(state, 'a1');
    expect(moves).toEqual(['b2', 'c3', 'd4', 'e5', 'f6', 'g7', 'h8']);
  });

  it('a queen on the i file slides to the l file', () => {
    const state = wideState([...kings, makePiece('queen', 'white', 'i4')]);
    const moves = legal(state, 'i4');
    expect(moves).toContain('l4');
    expect(moves).toContain('l7');
  });

  it('the same pieces on 8x8 stop at the h file', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'a3'), makePiece('king', 'black', 'h6'), makePiece('rook', 'white', 'a1')]);
    const moves = legal(state, 'a1');
    expect(moves).toContain('h1');
    expect(moves.some(sq => 'ijkl'.includes(sq[0]))).toBe(false);
  });

  it('a king on the l file can be checked from the a file', () => {
    const state = wideState([makePiece('king', 'white', 'l1'), makePiece('rook', 'black', 'a1'), makePiece('king', 'black', 'a8')]);
    expect(chessEngine.isInCheck(state, 'white')).toBe(true);
  });

  it('there is no castling on a wide board', () => {
    const state = wideState([
      makePiece('king', 'white', 'e1'),
      makePiece('rook', 'white', 'h1'),
      makePiece('rook', 'white', 'a1'),
      makePiece('king', 'black', 'l8'),
    ]);
    state.flags.castlingRights.white = { kingSide: true, queenSide: true };
    const moves = legal(state, 'e1');
    expect(moves).not.toContain('g1');
    expect(moves).not.toContain('c1');
  });
});

describe('pawns read the shape', () => {
  it('a white pawn promotes on the last rank of a 12x8 board', () => {
    const state = wideState([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'a6'), makePiece('pawn', 'white', 'k7')]);
    expect(isPromotionMove(state, 'k7', 'k8')).toBe(true);
  });

  it('promotion and the double step follow the number of ranks', () => {
    const shape = { files: 12, ranks: 6 };
    const state = wideState([
      makePiece('king', 'white', 'a1'),
      makePiece('king', 'black', 'l6'),
      makePiece('pawn', 'white', 'c5'),
      makePiece('pawn', 'black', 'j5'),
    ], shape);
    expect(isPromotionMove(state, 'c5', 'c6')).toBe(true);
    state.turn = 'black';
    // Black's pawns start on rank 5 on a 6-rank board, so the pawn on j5 may double-step.
    expect(legal(state, 'j5')).toEqual(['j3', 'j4']);
    const pushed = chessEngine.applyMove(state, { from: 'j5', to: 'j3', playerColor: 'black' });
    expect(pushed.flags.enPassantSquare).toBe('j4');
    // A black pawn reaching rank 1 promotes on any shape.
    const low = wideState([makePiece('king', 'white', 'a6'), makePiece('king', 'black', 'l6'), makePiece('pawn', 'black', 'd2')], shape);
    expect(isPromotionMove(low, 'd2', 'd1')).toBe(true);
  });

  it('en passant works on the l file', () => {
    const state = wideState([
      makePiece('king', 'white', 'a1'),
      makePiece('king', 'black', 'a8'),
      makePiece('pawn', 'white', 'k5'),
      makePiece('pawn', 'black', 'l7'),
    ]);
    state.turn = 'black';
    const next = chessEngine.applyMove(state, { from: 'l7', to: 'l5', playerColor: 'black' });
    expect(next.flags.enPassantSquare).toBe('l6');
    expect(legal(next, 'k5')).toContain('l6');
    const taken = chessEngine.applyMove(next, { from: 'k5', to: 'l6', playerColor: 'white', isEnPassant: true });
    expect(taken.pieces.has('l5')).toBe(false);
    expect(taken.pieces.get('l6')?.type).toBe('pawn');
  });
});

describe('a 12x8 game with no modifiers', () => {
  const BACK: PieceType[] = ['rook', 'knight', 'bishop', 'queen', 'bishop', 'king', 'knight', 'bishop', 'queen', 'bishop', 'knight', 'rook'];

  function wideStart(): GameState {
    const pieces: Piece[] = [];
    BACK.forEach((type, f) => {
      const file = 'abcdefghijkl'[f];
      pieces.push(makePiece(type, 'white', `${file}1` as Square));
      pieces.push(makePiece('pawn', 'white', `${file}2` as Square));
      pieces.push(makePiece('pawn', 'black', `${file}7` as Square));
      pieces.push(makePiece(type, 'black', `${file}8` as Square));
    });
    return wideState(pieces);
  }

  it('plays 200 random legal moves without errors', () => {
    let state = wideStart();
    const random = seededRandom(2026);
    let played = 0;
    while (played < 200 && state.status === 'active') {
      const options: { from: Square; to: Square }[] = [];
      for (const piece of state.pieces.values()) {
        if (piece.color !== state.turn) continue;
        for (const to of chessEngine.getLegalMoves(state, piece.square)) options.push({ from: piece.square, to });
      }
      expect(options.length).toBeGreaterThan(0);
      const pick = options[Math.floor(random() * options.length)];
      const move = {
        from: pick.from,
        to: pick.to,
        playerColor: state.turn,
        ...(isPromotionMove(state, pick.from, pick.to) ? { promotion: 'queen' as const } : {}),
        ...(state.pieces.get(pick.from)?.type === 'pawn' && pick.to === state.flags.enPassantSquare ? { isEnPassant: true } : {}),
      };
      expect(chessEngine.validateMove(state, move).valid).toBe(true);
      state = chessEngine.applyMove(state, move);
      played++;
      for (const [sq, piece] of state.pieces) {
        expect(piece.square).toBe(sq);
        expect(parseSquare(WIDE, sq)).toBe(sq);
      }
    }
    expect(played).toBeGreaterThan(20);
    expect(state.board).toEqual(WIDE);
  });
});
