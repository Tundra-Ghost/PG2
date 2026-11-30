import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import { withTwoVsOneSeats } from '../engine/seats';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import type { GameState, Piece } from '../engine/types';
import { createTwoVsOneState } from './twoVsOneSetup';
import { TWO_VS_ONE_BOT_TIME_MS, getTwoVsOneBotMove } from './twoVsOneBot';

function botToMove(pieces: Piece[], slot = 1): GameState {
  const state = makeEmptyState(pieces);
  state.board = { files: 12, ranks: 8 };
  const seated = withTwoVsOneSeats(state);
  return { ...seated, seats: { ...seated.seats!, index: slot }, turn: 'black' };
}

describe('2v1 bot', () => {
  it('finds a mate in one on a friend\'s last king', () => {
    // A's only king on a1 is boxed in by its pawns; Rf8-f1 mates it (the bishop guards f1).
    const state = botToMove([
      makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'a2'), makePiece('pawn', 'white', 'b2'),
      makePiece('king', 'white', 'k1'), makePiece('king', 'white', 'l3'), makePiece('pawn', 'white', 'j3'),
      makePiece('king', 'black', 'h8'), makePiece('rook', 'black', 'f8'), makePiece('bishop', 'black', 'd3'),
    ], 3);
    const move = getTwoVsOneBotMove(state, { random: () => 0 });
    expect(move).toMatchObject({ from: 'f8', to: 'f1' });
    expect(chessEngine.applyMove(state, move!).seats?.out).toEqual(['A']);
  });

  it('takes a free king from a friend with two kings', () => {
    const state = botToMove([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'd4'), makePiece('pawn', 'white', 'a2'),
      makePiece('king', 'white', 'k1'), makePiece('king', 'white', 'l1'), makePiece('pawn', 'white', 'k2'),
      makePiece('king', 'black', 'h8'), makePiece('knight', 'black', 'b5'),
    ]);
    expect(getTwoVsOneBotMove(state, { random: () => 0 })).toMatchObject({ from: 'b5', to: 'd4' });
  });

  it('never leaves its own king in check', () => {
    // A friend's rook pins the bot's knight to its king.
    const state = botToMove([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'b1'), makePiece('rook', 'white', 'e1'),
      makePiece('king', 'white', 'k1'), makePiece('king', 'white', 'l1'), makePiece('pawn', 'white', 'k2'),
      makePiece('king', 'black', 'e8'), makePiece('knight', 'black', 'e5'), makePiece('pawn', 'black', 'a7'),
    ]);
    for (let seed = 0; seed < 5; seed++) {
      const move = getTwoVsOneBotMove(state, { random: () => seed / 5 })!;
      expect(chessEngine.validateMove(state, move).valid).toBe(true);
      expect(move.from).not.toBe('e5');
    }
  });

  it('replies inside the time budget on the 12x8 start', () => {
    const start = createTwoVsOneState(5);
    const afterA = chessEngine.applyMove(start, { from: 'e2', to: 'e4', playerColor: 'white' });
    const began = Date.now();
    const move = getTwoVsOneBotMove(afterA);
    // One ply always finishes, even past the budget (documented); deeper plies stop at it.
    expect(Date.now() - began).toBeLessThan(TWO_VS_ONE_BOT_TIME_MS * 3);
    expect(move && chessEngine.validateMove(afterA, move).valid).toBe(true);
  });

  it('the same seed gives the same moves', () => {
    const play = () => {
      let state = createTwoVsOneState(42);
      const moves: string[] = [];
      state = chessEngine.applyMove(state, { from: 'c2', to: 'c3', playerColor: 'white' });
      const move = getTwoVsOneBotMove(state, { depth: 1 })!;
      moves.push(`${move.from}${move.to}`);
      return moves;
    };
    expect(play()).toEqual(play());
  });

  it('does not move on a friend\'s turn', () => {
    expect(getTwoVsOneBotMove(createTwoVsOneState(1))).toBeNull();
  });
});
