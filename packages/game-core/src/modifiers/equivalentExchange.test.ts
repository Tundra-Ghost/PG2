import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import { getChickBotMove } from '../engine/bot';
import { getAttackSquares, isInCheck } from '../engine/moveGenerator';
import type { GameState } from '../engine/types';
import './index';
import { MODIFIER_IDS } from './ids';
import { makeEmptyState, makePiece, move } from './testHelpers';
import { startReplayState } from '../replay/replay';

/** Chick at full strength: these tests check what it sees, not its random slips. */
const BEST = { blunderRate: 0 };

const CHANCELLOR = MODIFIER_IDS.chancellor;

describe('MOD-E004 Equivalent Exchange, rules version 2', () => {
  it('its knight jump lands only on an empty square; its rook moves still capture', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('chancellor', 'white', 'd4'),
      makePiece('rook', 'black', 'e6'),
      makePiece('rook', 'black', 'd7'),
      makePiece('king', 'black', 'h8'),
    ]);
    const moves = chessEngine.getLegalMoves(state, 'd4');
    expect(moves).not.toContain('e6');
    expect(moves).toEqual(expect.arrayContaining(['f5', 'c6', 'b5', 'd7']));
    expect(chessEngine.validateMove(state, move('d4', 'e6', 'white')).valid).toBe(false);
    expect(chessEngine.applyMove(state, move('d4', 'd7', 'white')).moveHistory[0].notation).toBe('Cxd7');
    // The jump threatens nothing: e6 is not attacked, d7 is.
    const attacked = getAttackSquares(state, 'white');
    expect(attacked.has('e6')).toBe(false);
    expect(attacked.has('d7')).toBe(true);
  });

  it('never gives check with a jump: a King may stand a knight\'s jump away', () => {
    const near = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('chancellor', 'white', 'd4'), makePiece('king', 'black', 'e7')]);
    expect(isInCheck(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('chancellor', 'white', 'd4'), makePiece('king', 'black', 'e6')]), 'black')).toBe(false);
    near.turn = 'black';
    expect(chessEngine.getLegalMoves(near, 'e7')).toContain('e6');
  });

  it('a King may castle through a square the Chancellor could only jump to', () => {
    // A black Chancellor on d2 could only jump to f1, on White's short castling path.
    const state = makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('rook', 'white', 'h1'),
      makePiece('chancellor', 'black', 'd2'),
      makePiece('king', 'black', 'a8'),
    ]);
    state.flags.castlingRights.white = { kingSide: true, queenSide: false };
    expect(chessEngine.validateMove(state, move('e1', 'g1', 'white', { isCastle: 'kingside' })).valid).toBe(true);
    state.rules = { [CHANCELLOR]: 1 };
    expect(chessEngine.validateMove(state, move('e1', 'g1', 'white', { isCastle: 'kingside' })).valid).toBe(false);
  });

  it('rules version 1 games keep the old rule: the jump captures and gives check', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('chancellor', 'white', 'd4'),
      makePiece('rook', 'black', 'e6'),
      makePiece('king', 'black', 'h8'),
    ]);
    state.rules = { [CHANCELLOR]: 1 };
    expect(chessEngine.applyMove(state, move('d4', 'e6', 'white')).moveHistory[0].notation).toBe('Cxe6');
    const check = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('chancellor', 'white', 'd4'), makePiece('king', 'black', 'e6')]);
    check.rules = { [CHANCELLOR]: 1 };
    expect(isInCheck(check, 'black')).toBe(true);
  });

  it('a replay recorded under rules version 1 plays its capturing jump; today\'s rules refuse it', () => {
    const old = startReplayState('g', 1, [CHANCELLOR], [], {}, undefined, { [CHANCELLOR]: 1 });
    const now = startReplayState('g', 1, [CHANCELLOR], [], {});
    const from = [...old.pieces.values()].find(p => p.type === 'chancellor')!.square;
    expect([...now.pieces.values()].find(p => p.type === 'chancellor')!.square).toBe(from);
    // A black knight takes the pawn a knight's jump from the Chancellor; the Chancellor jumps onto it.
    const [setup, jump] = from === 'a1'
      ? [[move('h2', 'h3', 'white'), move('b8', 'c6', 'black'), move('h3', 'h4', 'white'), move('c6', 'b4', 'black'), move('h4', 'h5', 'white'), move('b4', 'c2', 'black')], move('a1', 'c2', 'white')]
      : [[move('a2', 'a3', 'white'), move('g8', 'h6', 'black'), move('a3', 'a4', 'white'), move('h6', 'g4', 'black'), move('a4', 'a5', 'white'), move('g4', 'f2', 'black')], move('h1', 'f2', 'white')];
    const play = (state: GameState) => {
      for (const m of setup) {
        if (!chessEngine.validateMove(state, m).valid) return null;
        state = chessEngine.applyMove(state, m);
      }
      return chessEngine.validateMove(state, jump).valid;
    };
    expect(play(old)).toBe(true);
    expect(play(now)).toBe(false);
  });

  it('under fog (Known Unknowns) it jumps only to squares it can see', () => {
    const blind = { id: MODIFIER_IDS.knownUnknowns, name: 'Known Unknowns', activeFor: 'both' as const, sourceColor: null };
    // White's Blind Spot covers c5, d5, c6 and d6. c6 is a knight jump from d4; e6 is in view.
    for (const hidden of [[], [makePiece('pawn', 'black', 'c6')]]) {
      const state = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('chancellor', 'white', 'd4'), makePiece('king', 'black', 'h8'), ...hidden]);
      state.activeModifiers = [blind];
      state.modifierState[MODIFIER_IDS.knownUnknowns] = { white: 'c5', black: 'e3' };
      const moves = chessEngine.getLegalMoves(state, 'd4');
      expect(moves).not.toContain('c6');
      expect(moves).toContain('e6');
    }
  });

  it('never makes a move that leaves its King in check', () => {
    // Pinned on the diagonal by the bishop: neither its rook moves nor its jumps may leave e3.
    const state = makeEmptyState([
      makePiece('king', 'white', 'd2'),
      makePiece('chancellor', 'white', 'e3'),
      makePiece('bishop', 'black', 'g5'),
      makePiece('king', 'black', 'h8'),
    ]);
    expect(chessEngine.getLegalMoves(state, 'e3')).toEqual([]);
    expect(chessEngine.validateMove(state, move('e3', 'f5', 'white')).valid).toBe(false);
  });

  it('bots never try to capture with its knight jump; under rules version 1 they do', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('chancellor', 'white', 'd4'),
      makePiece('queen', 'black', 'e6'),
      makePiece('king', 'black', 'h7'),
    ]);
    const botMove = getChickBotMove(state, 'white', () => 0, BEST)!;
    expect(botMove).not.toMatchObject({ from: 'd4', to: 'e6' });
    expect(chessEngine.validateMove(state, botMove).valid).toBe(true);
    state.rules = { [CHANCELLOR]: 1 };
    expect(getChickBotMove(state, 'white', () => 0, BEST)).toMatchObject({ from: 'd4', to: 'e6' });
  });
});
