import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import { getChickBotMove } from '../engine/bot';
import { isInCheck } from '../engine/moveGenerator';
import type { GameState, Piece } from '../engine/types';
import { getValidOptions, pickBlocker } from '../draft/rules';
import { ALL_MODIFIERS } from './data';
import { modifierRegistry } from './registry';
import './index';
import { traitorDef } from './definitions/traitor';
import { getInfectedReach } from './definitions/cordyceptic-spread';
import { MODIFIER_IDS } from './ids';
import { makeEmptyState, makePiece, move } from './testHelpers';
import { startReplayState } from '../replay/replay';

/** Chick at full strength: these tests check what it sees, not its random slips. */
const BEST = { blunderRate: 0 };

const AMAZON = MODIFIER_IDS.slayQueen;

function amazon(square: Piece['square'], color: Piece['color'] = 'white'): Piece {
  return { ...makePiece('queen', color, square), isAmazon: true };
}

function withAmazon(pieces: Piece[]): GameState {
  return makeEmptyState(pieces);
}

describe('MOD-E009 Slay Queen', () => {
  it('makes only the owner\'s starting Queen an Amazon', () => {
    const state = chessEngine.activateDraftModifiers(chessEngine.getInitialState(), [
      { id: AMAZON, sourceColor: 'white' },
    ]);
    expect(state.pieces.get('d1')?.isAmazon).toBe(true);
    expect(state.pieces.get('d8')?.isAmazon).toBeFalsy();
  });

  it('moves like a queen and also like a knight', () => {
    const state = withAmazon([
      makePiece('king', 'white', 'a1'),
      amazon('d4'),
      makePiece('king', 'black', 'h8'),
    ]);
    const moves = chessEngine.getLegalMoves(state, 'd4');
    expect(moves).toEqual(expect.arrayContaining(['d8', 'h4', 'g7', 'a7', 'e6', 'f5', 'b3', 'c2', 'f3', 'e2', 'c6', 'b5']));
    const plain = withAmazon([
      makePiece('king', 'white', 'a1'),
      makePiece('queen', 'white', 'd4'),
      makePiece('king', 'black', 'h8'),
    ]);
    expect(chessEngine.getLegalMoves(plain, 'd4')).not.toContain('e6');
  });

  it('jumps over pieces to an empty square', () => {
    const state = withAmazon([
      makePiece('king', 'white', 'a1'),
      amazon('d4'),
      makePiece('pawn', 'white', 'd5'),
      makePiece('pawn', 'white', 'e5'),
      makePiece('pawn', 'white', 'e4'),
      makePiece('king', 'black', 'h8'),
    ]);
    const next = chessEngine.applyMove(state, move('d4', 'e6', 'white'));
    expect(next.pieces.get('e6')).toMatchObject({ type: 'queen', color: 'white', isAmazon: true });
    expect(next.moveHistory[0].notation).toBe('Qe6');
  });

  it('her knight jump cannot capture (rules version 2)', () => {
    const state = withAmazon([
      makePiece('king', 'white', 'a1'),
      amazon('d4'),
      makePiece('rook', 'black', 'e6'),
      makePiece('king', 'black', 'h8'),
    ]);
    expect(chessEngine.getLegalMoves(state, 'd4')).not.toContain('e6');
    expect(chessEngine.validateMove(state, move('d4', 'e6', 'white')).valid).toBe(false);
    // Her queen moves still capture.
    const line = withAmazon([makePiece('king', 'white', 'a1'), amazon('d4'), makePiece('rook', 'black', 'd7'), makePiece('king', 'black', 'h8')]);
    expect(chessEngine.applyMove(line, move('d4', 'd7', 'white')).moveHistory[0].notation).toBe('Qxd7');
  });

  it('gives no check with a knight jump, and the enemy King may step onto a jump square', () => {
    const state = withAmazon([
      makePiece('king', 'white', 'a1'),
      amazon('d4'),
      makePiece('king', 'black', 'e7'),
    ]);
    // e6 is a knight jump from d4 only: the King may go there, and is not in check there.
    state.turn = 'black';
    expect(chessEngine.getLegalMoves(state, 'e7')).toContain('e6');
    const after = chessEngine.applyMove(state, move('e7', 'e6', 'black'));
    expect(isInCheck(after, 'black')).toBe(false);
    // A knight-jump square she does not also reach as a queen stays safe; a queen line does not.
    expect(chessEngine.getLegalMoves(state, 'e7')).not.toContain('d7');
  });

  it('under fog she jumps only to squares she can see, so a jump never shows what the fog hides', () => {
    const blind = { id: MODIFIER_IDS.knownUnknowns, name: 'Known Unknowns', activeFor: 'both' as const, sourceColor: null };
    // White's Blind Spot covers c5, d5, c6 and d6. c6 is a knight jump from d4; e6 is in view.
    const empty = withAmazon([makePiece('king', 'white', 'a1'), amazon('d4'), makePiece('king', 'black', 'h8')]);
    empty.activeModifiers = [blind];
    empty.modifierState[MODIFIER_IDS.knownUnknowns] = { white: 'c5', black: 'e3' };
    const occupied = withAmazon([makePiece('king', 'white', 'a1'), amazon('d4'), makePiece('pawn', 'black', 'c6'), makePiece('king', 'black', 'h8')]);
    occupied.activeModifiers = [blind];
    occupied.modifierState[MODIFIER_IDS.knownUnknowns] = { white: 'c5', black: 'e3' };
    for (const state of [empty, occupied]) {
      const moves = chessEngine.getLegalMoves(state, 'd4');
      expect(moves).not.toContain('c6');
      expect(moves).toContain('e6');
      expect(chessEngine.validateMove(state, move('d4', 'c6', 'white')).valid).toBe(false);
    }
    // The same moves whether c6 is empty or not: nothing leaks.
    expect(chessEngine.getLegalMoves(occupied, 'd4').sort()).toEqual(chessEngine.getLegalMoves(empty, 'd4').sort());
    // Without fog the jump to an empty c6 is legal.
    const clear = withAmazon([makePiece('king', 'white', 'a1'), amazon('d4'), makePiece('king', 'black', 'h8')]);
    expect(chessEngine.getLegalMoves(clear, 'd4')).toContain('c6');
  });

  it('rules version 1 games keep the old rule: the jump captures and gives check', () => {
    const state = withAmazon([
      makePiece('king', 'white', 'a1'),
      amazon('d4'),
      makePiece('pawn', 'white', 'd5'),
      makePiece('pawn', 'white', 'e5'),
      makePiece('pawn', 'white', 'e4'),
      makePiece('rook', 'black', 'e6'),
      makePiece('king', 'black', 'h8'),
    ]);
    state.rules = { [AMAZON]: 1 };
    const next = chessEngine.applyMove(state, move('d4', 'e6', 'white'));
    expect(next.pieces.get('e6')).toMatchObject({ type: 'queen', color: 'white', isAmazon: true });
    expect(next.moveHistory[0].notation).toBe('Qxe6');
    const check = withAmazon([makePiece('king', 'white', 'a1'), amazon('d4'), makePiece('king', 'black', 'e6')]);
    expect(isInCheck(check, 'black')).toBe(false);
    check.rules = { [AMAZON]: 1 };
    expect(isInCheck(check, 'black')).toBe(true);
  });

  it('a replay recorded under rules version 1 plays her capturing jump', () => {
    // 1. e4 Nc6 2. Qh5 ... 3. Qxf6 is a queen move; the knight capture needs version 1.
    const old = startReplayState('g', 1, [AMAZON], [], {}, undefined, { [AMAZON]: 1 });
    const now = startReplayState('g', 1, [AMAZON], [], {});
    const play = (state: GameState) => {
      for (const m of [move('e2', 'e3', 'white'), move('e7', 'e5', 'black'), move('d1', 'f3', 'white'), move('d7', 'd5', 'black'), move('f3', 'g5', 'white'), move('h7', 'h6', 'black')]) {
        if (!chessEngine.validateMove(state, m).valid) return null;
        state = chessEngine.applyMove(state, m);
      }
      // g5 to f7 is a knight jump onto the f7 pawn.
      return chessEngine.validateMove(state, move('g5', 'f7', 'white')).valid;
    };
    expect(play(old)).toBe(true);
    expect(play(now)).toBe(false);
  });

  it('never makes a knight jump that leaves her King in check', () => {
    const state = withAmazon([
      makePiece('king', 'white', 'd1'),
      amazon('d4'),
      makePiece('rook', 'black', 'd8'),
      makePiece('king', 'black', 'h8'),
    ]);
    const moves = chessEngine.getLegalMoves(state, 'd4');
    expect(moves).not.toContain('e6');
    expect(moves).not.toContain('f5');
    expect(chessEngine.validateMove(state, move('d4', 'f5', 'white')).valid).toBe(false);
    expect(moves).toEqual(expect.arrayContaining(['d5', 'd8']));
  });

  it('a promoted queen is a plain queen', () => {
    const state = withAmazon([
      makePiece('king', 'white', 'a1'),
      amazon('h1'),
      makePiece('pawn', 'white', 'b7'),
      makePiece('king', 'black', 'h8'),
    ]);
    const next = chessEngine.applyMove(state, move('b7', 'b8', 'white', { promotion: 'queen' }));
    expect(next.pieces.get('b8')?.isAmazon).toBeFalsy();
  });

  it('bots see her knight jumps, and never try to capture with one', () => {
    const state = withAmazon([
      makePiece('king', 'white', 'a1'),
      amazon('d4'),
      makePiece('rook', 'black', 'e6'),
      makePiece('king', 'black', 'h7'),
    ]);
    const botMove = getChickBotMove(state, 'white', () => 0, BEST);
    expect(botMove).not.toMatchObject({ from: 'd4', to: 'e6' });
    expect(chessEngine.validateMove(state, botMove!).valid).toBe(true);
    // Under rules version 1 the same bot takes the rook with the jump.
    state.rules = { [AMAZON]: 1 };
    expect(getChickBotMove(state, 'white', () => 0, BEST)).toMatchObject({ from: 'd4', to: 'e6' });
  });

  it('a Berserker Amazon never chains with a knight jump', () => {
    const state = withAmazon([
      makePiece('king', 'white', 'a1'),
      { ...amazon('d1'), isBerserker: true },
      makePiece('pawn', 'black', 'd4'),
      makePiece('rook', 'black', 'e6'),
      makePiece('king', 'black', 'h8'),
    ]);
    state.activeModifiers = [{ id: MODIFIER_IDS.berserker, name: 'BOY.', activeFor: 'both', sourceColor: 'white' }];
    const next = chessEngine.applyMove(state, move('d1', 'd4', 'white'));
    // e6 is a knight jump from d4: no chain capture there. The King on h8, in check on her diagonal, is never chained either.
    expect(next.pieces.get('d4')).toMatchObject({ color: 'white', isAmazon: true });
    expect(next.pieces.get('e6')).toMatchObject({ type: 'rook', color: 'black' });
    expect(next.pieces.get('h8')).toMatchObject({ type: 'king', color: 'black' });
  });

  it('in the Swamp she is held to one square like every other piece', () => {
    const state = chessEngine.activateDraftModifiers(
      withAmazon([
        makePiece('king', 'white', 'a1'),
        amazon('d4'),
        makePiece('king', 'black', 'h8'),
      ]),
      [{ id: MODIFIER_IDS.thisIsMySwamp, sourceColor: null }],
    );
    expect(chessEngine.validateMove(state, move('d4', 'e6', 'white')).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('d4', 'c3', 'white')).valid).toBe(true);
  });

  it('cannot be drafted with Yeah, There Are Three Of Them on the same side', () => {
    const built = new Set(modifierRegistry.getAll().map(def => def.id));
    const offered = getValidOptions([MODIFIER_IDS.threeKings], [], built).map(card => card.id);
    expect(offered).not.toContain(AMAZON);
    const card = ALL_MODIFIERS.find(c => c.id === AMAZON)!;
    expect(pickBlocker(card, [MODIFIER_IDS.threeKings], [], built)).toMatch(/Does not work with/);
    // The other side may still take it.
    expect(getValidOptions([], [MODIFIER_IDS.threeKings], built).map(c => c.id)).toContain(AMAZON);
  });

  it('a defecting Amazon stays an Amazon for her new side', () => {
    const state = chessEngine.activateDraftModifiers(chessEngine.getInitialState(), [
      { id: AMAZON, sourceColor: 'white' },
    ]);
    const queen = state.pieces.get('d1')!;
    state.modifierState[MODIFIER_IDS.traitor] = { white: { phase: 'warned', pieceId: queen.id } };
    state.activeModifiers.push({ id: MODIFIER_IDS.traitor, name: 'They Were The Traitor', activeFor: 'both', sourceColor: 'white' });
    // Traitor rules version 2: the defection on d1 would check the King on e1, which version 3 refuses.
    state.rules = { [MODIFIER_IDS.traitor]: 2 };
    const defected = traitorDef.onTurnStart!(state);
    expect(defected.pieces.get('d1')).toMatchObject({ color: 'black', isAmazon: true });
  });

  it('infection slows her like a queen: at reach 1 she cannot jump', () => {
    const state = withAmazon([makePiece('king', 'white', 'a1'), amazon('d4'), makePiece('king', 'black', 'h8')]);
    state.activeModifiers = [{ id: MODIFIER_IDS.cordycepticSpread, name: 'The Cordyceptic Spread', activeFor: 'both', sourceColor: null }];
    state.tiles.set('d4', { square: 'd4', effects: [{ type: 'infected', turnsRemaining: -1 }] });
    state.modifierState[MODIFIER_IDS.cordycepticSpread] = { rot: { [state.pieces.get('d4')!.id]: 6 } };
    expect(getInfectedReach(state, 'd4')).toBe(1);
    expect(chessEngine.validateMove(state, move('d4', 'e6', 'white')).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('d4', 'd5', 'white')).valid).toBe(true);
  });

  it('a Berserker chain picks the Amazon over a plain queen', () => {
    const state = withAmazon([
      makePiece('king', 'white', 'a1'),
      { ...makePiece('rook', 'white', 'd1'), isBerserker: true },
      makePiece('pawn', 'black', 'd4'),
      makePiece('queen', 'black', 'g4'),
      amazon('d7', 'black'),
      makePiece('king', 'black', 'h8'),
    ]);
    state.activeModifiers = [{ id: MODIFIER_IDS.berserker, name: 'BOY.', activeFor: 'both', sourceColor: 'white' }];
    const next = chessEngine.applyMove(state, move('d1', 'd4', 'white'));
    expect(next.pieces.get('d7')).toMatchObject({ type: 'rook', color: 'white' });
    expect(next.pieces.get('g4')?.type).toBe('queen');
  });
});
