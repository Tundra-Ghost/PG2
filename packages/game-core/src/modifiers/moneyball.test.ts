import { describe, expect, it } from 'vitest';
import './index';
import { chessEngine } from '../engine/ChessEngine';
import { getAbilityChoices, getAbilityOptions } from '../engine/abilities';
import type { GameState, Piece } from '../engine/types';
import { MODIFIER_IDS } from './ids';
import { MAX_DROPS, getMoneyballLedger, moneyballDropsLeft } from './definitions/moneyball';
import { makeEmptyState, makePiece, move } from './testHelpers';
import { PIGEON_HOP_PLIES } from './definitions/hatoful-gambit';

const ID = MODIFIER_IDS.moneyball;
const moneyball = { id: ID, name: 'Moneyball', activeFor: 'both' as const, sourceColor: 'white' as const };

function withMoneyball(state: GameState, tokens = 0, pool: string[] = [], drops?: number): GameState {
  state.activeModifiers = [moneyball];
  if (tokens > 0 || drops !== undefined) state.modifierState[ID] = { white: { tokens, pool, ...(drops !== undefined ? { drops } : {}) } };
  return state;
}

describe('Moneyball', () => {
  it('earns a token when the owner loses a piece, capped at 1', () => {
    let state = withMoneyball(makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('knight', 'white', 'd5'),
      makePiece('bishop', 'white', 'c4'),
      makePiece('king', 'black', 'h8'),
      makePiece('pawn', 'black', 'e6'),
    ]));
    state.turn = 'black';
    state = chessEngine.applyMove(state, move('e6', 'd5', 'black'));
    expect(getMoneyballLedger(state, 'white')).toEqual({ tokens: 1, pool: ['knight'] });
    expect(getMoneyballLedger(state, 'black').tokens).toBe(0);
    // A second loss adds to the pool but not past one token.
    state = chessEngine.applyMove(state, move('e1', 'e2', 'white'));
    state = chessEngine.applyMove(state, move('d5', 'c4', 'black'));
    expect(getMoneyballLedger(state, 'white')).toEqual({ tokens: 1, pool: ['knight', 'bishop'] });
  });

  it('lets the King drop a lost piece, costing the token and the turn', () => {
    let state = withMoneyball(makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('king', 'black', 'h8'),
    ]), 1, ['knight']);
    const option = getAbilityOptions(state, 'a1').find(o => o.modifierId === ID)!;
    expect(option.status).toBe('1 token, 2 drops left');
    expect(option.targets).toContain('d3');
    expect(getAbilityChoices(state, 'a1', 'd3', ID)).toEqual(['knight']);

    state = chessEngine.applyMove(state, move('a1', 'd3', 'white', { ability: ID, dropType: 'knight' }));
    expect(state.pieces.get('d3')).toMatchObject({ type: 'knight', color: 'white' });
    expect(state.pieces.get('a1')?.type).toBe('king');
    expect(state.turn).toBe('black');
    expect(getMoneyballLedger(state, 'white')).toEqual({ tokens: 0, pool: [], drops: 1 });
    expect(moneyballDropsLeft(state, 'white')).toBe(1);
    expect(state.moveHistory[state.moveHistory.length - 1]?.notation).toBe('N@d3');
  });

  it('refuses drops that give check and pawn drops on the back ranks', () => {
    const state = withMoneyball(makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('king', 'black', 'e4'),
    ]), 1, ['knight', 'pawn']);
    // A knight on d2 or f2 would check the e4 king.
    expect(getAbilityChoices(state, 'a1', 'd2', ID)).toEqual(['pawn']);
    expect(getAbilityChoices(state, 'a1', 'f2', ID)).toEqual(['pawn']);
    expect(getAbilityChoices(state, 'a1', 'c1', ID)).toEqual(['knight']);
    const bad = chessEngine.validateMove(state, move('a1', 'd2', 'white', { ability: ID, dropType: 'knight' }));
    expect(bad.valid).toBe(false);
  });

  it('drops only on the owner first three ranks', () => {
    const white = withMoneyball(makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('king', 'black', 'h8'),
    ]), 1, ['rook']);
    const targets = getAbilityOptions(white, 'a1').find(o => o.modifierId === ID)!.targets;
    expect(targets.length).toBeGreaterThan(0);
    expect(targets.every(sq => '123'.includes(sq[1]))).toBe(true);
    expect(getAbilityChoices(white, 'a1', 'd4', ID)).toEqual([]);
    expect(chessEngine.validateMove(white, move('a1', 'd5', 'white', { ability: ID, dropType: 'rook' })).valid).toBe(false);

    const black = withMoneyball(makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('king', 'black', 'h8'),
    ]));
    black.activeModifiers = [{ ...moneyball, sourceColor: 'black' }];
    black.modifierState[ID] = { black: { tokens: 1, pool: ['rook'] } };
    black.turn = 'black';
    const blackTargets = getAbilityOptions(black, 'h8').find(o => o.modifierId === ID)!.targets;
    expect(blackTargets.length).toBeGreaterThan(0);
    expect(blackTargets.every(sq => '678'.includes(sq[1]))).toBe(true);
    expect(chessEngine.validateMove(black, move('h8', 'd4', 'black', { ability: ID, dropType: 'rook' })).valid).toBe(false);
  });

  it('has no targets without a token, and none for the other side', () => {
    const state = withMoneyball(makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('king', 'black', 'h8'),
    ]));
    expect(getAbilityOptions(state, 'a1').find(o => o.modifierId === ID)?.targets).toEqual([]);
    state.turn = 'black';
    expect(getAbilityOptions(state, 'h8').find(o => o.modifierId === ID)).toBeUndefined();
  });

  it('allows 2 drops a game: after the second, no more Tokens', () => {
    expect(MAX_DROPS).toBe(2);
    let state = withMoneyball(makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('bishop', 'white', 'c2'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'c8'),
    ]), 1, ['knight', 'rook'], 1);
    state = chessEngine.applyMove(state, move('a1', 'e3', 'white', { ability: ID, dropType: 'knight' }));
    expect(getMoneyballLedger(state, 'white')).toEqual({ tokens: 0, pool: ['rook'], drops: 2 });
    expect(state.eventHistory[state.eventHistory.length - 1].message).toMatch(/last drop/);
    // A later loss earns nothing: the bishop is gone, no token, no event.
    const events = state.eventHistory.length;
    state = chessEngine.applyMove(state, move('c8', 'c2', 'black'));
    expect(state.pieces.get('c2')).toMatchObject({ type: 'rook', color: 'black' });
    expect(getMoneyballLedger(state, 'white')).toEqual({ tokens: 0, pool: ['rook', 'bishop'], drops: 2 });
    expect(state.eventHistory.slice(events).some(e => e.modifierId === ID)).toBe(false);
    const option = getAbilityOptions(state, 'a1').find(o => o.modifierId === ID)!;
    expect(option.status).toBe('no drops left');
    expect(option.targets).toEqual([]);
    // No token, so no drop is offered or allowed.
    expect(chessEngine.validateMove(state, move('a1', 'd3', 'white', { ability: ID, dropType: 'rook' })).valid).toBe(false);
  });

  it('King safety: a drop must not leave the owner in check, and only a blocking drop answers a check', () => {
    // The black rook on e8 checks the white King on e1. Dropping off the e-file leaves the check: illegal.
    const state = withMoneyball(makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'e8'),
    ]), 1, ['knight'], 0);
    state.activeModifiers = [moneyball];
    expect(chessEngine.isInCheck(state, 'white')).toBe(true);
    expect(chessEngine.validateMove(state, move('e1', 'a3', 'white', { ability: ID, dropType: 'knight' })).valid).toBe(false);
    // Dropping on e2 or e3 blocks the rook: legal (a knight on e3 does not check h8).
    expect(chessEngine.validateMove(state, move('e1', 'e3', 'white', { ability: ID, dropType: 'knight' })).valid).toBe(true);
  });

  it('old games (rules version 1) have no drop cap', () => {
    let state = withMoneyball(makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('bishop', 'white', 'c2'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'c8'),
    ]), 1, ['knight', 'rook'], 5);
    state.rules = { [ID]: 1 };
    expect(moneyballDropsLeft(state, 'white')).toBeNull();
    expect(getAbilityOptions(state, 'a1').find(o => o.modifierId === ID)!.status).toBe('1 token');
    state = chessEngine.applyMove(state, move('a1', 'e3', 'white', { ability: ID, dropType: 'knight' }));
    expect(state.pieces.get('e3')).toMatchObject({ type: 'knight', color: 'white' });
    // Another loss still earns a token under the old rule.
    state = chessEngine.applyMove(state, move('c8', 'c2', 'black'));
    expect(getMoneyballLedger(state, 'white').tokens).toBe(1);
    // The same ledger under today's rules: 5 drops are past the cap.
    expect(moneyballDropsLeft({ ...state, rules: undefined, modifierState: { [ID]: { white: { tokens: 1, pool: ['rook'], drops: 5 } } } }, 'white')).toBe(0);
  });

  it('interaction: Peer Pressure. A forced pawn capture blocks the drop, and no drop is spent', () => {
    const state = withMoneyball(makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('pawn', 'white', 'd4'),
      makePiece('king', 'black', 'h8'),
      makePiece('knight', 'black', 'e5'),
    ]), 1, ['rook'], 0);
    state.activeModifiers = [moneyball, { id: MODIFIER_IDS.peerPressure, name: 'Peer Pressure', activeFor: 'both' as const, sourceColor: 'white' as const }];
    expect(chessEngine.validateMove(state, move('a1', 'c3', 'white', { ability: ID, dropType: 'rook' })).valid).toBe(false);
    expect(moneyballDropsLeft(state, 'white')).toBe(2);
    const next = chessEngine.applyMove(state, move('d4', 'e5', 'white'));
    expect(getMoneyballLedger(next, 'white')).toMatchObject({ tokens: 1, drops: 0 });
  });
});

describe('Moneyball counts pieces other cards take (rules version 3)', () => {
  const blackMoneyball = { ...moneyball, sourceColor: 'black' as const };
  const berserker = { id: MODIFIER_IDS.berserker, name: 'BOY.', activeFor: 'both' as const, sourceColor: 'white' as const };
  const reject = { id: MODIFIER_IDS.rejectQueen, name: 'Reject Queen, Embrace Knight', activeFor: 'both' as const, sourceColor: 'white' as const };
  const hatoful = { id: MODIFIER_IDS.hatofulGambit, name: 'Hatoful Gambit', activeFor: 'both' as const, sourceColor: 'white' as const };

  /** White's rook takes d4 and its second capture takes d6: Black loses both. */
  function chain(extra: Piece, card: { id: string; name: string; activeFor: 'both'; sourceColor: 'white' }, rules?: Record<string, number>): GameState {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      extra,
      makePiece('king', 'black', 'h8'),
      makePiece('knight', 'black', 'd4'),
      makePiece('bishop', 'black', 'd6'),
    ]);
    state.activeModifiers = [card, blackMoneyball];
    if (rules) state.rules = rules;
    return chessEngine.applyMove(state, move('d1', 'd4', 'white'));
  }

  it('a Berserker chain: the second piece goes on the list too', () => {
    const rook = { ...makePiece('rook', 'white', 'd1'), isBerserker: true };
    const today = chain(rook, berserker);
    expect(today.pieces.get('d6')).toMatchObject({ type: 'rook', color: 'white' });
    // The order follows the cards' hooks; drops and Napkins look pieces up by type.
    const ledger = getMoneyballLedger(today, 'black');
    expect(ledger.tokens).toBe(1);
    // The chain's own event comes before the Token it earned.
    expect(today.eventHistory[today.eventHistory.length - 1]?.modifierId).toBe(ID);
    expect([...ledger.pool].sort()).toEqual(['bishop', 'knight']);
    // Version 2 counted only the move's own capture.
    const old = chain({ ...rook }, berserker, { [ID]: 2 });
    expect(getMoneyballLedger(old, 'black')).toEqual({ tokens: 1, pool: ['knight'] });
  });

  it('a Reject Queen chain: the second piece goes on the list too', () => {
    const rook = { ...makePiece('rook', 'white', 'd1'), hasPromotionChain: true };
    const today = chain(rook, reject);
    expect(today.pieces.get('d6')).toMatchObject({ type: 'rook', color: 'white' });
    // The order follows the cards' hooks; drops and Napkins look pieces up by type.
    const ledger = getMoneyballLedger(today, 'black');
    expect(ledger.tokens).toBe(1);
    // The chain's own event comes before the Token it earned.
    expect(today.eventHistory[today.eventHistory.length - 1]?.modifierId).toBe(ID);
    expect([...ledger.pool].sort()).toEqual(['bishop', 'knight']);
    const old = chain({ ...rook }, reject, { [ID]: 2 });
    expect(getMoneyballLedger(old, 'black')).toEqual({ tokens: 1, pool: ['knight'] });
  });

  /** A white Pigeon on d4 hops to e6, where a black knight stands, on the next ply. */
  function hop(rules?: Record<string, number>): GameState {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('pigeon', 'white', 'd4', 'p1'),
      makePiece('king', 'black', 'a8'),
      makePiece('knight', 'black', 'e6'),
    ]);
    state.activeModifiers = [hatoful, blackMoneyball];
    if (rules) state.rules = rules;
    state.modifierState[MODIFIER_IDS.hatofulGambit] = { plans: { p1: 'e6' } };
    state.moveHistory = Array.from({ length: PIGEON_HOP_PLIES - 1 }, () => ({
      move: move('a2', 'a3', 'white'),
      pieceMoved: makePiece('pawn', 'white', 'a2'),
      notation: 'a3',
    }));
    state.turn = 'black';
    return chessEngine.applyMove(state, move('a8', 'a7', 'black'));
  }

  it('a Pigeon hop that takes a piece earns a Token', () => {
    const today = hop();
    expect(today.pieces.get('e6')).toMatchObject({ type: 'pigeon', color: 'white' });
    expect(getMoneyballLedger(today, 'black')).toEqual({ tokens: 1, pool: ['knight'] });
    // The hop shows first, then the Token it earned.
    const titles = today.eventHistory.map(e => e.modifierId);
    expect(titles.indexOf(MODIFIER_IDS.hatofulGambit)).toBeLessThan(titles.indexOf(ID));
    const old = hop({ [ID]: 2 });
    expect(old.pieces.get('e6')).toMatchObject({ type: 'pigeon', color: 'white' });
    expect(getMoneyballLedger(old, 'black')).toEqual({ tokens: 0, pool: [] });
  });
});

describe('Moneyball: only a piece the enemy takes earns a Token (rules version 3)', () => {
  const owned = (color: 'white' | 'black') => ({ ...moneyball, sourceColor: color });
  const card = (id: string, name: string) => ({ id, name, activeFor: 'both' as const, sourceColor: 'white' as const });
  const pool = (state: GameState, color: 'white' | 'black') => getMoneyballLedger(state, color);

  function ventInto(occupant: 'white' | 'black', rules?: Record<string, number>) {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('knight', 'white', 'b1'),
      makePiece('bishop', occupant, 'f6'),
      makePiece('king', 'black', 'h8'),
    ]);
    state.activeModifiers = [{ id: MODIFIER_IDS.ventTiles, name: 'Vent Tiles', activeFor: 'both', sourceColor: null }, owned('white'), owned('black')];
    if (rules) state.rules = rules;
    state.tiles.set('c3', { square: 'c3', effects: [], isVent: true });
    // Nc3 lands on the vent and jumps to the opposite square, f6.
    return chessEngine.applyMove(state, move('b1', 'c3', 'white'));
  }

  it('a vent jump that takes an enemy piece earns its owner a Token', () => {
    const state = ventInto('black');
    expect(state.pieces.get('f6')).toMatchObject({ type: 'knight', color: 'white' });
    expect(pool(state, 'black')).toEqual({ tokens: 1, pool: ['bishop'] });
    // Version 2 did not count it.
    expect(pool(ventInto('black', { [ID]: 2 }), 'black')).toEqual({ tokens: 0, pool: [] });
  });

  it('a vent jump onto your own piece earns nothing', () => {
    const state = ventInto('white');
    expect(state.pieces.get('f6')).toMatchObject({ type: 'knight', color: 'white' });
    expect(pool(state, 'white')).toEqual({ tokens: 0, pool: [] });
  });

  function emperorShot(target: 'white' | 'black', rules?: Record<string, number>) {
    const CANNON = MODIFIER_IDS.forTheEmperor;
    const state = makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('rook', 'white', 'a4'),
      makePiece('queen', target, 'f4'),
      makePiece('king', 'black', 'e8'),
    ]);
    state.activeModifiers = [card(CANNON, 'FOR THE EMPEROR'), owned('white'), owned('black')];
    if (rules) state.rules = rules;
    return chessEngine.applyMove(state, move('a4', 'f4', 'white', { ability: CANNON }));
  }

  it('FOR THE EMPEROR: shooting an enemy piece earns its owner a Token', () => {
    const state = emperorShot('black');
    expect(state.pieces.has('f4')).toBe(false);
    expect(pool(state, 'black')).toEqual({ tokens: 1, pool: ['queen'] });
  });

  it('FOR THE EMPEROR: shooting your own piece earns nothing (version 2 gave a Token)', () => {
    const state = emperorShot('white');
    expect(state.pieces.has('f4')).toBe(false);
    expect(pool(state, 'white')).toEqual({ tokens: 0, pool: [] });
    expect(pool(emperorShot('white', { [ID]: 2 }), 'white')).toEqual({ tokens: 1, pool: ['queen'] });
  });

  it('The Snap: sacrificing your own piece earns nothing', () => {
    const SNAP = MODIFIER_IDS.theSnap;
    const state = makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('knight', 'white', 'b1'),
      makePiece('king', 'black', 'h8'),
    ]);
    state.activeModifiers = [card(SNAP, 'This Is Necessary'), owned('white')];
    const after = chessEngine.applyMove(state, move('b1', 'b1', 'white', { ability: SNAP }));
    expect(after.pieces.has('b1')).toBe(false);
    expect(pool(after, 'white')).toEqual({ tokens: 0, pool: [] });
  });
});
