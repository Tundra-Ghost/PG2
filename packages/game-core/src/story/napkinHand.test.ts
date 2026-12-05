import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { newSession, recordContext, replayRun, stepRun, gainNapkin, type RunAction, type RunRecord, type RunSession } from './session';
import { NAPKIN_TABLE, napkinDef } from './napkins';
import { HAND_LIMIT, handLimit, startingPack } from './napkinHand';
import { BOON_IDS, HOUSE_RULE_IDS } from './shopIds';
import type { MapNode } from './map';

const implemented = modifierRegistry.getAll().map(def => def.id);
const pool = NAPKIN_TABLE.filter(n => n.rarity !== 'rare').map(n => n.id);
const v3 = (seed: number, teachingMap = false): RunRecord => ({
  version: 3, id: `hand-${seed}`, tower: 1, seed, teachingMap, bonuses: {}, implemented,
  boonPool: [], napkinPool: pool, housePool: [], actions: [],
});

function started(record: RunRecord): RunSession {
  const ctx = recordContext(record);
  const s = newSession(record, ctx);
  if (s.pending.t !== 'startPick') throw new Error('no start');
  return stepRun(s, { t: 'start', cardId: s.pending.offer[0] }, ctx).session;
}

function step(s: RunSession, record: RunRecord, action: RunAction): RunSession {
  const r = stepRun(s, action, recordContext(record));
  if (r.error) throw new Error(r.error);
  return r.session;
}

describe('Napkin hand (version 3 runs)', () => {
  it('the starting pack: 5 different Napkins, 3 Common, 1 Uncommon, 1 more', () => {
    for (let seed = 1; seed < 40; seed++) {
      const pack = startingPack(seed, pool);
      expect(pack).toHaveLength(5);
      expect(new Set(pack).size).toBe(5);
      const rarities = pack.map(id => napkinDef(id)!.rarity);
      expect(rarities.slice(0, 3)).toEqual(['common', 'common', 'common']);
      expect(rarities[3]).toBe('uncommon');
    }
  });

  it('same seed, same pack; the pack comes with the starting card', () => {
    const a = started(v3(1234));
    const b = started(v3(1234));
    expect(a.run.napkins).toHaveLength(5);
    expect(a.run.napkins).toEqual(b.run.napkins);
    expect(a.run.napkins).toEqual(startingPack(1234, pool));
    // Before the starting card, the hand is empty.
    expect(newSession(v3(1234), recordContext(v3(1234))).run.napkins).toEqual([]);
  });

  it('the first run is random too: no fixed teaching pack', () => {
    const packs = new Set([11, 22, 33, 44, 55].map(seed => JSON.stringify(started(v3(seed, true)).run.napkins)));
    expect(packs.size).toBeGreaterThan(1);
  });

  it('a rare unlocked Napkin can fill the fifth slot, never a missing one', () => {
    const withRare = [...pool, 'napkin:eraser'];
    const seen = new Set<string>();
    for (let seed = 1; seed < 400; seed++) startingPack(seed, withRare).forEach(id => seen.add(id));
    expect(seen.has('napkin:eraser')).toBe(true);
    expect(startingPack(5, pool).includes('napkin:eraser')).toBe(false);
    expect(startingPack(5, [])).toEqual([]);
  });

  it('version 1 and 2 runs have no hand and no Scribble', () => {
    const v2: RunRecord = { version: 2, id: 'v2', tower: 1, seed: 1234, teachingMap: false, bonuses: {}, implemented, actions: [] };
    const s = started(v2);
    expect(s.run.napkins).toBeUndefined();
    const perch = { ...s, pending: { t: 'perch' } as const };
    expect(stepRun(perch, { t: 'perch', choice: 'scribble' }, recordContext(v2)).error).not.toBeNull();
  });

  it('hand limit 7, 8 with Card Sleeve; a full hand asks for a discard', () => {
    const record = v3(77);
    let s = started(record);
    expect(handLimit(s.run)).toBe(HAND_LIMIT);
    expect(handLimit({ boons: [{ id: BOON_IDS.cardSleeve }] })).toBe(8);
    const seven = pool.slice(0, 7);
    s = { ...s, run: { ...s.run, napkins: seven } };
    const incoming = pool[8];
    const asked = gainNapkin(s, s.run, incoming, { t: 'map' });
    expect(asked.pending).toEqual({ t: 'discard', incoming, next: { t: 'map' } });
    // Throw away an old one: the new one takes its place.
    const swapped = step(asked, record, { t: 'discard', napkinId: seven[2] });
    expect(swapped.run.napkins).toEqual([...seven.slice(0, 2), ...seven.slice(3), incoming]);
    expect(swapped.pending.t).toBe('map');
    // Or throw away the new one.
    const kept = step(asked, record, { t: 'discard', napkinId: incoming });
    expect(kept.run.napkins).toEqual(seven);
    expect(stepRun(asked, { t: 'discard', napkinId: 'napkin:nope' }, recordContext(record)).error).not.toBeNull();
    // With Card Sleeve, the eighth fits.
    const sleeved = { ...s, run: { ...s.run, boons: [{ id: BOON_IDS.cardSleeve }] } };
    expect(gainNapkin(sleeved, sleeved.run, incoming, { t: 'map' }).run.napkins).toHaveLength(8);
  });

  function toughWin(record: RunRecord, elite: boolean): RunSession {
    const s = started(record);
    const node: MapNode = { id: 'f3n0', floor: 3, type: 'tough', next: [], content: 'npc:coach-plover', ...(elite ? { elite: HOUSE_RULE_IDS.blanketFort } : {}) };
    let won = step({ ...s, at: node.id, pending: { t: 'match', node, seed: 5 } }, record, { t: 'match', result: 'win' });
    won = step(won, record, { t: 'reward', cardId: null });
    if (won.pending.t === 'relic') won = step(won, record, { t: 'relic', relicId: null });
    return won;
  }

  it('a Tough Match win offers 2 Napkins, an Elite 3, after the card and relic', () => {
    const record = v3(4321);
    const won = toughWin(record, false);
    expect(won.pending.t).toBe('napkinPick');
    if (won.pending.t !== 'napkinPick') return;
    expect(won.pending.offer).toHaveLength(2);
    const pick = won.pending.offer[1];
    const kept = step(won, record, { t: 'pickNapkin', napkinId: pick });
    expect(kept.run.napkins).toEqual([...won.run.napkins!, pick]);
    // The Bread Cart comes next when it has stock; with no Boons in the pool it holds a Napkin.
    expect(kept.pending.t).toBe('cart');
    expect(stepRun(won, { t: 'pickNapkin', napkinId: 'napkin:eraser' }, recordContext(record)).error).not.toBeNull();
    expect(step(won, record, { t: 'pickNapkin', napkinId: null }).run.napkins).toEqual(won.run.napkins);
    const elite = toughWin(record, true);
    expect(elite.pending.t === 'napkinPick' && elite.pending.offer).toHaveLength(3);
  });

  it('Napkin draws never move the run\'s other offers', () => {
    const record = v3(4321);
    const v2: RunRecord = { version: 2, id: 'v2', tower: 1, seed: 4321, teachingMap: false, bonuses: {}, implemented, actions: [] };
    expect(toughWin(record, false).run.rngState).toBe(toughWin(v2, false).run.rngState);
  });

  it('Scribble at the Perch: draw 3, keep 1', () => {
    const record = v3(99);
    const s = started(record);
    const at = { ...s, at: 'f2n0', pending: { t: 'perch' } as const };
    const drawn = step(at, record, { t: 'perch', choice: 'scribble' });
    // A run with an empty pool (the shop not live yet) never sees Scribble.
    const empty: RunRecord = { ...record, napkinPool: [] };
    expect(stepRun({ ...started(empty), pending: { t: 'perch' } }, { t: 'perch', choice: 'scribble' }, recordContext(empty)).error).not.toBeNull();
    expect(drawn.pending.t).toBe('napkinPick');
    if (drawn.pending.t !== 'napkinPick') return;
    expect(drawn.pending.offer).toHaveLength(3);
    expect(new Set(drawn.pending.offer).size).toBe(3);
    const kept = step(drawn, record, { t: 'pickNapkin', napkinId: drawn.pending.offer[0] });
    expect(kept.run.napkins).toHaveLength(6);
    expect(kept.pending.t).toBe('map');
  });

  it('a record with hand actions rebuilds the same', () => {
    const record = v3(4321);
    const ctx = recordContext(record);
    let s = newSession(record, ctx);
    const actions: RunAction[] = [];
    const go = (a: RunAction) => {
      const r = stepRun(s, a, ctx);
      expect(r.error).toBeNull();
      s = r.session;
      actions.push(a);
    };
    if (s.pending.t === 'startPick') go({ t: 'start', cardId: s.pending.offer[0] });
    expect(replayRun({ ...record, actions }).session).toEqual(s);
  });
});
