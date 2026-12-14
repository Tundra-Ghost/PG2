import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import { getAbilityOptions } from '../engine/abilities';
import type { GameState, Piece } from '../engine/types';
import './index';
import { MODIFIER_IDS } from './ids';
import { isHistoryBlackout } from './definitions/fifty-first-moves';
import { getNoFlySquares } from './definitions/no-fly-zone';
import { makeEmptyState, makePiece, move } from './testHelpers';
import { startReplayState } from '../replay/replay';
import { getValidOptions, pickBlocker } from '../draft/rules';
import { ALL_MODIFIERS } from './data';
import { modifierRegistry } from './registry';

function withCard(pieces: Piece[], id: string, owner: 'white' | 'black' = 'white'): GameState {
  return chessEngine.activateDraftModifiers(
    makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), ...pieces]),
    [{ id, sourceColor: owner }],
  );
}

describe('MOD-E003 Yeah, There Are Three Of Them', () => {
  it('keeps the queen and adds one royal guard on e3', () => {
    const state = chessEngine.activateDraftModifiers(chessEngine.getInitialState(), [
      { id: MODIFIER_IDS.threeKings, sourceColor: 'white' },
    ]);
    const white = Array.from(state.pieces.values()).filter(p => p.color === 'white');
    expect(state.pieces.get('d1')?.type).toBe('queen');
    expect(white.filter(p => p.type === 'royal_guard').map(p => p.square)).toEqual(['e3']);
    expect(white).toHaveLength(17);
    expect(state.pieces.get('d8')?.type).toBe('queen');
    expect(Array.from(state.pieces.values()).filter(p => p.color === 'black')).toHaveLength(16);
  });

  it('puts the guard on its own third rank for black', () => {
    const state = chessEngine.activateDraftModifiers(chessEngine.getInitialState(), [
      { id: MODIFIER_IDS.threeKings, sourceColor: 'black' },
    ]);
    expect(state.pieces.get('e6')).toMatchObject({ type: 'royal_guard', color: 'black' });
    expect(state.pieces.get('d8')?.type).toBe('queen');
  });

  it('takes the nearest free square to the centre when e3 is taken, and none when the rank is full', () => {
    const start = chessEngine.getInitialState();
    start.pieces.set('e3', { ...makePiece('knight', 'black', 'e3') });
    const state = chessEngine.activateDraftModifiers(start, [{ id: MODIFIER_IDS.threeKings, sourceColor: 'white' }]);
    expect(state.pieces.get('d3')).toMatchObject({ type: 'royal_guard', color: 'white' });
    // The Small Council fills the third rank: no Guard, and the Queen stays (the draft keeps them apart; the engine still copes).
    const full = chessEngine.activateDraftModifiers(chessEngine.getInitialState(), [
      { id: MODIFIER_IDS.smallCouncil, sourceColor: 'white' },
      { id: MODIFIER_IDS.threeKings, sourceColor: 'white' },
    ]);
    expect(Array.from(full.pieces.values()).some(p => p.type === 'royal_guard')).toBe(false);
    expect(full.pieces.get('d1')?.type).toBe('queen');
  });

  it('cannot be drafted with The Small Council on the same side, which leaves no square for the Guard', () => {
    const built = new Set(modifierRegistry.getAll().map(def => def.id));
    const three = ALL_MODIFIERS.find(c => c.id === MODIFIER_IDS.threeKings)!;
    expect(getValidOptions([MODIFIER_IDS.smallCouncil], [], built).map(c => c.id)).not.toContain(MODIFIER_IDS.threeKings);
    expect(getValidOptions([MODIFIER_IDS.threeKings], [], built).map(c => c.id)).not.toContain(MODIFIER_IDS.smallCouncil);
    expect(pickBlocker(three, [MODIFIER_IDS.smallCouncil], [], built)).toBe('Does not work with The Small Council.');
    // The other side may still take it.
    expect(getValidOptions([], [MODIFIER_IDS.smallCouncil], built).map(c => c.id)).toContain(MODIFIER_IDS.threeKings);
  });

  it('the guard never leaves its King in check', () => {
    const state = withCard([makePiece('rook', 'black', 'e7')], MODIFIER_IDS.threeKings);
    // The Guard on e3 pins against the King on e1: it may move along the file only.
    expect(state.pieces.get('e3')?.type).toBe('royal_guard');
    const moves = chessEngine.getLegalMoves(state, 'e3').sort();
    expect(moves).toEqual(['e2', 'e4']);
    expect(chessEngine.validateMove(state, move('e3', 'd4', 'white')).valid).toBe(false);
  });

  it('rules version 1 games keep the old setup: the queen becomes a guard and a second guard is added', () => {
    const state = startReplayState('g', 1, [MODIFIER_IDS.threeKings], [], {}, undefined, { [MODIFIER_IDS.threeKings]: 1 });
    const white = Array.from(state.pieces.values()).filter(p => p.color === 'white');
    expect(white.some(p => p.type === 'queen')).toBe(false);
    expect(state.pieces.get('d1')?.type).toBe('royal_guard');
    expect(state.pieces.get('e3')?.type).toBe('royal_guard');
    // Today's rules keep the queen.
    expect(startReplayState('g', 1, [MODIFIER_IDS.threeKings], []).pieces.get('d1')?.type).toBe('queen');
  });

  it('guards step like kings and can be captured without ending the game', () => {
    let state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('royal_guard', 'white', 'd4'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'd8'),
    ]);
    expect(chessEngine.getLegalMoves(state, 'd4').sort()).toEqual(['c3', 'c4', 'c5', 'd3', 'd5', 'e3', 'e4', 'e5'].sort());
    state = chessEngine.applyMove(state, move('d4', 'd5', 'white'));
    state = chessEngine.applyMove(state, move('d8', 'd5', 'black'));
    expect(state.status).toBe('active');
    expect(state.moveHistory[0].notation).toBe('Gd5');
  });
});

describe('MOD-B005 50 First Moves', () => {
  it('blacks out moves 6 to 8, then every 6 moves', () => {
    const state = withCard([], MODIFIER_IDS.fiftyFirstMoves);
    const at = (n: number) => ({ ...state, flags: { ...state.flags, fullMoveNumber: n } });
    expect([5, 6, 7, 8, 9, 12, 15].map(n => isHistoryBlackout(at(n), 'white'))).toEqual([false, true, true, true, false, true, false]);
    expect(isHistoryBlackout(at(6), 'black')).toBe(false);
  });

  it('forbids en passant during a blackout', () => {
    let state = withCard([makePiece('pawn', 'white', 'e5'), makePiece('pawn', 'black', 'd7')], MODIFIER_IDS.fiftyFirstMoves);
    state.turn = 'black';
    state.flags.fullMoveNumber = 6;
    state = chessEngine.applyMove(state, move('d7', 'd5', 'black'));
    expect(chessEngine.validateMove(state, move('e5', 'd6', 'white', { isEnPassant: true })).valid).toBe(false);
  });

  it('announces the blackout', () => {
    let state = withCard([makePiece('rook', 'white', 'a1'), makePiece('rook', 'black', 'h8')], MODIFIER_IDS.fiftyFirstMoves);
    state.flags.fullMoveNumber = 5;
    state = chessEngine.applyMove(state, move('a1', 'a2', 'white'));
    state = chessEngine.applyMove(state, move('h8', 'h7', 'black'));
    expect(state.eventHistory[state.eventHistory.length - 1]?.title).toBe('50 FIRST MOVES');
    expect(state.eventHistory[state.eventHistory.length - 1]?.message).toMatch(/^White forgets the move history/);
  });
});

describe('MOD-C001 I Hereby Declare', () => {
  const NFZ = MODIFIER_IDS.noFlyZone;
  const setup = () =>
    withCard([makePiece('rook', 'black', 'a5'), makePiece('rook', 'black', 'h3'), makePiece('pawn', 'white', 'a2')], NFZ);

  it('closes the king file for 3 enemy turns', () => {
    let state = setup();
    expect(getAbilityOptions(state, 'e1')[0].targets).toHaveLength(14);
    state = chessEngine.applyMove(state, move('e1', 'e4', 'white', { ability: NFZ }));
    expect(state.pieces.get('e1')?.type).toBe('king');
    expect(getNoFlySquares(state).get('e5')).toBe('white');
    expect(chessEngine.validateMove(state, move('a5', 'h5', 'black')).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('a5', 'e5', 'black')).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('a5', 'd5', 'black')).valid).toBe(true);
    expect(chessEngine.validateMove(state, move('h3', 'f3', 'black')).valid).toBe(true);
    for (let i = 0; i < 3; i++) {
      state = chessEngine.applyMove(state, move(i % 2 ? 'a4' : 'a5', i % 2 ? 'a5' : 'a4', 'black'));
      state = chessEngine.applyMove(state, move(i % 2 ? 'a3' : 'a2', i % 2 ? 'a4' : 'a3', 'white'));
    }
    expect(getNoFlySquares(state).size).toBe(0);
  });

  it('rules version 2: an enemy shot across the line passes; a piece crossing it does not', () => {
    const build = (rules?: Record<string, number>) => {
      let state = chessEngine.activateDraftModifiers(
        makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), makePiece('rook', 'black', 'a5'), makePiece('pawn', 'white', 'h5'), makePiece('pawn', 'white', 'a2')]),
        [{ id: NFZ, sourceColor: 'white' }, { id: MODIFIER_IDS.forTheEmperor, sourceColor: 'black' }],
      );
      if (rules) state.rules = rules;
      state = chessEngine.applyMove(state, move('e1', 'e4', 'white', { ability: NFZ }));
      return state;
    };
    const shot = move('a5', 'h5', 'black', { ability: MODIFIER_IDS.forTheEmperor });
    const state = build();
    expect(chessEngine.validateMove(state, shot).valid).toBe(true);
    expect(chessEngine.validateMove(state, move('a5', 'g5', 'black')).valid).toBe(false);
    // Rules version 1 (older replays): any enemy ability across the line is refused.
    expect(chessEngine.validateMove(build({ [NFZ]: 1 }), shot).valid).toBe(false);
  });

  it('rules version 2: a pull across the line is refused; a pull that stays on one side is not', () => {
    const GOH = MODIFIER_IDS.getOverHere;
    let state = chessEngine.activateDraftModifiers(
      makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), makePiece('queen', 'black', 'h5'), makePiece('rook', 'white', 'a5'), makePiece('rook', 'white', 'h2'), makePiece('pawn', 'white', 'a2')]),
      [{ id: NFZ, sourceColor: 'white' }, { id: GOH, sourceColor: 'black' }],
    );
    state = chessEngine.applyMove(state, move('e1', 'e4', 'white', { ability: NFZ }));
    expect(chessEngine.validateMove(state, move('h5', 'a5', 'black', { ability: GOH })).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('h5', 'h2', 'black', { ability: GOH })).valid).toBe(true);
  });

  it('rules version 2: an enemy Moneyball drop may not land on the line', () => {
    const MONEY = MODIFIER_IDS.moneyball;
    let state = chessEngine.activateDraftModifiers(
      makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'd8'), makePiece('pawn', 'white', 'h2')]),
      [{ id: NFZ, sourceColor: 'black' }, { id: MONEY, sourceColor: 'white' }],
    );
    state.modifierState[MONEY] = { white: { tokens: 1, pool: ['knight'] } };
    state.turn = 'black';
    state = chessEngine.applyMove(state, move('d8', 'd4', 'black', { ability: NFZ }));
    expect(chessEngine.validateMove(state, move('a1', 'd3', 'white', { ability: MONEY, dropType: 'knight' })).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('a1', 'c3', 'white', { ability: MONEY, dropType: 'knight' })).valid).toBe(true);
  });

  it('a rank target closes the king rank', () => {
    const state = chessEngine.applyMove(setup(), move('e1', 'b1', 'white', { ability: NFZ }));
    expect(getNoFlySquares(state).get('h1')).toBe('white');
    expect(getNoFlySquares(state).has('e5')).toBe(false);
  });
});

describe('MOD-C007 This Is Necessary', () => {
  const SNAP = MODIFIER_IDS.theSnap;
  const setup = () =>
    withCard([makePiece('knight', 'white', 'b1'), makePiece('pawn', 'white', 'a2'), makePiece('rook', 'black', 'h8')], SNAP);

  it('sacrifices a piece for a tempo token', () => {
    const state = chessEngine.applyMove(setup(), move('b1', 'b1', 'white', { ability: SNAP }));
    expect(state.pieces.has('b1')).toBe(false);
    expect(state.tempoTokens.white).toBe(1);
    expect(state.turn).toBe('black');
  });

  it('a token buys a second move in a row', () => {
    let state = chessEngine.applyMove(setup(), move('b1', 'b1', 'white', { ability: SNAP }));
    state = chessEngine.applyMove(state, move('h8', 'h7', 'black'));
    expect(chessEngine.validateMove(state, move('a2', 'a3', 'black', { extraTurn: true })).valid).toBe(false);
    state = chessEngine.applyMove(state, move('a2', 'a3', 'white', { extraTurn: true }));
    expect(state.turn).toBe('white');
    expect(state.tempoTokens.white).toBe(0);
    state = chessEngine.applyMove(state, move('a3', 'a4', 'white'));
    expect(state.turn).toBe('black');
    expect(chessEngine.validateMove(state, move('h7', 'h6', 'black', { extraTurn: true })).valid).toBe(false);
  });

  it('an extra move cannot give check', () => {
    const state = withCard([makePiece('rook', 'white', 'a1')], SNAP);
    state.tempoTokens.white = 1;
    expect(chessEngine.validateMove(state, move('a1', 'a8', 'white', { extraTurn: true })).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('a1', 'a7', 'white', { extraTurn: true })).valid).toBe(true);
  });

  it('caps tokens at 2', () => {
    const state = setup();
    state.tempoTokens.white = 2;
    expect(getAbilityOptions(state, 'b1')[0].targets).toEqual([]);
  });
});
