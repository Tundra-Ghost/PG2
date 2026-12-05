import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import { chessEngine } from './ChessEngine';
import { EVAL_WEIGHTS } from './evalWeights';
import { F_DOUBLED, FEATURE_COUNT, evalFeatures, tableEvaluate } from './evalTable';
import { seededRandom } from './prng';
import type { GameState, Piece, Square } from './types';

/** The same position with colours swapped and the board turned round. */
function mirrored(state: GameState): GameState {
  const pieces = new Map<Square, Piece>();
  for (const p of state.pieces.values()) {
    const square = `${p.square[0]}${9 - Number(p.square.slice(1))}` as Square;
    pieces.set(square, { ...p, square, color: p.color === 'white' ? 'black' : 'white' });
  }
  return { ...state, pieces, turn: state.turn === 'white' ? 'black' : 'white' };
}

describe('the weights table', () => {
  it('has one middlegame and one endgame weight per term', () => {
    expect(EVAL_WEIGHTS.mg.length).toBe(FEATURE_COUNT);
    expect(EVAL_WEIGHTS.eg.length).toBe(FEATURE_COUNT);
  });

  it('scores a position and its mirror the same for the mirrored side', () => {
    const random = seededRandom(9);
    let state = chessEngine.getInitialState();
    for (let i = 0; i < 30 && state.status === 'active'; i++) {
      expect(tableEvaluate(mirrored(state), state.turn === 'white' ? 'black' : 'white')).toBe(tableEvaluate(state, state.turn));
      const moves = [...state.pieces.values()].filter(p => p.color === state.turn).flatMap(p => chessEngine.getLegalMoves(state, p.square).map(to => ({ from: p.square, to, playerColor: state.turn })));
      state = chessEngine.applyMove(state, moves[Math.floor(random() * moves.length)]);
    }
  });

  it('starts level and is the same from both sides with the sign flipped', () => {
    const start = chessEngine.getInitialState();
    expect(Math.abs(tableEvaluate(start, 'white'))).toBeLessThan(50);
    expect(tableEvaluate(start, 'white') + tableEvaluate(start, 'black')).toBe(0);
  });

  it('counts an extra queen as a lot, on any board size', () => {
    for (const board of [undefined, { files: 10, ranks: 8 }, { files: 12, ranks: 8 }]) {
      const s = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8'), makePiece('queen', 'white', 'd4')]);
      if (board) s.board = board;
      expect(tableEvaluate(s, 'white')).toBeGreaterThan(600);
      expect(evalFeatures(s).phase).toBeCloseTo(4 / 24);
    }
  });

  it('gives card pieces their catalog value', () => {
    const s = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8'), makePiece('archbishop', 'white', 'd4')]);
    expect(evalFeatures(s).untuned).toBe(650);
  });

  it('a blind King is left out: its square, its shelter, and rays pass through it', () => {
    const at = (k: string) => makeEmptyState([makePiece('king', 'white', 'g1'), makePiece('pawn', 'white', 'f2'), makePiece('rook', 'white', 'a1'), makePiece('queen', 'white', 'd1'), makePiece('king', 'black', k as never), makePiece('pawn', 'black', 'g7')]);
    expect(tableEvaluate(at('g8'), 'white', { blindKing: 'black' })).toBe(tableEvaluate(at('e5'), 'white', { blindKing: 'black' }));
    // On the rook's file and the queen's file: the rays run on as if the square were empty.
    expect(tableEvaluate(at('a8'), 'white', { blindKing: 'black' })).toBe(tableEvaluate(at('e5'), 'white', { blindKing: 'black' }));
    expect(tableEvaluate(at('d8'), 'white', { blindKing: 'black' })).toBe(tableEvaluate(at('e5'), 'white', { blindKing: 'black' }));
  });

  it('counts a tripled file twice as hard as a doubled one', () => {
    const pawns = (n: number) => makeEmptyState([makePiece('king', 'white', 'g1'), makePiece('king', 'black', 'g8'), ...['b2', 'b3', 'b4'].slice(0, n).map(sq => makePiece('pawn', 'white', sq as never))]);
    expect(evalFeatures(pawns(2)).counts.get(F_DOUBLED)).toBeCloseTo(1);
    expect(evalFeatures(pawns(3)).counts.get(F_DOUBLED)).toBeCloseTo(2);
  });

  it('the two sides\' scores always add up to 0', () => {
    const s = makeEmptyState([makePiece('king', 'white', 'g1'), makePiece('rook', 'white', 'd1'), makePiece('pawn', 'white', 'a2'), makePiece('pawn', 'white', 'a3'), makePiece('king', 'black', 'g8'), makePiece('pawn', 'black', 'b6')]);
    expect(tableEvaluate(s, 'white') + tableEvaluate(s, 'black')).toBe(0);
  });
});
