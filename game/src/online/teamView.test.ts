import { describe, expect, it } from 'vitest';
import { chessEngine, createTwoVsOneState, type GameState } from '@pigeon-chess/game-core';
import { buildSquareViews } from '../components/Board/boardView';
import { canOfferRevive, friendStatuses, frozenSquares, isMyTurn, turnLine } from './teamView';

function out(state: GameState, seat: 'A' | 'B'): GameState {
  return { ...state, seats: { ...state.seats!, out: [seat] } };
}

describe('2v1 view', () => {
  it('the board has 96 squares', () => {
    const state = createTwoVsOneState(1);
    const views = buildSquareViews({ state, orientation: 'white', selected: null, legalMoves: [], showLegalMoves: false, checkSquare: null, bursts: new Map(), viewer: 'white' });
    expect(views).toHaveLength(96);
  });

  it('the HP bar updates after a capture', () => {
    let state = createTwoVsOneState(1);
    expect(friendStatuses(state).map(f => f.hp)).toEqual([26, 26]);
    // A pawn of A's is taken.
    state.pieces.delete('a2');
    expect(friendStatuses(state)[0]).toMatchObject({ seat: 'A', hp: 25, kings: 2, out: false });
    state = chessEngine.applyMove(state, { from: 'b2', to: 'b4', playerColor: 'white' });
    expect(friendStatuses(state)[0].hp).toBe(25);
  });

  it('names the seat to move', () => {
    const state = createTwoVsOneState(1);
    expect(turnLine(state, 'A')).toBe('Your move.');
    expect(turnLine(state, 'B')).toBe('Friend A to move.');
    expect(turnLine(state, 'B', { A: 'pidge' })).toBe('pidge to move.');
    expect(isMyTurn(state, 'A')).toBe(true);
    expect(isMyTurn(state, 'B')).toBe(false);
    const botTurn = chessEngine.applyMove(state, { from: 'a2', to: 'a3', playerColor: 'white' });
    expect(turnLine(botTurn, 'A')).toBe('The bot is thinking…');
  });

  it('offers Revive only when the partner is out', () => {
    const state = createTwoVsOneState(1);
    expect(canOfferRevive(state, 'A')).toBe(false);
    expect(canOfferRevive(out(state, 'B'), 'A')).toBe(true);
    expect(canOfferRevive(out(state, 'A'), 'A')).toBe(false);
  });

  it('marks an out friend\'s pieces frozen on the board', () => {
    const state = out(createTwoVsOneState(1), 'B');
    expect(frozenSquares(state)).toHaveLength(12);
    const views = buildSquareViews({ state, orientation: 'white', selected: null, legalMoves: [], showLegalMoves: false, checkSquare: null, bursts: new Map(), viewer: 'white' });
    expect(views.filter(v => v.frozenPiece).map(v => v.square).sort()).toEqual(frozenSquares(state).sort());
  });
});
