import { describe, expect, it } from 'vitest';
import { chessEngine } from './ChessEngine';
import { fullMovesPlayed } from './fullMoves';

const at = (fullMoveNumber: number, turn: 'white' | 'black') => ({ turn, flags: { fullMoveNumber } });

describe('fullMovesPlayed', () => {
  it('counts a full move once Black has replied', () => {
    expect(fullMovesPlayed(at(1, 'white'))).toBe(0);
    expect(fullMovesPlayed(at(1, 'black'))).toBe(1);
    expect(fullMovesPlayed(at(2, 'white'))).toBe(1);
    expect(fullMovesPlayed(at(5, 'black'))).toBe(5);
  });

  it('follows a real game: 0, then 1 after e4, still 1 after e5, 2 after Nf3', () => {
    let state = chessEngine.getInitialState();
    expect(fullMovesPlayed(state)).toBe(0);
    state = chessEngine.applyMove(state, { from: 'e2', to: 'e4', playerColor: 'white' });
    expect(fullMovesPlayed(state)).toBe(1);
    state = chessEngine.applyMove(state, { from: 'e7', to: 'e5', playerColor: 'black' });
    expect(fullMovesPlayed(state)).toBe(1);
    state = chessEngine.applyMove(state, { from: 'g1', to: 'f3', playerColor: 'white' });
    expect(fullMovesPlayed(state)).toBe(2);
  });

  it('does not count an extra turn: three plies by White, White, Black are one full move', () => {
    let state = chessEngine.getInitialState();
    state = { ...state, tempoTokens: { white: 1, black: 0 } };
    state = chessEngine.applyMove(state, { from: 'e2', to: 'e4', playerColor: 'white', extraTurn: true });
    expect(state.turn).toBe('white');
    // White has started move 1 and is moving again.
    expect(fullMovesPlayed(state)).toBe(1);
    state = chessEngine.applyMove(state, { from: 'd2', to: 'd4', playerColor: 'white' });
    expect(fullMovesPlayed(state)).toBe(1);
    state = chessEngine.applyMove(state, { from: 'e7', to: 'e5', playerColor: 'black' });
    expect(state.moveHistory).toHaveLength(3);
    // Halving the plies would say 2.
    expect(fullMovesPlayed(state)).toBe(1);
  });
});
