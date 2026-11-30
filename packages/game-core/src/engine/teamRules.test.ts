import { describe, expect, it } from 'vitest';
import { chessEngine } from './ChessEngine';
import { seatToMove, withTwoVsOneSeats } from './seats';
import { isFrozen, seatHP, seatKings } from './team';
import { getWinner, resignSeat } from './result';
import { makeEmptyState, makePiece, move } from '../modifiers/testHelpers';
import type { GameState, Piece, Seat } from './types';

/** A 12x8 2v1 game: A owns files a to f, B owns g to l, the bot plays black. */
function twoVsOne(pieces: Piece[]): GameState {
  const state = makeEmptyState(pieces);
  state.board = { files: 12, ranks: 8 };
  return withTwoVsOneSeats(state);
}

const seated = (piece: Piece, seat: Seat): Piece => ({ ...piece, seat });

/** The same game with a given order slot to move: 0 A, 1 bot, 2 B, 3 bot. */
function atSlot(state: GameState, index: number): GameState {
  const seat = state.seats!.order[index];
  return { ...state, seats: { ...state.seats!, index }, turn: seat === 'bot' ? 'black' : 'white' };
}

function play(state: GameState, from: string, to: string, extras = {}): GameState {
  const m = move(from as never, to as never, state.turn, extras);
  const check = chessEngine.validateMove(state, m);
  expect(check, `${from}-${to}`).toEqual({ valid: true });
  return chessEngine.applyMove(state, m);
}

describe('2v1 HP', () => {
  it('starts as the sum of non-king pieces and drops by 3 when a knight is taken', () => {
    let state = twoVsOne([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'),
      makePiece('knight', 'white', 'b3'), makePiece('pawn', 'white', 'a2'),
      makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('queen', 'white', 'k2'),
      makePiece('king', 'black', 'l8'), makePiece('rook', 'black', 'b8'),
    ]);
    expect(seatHP(state, 'A')).toBe(4);
    expect(seatHP(state, 'B')).toBe(9);
    state = play(atSlot(state, 1), 'b8', 'b3');
    expect(seatHP(state, 'A')).toBe(1);
  });
});

describe('2v1 two kings', () => {
  const pieces = () => [
    makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'e1'), makePiece('pawn', 'white', 'a3'),
    makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('pawn', 'white', 'k3'),
    seated(makePiece('rook', 'white', 'd4'), 'B'),
    makePiece('king', 'black', 'l8'), makePiece('rook', 'black', 'b8'),
  ];

  it('a king may step into an attacked square, and the bot can take it', () => {
    let state = twoVsOne(pieces());
    expect(chessEngine.isInCheck(state, 'white')).toBe(false);
    state = play(state, 'a1', 'b1');
    expect(seatToMove(state)).toBe('bot');
    state = play(state, 'b8', 'b1');
    expect(seatKings(state, 'A')).toHaveLength(1);
    // Now e1 is A's last king, and the rook on b1 checks it.
    expect(chessEngine.isInCheck(state, 'white')).toBe(true);
  });

  it('after one king is lost, check applies to the other and the partner must stop it', () => {
    let state = twoVsOne(pieces());
    state = play(state, 'a1', 'b1');
    state = play(state, 'b8', 'b1');
    expect(seatToMove(state)).toBe('B');
    // B may not ignore the check on A's last king.
    expect(chessEngine.validateMove(state, move('k3', 'k4', 'white'))).toEqual({ valid: false, reason: 'leaves king in check' });
    state = play(state, 'd4', 'd1');
    expect(seatToMove(state)).toBe('bot');
  });

  it('a friend\'s move that exposes the partner\'s last king is illegal', () => {
    const state = twoVsOne([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'),
      seated(makePiece('rook', 'white', 'j4'), 'A'),
      makePiece('king', 'white', 'j1'), makePiece('pawn', 'white', 'l2'),
      makePiece('king', 'black', 'a8'), makePiece('rook', 'black', 'j8'),
    ]);
    expect(chessEngine.validateMove(state, move('j4', 'k4', 'white'))).toEqual({ valid: false, reason: 'leaves king in check' });
    expect(chessEngine.validateMove(state, move('j4', 'j6', 'white')).valid).toBe(true);
  });
});

describe('2v1 team check', () => {
  it('B cannot block, so A gets the move and escapes', () => {
    // The bot checks from b7 to a7 in slot 1. B (slot 2) has no way to stop it.
    let state = atSlot(twoVsOne([
      makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'c2'),
      makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('pawn', 'white', 'l3'),
      makePiece('king', 'black', 'l8'), makePiece('rook', 'black', 'b7'),
    ]), 1);
    state = play(state, 'b7', 'a7');
    expect(state.seats?.index).toBe(2);
    expect(seatToMove(state)).toBe('A');
    expect(state.eventHistory[state.eventHistory.length - 1]?.message).toBe('Friend B cannot stop the check on Friend A\'s king. Friend A moves.');
    state = play(state, 'a1', 'b1');
    // The order goes on as if A took that turn: the bot is next, then A.
    expect(seatToMove(state)).toBe('bot');
    expect(state.seats?.index).toBe(3);
    expect(state.seats?.actingFor).toBeUndefined();
  });

  it('if A cannot escape either, A is mated and out, and B keeps the turn', () => {
    let state = atSlot(twoVsOne([
      makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'c2'),
      makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('pawn', 'white', 'l3'),
      makePiece('king', 'black', 'l8'), makePiece('rook', 'black', 'b8'), makePiece('rook', 'black', 'c7'),
    ]), 1);
    state = play(state, 'c7', 'a7');
    expect(state.status).toBe('active');
    expect(state.seats?.out).toEqual(['A']);
    expect(seatToMove(state)).toBe('B');
    expect(state.eventHistory.map(e => e.message)).toContain('Friend A is checkmated and is out. Their pieces freeze.');
  });

  it('one bot move checks both last kings: the mover is mated, the partner still answers their own check', () => {
    let state = atSlot(twoVsOne([
      makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'a2'), makePiece('pawn', 'white', 'b2'),
      makePiece('king', 'white', 'l1'), makePiece('pawn', 'white', 'j3'),
      makePiece('king', 'black', 'h8'), makePiece('rook', 'black', 'f8'), makePiece('bishop', 'black', 'd3'),
    ]), 3);
    state = play(state, 'f8', 'f1');
    expect(state.seats?.out).toEqual(['A']);
    expect(seatToMove(state)).toBe('B');
    state = play(state, 'l1', 'l2');
    expect(state.status).toBe('active');
    expect(seatToMove(state)).toBe('bot');
  });

  it('a revive with a pawn that has no seat still revives the partner', () => {
    const base = twoVsOne([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'),
      makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('pawn', 'white', 'l3'),
      makePiece('king', 'black', 'a8'),
    ]);
    base.pieces.set('k7', makePiece('pawn', 'white', 'k7'));
    const state = play(atSlot({ ...base, seats: { ...base.seats!, out: ['A'] } }, 2), 'k7', 'k8', { promotion: 'rook', revive: true });
    expect(state.seats?.out).toEqual([]);
    expect(state.pieces.get('k8')?.seat).toBe('A');
  });

  it('the checked friend answers first when it is their own turn', () => {
    // The bot checks in slot 3, just before A.
    let state = atSlot(twoVsOne([
      makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'c2'),
      makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('pawn', 'white', 'l3'),
      makePiece('king', 'black', 'l8'), makePiece('rook', 'black', 'b7'),
    ]), 3);
    state = play(state, 'b7', 'a7');
    expect(seatToMove(state)).toBe('A');
    expect(state.seats?.actingFor).toBeUndefined();
    expect(chessEngine.validateMove(state, move('c2', 'c3', 'white')).valid).toBe(false);
  });
});

describe('2v1 elimination and frozen pieces', () => {
  const pieces = () => [
    makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'), makePiece('pawn', 'white', 'b4'),
    makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('pawn', 'white', 'k3'),
    makePiece('king', 'black', 'l8'), makePiece('rook', 'black', 'b8'), makePiece('knight', 'black', 'f8'),
  ];

  it('HP 0 puts a friend out and freezes their kings', () => {
    let state = atSlot(twoVsOne(pieces()), 1);
    state = play(state, 'b8', 'b4');
    expect(state.seats?.out).toEqual(['A']);
    expect(seatToMove(state)).toBe('B');
    for (const king of seatKings(state, 'A')) expect(isFrozen(state, king)).toBe(true);
    // B, then the bot, then (A out, its bot turn too) B again.
    state = play(state, 'k3', 'k4');
    expect(seatToMove(state)).toBe('bot');
    state = play(state, 'f8', 'g6');
    expect(seatToMove(state)).toBe('B');
  });

  it('frozen pieces cannot move, give no check, and only the bot can take them', () => {
    // A is out. A's frozen knight on e6 would attack the bot king on f8... it attacks nothing.
    const base = twoVsOne([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'),
      seated(makePiece('knight', 'white', 'e6'), 'A'),
      makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('pawn', 'white', 'k3'),
      seated(makePiece('rook', 'white', 'd1'), 'B'),
      makePiece('king', 'black', 'g7'), makePiece('bishop', 'black', 'e3'),
    ]);
    let state = atSlot({ ...base, seats: { ...base.seats!, out: ['A'] } }, 2);
    expect(chessEngine.isInCheck(atSlot(base, 1), 'black')).toBe(true);
    // The frozen knight on e6 would attack f8; it gives no check to anyone and the bot's pieces ignore it.
    expect(chessEngine.getLegalMoves(state, 'e6')).toEqual([]);
    expect(chessEngine.validateMove({ ...state, seats: { ...state.seats!, actingFor: 'A' } }, move('e6', 'f8', 'white')).valid).toBe(false);
    expect(chessEngine.isInCheck(atSlot(state, 1), 'black')).toBe(false);
    // B's rook cannot take A's frozen king on c1.
    expect(chessEngine.getLegalMoves(state, 'd1')).not.toContain('c1');
    state = play(state, 'k3', 'k4');
    // The bot can take a frozen piece, king included.
    expect(chessEngine.validateMove(state, move('e3', 'c1', 'black')).valid).toBe(true);
    state = play(state, 'e3', 'c1');
    expect(seatKings(state, 'A')).toHaveLength(1);
  });

  it('a frozen piece gives no check to the bot king', () => {
    const state = atSlot(twoVsOne([
      ...pieces(),
      seated(makePiece('queen', 'white', 'l6'), 'A'),
    ]), 1);
    expect(chessEngine.isInCheck(state, 'black')).toBe(true);
    const frozen = { ...state, seats: { ...state.seats!, out: ['A' as Seat] } };
    expect(chessEngine.isInCheck(frozen, 'black')).toBe(false);
  });

  it('a friend left with no king is out', () => {
    // A's kings are gone (a card could do this); A still has a pawn.
    const state = atSlot(twoVsOne([
      makePiece('pawn', 'white', 'a2'),
      makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('pawn', 'white', 'k3'),
      makePiece('king', 'black', 'l8'), makePiece('knight', 'black', 'f8'),
    ]), 2);
    const next = play(state, 'k3', 'k4');
    expect(next.seats?.out).toEqual(['A']);
    expect(next.eventHistory.map(e => e.message)).toContain('Friend A has no king left and is out. Their pieces freeze.');
  });
});

describe('2v1 revive', () => {
  /** A is out (HP 0, kings frozen on a1 and c1). B has a pawn on k7 ready to promote. */
  const outA = (pieces: Piece[] = [makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1')]) => {
    const state = twoVsOne([
      ...pieces,
      seated(makePiece('knight', 'white', 'd3'), 'A'),
      makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'),
      makePiece('pawn', 'white', 'k7'), makePiece('pawn', 'white', 'l3'),
      makePiece('king', 'black', 'a8'), makePiece('rook', 'black', 'e8'),
    ]);
    return atSlot({ ...state, seats: { ...state.seats!, out: ['A'] } }, 2);
  };

  it('promotion with the partner out can revive them; frozen pieces return and the new piece is theirs', () => {
    let state = outA();
    expect(isFrozen(state, state.pieces.get('d3')!)).toBe(true);
    state = play(state, 'k7', 'k8', { promotion: 'queen', revive: true });
    expect(state.seats?.out).toEqual([]);
    expect(state.pieces.get('k8')).toMatchObject({ type: 'queen', seat: 'A' });
    expect(isFrozen(state, state.pieces.get('d3')!)).toBe(false);
    expect(seatHP(state, 'A')).toBe(12);
    expect(state.eventHistory[state.eventHistory.length - 1]?.message).toBe('Friend B promotes and revives Friend A.');
    // A's turn is back in the order: bot, then A.
    expect(seatToMove(state)).toBe('bot');
    state = play(state, 'a8', 'a7');
    expect(seatToMove(state)).toBe('A');
  });

  it('a normal promotion stays a normal promotion', () => {
    const state = play(outA(), 'k7', 'k8', { promotion: 'rook' });
    expect(state.seats?.out).toEqual(['A']);
    expect(state.pieces.get('k8')).toMatchObject({ type: 'rook', seat: 'B' });
  });

  it('no revive when the out friend has no king left', () => {
    const state = outA([]);
    expect(chessEngine.validateMove(state, move('k7', 'k8', 'white', { promotion: 'queen', revive: true }))).toEqual({
      valid: false,
      reason: 'Your partner has no king left.',
    });
  });

  it('no revive while the partner is still in', () => {
    const state = { ...outA(), seats: { ...outA().seats!, out: [] } };
    expect(chessEngine.validateMove(state, move('k7', 'k8', 'white', { promotion: 'queen', revive: true })).valid).toBe(false);
  });

  it('a revive that leaves the revived friend\'s last king in check is illegal', () => {
    // A's only king on e1 is on the bot rook's file.
    const state = outA([makePiece('king', 'white', 'e1')]);
    expect(chessEngine.validateMove(state, move('k7', 'k8', 'white', { promotion: 'queen', revive: true }))).toEqual({
      valid: false,
      reason: 'leaves king in check',
    });
  });
});

describe('2v1 results', () => {
  it('both friends out is a loss', () => {
    const state = atSlot(twoVsOne([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'), makePiece('pawn', 'white', 'b4'),
      makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'),
      makePiece('king', 'black', 'l8'), makePiece('rook', 'black', 'b8'),
    ]), 1);
    const withBOut = { ...state, seats: { ...state.seats!, out: ['B' as Seat] } };
    const next = play(withBOut, 'b8', 'b4');
    expect(next.status).toBe('checkmate');
    expect(getWinner(next)).toBe('black');
  });

  it('the bot mated is a win', () => {
    let state = twoVsOne([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'), makePiece('rook', 'white', 'a7'), makePiece('rook', 'white', 'b6'),
      makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('pawn', 'white', 'k3'),
      makePiece('king', 'black', 'l8'),
    ]);
    state = play(state, 'b6', 'b8');
    expect(state.status).toBe('checkmate');
    expect(getWinner(state)).toBe('white');
  });

  it('a friend who resigns goes out; the last friend resigning loses', () => {
    let state = twoVsOne([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'), makePiece('pawn', 'white', 'b2'),
      makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('pawn', 'white', 'k3'),
      makePiece('king', 'black', 'l8'), makePiece('knight', 'black', 'f8'),
    ]);
    state = resignSeat(state, 'A');
    expect(state.status).toBe('active');
    expect(state.seats?.out).toEqual(['A']);
    // It was A's turn: A and the bot turn after are skipped, so B moves.
    expect(seatToMove(state)).toBe('B');
    state = resignSeat(state, 'B');
    expect(state.status).toBe('resigned');
    expect(getWinner(state)).toBe('black');
  });
});
