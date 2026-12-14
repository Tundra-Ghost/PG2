import { describe, expect, it } from 'vitest';
import './index';
import { chessEngine } from '../engine/ChessEngine';
import type { GameState } from '../engine/types';
import { MODIFIER_IDS } from './ids';
import { getPigeonHops, hatofulGambitDef, PIGEON_HOP_PLIES, safeHops } from './definitions/hatoful-gambit';
import { makeEmptyState, makePiece, move } from './testHelpers';

const ID = MODIFIER_IDS.hatofulGambit;
const instance = { id: ID, name: 'Hatoful Gambit', activeFor: 'both' as const, sourceColor: 'white' as const };

function atPly(state: GameState, plies: number): GameState {
  state.activeModifiers = [instance];
  state.moveHistory = Array.from({ length: plies }, () => ({
    move: move('a2', 'a3', 'white'),
    pieceMoved: makePiece('pawn', 'white', 'a2'),
    notation: 'a3',
  }));
  return state;
}

describe('Hatoful Gambit', () => {
  it('turns only the owner\'s knights into pigeons that move like knights', () => {
    let state = chessEngine.getInitialState();
    state.activeModifiers = [instance];
    state = hatofulGambitDef.onActivate!(state);
    expect(state.pieces.get('b1')?.type).toBe('pigeon');
    expect(state.pieces.get('g1')?.type).toBe('pigeon');
    expect(state.pieces.get('b8')?.type).toBe('knight');
    expect(chessEngine.getLegalMoves(state, 'g1').sort()).toEqual(['f3', 'h3']);
  });

  it('announces a hop, then hops there one move later', () => {
    const pieces = [makePiece('king', 'white', 'h1'), makePiece('king', 'black', 'a8'), makePiece('pigeon', 'white', 'd4', 'p1')];
    const announced = hatofulGambitDef.onPostMove!(atPly(makeEmptyState(pieces), PIGEON_HOP_PLIES - 3), move('h1', 'h1', 'white'));
    const target = [...getPigeonHops(announced).keys()][0];
    expect(target).toBeDefined();
    expect(announced.pieces.get('d4')?.type).toBe('pigeon');

    const ready = atPly(announced, PIGEON_HOP_PLIES - 1);
    const hopped = hatofulGambitDef.onPostMove!(ready, move('a8', 'a7', 'black'));
    expect(hopped.pieces.get(target)?.id).toBe('p1');
    expect(hopped.pieces.has('d4')).toBe(false);
    expect(getPigeonHops(hopped).size).toBe(0);
  });

  it('stays put if the square became unsafe', () => {
    const pieces = [makePiece('king', 'white', 'h1'), makePiece('king', 'black', 'a8'), makePiece('pigeon', 'white', 'd4', 'p1')];
    const state = atPly(makeEmptyState(pieces), PIGEON_HOP_PLIES - 1);
    state.modifierState[ID] = { plans: { p1: 'e6' } };
    state.pieces.set('e6', makePiece('pawn', 'white', 'e6'));
    const after = hatofulGambitDef.onPostMove!(state, move('a8', 'a7', 'black'));
    expect(after.pieces.get('d4')?.id).toBe('p1');
  });

  it('rules version 2: a hop never gives check; the Pigeon stays put instead', () => {
    const pieces = () => [makePiece('king', 'white', 'h1'), makePiece('king', 'black', 'a8'), makePiece('pigeon', 'white', 'c4', 'p1')];
    // White just moved, so Black is about to move; b6 would check the black King on a8.
    const state = atPly(makeEmptyState(pieces()), PIGEON_HOP_PLIES - 1);
    state.turn = 'white';
    state.modifierState[ID] = { plans: { p1: 'b6' } };
    const after = hatofulGambitDef.onPostMove!(state, move('h1', 'h2', 'white'));
    expect(after.pieces.get('c4')?.id).toBe('p1');
    expect(after.pieces.has('b6')).toBe(false);

    // Rules version 1 (older replays) still hops and checks.
    const old = atPly(makeEmptyState(pieces()), PIGEON_HOP_PLIES - 1);
    old.turn = 'white';
    old.rules = { [ID]: 1 };
    old.modifierState[ID] = { plans: { p1: 'b6' } };
    expect(hatofulGambitDef.onPostMove!(old, move('h1', 'h2', 'white')).pieces.get('b6')?.id).toBe('p1');
  });

  it('rules version 2: never announces a hop that would give check', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const state = atPly(makeEmptyState([makePiece('king', 'white', 'h1'), makePiece('king', 'black', 'a8'), makePiece('pigeon', 'white', 'c4', 'p1')]), PIGEON_HOP_PLIES - 3);
      state.prngState = seed;
      state.turn = 'white';
      const announced = hatofulGambitDef.onPostMove!(state, move('h1', 'h2', 'white'));
      for (const to of getPigeonHops(announced).keys()) expect(to).not.toBe('b6');
    }
  });

  it('rules version 2: with the King already in check, a hop may not uncover a second checker', () => {
    // The bishop on h1 checks a8; the Pigeon on a4 blocks the rook on a1. Every hop would add a checker.
    const state = atPly(makeEmptyState([
      makePiece('king', 'white', 'h2'), makePiece('king', 'black', 'a8'), makePiece('bishop', 'white', 'h1'),
      makePiece('rook', 'white', 'a1'), makePiece('pigeon', 'white', 'a4', 'p1'),
    ]), PIGEON_HOP_PLIES - 1);
    expect(safeHops(state, state.pieces.get('a4')!, 'white')).toEqual([]);
  });

  it('a masked Pigeon shows its planned hop only to its owner (MOD-D020)', () => {
    const pieces = [makePiece('king', 'white', 'h1'), makePiece('king', 'black', 'a8'), makePiece('pigeon', 'black', 'd5', 'p1')];
    const state = makeEmptyState(pieces);
    state.activeModifiers = [instance, { id: MODIFIER_IDS.masquerade, name: 'Masquerade', activeFor: 'both' as const, sourceColor: null as never }];
    state.modifierState[ID] = { plans: { p1: 'e3' } };
    expect(state.flags.fullMoveNumber).toBeLessThanOrEqual(6);
    expect(getPigeonHops(state, 'white').size).toBe(0);
    expect(getPigeonHops(state).size).toBe(0);
    expect(getPigeonHops(state, 'black').get('e3')).toBe('black');
    // Masks off: the ring shows again.
    state.activeModifiers = [instance];
    expect(getPigeonHops(state, 'white').get('e3')).toBe('black');
  });
});

describe('Hatoful Gambit with Jump Scare', () => {
  it('hides the hop ring of the viewer\'s own Pigeon in the dark round', () => {
    const pigeon = makePiece('pigeon', 'white', 'd4');
    const state = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), pigeon]);
    state.activeModifiers = [instance, { id: MODIFIER_IDS.jumpScare, name: 'Jump Scare', activeFor: 'both' as const }];
    state.modifierState[ID] = { plans: { [pigeon.id]: 'e6' } };
    state.flags = { ...state.flags, fullMoveNumber: 11 };
    expect(getPigeonHops(state, 'white').size).toBe(0);
    expect(getPigeonHops(state, 'black').size).toBe(0);
    state.flags = { ...state.flags, fullMoveNumber: 9 };
    expect(getPigeonHops(state, 'white').get('e6')).toBe('white');
  });
});
