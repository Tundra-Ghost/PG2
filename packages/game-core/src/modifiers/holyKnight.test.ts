import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import { getChickBotMove } from '../engine/bot';
import { isInCheck } from '../engine/moveGenerator';
import { getValidOptions, pickBlocker } from '../draft/rules';
import { ALL_MODIFIERS } from './data';
import { modifierRegistry } from './registry';
import './index';
import { isInfectedSquare } from './definitions/cordyceptic-spread';
import { MODIFIER_IDS } from './ids';
import { makeEmptyState, makePiece, move } from './testHelpers';
import { startReplayState } from '../replay/replay';
import type { GameState } from '../engine/types';

/** Chick at full strength: these tests check what it sees, not its random slips. */
const BEST = { blunderRate: 0 };

const HOLY = MODIFIER_IDS.holyKnight;

describe('MOD-E010 Holy Knight', () => {
  it('turns one random owner bishop into an Archbishop', () => {
    const state = chessEngine.activateDraftModifiers(chessEngine.getInitialState(), [
      { id: HOLY, sourceColor: 'white' },
    ]);
    const arch = Array.from(state.pieces.values()).filter(p => p.type === 'archbishop');
    expect(arch).toHaveLength(1);
    expect(arch[0].color).toBe('white');
    expect(['c1', 'f1']).toContain(arch[0].square);
    expect(Array.from(state.pieces.values()).filter(p => p.type === 'bishop')).toHaveLength(3);
    // Castling is untouched.
    expect(state.flags.castlingRights.white).toEqual({ kingSide: true, queenSide: true });
  });

  it('picks the same bishop for the same seed', () => {
    const pick = () => {
      const start = chessEngine.getInitialState();
      start.prngSeed = 7;
      start.prngState = 7;
      const state = chessEngine.activateDraftModifiers(start, [{ id: HOLY, sourceColor: 'black' }]);
      return Array.from(state.pieces.values()).find(p => p.type === 'archbishop')!.square;
    };
    expect(pick()).toBe(pick());
  });

  it('moves like a bishop or a knight, never like a rook', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('archbishop', 'white', 'd4'),
      makePiece('king', 'black', 'h8'),
    ]);
    const moves = chessEngine.getLegalMoves(state, 'd4');
    expect(moves).toEqual(expect.arrayContaining(['g7', 'a7', 'g1', 'e6', 'f5', 'b3', 'c2', 'f3', 'e2', 'c6', 'b5']));
    expect(moves).not.toContain('d5');
    expect(moves).not.toContain('h4');
  });

  it('writes A in move notation', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('archbishop', 'white', 'd4'),
      makePiece('king', 'black', 'h8'),
      makePiece('pawn', 'black', 'a7'),
    ]);
    const next = chessEngine.applyMove(state, move('d4', 'f5', 'white'));
    expect(next.moveHistory[0].notation).toBe('Af5');
  });

  it('its knight jump cannot capture or give check (rules version 2); its bishop moves still capture', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('archbishop', 'white', 'd4'),
      makePiece('rook', 'black', 'e6'),
      makePiece('rook', 'black', 'g7'),
      makePiece('king', 'black', 'h1'),
    ]);
    expect(chessEngine.getLegalMoves(state, 'd4')).not.toContain('e6');
    expect(chessEngine.validateMove(state, move('d4', 'e6', 'white')).valid).toBe(false);
    expect(chessEngine.applyMove(state, move('d4', 'g7', 'white')).moveHistory[0].notation).toBe('Axg7');
    // A King a knight's jump away is not in check, and may step onto a jump-only square.
    const check = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('archbishop', 'white', 'd4'), makePiece('king', 'black', 'e7')]);
    expect(isInCheck(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('archbishop', 'white', 'd4'), makePiece('king', 'black', 'e6')]), 'black')).toBe(false);
    check.turn = 'black';
    expect(chessEngine.getLegalMoves(check, 'e7')).toContain('e6');
  });

  it('rules version 1 games keep the old rule: the jump captures and gives check', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('archbishop', 'white', 'd4'),
      makePiece('rook', 'black', 'e6'),
      makePiece('king', 'black', 'h8'),
    ]);
    state.rules = { [HOLY]: 1 };
    expect(chessEngine.applyMove(state, move('d4', 'e6', 'white')).moveHistory[0].notation).toBe('Axe6');
    const check = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('archbishop', 'white', 'd4'), makePiece('king', 'black', 'e6')]);
    check.rules = { [HOLY]: 1 };
    expect(isInCheck(check, 'black')).toBe(true);
  });

  it('a replay recorded under rules version 1 plays its capturing jump; today\'s rules refuse it', () => {
    const old = startReplayState('g', 1, [HOLY], [], {}, undefined, { [HOLY]: 1 });
    const now = startReplayState('g', 1, [HOLY], [], {});
    const from = [...old.pieces.values()].find(p => p.type === 'archbishop')!.square;
    expect([...now.pieces.values()].find(p => p.type === 'archbishop')!.square).toBe(from);
    // Bring the Archbishop out, let Black put a pawn a knight's jump away, then jump onto it.
    const [setup, jump] = from === 'c1'
      ? [[move('d2', 'd4', 'white'), move('a7', 'a6', 'black'), move('c1', 'e3', 'white'), move('d7', 'd5', 'black')], move('e3', 'd5', 'white')]
      : [[move('e2', 'e3', 'white'), move('a7', 'a6', 'black'), move('f1', 'd3', 'white'), move('e7', 'e5', 'black')], move('d3', 'e5', 'white')];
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

  it('under fog it jumps only to squares it can see', () => {
    const blind = { id: MODIFIER_IDS.knownUnknowns, name: 'Known Unknowns', activeFor: 'both' as const, sourceColor: null };
    // White's Blind Spot covers c5, d5, c6 and d6. c6 is a knight jump from d4; e6 is in view.
    for (const hidden of [[], [makePiece('pawn', 'black', 'c6')]]) {
      const state = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('archbishop', 'white', 'd4'), makePiece('king', 'black', 'h8'), ...hidden]);
      state.activeModifiers = [blind];
      state.modifierState[MODIFIER_IDS.knownUnknowns] = { white: 'c5', black: 'e3' };
      const moves = chessEngine.getLegalMoves(state, 'd4');
      expect(moves).not.toContain('c6');
      expect(moves).toContain('e6');
    }
  });

  it('never makes a knight jump that leaves its King in check', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'd1'),
      makePiece('archbishop', 'white', 'd4'),
      makePiece('rook', 'black', 'd8'),
      makePiece('king', 'black', 'h8'),
    ]);
    expect(chessEngine.getLegalMoves(state, 'd4')).toEqual([]);
    expect(chessEngine.validateMove(state, move('d4', 'e6', 'white')).valid).toBe(false);
  });

  it('bots never try to capture with its knight jump; under rules version 1 they do', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('archbishop', 'white', 'd4'),
      makePiece('rook', 'black', 'e6'),
      makePiece('king', 'black', 'h7'),
    ]);
    const botMove = getChickBotMove(state, 'white', () => 0, BEST)!;
    expect(botMove).not.toMatchObject({ from: 'd4', to: 'e6' });
    expect(chessEngine.validateMove(state, botMove).valid).toBe(true);
    state.rules = { [HOLY]: 1 };
    expect(getChickBotMove(state, 'white', () => 0, BEST)).toMatchObject({ from: 'd4', to: 'e6' });
  });

  it('is not a bishop for Twin Telepathy', () => {
    const state = chessEngine.activateDraftModifiers(
      makeEmptyState([
        makePiece('king', 'white', 'e1'),
        makePiece('archbishop', 'white', 'c1'),
        makePiece('bishop', 'white', 'f1'),
        makePiece('king', 'black', 'e8'),
        makePiece('pawn', 'black', 'a7'),
      ]),
      [{ id: MODIFIER_IDS.twinTelepathy, sourceColor: null }],
    );
    const next = chessEngine.applyMove(state, move('c1', 'e3', 'white'));
    expect(next.pieces.get('f1')?.type).toBe('bishop');
  });

  it('cannot be drafted with The Small Council on the same side', () => {
    const built = new Set(modifierRegistry.getAll().map(def => def.id));
    expect(getValidOptions([MODIFIER_IDS.smallCouncil], [], built).map(c => c.id)).not.toContain(HOLY);
    const card = ALL_MODIFIERS.find(c => c.id === HOLY)!;
    expect(pickBlocker(card, [MODIFIER_IDS.smallCouncil], [], built)).toBe('Does not work with The Small Council.');
    expect(getValidOptions([], [MODIFIER_IDS.smallCouncil], built).map(c => c.id)).toContain(HOLY);
  });

  it('never turns a Ghost bishop into the Archbishop', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const start = chessEngine.getInitialState();
      start.prngSeed = seed;
      start.prngState = seed;
      const state = chessEngine.activateDraftModifiers(start, [
        { id: MODIFIER_IDS.ghosts, sourceColor: 'white' },
        { id: HOLY, sourceColor: 'white' },
      ]);
      const arch = Array.from(state.pieces.values()).find(p => p.type === 'archbishop')!;
      expect(arch.isGhost, `seed ${seed}`).toBeFalsy();
      expect(['c1', 'f1']).toContain(arch.square);
    }
  });

  it('does not clear infection when it crosses an infected square', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('archbishop', 'white', 'c1'),
      makePiece('king', 'black', 'h8'),
    ]);
    state.activeModifiers = [{ id: MODIFIER_IDS.cordycepticSpread, name: 'The Cordyceptic Spread', activeFor: 'both', sourceColor: null }];
    state.tiles.set('d2', { square: 'd2', effects: [{ type: 'infected', turnsRemaining: -1 }] });
    const next = chessEngine.applyMove(state, move('c1', 'e3', 'white'));
    expect(isInfectedSquare(next, 'd2')).toBe(true);
  });
});
