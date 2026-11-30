import { describe, expect, it } from 'vitest';
import { chessEngine } from './ChessEngine';
import { positionKey } from './gameLoop';
import { asPieceTurn, createTwoVsOneSeats, isTwoVsOne, nextSeatIndex, roundNumber, seatToMove, turnsPerCycle, withTwoVsOneSeats } from './seats';
import { makeEmptyState, makePiece, move } from '../modifiers/testHelpers';
import type { GameState, Piece, Seat, Square } from './types';

/** A 12x8 2v1 game: A owns files a to f, B owns g to l, the bot plays black. */
function twoVsOne(pieces: Piece[]): GameState {
  const state = makeEmptyState(pieces);
  state.board = { files: 12, ranks: 8 };
  return withTwoVsOneSeats(state);
}

function seated(piece: Piece, seat: Seat): Piece {
  return { ...piece, seat };
}

const basic = (): Piece[] => [
  makePiece('king', 'white', 'a1'),
  makePiece('knight', 'white', 'b1'),
  makePiece('king', 'white', 'l1'),
  makePiece('knight', 'white', 'k1'),
  makePiece('king', 'black', 'f8'),
  makePiece('knight', 'black', 'g8'),
];

describe('2v1 seats', () => {
  it('assigns seats by team and half of the board', () => {
    const state = twoVsOne(basic());
    expect(isTwoVsOne(state)).toBe(true);
    expect(state.pieces.get('b1')?.seat).toBe('A');
    expect(state.pieces.get('k1')?.seat).toBe('B');
    expect(state.pieces.get('g8')?.seat).toBe('bot');
    expect(seatToMove(state)).toBe('A');
    expect(state.turn).toBe('white');
  });

  it('normal games have no seats', () => {
    const state = chessEngine.getInitialState();
    expect(isTwoVsOne(state)).toBe(false);
    expect(seatToMove(state)).toBeNull();
    expect(turnsPerCycle(state)).toBe(2);
  });

  it('the order is A, Bot, B, Bot, A', () => {
    let state = twoVsOne(basic());
    const seen: (Seat | null)[] = [seatToMove(state)];
    const moves: [Square, Square][] = [['b1', 'c3'], ['g8', 'h6'], ['k1', 'j3'], ['h6', 'g8']];
    for (const [from, to] of moves) {
      const m = move(from, to, state.turn);
      expect(chessEngine.validateMove(state, m)).toEqual({ valid: true });
      state = chessEngine.applyMove(state, m);
      seen.push(seatToMove(state));
    }
    expect(seen).toEqual(['A', 'bot', 'B', 'bot', 'A']);
    expect(state.turn).toBe('white');
    expect(state.seats?.cycle).toBe(2);
    expect(roundNumber(state)).toBe(2);
  });

  it('a friend cannot move the partner\'s piece', () => {
    const state = twoVsOne(basic());
    expect(chessEngine.validateMove(state, move('k1', 'j3', 'white'))).toEqual({ valid: false, reason: 'not your piece' });
    expect(chessEngine.getLegalMoves(state, 'k1')).toEqual([]);
    expect(chessEngine.getLegalMoves(state, 'b1').length).toBeGreaterThan(0);
  });

  it('a piece with no seat can be moved by whichever seat of its team is moving', () => {
    const state = twoVsOne(basic());
    const loose = makePiece('rook', 'white', 'd4');
    state.pieces.set('d4', loose);
    expect(chessEngine.validateMove(state, move('d4', 'd5', 'white')).valid).toBe(true);
    const atB = { ...state, seats: { ...state.seats!, index: 2 } };
    expect(chessEngine.validateMove(atB, move('d4', 'd5', 'white')).valid).toBe(true);
  });

  it('a friend cannot capture the partner\'s piece, which blocks like their own', () => {
    const state = twoVsOne([...basic(), seated(makePiece('pawn', 'white', 'c3'), 'B'), seated(makePiece('rook', 'white', 'a3'), 'A'), seated(makePiece('pawn', 'white', 'a5'), 'B')]);
    expect(chessEngine.getLegalMoves(state, 'b1')).not.toContain('c3');
    expect(chessEngine.validateMove(state, move('b1', 'c3', 'white')).valid).toBe(false);
    const rook = chessEngine.getLegalMoves(state, 'a3');
    expect(rook).toContain('a4');
    expect(rook).not.toContain('a5');
    expect(rook).not.toContain('a6');
  });

  it('a seat with no moves is skipped and logged', () => {
    // A's king is boxed in by B's knights and A's pawn is blocked.
    const state = twoVsOne([
      makePiece('king', 'white', 'a1'),
      makePiece('pawn', 'white', 'a2'),
      seated(makePiece('knight', 'white', 'b1'), 'B'),
      seated(makePiece('knight', 'white', 'b2'), 'B'),
      makePiece('king', 'white', 'l1'),
      makePiece('pawn', 'black', 'a3'),
      makePiece('king', 'black', 'f8'),
      makePiece('knight', 'black', 'g8'),
    ]);
    // The bot's turn just before A's.
    state.seats = { ...createTwoVsOneSeats(), index: 3 };
    state.turn = 'black';
    const next = chessEngine.applyMove(state, move('g8', 'h6', 'black'));
    expect(next.status).toBe('active');
    expect(seatToMove(next)).toBe('bot');
    expect(next.seats?.index).toBe(1);
    expect(next.turn).toBe('black');
    expect(next.eventHistory[next.eventHistory.length - 1]?.message).toBe('Friend A has no piece free to move. Turn skipped.');
  });

  it('every seat skipped in one cycle is a draw', () => {
    // Eggs never move, so nobody has a move.
    const eggs = (color: 'white' | 'black', squares: Square[]) => squares.map(sq => makePiece('egg', color, sq));
    const state = twoVsOne([
      makePiece('king', 'white', 'a1'), ...eggs('white', ['a2', 'b1', 'b2']),
      makePiece('king', 'white', 'l1'), ...eggs('white', ['k1', 'k2', 'l2']),
      makePiece('king', 'black', 'f8'), ...eggs('black', ['e8', 'g8', 'e7', 'f7', 'g7']),
    ]);
    const next = chessEngine.passTurn(state);
    expect(next.status).toBe('draw');
    expect(next.drawReason).toBe('stalemate');
    expect(next.eventHistory.filter(e => e.title === 'No move')).toHaveLength(3);
  });

  it('one seat with no moves is not a draw', () => {
    const state = twoVsOne([
      makePiece('king', 'white', 'a1'),
      seated(makePiece('egg', 'white', 'a2'), 'A'),
      seated(makePiece('egg', 'white', 'b1'), 'A'),
      seated(makePiece('egg', 'white', 'b2'), 'A'),
      makePiece('king', 'white', 'l1'),
      makePiece('king', 'black', 'f8'),
    ]);
    state.seats = { ...createTwoVsOneSeats(), index: 3 };
    state.turn = 'black';
    const next = chessEngine.applyMove(state, move('f8', 'f7', 'black'));
    expect(next.status).toBe('active');
    expect(seatToMove(next)).toBe('bot');
  });

  it('repetition counts the seat to move', () => {
    const start = twoVsOne(basic());
    const atB = { ...start, seats: { ...start.seats!, index: 2 } };
    expect(positionKey(start)).not.toBe(positionKey(atB));
    // The bot's two turns in a cycle are different positions too.
    const bot1 = { ...start, turn: 'black' as const, seats: { ...start.seats!, index: 1 } };
    const bot3 = { ...start, turn: 'black' as const, seats: { ...start.seats!, index: 3 } };
    expect(positionKey(bot1)).not.toBe(positionKey(bot3));

    // Knights shuffle out and back: the start position with A to move comes back every 2 cycles.
    // withTwoVsOneSeats counts the 2v1 start once.
    let state = start;
    const cycle: [Square, Square][] = [
      ['b1', 'c3'], ['g8', 'h6'], ['k1', 'j3'], ['h6', 'g8'],
      ['c3', 'b1'], ['g8', 'h6'], ['j3', 'k1'], ['h6', 'g8'],
    ];
    let played = 0;
    while (state.status === 'active' && played < 40) {
      const [from, to] = cycle[played % cycle.length];
      state = chessEngine.applyMove(state, move(from, to, state.turn));
      played++;
    }
    expect(state.status).toBe('draw');
    expect(state.drawReason).toBe('threefold');
    // The start (counted once already) comes back every 8 moves, so its third time is after 16.
    expect(Object.values(start.positionHistory)).toEqual([1]);
    expect(played).toBe(16);
    expect(seatToMove(state)).toBe('A');
    expect(state.seats?.index).toBe(0);
  });

  it('asks about a piece on its own seat\'s turn', () => {
    const state = twoVsOne(basic());
    const botKing = state.pieces.get('f8')!;
    const bKnight = state.pieces.get('k1')!;
    expect(seatToMove(asPieceTurn(state, botKing))).toBe('bot');
    expect(chessEngine.getLegalMoves(asPieceTurn(state, bKnight), 'k1').length).toBeGreaterThan(0);
    expect(asPieceTurn(state, state.pieces.get('b1')!)).toBe(state);
  });

  it('the no-progress rule is 200 moves in 2v1', () => {
    const state = twoVsOne(basic());
    state.flags.halfMoveClock = 150;
    const after = chessEngine.applyMove(state, move('b1', 'c3', 'white'));
    expect(after.status).toBe('active');
    state.flags.halfMoveClock = 199;
    const limit = chessEngine.applyMove(state, move('b1', 'c3', 'white'));
    expect(limit.status).toBe('draw');
    expect(limit.drawReason).toBe('50-move');
  });

  it('bare kings are not a draw in 2v1', () => {
    // Each friend keeps a pawn (1 HP), so nobody is out; the bot has a lone king.
    const state = twoVsOne([
      makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'c2'),
      makePiece('king', 'white', 'l1'), makePiece('pawn', 'white', 'j2'),
      makePiece('king', 'black', 'f8'),
    ]);
    const next = chessEngine.applyMove(state, move('a1', 'a2', 'white'));
    expect(next.status).toBe('active');
  });

  it('an out seat skips itself and the bot turn after it', () => {
    const seats = { ...createTwoVsOneSeats(), out: ['B' as Seat] };
    expect(turnsPerCycle({ ...twoVsOne(basic()), seats })).toBe(2);
    // From A: Bot, then (B out, its bot turn too) back to A in the next cycle.
    expect(nextSeatIndex(seats, 0)).toEqual({ index: 1, wraps: 0 });
    expect(nextSeatIndex(seats, 1)).toEqual({ index: 0, wraps: 1 });
    const aOut = { ...seats, out: ['A' as Seat] };
    expect(nextSeatIndex(aOut, 3)).toEqual({ index: 2, wraps: 1 });
    expect(nextSeatIndex(aOut, 2)).toEqual({ index: 3, wraps: 0 });
  });

  it('with B out the game goes A, Bot, A, Bot', () => {
    let state = twoVsOne(basic());
    state.seats = { ...state.seats!, out: ['B'] };
    const seen: (Seat | null)[] = [];
    const moves: [Square, Square][] = [['b1', 'c3'], ['g8', 'h6'], ['c3', 'b1'], ['h6', 'g8']];
    for (const [from, to] of moves) {
      state = chessEngine.applyMove(state, move(from, to, state.turn));
      seen.push(seatToMove(state));
    }
    expect(seen).toEqual(['bot', 'A', 'bot', 'A']);
    expect(state.seats?.cycle).toBe(3);
  });

  it('a spent tempo token keeps the same seat', () => {
    const state = twoVsOne(basic());
    state.tempoTokens = { white: 1, black: 0 };
    const next = chessEngine.applyMove(state, move('b1', 'c3', 'white', { extraTurn: true }));
    expect(seatToMove(next)).toBe('A');
    expect(next.seats?.index).toBe(0);
  });
});
