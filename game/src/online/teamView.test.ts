import { describe, expect, it } from 'vitest';
import { chessEngine, createTwoVsOneState, type GameState } from '@pigeon-chess/game-core';
import { buildSquareViews } from '../components/Board/boardView';
import { canOfferRevive, friendStatuses, frozenSquares, isMyTurn, teamResult, turnLine } from './teamView';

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

  it('gives the result card the same shape as a 1v1 result', () => {
    const state = createTwoVsOneState(1);
    expect(teamResult(state, 'A')).toBeNull();
    expect(teamResult({ ...state, status: 'checkmate', turn: 'black' }, 'A')).toEqual({ emoji: '♔', headline: 'You win', sub: 'The bot is mated.' });
    expect(teamResult({ ...state, status: 'checkmate', turn: 'white' }, 'A')).toEqual({ emoji: '♚', headline: 'The bot wins', sub: 'Both friends are out.' });
    expect(teamResult({ ...state, status: 'draw' }, 'A')).toEqual({ emoji: '🕊️', headline: 'Draw', sub: 'Nobody wins this one.' });
    // The streak payoff: the bot resigns, and the line names who called it in.
    const payoff = teamResult({ ...state, status: 'resigned', resignedBy: 'black', streak: { ...state.streak!, calledBy: 'B' } } as GameState, 'A', { B: 'pidge' });
    expect(payoff?.headline).toBe('You win');
    expect(payoff?.sub).toMatch(/^pidge called in the .+\.$/);
    expect(teamResult({ ...state, status: 'resigned', resignedBy: 'white' }, 'A')).toEqual({ emoji: '♚', headline: 'The bot wins', sub: 'The team resigned.' });
  });

  it('offers Revive only when the partner is out', () => {
    const state = createTwoVsOneState(1);
    expect(canOfferRevive(state, 'A')).toBe(false);
    expect(canOfferRevive(out(state, 'B'), 'A')).toBe(true);
    expect(canOfferRevive(out(state, 'A'), 'A')).toBe(false);
    // An out partner with no king left cannot come back.
    const kingless = out(state, 'B');
    kingless.pieces = new Map([...kingless.pieces].filter(([, piece]) => !(piece.seat === 'B' && piece.type === 'king')));
    expect(canOfferRevive(kingless, 'A')).toBe(false);
  });

  it('offers Revive for a promotion only when that revive is legal', () => {
    // A's pawn on b7 can promote on b8 or take on a8/c8; B is out with one king on h1.
    let state = out(createTwoVsOneState(1), 'B');
    state.pieces = new Map([...state.pieces].filter(([sq]) => !['b8', 'b7'].includes(sq)));
    state.pieces.set('b7', { id: 'p', type: 'pawn', color: 'white', square: 'b7', seat: 'A', cooldowns: {} });
    expect(canOfferRevive(state, 'A', 'b7', 'b8')).toBe(true);
    // Remove one of B's kings and open its file to a bot rook: reviving would leave B's last king in check.
    state.pieces.delete('j1');
    state.pieces.delete('h2');
    state.pieces.delete('h7');
    state.pieces.set('h7', { id: 'r', type: 'rook', color: 'black', square: 'h7', seat: 'bot', cooldowns: {} });
    expect(canOfferRevive(state, 'A', 'b7', 'b8')).toBe(false);
  });

  it('marks an out friend\'s pieces frozen on the board', () => {
    const state = out(createTwoVsOneState(1), 'B');
    expect(frozenSquares(state)).toHaveLength(12);
    const views = buildSquareViews({ state, orientation: 'white', selected: null, legalMoves: [], showLegalMoves: false, checkSquare: null, bursts: new Map(), viewer: 'white' });
    expect(views.filter(v => v.frozenPiece).map(v => v.square).sort()).toEqual(frozenSquares(state).sort());
  });
});
