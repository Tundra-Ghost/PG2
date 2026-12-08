import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { MODIFIER_IDS } from '../modifiers/ids';
import { cardCost, isCostTable, runCosts, snapshotCosts, withCosts } from './costs';
import { loadoutPointsLeft, validateLoadoutPicks } from './loadout';
import { cardPrice } from './roost';
import { newSession, recordContext, replayRun, type RunRecord } from './session';
import { simulateStoryRun } from './simulate';
import { verifyStoryRun } from './verify';

const built = modifierRegistry.getAll().map(def => def.id);
const FF = MODIFIER_IDS.freakyFriday;
const HOP = MODIFIER_IDS.hopscotch;
const today = cardCost(FF)!;
/** The costs as they were before a change: Freaky Friday one point cheaper. */
const older = { ...snapshotCosts(built), [FF]: today - 1 };

describe('a Story run keeps the card costs it started with (#472)', () => {
  it('snapshots today\'s costs and reads a run\'s own costs first', () => {
    expect(snapshotCosts([FF])).toEqual({ [FF]: today });
    expect(cardCost(FF, older)).toBe(today - 1);
    expect(withCosts(older, () => cardCost(FF))).toBe(today - 1);
    // Outside the run, and for records without costs: today's.
    expect(cardCost(FF)).toBe(today);
    expect(withCosts(undefined, () => cardCost(FF))).toBe(today);
  });

  it('the loadout budget uses the run\'s costs', () => {
    const limits = { count: 3, budget: today - 1, perCategory: 3 };
    expect(loadoutPointsLeft([FF], limits)).toBe(-1);
    expect(loadoutPointsLeft([FF], limits, [], older)).toBe(0);
    const input = { loadout: [FF], opponentIds: [], limits, implementedIds: new Set(built) };
    expect(validateLoadoutPicks([FF], input).length).toBeGreaterThan(0);
    expect(validateLoadoutPicks([FF], { ...input, costs: older })).toEqual([]);
  });

  it('Roost prices use the run\'s costs while the run steps', () => {
    const record: RunRecord = { version: 2, id: 'c', tower: 2, seed: 5, teachingMap: false, bonuses: {}, implemented: built, costs: older, actions: [] };
    const run = newSession(record, recordContext(record)).run;
    expect(withCosts(older, () => cardPrice(run, FF))).toBeLessThan(cardPrice(run, FF));
  });

  it('a run with its own costs replays and verifies with them', () => {
    const cheap = Object.fromEntries(built.map(id => [id, Math.min(0, cardCost(id) ?? 0)]));
    const record: RunRecord = { version: 2, id: 'cheap', tower: 1, seed: 11, teachingMap: false, bonuses: {}, implemented: built, costs: cheap, actions: [] };
    const played = simulateStoryRun(record, 30).record;
    expect(replayRun(played).error).toBeNull();
    const checked = verifyStoryRun(played);
    expect(checked.ok ? null : checked.reason).toBeNull();
    // Verify really reads the record's costs: with every card at 10 points, the same loadouts no longer fit.
    expect(played.actions.some(a => a.t === 'match' && (a.proof?.cards.length ?? 0) > 0)).toBe(true);
    expect(verifyStoryRun({ ...played, costs: Object.fromEntries(built.map(id => [id, 10])) }).ok).toBe(false);
    // The server compares the opening with the run it issued: costs included.
    const swapped = verifyStoryRun(played, { issued: { ...played, costs: older } });
    expect(swapped.ok).toBe(false);
  }, 60_000);

  it('a record from before costs were kept plays Hopscotch at its old 2, so its loadout still fits', () => {
    expect(cardCost(HOP)).toBe(3);
    const record: RunRecord = { version: 2, id: 'old-hop', tower: 1, seed: 3, teachingMap: false, bonuses: {}, implemented: built, actions: [] };
    const costs = recordContext(record).costs!;
    expect(costs[HOP]).toBe(2);
    // A loadout that filled a 2-point budget with Hopscotch before the change.
    const limits = { count: 3, budget: 2, perCategory: 3 };
    const input = { loadout: [HOP], opponentIds: [], limits, implementedIds: new Set(built) };
    expect(validateLoadoutPicks([HOP], { ...input, costs })).toEqual([]);
    expect(validateLoadoutPicks([HOP], input).length).toBeGreaterThan(0);
  });

  it('a run recorded before costs were kept replays and verifies with the legacy costs', () => {
    const record: RunRecord = { version: 2, id: 'legacy-run', tower: 1, seed: 13, teachingMap: false, bonuses: {}, implemented: built, actions: [] };
    const played = simulateStoryRun(record, 30).record;
    expect(played.costs).toBeUndefined();
    expect(replayRun(played).error).toBeNull();
    const checked = verifyStoryRun(played);
    expect(checked.ok ? null : checked.reason).toBeNull();
  }, 60_000);

  it('rejects a bad cost table', () => {
    expect(isCostTable({ [FF]: 2 }, 400)).toBe(true);
    expect(isCostTable({ [FF]: 2.5 }, 400)).toBe(false);
    expect(isCostTable({ [FF]: 99 }, 400)).toBe(false);
    expect(isCostTable([1], 400)).toBe(false);
    const bad = { version: 2, id: 'x', tower: 1, seed: 1, teachingMap: false, bonuses: {}, implemented: built, costs: { [FF]: 'free' }, actions: [] } as unknown as RunRecord;
    expect(verifyStoryRun(bad).ok).toBe(false);
  });

  it('a record from before costs were kept: today\'s costs, with every card changed since at its old cost', () => {
    const legacy = runCosts({});
    expect(legacy[FF]).toBe(Math.min(2, today));
    // Made dearer on 2026-12-08: a loadout brought before still fits its budget.
    const lowered: Record<string, number> = { [FF]: 2, [MODIFIER_IDS.shellGame]: 3, 'MOD-E009': 5, 'MOD-E010': 4, [HOP]: 2, 'MOD-E008': 4,
      // Phase 2 costs (8 Dec 2026).
      [MODIFIER_IDS.holdMyBread]: 2, [MODIFIER_IDS.berserker]: 4, [MODIFIER_IDS.gottaGoFast]: 2, [MODIFIER_IDS.zergRush]: 3, [MODIFIER_IDS.retaliatorySwipe]: 2 };
    for (const [id, cost] of Object.entries(lowered)) expect(legacy[id]).toBe(cost);
    // Curses made cheaper keep today's lower cost: every loadout built at -1 or -2 still fits at -2 or -3.
    expect(legacy['MOD-B014']).toBe(cardCost('MOD-B014'));
    expect(legacy['MOD-B018']).toBe(cardCost('MOD-B018'));
    expect(legacy[MODIFIER_IDS.shellGame]).toBe(3);
    expect(cardCost(MODIFIER_IDS.shellGame)).toBe(5);
    expect(legacy['MOD-E009']).toBe(5);
    expect(legacy['MOD-E010']).toBe(4);
    expect(legacy['MOD-E008']).toBe(4);
    for (const id of built) if (!(id in lowered)) expect(legacy[id]).toBe(cardCost(id));
    const record: RunRecord = { version: 2, id: 'old', tower: 1, seed: 3, teachingMap: false, bonuses: {}, implemented: built, actions: [] };
    expect(recordContext(record).costs).toEqual(legacy);
    // A run of its own keeps exactly its own.
    expect(runCosts({ costs: older })).toBe(older);
  });

  it('a record from before costs were kept plays the Phase 2 cards at the lower of old and today\'s cost', () => {
    const legacy = runCosts({});
    // Made dearer: the old cost.
    expect(cardCost(MODIFIER_IDS.holdMyBread)).toBe(3);
    expect(legacy[MODIFIER_IDS.holdMyBread]).toBe(2);
    expect(cardCost(MODIFIER_IDS.berserker)).toBe(5);
    expect(legacy[MODIFIER_IDS.berserker]).toBe(4);
    expect(cardCost(MODIFIER_IDS.gottaGoFast)).toBe(4);
    expect(legacy[MODIFIER_IDS.gottaGoFast]).toBe(2);
    expect(cardCost(MODIFIER_IDS.zergRush)).toBe(4);
    expect(legacy[MODIFIER_IDS.zergRush]).toBe(3);
    expect(cardCost(MODIFIER_IDS.retaliatorySwipe)).toBe(3);
    expect(legacy[MODIFIER_IDS.retaliatorySwipe]).toBe(2);
    // Made cheaper: today's lower cost already fits every old loadout.
    expect(legacy[MODIFIER_IDS.overseasHire]).toBe(1);
    expect(legacy[MODIFIER_IDS.hatofulGambit]).toBe(4);
  });

  it('a record from before costs were kept plays Moneyball at its cost before the 8 Dec balance change', () => {
    const legacy = runCosts({});
    expect(cardCost('MOD-E008')).toBe(6);
    expect(legacy['MOD-E008']).toBe(4);
    // Did I Do That? is back at 3 (it went to 6 and back on 8 Dec), so it needs no legacy cost.
    expect(legacy['MOD-C003']).toBe(3);
    // A new run keeps today's costs in its record.
    expect(snapshotCosts(['MOD-E008', 'MOD-C003'])).toEqual({ 'MOD-E008': 6, 'MOD-C003': 3 });
  });
});
