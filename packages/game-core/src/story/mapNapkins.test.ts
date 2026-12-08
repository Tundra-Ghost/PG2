import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { newSession, recordContext, replayRun, stepRun, type RunAction, type RunRecord, type RunSession } from './session';
import { NAPKIN_TABLE } from './napkins';
import { NAPKIN_IDS as N } from './shopIds';
import { COUPON_FLAG, couponPrice, SCOUT_NOTE_PREFIX, scoutNoteShows } from './mapNapkins';
import { isCurse } from './run';
import { canGo } from './session';
import { ALL_MODIFIERS } from '../modifiers/data';
import { cardCost } from './costs';
import type { MapNode } from './map';

const implemented = modifierRegistry.getAll().map(def => def.id);
const pool = NAPKIN_TABLE.map(n => n.id);
const record: RunRecord = {
  version: 3, id: 'map-napkins', tower: 1, seed: 2468, teachingMap: false, bonuses: {}, implemented,
  boonPool: [], napkinPool: pool, housePool: [], actions: [],
};
const ctx = recordContext(record);

function begin(hand: string[]): RunSession {
  const s = newSession(record, ctx);
  if (s.pending.t !== 'startPick') throw new Error('no start');
  const started = stepRun(s, { t: 'start', cardId: s.pending.offer[0] }, ctx).session;
  return { ...started, run: { ...started.run, napkins: hand } };
}

function play(s: RunSession, napkinId: string, target?: string): RunSession {
  const r = stepRun(s, { t: 'napkin', napkinId, ...(target ? { target } : {}) }, ctx);
  if (r.error) throw new Error(r.error);
  return r.session;
}

const refused = (s: RunSession, napkinId: string, target?: string) => stepRun(s, { t: 'napkin', napkinId, ...(target ? { target } : {}) }, ctx).error;

describe('Map Napkins N16 to N25', () => {
  it('only a Napkin in hand, only a Map Napkin, only on a version 3 run', () => {
    const s = begin([N.rationCard]);
    expect(refused(s, N.spaVoucher)).not.toBeNull();
    expect(refused({ ...s, run: { ...s.run, napkins: [N.pepTalk] } }, N.pepTalk)).not.toBeNull();
    const v2: RunRecord = { version: 2, id: 'v2', tower: 1, seed: 1, teachingMap: false, bonuses: {}, implemented, actions: [] };
    expect(stepRun({ ...s, run: { ...s.run } }, { t: 'napkin', napkinId: N.rationCard }, recordContext(v2)).error).not.toBeNull();
    // Not during a match.
    const node: MapNode = { id: 'f1n0', floor: 1, type: 'match', next: [] };
    expect(refused({ ...s, pending: { t: 'match', node, seed: 1 } }, N.rationCard)).not.toBeNull();
  });

  it('Ration Card: +15 Feathers, used up', () => {
    const s = begin([N.rationCard, N.rationCard]);
    const after = play(s, N.rationCard);
    expect(after.run.feathers).toBe(s.run.feathers + 15);
    expect(after.run.napkins).toEqual([N.rationCard]);
  });

  it('Scout Note: marks the next floor', () => {
    const s = begin([N.scoutNote]);
    expect(play(s, N.scoutNote).run.flags).toContain(`${SCOUT_NOTE_PREFIX}1`);
    expect(scoutNoteShows(play(s, N.scoutNote).run, 1)).toBe(true);
    expect(scoutNoteShows(s.run, 1)).toBe(false);
    const higher = { ...s, at: s.map.floors[2][0].id };
    expect(play(higher, N.scoutNote).run.flags).toContain(`${SCOUT_NOTE_PREFIX}4`);
  });

  it('Reroll Scribble: a new card reward, or new Roost cards; not on the map', () => {
    const s = begin([N.rerollScribble]);
    expect(refused(s, N.rerollScribble)).not.toBeNull();
    const reward = { ...s, pending: { t: 'reward', offer: implemented.filter(id => !isCurse(id)).slice(0, 3), relicOffer: null, skipPays: true } as const };
    const rerolled = play(reward, N.rerollScribble);
    expect(rerolled.pending.t === 'reward' && rerolled.pending.offer).toHaveLength(3);
    expect(rerolled.run.rngState).not.toBe(s.run.rngState);
    const stock = { cards: [{ id: 'x', price: 10 }], relic: { id: 'r', price: 40 } };
    const roost = play({ ...s, pending: { t: 'roost', stock } }, N.rerollScribble);
    // One card left after buying: the reroll shows one.
    expect(roost.pending.t === 'roost' && roost.pending.stock.cards).toHaveLength(1);
    expect(refused({ ...s, pending: { t: 'roost', stock: { cards: [], relic: null } } }, N.rerollScribble)).not.toBeNull();
    if (roost.pending.t !== 'roost') throw new Error('not roost');
    expect(roost.pending.stock.relic).toEqual(stock.relic);
    expect(roost.pending.stock.cards.map(c => c.id)).not.toContain('x');
  });

  it('Coupon: the next Roost purchase costs half, rounded up to 5', () => {
    expect(couponPrice(25)).toBe(15);
    expect(couponPrice(40)).toBe(20);
    expect(couponPrice(15)).toBe(10);
    const s = begin([N.coupon, N.coupon]);
    const card = implemented.find(id => !isCurse(id) && !s.run.loadout.includes(id))!;
    const stock = { cards: [{ id: card, price: 30 }], relic: null };
    const couponed = play({ ...s, run: { ...s.run, feathers: 100 }, pending: { t: 'roost', stock } }, N.coupon);
    expect(couponed.run.flags).toContain(COUPON_FLAG);
    expect(refused(couponed, N.coupon)).not.toBeNull();
    const bought = stepRun(couponed, { t: 'buyCard', cardId: card }, ctx).session;
    expect(bought.run.feathers).toBe(85);
    expect(bought.run.flags).not.toContain(COUPON_FLAG);
  });

  it('Fortune Cookie: draw 2, keep 1, then back where it was played', () => {
    const s = begin([N.fortuneCookie]);
    const drawn = play(s, N.fortuneCookie);
    if (drawn.pending.t !== 'napkinPick') throw new Error('no pick');
    expect(drawn.pending.offer).toHaveLength(2);
    expect(drawn.pending.next).toEqual({ t: 'map' });
    const kept = stepRun(drawn, { t: 'pickNapkin', napkinId: drawn.pending.offer[0] }, ctx).session;
    expect(kept.run.napkins).toEqual([drawn.pending.offer[0]]);
    expect(kept.pending.t).toBe('map');
  });

  it('Spa Voucher: +1 Composure, not past the max', () => {
    const s = begin([N.spaVoucher]);
    expect(refused(s, N.spaVoucher)).toBe('Composure is full.');
    const hurt = { ...s, run: { ...s.run, composure: s.run.maxComposure - 1 } };
    expect(play(hurt, N.spaVoucher).run.composure).toBe(s.run.maxComposure);
  });

  it('Shortcut Map: the next step may go to any node on the next floor', () => {
    let s = begin([N.shortcutMap]);
    expect(refused(s, N.shortcutMap)).not.toBeNull();
    s = stepRun(s, { t: 'go', nodeId: s.map.floors[0][0].id }, ctx).session;
    s = { ...s, pending: { t: 'map' } };
    const far = s.map.floors[1].find(n => !s.map.floors[0][0].next.includes(n.id));
    const mapped = play(s, N.shortcutMap);
    if (far) {
      expect(canGo(s, far.id)).toBe(false);
      expect(canGo(mapped, far.id)).toBe(true);
    }
    expect(canGo(mapped, s.map.floors[1][0].id)).toBe(true);
  });

  it('Trade-In: a loadout card for a random card of the same cost', () => {
    const s = begin([N.tradeIn]);
    const card = s.run.loadout[0];
    expect(refused(s, N.tradeIn)).not.toBeNull();
    const traded = play(s, N.tradeIn, card);
    expect(traded.run.loadout).not.toContain(card);
    expect(traded.run.loadout).toHaveLength(1);
    // This record keeps no costs, so the run plays legacy costs (story/costs.ts): compare at the run's own costs.
    expect(cardCost(traded.run.loadout[0], ctx.costs)).toBe(cardCost(card, ctx.costs));
    expect(traded.run.feathers).toBe(s.run.feathers);
  });

  it('Eraser: removes one curse, free', () => {
    const curse = ALL_MODIFIERS.find(c => isCurse(c.id) && implemented.includes(c.id))!.id;
    const s = begin([N.eraser]);
    const cursed = { ...s, run: { ...s.run, loadout: [...s.run.loadout, curse] } };
    expect(refused(cursed, N.eraser, s.run.loadout[0])).not.toBeNull();
    const erased = play(cursed, N.eraser, curse);
    expect(erased.run.loadout).toEqual(s.run.loadout);
    expect(erased.run.curseRemovals).toBe(0);
  });

  function lost(hand: string[], result: 'loss' | 'draw' = 'loss', type: MapNode['type'] = 'match'): RunSession {
    let s = begin(hand);
    const node: MapNode = { ...s.map.floors[0][0], type };
    s = stepRun({ ...s, at: node.id, pending: { t: 'match', node, seed: 3 } }, { t: 'match', result }, ctx).session;
    return s;
  }

  it('Rain Check: replays a lost or drawn match with a new seed; Composure is not lost', () => {
    const s = lost([N.rainCheck, N.rationCard]);
    const before = begin([]);
    expect(s.run.composure).toBe(before.run.composure - 1);
    const again = play(s, N.rainCheck);
    expect(again.pending.t).toBe('match');
    if (again.pending.t !== 'match') return;
    expect(again.pending.seed).not.toBe(3);
    expect(again.run.composure).toBe(before.run.composure);
    expect(again.run.floor).toBe(before.run.floor);
    expect(again.run.feathers).toBe(before.run.feathers);
    expect(again.run.napkins).toEqual([N.rationCard]);
    expect(play(lost([N.rainCheck], 'draw'), N.rainCheck).pending.t).toBe('match');
  });

  it('Rain Check: only as the very next action, never after a win or a boss', () => {
    const s = lost([N.rainCheck, N.rationCard]);
    expect(refused(play(s, N.rationCard), N.rainCheck)).not.toBeNull();
    expect(refused(lost([N.rainCheck], 'win' as never), N.rainCheck)).not.toBeNull();
    expect(refused(begin([N.rainCheck]), N.rainCheck)).not.toBeNull();
    // A drawn boss replays by itself; a Rain Check has nothing to answer.
    expect(refused(lost([N.rainCheck], 'draw', 'boss'), N.rainCheck)).not.toBeNull();
  });

  it('records with Map Napkins rebuild exactly', () => {
    let s = newSession(record, ctx);
    const actions: RunAction[] = [];
    const go = (a: RunAction) => {
      const r = stepRun(s, a, ctx);
      if (r.error) return false;
      s = r.session;
      actions.push(a);
      return true;
    };
    if (s.pending.t === 'startPick') go({ t: 'start', cardId: s.pending.offer[0] });
    for (const id of [...(s.run.napkins ?? [])]) go({ t: 'napkin', napkinId: id, target: s.run.loadout[0] });
    expect(actions.length).toBeGreaterThan(1);
    expect(replayRun({ ...record, actions }).session).toEqual(s);
  });
});
