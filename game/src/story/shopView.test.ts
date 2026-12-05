import { describe, expect, it } from 'vitest';
import { BOON_IDS, COUPON_FLAG, NAPKIN_IDS } from '@pigeon-chess/game-core';
import { boonOnSquare, boonReplaces, boonTargets, boonTile, napkinTile, RARITY_SHAPE, shortRule } from './shopView';

const run = (over: Partial<{ boons: { id: string; target?: string }[]; feathers: number; flags: string[] }> = {}) => ({ boons: [], feathers: 50, flags: [], ...over });

describe('Story shop screens', () => {
  it('a tile shows the first sentence, the whole rule, the price and a rarity shape', () => {
    const tile = boonTile(run(), { id: BOON_IDS.knightSchool, price: 35 })!;
    expect(tile.name).toBe('Knight School');
    expect(tile.short).toBe('Your chosen knight may also step one square straight to an empty square.');
    expect(tile.rule).toContain('No captures that way.');
    expect(tile.price).toBe(35);
    expect(RARITY_SHAPE[tile.rarity]).toBe('diamond');
    expect(tile.blocked).toBeNull();
  });

  it('cannot buy without the Feathers, and a Coupon halves the price', () => {
    expect(boonTile(run({ feathers: 10 }), { id: BOON_IDS.knightSchool, price: 35 })!.blocked).toBe('Not enough Feathers');
    const coupon = boonTile(run({ feathers: 20, flags: [COUPON_FLAG] }), { id: BOON_IDS.knightSchool, price: 35 })!;
    expect(coupon.price).toBe(20);
    expect(coupon.fullPrice).toBe(35);
    expect(coupon.blocked).toBeNull();
  });

  it('Piece Boons list the starting squares they fit; Spare Pawn and Board Boons need no piece', () => {
    expect(boonTargets(BOON_IDS.knightSchool)).toEqual(['b1', 'g1']);
    expect(boonTargets(BOON_IDS.stickyFeet).sort()).toEqual(['a1', 'b1', 'c1', 'f1', 'g1', 'h1']);
    expect(boonTargets(BOON_IDS.trainingWheels)).toHaveLength(8);
    expect(boonTargets(BOON_IDS.sparePawn)).toEqual([]);
    expect(boonTargets(BOON_IDS.wetPaint)).toEqual([]);
  });

  it('says what a purchase replaces: the Board Boon held, or the Boon in the same piece slot', () => {
    expect(boonReplaces(run({ boons: [{ id: BOON_IDS.wetPaint }] }), BOON_IDS.picnicBlanket)).toBe('Wet Paint');
    const held = run({ boons: [{ id: BOON_IDS.knightSchool, target: 'b1' }] });
    expect(boonReplaces(held, BOON_IDS.stickyFeet, 'g1')).toBe('Knight School on b1');
    expect(boonReplaces(held, BOON_IDS.stickyFeet, 'a1')).toBeNull();
    expect(boonReplaces(run({ boons: [{ id: BOON_IDS.trainingWheels, target: 'e2' }] }), BOON_IDS.sparePawn)).toBe('Training Wheels on e2');
    expect(boonTile(run({ boons: [{ id: BOON_IDS.wetPaint }] }), { id: BOON_IDS.breadcrumbTrail, price: 15 })!.replaces).toBe('Wet Paint');
    expect(boonOnSquare(held, 'b1')).toBe('Knight School');
    expect(boonOnSquare(held, 'g1')).toBeNull();
  });

  it('Napkin tiles say when they are played', () => {
    const tile = napkinTile(run(), { id: NAPKIN_IDS.pepTalk, price: 12 })!;
    expect(tile.kind).toBe('napkin');
    expect(tile.rule.startsWith('Match Napkin')).toBe(true);
  });

  it('cuts a rule at its first sentence', () => {
    expect(shortRule('One. Two.')).toBe('One.');
    expect(shortRule('No full stop')).toBe('No full stop');
    expect(shortRule('+1 max cards in the loadout draft. The budget does not change.')).toBe('+1 max cards in the loadout draft.');
  });
});
