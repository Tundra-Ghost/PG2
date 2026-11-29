import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import { flagOnTime, getWinner } from '../engine/result';
import type { Color, GameState } from '../engine/types';
import '../modifiers/index';
import { advanceClock, clockFlagged, clockRemaining, createClock, formatClock, parseTimeControl, startClock, stopClock } from './clock';

const start = chessEngine.getInitialState();

/** A state with `plies` moves played and `turn` to move. */
function at(plies: number, turn: Color, status: GameState['status'] = 'active'): GameState {
  return { ...start, turn, status, moveHistory: Array.from({ length: plies }, () => start.moveHistory[0]) as GameState['moveHistory'] };
}

describe('chess clock', () => {
  it('has no clock for untimed games and reads unknown input as untimed', () => {
    expect(createClock('untimed')).toBeNull();
    expect(parseTimeControl('blitz')).toBe('blitz');
    expect(parseTimeControl('hyper')).toBe('untimed');
    expect(parseTimeControl(undefined)).toBe('untimed');
  });

  it('starts after White first move, then charges the side to move and adds the increment', () => {
    let clock = createClock('blitz')!;
    clock = advanceClock(clock, at(0, 'white'), at(0, 'white'), 1000);
    expect(clock.running).toBeNull();
    clock = advanceClock(clock, at(0, 'white'), at(1, 'black'), 50_000);
    expect(clock.running).toBe('black');
    expect(clock.remaining.white).toBe(180_000);
    clock = advanceClock(clock, at(1, 'black'), at(2, 'white'), 60_000);
    expect(clock.remaining.black).toBe(180_000 - 10_000 + 2_000);
    expect(clockRemaining(clock, 'white', 65_000)).toBe(175_000);
  });

  it('keeps running for the same side when a modifier gives it another move, with no extra increment', () => {
    let clock = createClock('rapid')!;
    clock = advanceClock(clock, at(0, 'white'), at(1, 'black'), 0);
    clock = advanceClock(clock, at(1, 'black'), at(2, 'black'), 4_000);
    expect(clock.running).toBe('black');
    expect(clock.remaining.black).toBe(596_000);
    clock = advanceClock(clock, at(2, 'black'), at(3, 'white'), 6_000);
    expect(clock.remaining.black).toBe(594_000 + 5_000);
  });

  it('switches to the side that must act when a modifier skips a turn', () => {
    let clock = createClock('blitz')!;
    clock = advanceClock(clock, at(0, 'white'), at(1, 'black'), 0);
    // Black's turn was skipped: the move went straight back to White.
    clock = advanceClock(clock, at(1, 'black'), at(2, 'white'), 0);
    clock = advanceClock(clock, at(2, 'white'), at(3, 'white'), 0);
    expect(clock.running).toBe('white');
  });

  it('flags the running side and stops when the game ends', () => {
    let clock = createClock('bullet')!;
    clock = advanceClock(clock, at(0, 'white'), at(1, 'black'), 0);
    expect(clockFlagged(clock, 59_999)).toBeNull();
    expect(clockFlagged(clock, 60_000)).toBe('black');
    const ended = advanceClock(clock, at(1, 'black'), at(1, 'black', 'resigned'), 30_000);
    expect(ended.running).toBeNull();
    expect(ended.remaining.black).toBe(30_000);
    expect(stopClock(clock, 10_000).remaining.black).toBe(50_000);
  });

  it('can start White clock before the first move', () => {
    let clock = startClock(createClock('bullet')!, 'white', 0);
    expect(clockRemaining(clock, 'white', 5_000)).toBe(55_000);
    clock = advanceClock(clock, at(0, 'white'), at(1, 'black'), 5_000);
    expect(clock.remaining.white).toBe(55_000);
    expect(clock.running).toBe('black');
  });

  it('formats long and short times', () => {
    expect(formatClock(180_000)).toBe('3:00');
    expect(formatClock(65_400)).toBe('1:06');
    expect(formatClock(9_460)).toBe('9.4');
    expect(formatClock(-5)).toBe('0.0');
  });
});

describe('flagOnTime', () => {
  it('gives the win to the opponent', () => {
    const state = flagOnTime(chessEngine.beginTurn(start), 'white');
    expect(state.status).toBe('timeout');
    expect(getWinner(state)).toBe('black');
  });

  it('is a draw when the opponent has only a King', () => {
    const state = chessEngine.beginTurn(start);
    state.pieces = new Map([...state.pieces].filter(([, p]) => p.color === 'white' || p.type === 'king'));
    const flagged = flagOnTime(state, 'white');
    expect(getWinner(flagged)).toBe('draw');
    expect(flagged.drawReason).toBe('timeout-insufficient');
  });
});
