import { describe, expect, it } from 'vitest';
import '../../modifiers/index';
import type { Move, Piece } from '../../engine/types';
import { makeEmptyState, makePiece } from '../../modifiers/testHelpers';
import { MODIFIER_IDS } from '../../modifiers/ids';
import { getAbilityOptions } from '../../engine/abilities';
import { chessEngine } from '../../engine/ChessEngine';
import { moveRuleHooks, registerMoveRule } from '../../modifiers/move-rules';
import { modifierRegistry } from '../../modifiers/registry';
import { clearDoubleJump, closingTimeRule, floodBlockReason, grantDoubleJump, pendulumOnce, rearmostPawn, snapBack, taxMarkedPawns, WATER_SQUARES } from './oneShot';

const mv = (from: string, to: string, playerColor: 'white' | 'black' = 'white'): Move => ({ from: from as never, to: to as never, playerColor });
const id = (p: Piece) => p.id;

describe('one-shot card effects', () => {
  it('flood: only knights and Kings stop on the water (Tide Goes In)', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('knight', 'white', 'g1'), makePiece('rook', 'white', 'a1'), makePiece('king', 'black', 'e8')]);
    expect(WATER_SQUARES).toContain('a4');
    expect(floodBlockReason(state, WATER_SQUARES, mv('a1', 'a4'))).toMatch(/knights and Kings/);
    expect(floodBlockReason(state, WATER_SQUARES, mv('a1', 'a3'))).toBeNull();
    expect(floodBlockReason(state, WATER_SQUARES, mv('g1', 'f3'))).toBeNull();
    // A side in check may stop on the water: the flood never takes away the answer to a check.
    const checked = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('rook', 'white', 'a4'), makePiece('rook', 'black', 'e8'), makePiece('king', 'black', 'h8')]);
    expect(floodBlockReason(checked, WATER_SQUARES, mv('a4', 'e4'))).toBeNull();
  });

  it('closing time: rooks, Queens and castling are out (Lunch Break both sides)', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('rook', 'white', 'h1'), makePiece('queen', 'black', 'd8'), makePiece('bishop', 'black', 'c8'), makePiece('king', 'black', 'e8')]);
    const rule = closingTimeRule();
    expect(rule.allows(state, mv('h1', 'h5'))).toBe(false);
    expect(rule.allows(state, mv('d8', 'd5', 'black'))).toBe(false);
    expect(rule.allows(state, mv('c8', 'd7', 'black'))).toBe(true);
    expect(rule.allows(state, { ...mv('e1', 'g1'), isCastle: 'kingside' })).toBe(false);
  });

  it('pendulum: the middle turns one step clockwise, once (The Magic Roundabout)', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('knight', 'white', 'd4'), makePiece('pawn', 'black', 'e5'), makePiece('king', 'black', 'h8')]);
    const { state: next, moved } = pendulumOnce(state);
    expect(next.pieces.get('d5')?.type).toBe('knight');
    expect(next.pieces.get('e4')?.type).toBe('pawn');
    expect(moved.sort()).toEqual(['d5', 'e4']);
    expect(state.pieces.get('d4')?.type).toBe('knight');
  });

  it('pendulum never turns a King into check', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'd4'), makePiece('rook', 'black', 'a5'), makePiece('king', 'black', 'h8')]);
    expect(pendulumOnce(state).state.pieces.get('d4')?.type).toBe('king');
  });

  it('snap back: a marked piece returns to its square (Rubber Banding)', () => {
    const bishop = makePiece('bishop', 'white', 'c4');
    const state = makeEmptyState([makePiece('king', 'white', 'g1'), bishop, makePiece('king', 'black', 'g8')]);
    const r = snapBack(state, id(bishop), 'f1');
    expect(r.done).toBe(true);
    expect(r.state.pieces.get('f1')?.type).toBe('bishop');
    expect(snapBack(state, id(bishop), 'g1').done).toBe(false);
    expect(snapBack(state, 'gone', 'f1').reason).toMatch(/gone/);
  });

  it('snap back never opens a line to a King', () => {
    const rook = makePiece('rook', 'white', 'b1');
    const state = makeEmptyState([makePiece('king', 'white', 'e1'), rook, makePiece('rook', 'black', 'a1'), makePiece('king', 'black', 'h8')]);
    // The white rook blocks a1-e1... moving it to b3 would expose the King.
    const r = snapBack(state, id(rook), 'b3');
    expect(r.done).toBe(false);
    expect(r.state.pieces.get('b1')?.type).toBe('rook');
  });

  it('double jump: one side gets Bullet Time until cleared', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), makePiece('knight', 'black', 'g8')]);
    state.turn = 'black';
    expect(getAbilityOptions(state, 'g8')).toHaveLength(0);
    const granted = grantDoubleJump(state, 'black');
    expect(getAbilityOptions(granted, 'g8').some(o => o.modifierId === MODIFIER_IDS.bulletTime)).toBe(true);
    expect(clearDoubleJump(granted).activeModifiers).toEqual(state.activeModifiers);
  });

  it('tax: marked pawns go once, a gone pawn is not replaced, never into check (Death And Taxes)', () => {
    const a2 = makePiece('pawn', 'white', 'a2');
    const h7 = makePiece('pawn', 'black', 'h7');
    const shield = makePiece('pawn', 'black', 'e7');
    const state = makeEmptyState([makePiece('king', 'white', 'e1'), a2, makePiece('pawn', 'white', 'b3'), makePiece('king', 'black', 'e8'), h7, shield, makePiece('rook', 'white', 'e5')]);
    expect(rearmostPawn(state, 'white')?.square).toBe('a2');
    const r = taxMarkedPawns(state, [id(a2), id(shield), 'gone']);
    expect(r.taken).toEqual(['a2']);
    expect(r.missed).toEqual([id(shield), 'gone']);
    expect(r.state.pieces.has('b3')).toBe(true);
    expect(r.state.pieces.has('e7')).toBe(true);
  });

  it('closing time as a boss move rule: cancelled in check', () => {
    registerMoveRule('BOSS-archivist', () => closingTimeRule());
    if (!modifierRegistry.get('BOSS-archivist')) modifierRegistry.registerHidden({ id: 'BOSS-archivist', name: 'Test', category: 'A', pointCost: 0, curseRating: 0, activeFor: 'both', ...moveRuleHooks('BOSS-archivist') });
    const boss = { id: 'BOSS-archivist', name: 'Test', activeFor: 'both' as const, sourceColor: 'black' as const };
    const calm = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('rook', 'white', 'a1'), makePiece('knight', 'white', 'g1'), makePiece('king', 'black', 'e8')]);
    calm.activeModifiers = [boss];
    expect(chessEngine.validateMove(calm, mv('a1', 'a5')).valid).toBe(false);
    expect(chessEngine.validateMove(calm, mv('g1', 'f3')).valid).toBe(true);
    const checked = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('rook', 'white', 'a5'), makePiece('rook', 'black', 'e8'), makePiece('king', 'black', 'h8')]);
    checked.activeModifiers = [boss];
    expect(chessEngine.validateMove(checked, mv('a5', 'e5')).valid).toBe(true);
  });

  it('snap back never leaves a King in check, even one already in check', () => {
    const knight = makePiece('knight', 'white', 'c3');
    const state = makeEmptyState([makePiece('king', 'white', 'e1'), knight, makePiece('rook', 'black', 'e8'), makePiece('king', 'black', 'h8')]);
    expect(snapBack(state, id(knight), 'b1').done).toBe(false);
  });

  it('the tax never opens a line to either King', () => {
    const pawn = makePiece('pawn', 'black', 'h7');
    const state = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('rook', 'black', 'e8'), pawn, makePiece('pawn', 'white', 'e2'), makePiece('king', 'black', 'h8')]);
    // Taking e2 would open the e-file to White's King.
    const white = state.pieces.get('e2')!;
    expect(taxMarkedPawns(state, [id(white)]).taken).toEqual([]);
    expect(taxMarkedPawns(state, [id(pawn)]).taken).toEqual(['h7']);
  });
});
