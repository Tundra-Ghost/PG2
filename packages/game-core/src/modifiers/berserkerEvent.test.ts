import { describe, expect, it } from 'vitest';
import './index';
import { chessEngine } from '../engine/ChessEngine';
import { MODIFIER_IDS } from './ids';
import { makeEmptyState, makePiece } from './testHelpers';
import { getBestCaptureTarget } from './definitions/berserker';
import { withTwoVsOneSeats } from '../engine/seats';

const berserker = { id: MODIFIER_IDS.berserker, name: 'BOY.', activeFor: 'both' as const, sourceColor: 'white' as const };

describe('berserker events', () => {
  it('name both squares of a chain on the ply the board shows', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      { ...makePiece('rook', 'white', 'd1'), isBerserker: true },
      makePiece('king', 'black', 'h8'),
      makePiece('knight', 'black', 'd4'),
      makePiece('bishop', 'black', 'd6'),
    ]);
    state.activeModifiers = [berserker];

    const next = chessEngine.applyMove(state, { from: 'd1', to: 'd4', playerColor: 'white' });

    const chain = next.eventHistory.find(event => event.modifierId === MODIFIER_IDS.berserker);
    expect(chain?.squares).toEqual(['d4', 'd6']);
    expect(chain?.ply).toBe(next.moveHistory.length);
  });

  it('never chain onto the enemy King, even when the first capture gives check', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      { ...makePiece('rook', 'white', 'd1'), isBerserker: true },
      makePiece('knight', 'black', 'd4'),
      makePiece('king', 'black', 'd8'),
    ]);
    state.activeModifiers = [berserker];

    const next = chessEngine.applyMove(state, { from: 'd1', to: 'd4', playerColor: 'white' });

    expect(next.pieces.get('d8')).toMatchObject({ type: 'king', color: 'black' });
    expect(next.pieces.get('d4')).toMatchObject({ type: 'rook', color: 'white' });
    expect(next.eventHistory.some(event => event.modifierId === MODIFIER_IDS.berserker)).toBe(false);
  });

  it('in rules version 1 games the chain still takes the King, as recorded', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      { ...makePiece('rook', 'white', 'd1'), isBerserker: true },
      makePiece('knight', 'black', 'd4'),
      makePiece('king', 'black', 'd8'),
    ]);
    state.activeModifiers = [berserker];
    state.rules = { [MODIFIER_IDS.berserker]: 1 };

    const next = chessEngine.applyMove(state, { from: 'd1', to: 'd4', playerColor: 'white' });

    expect(next.pieces.get('d8')).toMatchObject({ type: 'rook', color: 'white' });
  });

  it('in 2v1, may chain onto a friend\'s spare King but never a last King', () => {
    const pieces = [
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'),
      makePiece('king', 'white', 'h1'),
      makePiece('king', 'black', 'l8'),
      { ...makePiece('rook', 'black', 'c4'), isBerserker: true },
      { ...makePiece('rook', 'black', 'h4'), isBerserker: true },
    ];
    let state = makeEmptyState(pieces);
    state.board = { files: 12, ranks: 8 };
    state = withTwoVsOneSeats(state);
    // A has two Kings: c1 is a spare and may be chained. B's h1 is B's last King.
    expect(getBestCaptureTarget(state, 'c4')).toBe('c1');
    expect(getBestCaptureTarget(state, 'h4')).toBeNull();
    // With one King left, A's King is protected too.
    state.pieces.delete('a1');
    expect(getBestCaptureTarget(state, 'c4')).toBeNull();
  });

  it('name the square that inherits the title', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'e1'),
      { ...makePiece('rook', 'white', 'a1'), isBerserker: true },
      makePiece('bishop', 'white', 'c1'),
      makePiece('king', 'black', 'e8'),
      makePiece('queen', 'black', 'a5'),
    ]);
    state.turn = 'black';
    state.activeModifiers = [berserker];

    const next = chessEngine.applyMove(state, { from: 'a5', to: 'a1', playerColor: 'black' });

    const pass = next.eventHistory.find(event => event.modifierId === MODIFIER_IDS.berserker);
    expect(pass?.squares).toEqual(['c1']);
    expect(pass?.ply).toBe(next.moveHistory.length);
  });
});
