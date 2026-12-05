import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { newSession, recordContext, stepRun, type RunAction, type RunRecord, type RunSession } from './session';
import { BOON_TABLE } from './boons';
import { NAPKIN_TABLE } from './napkins';
import { BOON_IDS as B, NAPKIN_IDS as N } from './shopIds';
import { boonStock, boonStockable, boonTargetFor, buyBoon, curseJarFeathers, loyaltyPrice, towerBoonPrice } from './boonShop';
import { handLimit } from './napkinHand';
import { maskedShown, rewardCount } from './relics';
import { skipReward } from './roost';
import { overgrownCardShown } from './overgrown';
import { storyMatchSetup } from './verify';
import type { RunState } from './run';
import type { MapNode } from './map';
import type { TowerId } from './towers';

const implemented = modifierRegistry.getAll().map(def => def.id);
const boonPool = BOON_TABLE.map(b => b.id);
const napkinPool = NAPKIN_TABLE.filter(n => n.rarity !== 'rare').map(n => n.id);
const record: RunRecord = { version: 3, id: 'boons', tower: 1, seed: 13579, teachingMap: false, bonuses: {}, implemented, boonPool, napkinPool, housePool: [], actions: [] };
const ctx = recordContext(record);

function begin(): RunSession {
  const s = newSession(record, ctx);
  if (s.pending.t !== 'startPick') throw new Error('no start');
  return stepRun(s, { t: 'start', cardId: s.pending.offer[0] }, ctx).session;
}
const run = (extra: Partial<RunState> = {}): RunState => ({ ...begin().run, feathers: 500, ...extra });
const step = (s: RunSession, a: RunAction) => {
  const r = stepRun(s, a, ctx);
  if (r.error) throw new Error(r.error);
  return r.session;
};

describe('Boon catalog and shop', () => {
  it('21 Boons, no Queen or King Boons', () => {
    expect(BOON_TABLE).toHaveLength(21);
    for (const b of BOON_TABLE) expect((b.targets ?? []).every(t => ['pawn', 'knight', 'bishop', 'rook'].includes(t))).toBe(true);
  });

  it('prices go up by Tower, rounded to the nearest 5', () => {
    const towers: TowerId[] = [1, 2, 3, 4, 5];
    expect(towers.map(t => towerBoonPrice(20, t))).toEqual([20, 20, 25, 25, 30]);
    expect(towers.map(t => towerBoonPrice(35, t))).toEqual([35, 40, 40, 45, 50]);
    expect(towers.map(t => towerBoonPrice(60, t))).toEqual([60, 65, 70, 80, 85]);
  });

  it('Loyalty Stamp Card: 15% off, rounded down to 5', () => {
    expect(loyaltyPrice({ boons: [] }, 40)).toBe(40);
    expect(loyaltyPrice({ boons: [{ id: B.loyaltyStampCard }] }, 40)).toBe(30);
    expect(loyaltyPrice({ boons: [{ id: B.loyaltyStampCard }] }, 100)).toBe(85);
  });

  it('stock never repeats an owned Boon, and respects Board Boon needs', () => {
    const owned = run({ boons: [{ id: B.curseJar }, { id: B.luckyCrumb }] });
    for (let i = 0; i < 30; i++) {
      const [items] = boonStock({ ...owned, shopRng: i * 7919 }, boonPool, 2);
      expect(items).toHaveLength(2);
      expect(new Set(items.map(b => b.id)).size).toBe(2);
      expect(items.some(b => b.id === B.curseJar || b.id === B.luckyCrumb)).toBe(false);
      expect(items.some(b => b.id === B.bothLeavesOut)).toBe(false);
    }
    expect(boonStockable(run({ boons: [{ id: B.foldingLeaf }] }), B.bothLeavesOut)).toBe(true);
    expect(boonStockable(run({ boons: [{ id: B.bothLeavesOut }] }), B.foldingLeaf)).toBe(false);
    expect(boonStockable(run({ maxComposure: 4 }), B.comfyCushion)).toBe(false);
  });

  it('Board Boons: one held; Both Leaves Out replaces Folding Leaf', () => {
    let r = buyBoon(run(), B.foldingLeaf, 35) as RunState;
    expect(r.feathers).toBe(465);
    r = buyBoon(r, B.bothLeavesOut, 60) as RunState;
    expect(r.boons).toEqual([{ id: B.bothLeavesOut }]);
    r = buyBoon(r, B.wetPaint, 20) as RunState;
    expect(r.boons).toEqual([{ id: B.wetPaint }]);
    expect(buyBoon(run({ feathers: 10 }), B.wetPaint, 20)).toBe('Not enough Feathers.');
  });

  it('Piece Boons: a fitting target, one per piece type, mirrored for Black', () => {
    expect(typeof buyBoon(run(), B.knightSchool, 35)).toBe('string');
    expect(typeof buyBoon(run(), B.knightSchool, 35, 'c1')).toBe('string');
    expect(typeof buyBoon(run(), B.stickyFeet, 20, 'd1')).toBe('string');
    expect(typeof buyBoon(run(), B.wetPaint, 20, 'b1')).toBe('string');
    let r = buyBoon(run(), B.trainingWheels, 20, 'e2') as RunState;
    r = buyBoon(r, B.knightSchool, 35, 'g1') as RunState;
    r = buyBoon(r, B.pawnHelmet, 30, 'd2') as RunState;
    expect(r.boons).toEqual([{ id: B.knightSchool, target: 'g1' }, { id: B.pawnHelmet, target: 'd2' }]);
    // Sticky Feet on a knight takes the knight slot.
    r = buyBoon(r, B.stickyFeet, 20, 'b1') as RunState;
    expect(r.boons!.map(b => b.id)).toEqual([B.pawnHelmet, B.stickyFeet]);
    // Spare Pawn takes the pawn slot with no target.
    r = buyBoon(r, B.sparePawn, 45) as RunState;
    expect(r.boons!.map(b => b.id)).toEqual([B.stickyFeet, B.sparePawn]);
    expect(boonTargetFor('b1', 'black')).toBe('b8');
    expect(boonTargetFor('e2', 'black')).toBe('e7');
    expect(boonTargetFor('e2', 'white')).toBe('e2');
  });

  it('Perks K1 to K8', () => {
    const has = (id: string) => run({ boons: [{ id }] });
    // K1 Bigger Tray: +1 card in the draft, same budget.
    const s = begin();
    const node: MapNode = { id: 'f1n0', floor: 1, type: 'match', next: [], content: 'npc:toby' };
    const plain = storyMatchSetup({ ...s, pending: { t: 'match', node, seed: 1 } }, record)!;
    const tray = storyMatchSetup({ ...s, run: has(B.biggerTray), pending: { t: 'match', node, seed: 1 } }, record)!;
    expect(tray.input.limits.count).toBe(plain.input.limits.count + 1);
    expect(tray.input.limits.budget).toBe(plain.input.limits.budget);
    // K3 Second Helping.
    expect(rewardCount(run())).toBe(3);
    expect(rewardCount(has(B.secondHelping))).toBe(4);
    // K4 Lucky Crumb.
    expect(skipReward(run()).feathers).toBe(508);
    expect(skipReward(has(B.luckyCrumb)).feathers).toBe(515);
    // K5 Comfy Cushion.
    const hurt = run({ composure: 2, maxComposure: 3 });
    const cushioned = buyBoon(hurt, B.comfyCushion, 70) as RunState;
    expect([cushioned.composure, cushioned.maxComposure]).toEqual([3, 4]);
    // K6 Card Sleeve.
    expect(handLimit(has(B.cardSleeve))).toBe(8);
    // K7 Weather Vane.
    expect(maskedShown(run())).toBe(false);
    expect(maskedShown(has(B.weatherVane))).toBe(true);
    expect(overgrownCardShown(run())).toBe(false);
    expect(overgrownCardShown(has(B.weatherVane))).toBe(true);
    // K8 Curse Jar.
    expect(curseJarFeathers(run(), 3)).toBe(0);
    expect(curseJarFeathers(has(B.curseJar), 2)).toBe(6);
    expect(curseJarFeathers(has(B.curseJar), 6)).toBe(12);
  });

  it('the Roost has a Boon shelf of 2 and 2 Napkins; buying works with a Coupon', () => {
    let s = begin();
    s = { ...s, run: { ...s.run, feathers: 200, napkins: [N.coupon] }, pending: { t: 'map' } };
    const roostNode = s.map.floors.flat().find(n => n.type === 'roost')!;
    s = step({ ...s, at: null, map: { ...s.map, floors: [[{ ...roostNode, floor: 1 }], ...s.map.floors.slice(1)] } }, { t: 'go', nodeId: roostNode.id });
    if (s.pending.t !== 'roost') throw new Error('not roost');
    const stock = s.pending.stock;
    expect(stock.boons).toHaveLength(2);
    expect(stock.napkins).toHaveLength(2);
    const boon = stock.boons!.find(b => !BOON_TABLE.find(d => d.id === b.id)!.targets) ?? stock.boons![0];
    const target = BOON_TABLE.find(d => d.id === boon.id)!.targets ? { target: { pawn: 'e2', knight: 'b1', bishop: 'c1', rook: 'a1' }[BOON_TABLE.find(d => d.id === boon.id)!.targets![0]] } : {};
    s = step(s, { t: 'napkin', napkinId: N.coupon });
    const before = s.run.feathers;
    s = step(s, { t: 'boon', boonId: boon.id, ...target });
    expect(s.run.feathers).toBe(before - Math.ceil(boon.price / 10) * 5);
    expect(s.run.boons!.map(b => b.id)).toContain(boon.id);
    if (s.pending.t !== 'roost') throw new Error('not roost');
    expect(s.pending.stock.boons).toHaveLength(1);
    expect(stepRun(s, { t: 'boon', boonId: boon.id }, ctx).error).not.toBeNull();
    const napkin = s.pending.stock.napkins![0];
    const left = s.run.feathers;
    s = step(s, { t: 'buyNapkin', napkinId: napkin.id });
    expect(s.run.feathers).toBe(left - napkin.price);
    expect(s.run.napkins).toEqual([napkin.id]);
  });

  it('the Bread Cart follows a Tough Match win: 1 Boon and 1 Napkin, then the map', () => {
    let s = begin();
    s = { ...s, run: { ...s.run, feathers: 300 } };
    const node: MapNode = { id: 'f3n0', floor: 3, type: 'tough', next: [], content: 'npc:coach-plover' };
    s = step({ ...s, at: node.id, pending: { t: 'match', node, seed: 5 } }, { t: 'match', result: 'win' });
    s = step(s, { t: 'reward', cardId: null });
    if (s.pending.t === 'relic') s = step(s, { t: 'relic', relicId: null });
    s = step(s, { t: 'pickNapkin', napkinId: null });
    expect(s.pending.t).toBe('cart');
    if (s.pending.t !== 'cart') return;
    expect(s.pending.boon).not.toBeNull();
    expect(s.pending.napkin).not.toBeNull();
    const napkin = s.pending.napkin!;
    // A Coupon can be played at the Cart.
    s = { ...s, run: { ...s.run, napkins: [N.coupon] } };
    s = step(s, { t: 'napkin', napkinId: N.coupon });
    const purse = s.run.feathers;
    s = step(s, { t: 'buyNapkin', napkinId: napkin.id });
    expect(s.run.feathers).toBe(purse - Math.ceil(napkin.price / 10) * 5);
    expect(s.pending.t === 'cart' && s.pending.napkin).toBeNull();
    expect(step(s, { t: 'leave' }).pending.t).toBe('map');
    // Skipping pays nothing.
    expect(step(s, { t: 'leave' }).run.feathers).toBe(s.run.feathers);
  });

  it('Napkin prices: Common 12, Uncommon 20, Rare 30', async () => {
    const { napkinPrice } = await import('./boonShop');
    expect(napkinPrice(run(), N.rationCard)).toBe(12);
    expect(napkinPrice(run(), N.spaVoucher)).toBe(20);
    expect(napkinPrice(run(), N.eraser)).toBe(30);
  });
});
