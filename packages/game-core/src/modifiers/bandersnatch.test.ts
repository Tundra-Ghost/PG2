import { describe, expect, it } from 'vitest';
import './index';
import { chessEngine } from '../engine/ChessEngine';
import { MODIFIER_IDS } from './ids';
import { mirrorSquare } from './definitions/bandersnatch';
import { makeEmptyState, makePiece, move } from './testHelpers';
import { touchPiece } from './definitions/commitment-issues';
import { getSpoilerMarks } from './definitions/spoiler-alert';
import { applyReplayAction } from '../replay/replay';

const card = { id: MODIFIER_IDS.bandersnatch, name: 'Bandersnatch Protocol', activeFor: 'both' as const, sourceColor: null };

function opening() {
  const state = chessEngine.getInitialState();
  state.activeModifiers = [card];
  return state;
}

describe('Bandersnatch Protocol', () => {
  it('mirrors squares across the d/e axis', () => {
    expect(mirrorSquare('c1')).toBe('f1');
    expect(mirrorSquare('h5')).toBe('a5');
  });

  it('makes the mirror twin copy the move', () => {
    let state = chessEngine.applyMove(opening(), move('b1', 'c3', 'white'));
    expect(state.pieces.get('c3')?.type).toBe('knight');
    expect(state.pieces.get('f3')?.type).toBe('knight');
    expect(state.pieces.has('g1')).toBe(false);
    expect(state.eventHistory[state.eventHistory.length - 1]?.message).toBe('Every choice echoes. The white knight on g1 moves to f3.');
    state = chessEngine.applyMove(state, move('d7', 'd5', 'black'));
    expect(state.pieces.get('e5')?.type).toBe('pawn');
  });

  it('ticks the 50-move clock once for a move and its echo', () => {
    const state = chessEngine.applyMove(opening(), move('b1', 'c3', 'white'));
    expect(state.pieces.get('f3')?.type).toBe('knight');
    expect(state.flags.halfMoveClock).toBe(1);
  });

  it('resets the clock when only the echo takes a piece', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('rook', 'white', 'a1'),
      makePiece('rook', 'white', 'h1'),
      makePiece('knight', 'black', 'h4'),
      makePiece('king', 'black', 'e8'),
    ]);
    state.activeModifiers = [card];
    state.flags.halfMoveClock = 10;
    const after = chessEngine.applyMove(state, move('a1', 'a4', 'white'));
    expect(after.pieces.get('h4')?.type).toBe('rook');
    expect(after.flags.halfMoveClock).toBe(0);
  });

  it('keeps the clock at 0 when the move pushes a pawn and the echo does too', () => {
    const before = opening();
    before.flags.halfMoveClock = 7;
    const state = chessEngine.applyMove(before, move('c2', 'c4', 'white'));
    expect(state.pieces.get('f4')?.type).toBe('pawn');
    expect(state.flags.halfMoveClock).toBe(0);
  });

  it('keeps the clock at 0 when the move takes a piece and the echo is quiet', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('rook', 'white', 'a1'),
      makePiece('rook', 'white', 'h1'),
      makePiece('knight', 'black', 'a4'),
      makePiece('king', 'black', 'e8'),
    ]);
    state.activeModifiers = [card];
    state.flags.halfMoveClock = 10;
    const after = chessEngine.applyMove(state, move('a1', 'a4', 'white'));
    expect(after.pieces.get('h4')?.type).toBe('rook');
    expect(after.flags.halfMoveClock).toBe(0);
  });

  it('keeps the double tick for games played under rules version 1', () => {
    const old = opening();
    old.rules = { [MODIFIER_IDS.bandersnatch]: 1 };
    const state = chessEngine.applyMove(old, move('b1', 'c3', 'white'));
    expect(state.flags.halfMoveClock).toBe(2);
  });

  it('skips the echo when the twin cannot make the move', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('rook', 'white', 'a1'),
      makePiece('rook', 'white', 'h1'),
      makePiece('pawn', 'white', 'h3'),
      makePiece('king', 'black', 'e8'),
    ]);
    state.activeModifiers = [card];
    const next = chessEngine.applyMove(state, move('a1', 'a5', 'white'));
    expect(next.pieces.get('h1')?.type).toBe('rook');
    expect(next.pieces.has('h5')).toBe(false);
  });

  it('never moves a King', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('queen', 'white', 'd1'),
      makePiece('king', 'black', 'h8'),
    ]);
    state.activeModifiers = [card];
    const next = chessEngine.applyMove(state, move('d1', 'd2', 'white'));
    expect(next.pieces.get('e1')?.type).toBe('king');
  });
});

describe('Bandersnatch Protocol rules version 3: the echo obeys every other card', () => {
  function stuckTwin(rules?: Record<string, number>) {
    const swamp = MODIFIER_IDS.thisIsMySwamp;
    const state = makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('king', 'black', 'e8'),
      makePiece('rook', 'white', 'c2'),
      // The twin is stuck in the Swamp's mud, so the Swamp refuses any move it makes.
      { ...makePiece('rook', 'white', 'f2'), cooldowns: { [swamp]: 2 } },
    ]);
    state.activeModifiers = [card, { id: swamp, name: 'This Is My Swamp', activeFor: 'both', sourceColor: null }];
    if (rules) state.rules = rules;
    return state;
  }

  it('no echo when another card forbids it, and the feed says so', () => {
    const state = chessEngine.applyMove(stuckTwin(), move('c2', 'c4', 'white'));
    expect(state.pieces.get('f2')?.type).toBe('rook');
    expect(state.pieces.has('f4')).toBe(false);
    expect(state.eventHistory.some(e => e.message === 'The white rook on f2 cannot echo that move.')).toBe(true);
  });

  it('rules version 2 (older replays) still echoes', () => {
    const state = chessEngine.applyMove(stuckTwin({ [MODIFIER_IDS.bandersnatch]: 2 }), move('c2', 'c4', 'white'));
    expect(state.pieces.get('f4')?.type).toBe('rook');
  });
});

describe('Bandersnatch Protocol rules version 3 with "your move must be X" cards', () => {
  it('a touched piece (Commitment Issues) does not block the echo', () => {
    const touch = MODIFIER_IDS.commitmentIssues;
    let state = chessEngine.getInitialState();
    state.activeModifiers = [card, { id: touch, name: 'Commitment Issues', activeFor: 'both', sourceColor: null }];
    state = touchPiece(state, 'b1');
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white'));
    expect(state.pieces.get('f3')?.type).toBe('knight');
  });

  it('a Spoiler Alert v2 mark does not block the echo', () => {
    const spoiler = MODIFIER_IDS.spoilerAlert;
    let state = chessEngine.getInitialState();
    state.rules = { [spoiler]: 2 };
    state.activeModifiers = [card, { id: spoiler, name: 'Spoiler Alert', activeFor: 'both', sourceColor: null }];
    // White's Spoiler always fires: this move marks the a2 pawn, which then binds White's next move.
    state.modifierState[spoiler] = { roll: { chance: { white: 100, black: 0 } } };
    state = chessEngine.beginTurn(state);
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white', { spoiler: 'a2' }));
    expect(state.pieces.get('f3')?.type).toBe('knight');
    expect(getSpoilerMarks(state, 'black')).toEqual([{ square: 'a2', color: 'white' }]);
  });

  it('a recorded move can never claim to be an echo', () => {
    expect(applyReplayAction(opening(), { t: 'move', move: { ...move('b1', 'c3', 'white'), echo: true } })).toBeNull();
  });
});
