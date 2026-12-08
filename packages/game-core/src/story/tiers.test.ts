import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { ALL_MODIFIERS, type ModifierTier } from '../modifiers/data';
import { modifierRegistry } from '../modifiers/registry';
import { MODIFIER_IDS } from '../modifiers/ids';
import { snapshotCosts } from './costs';
import { cardRewardOffer } from './roost';
import { newSession, recordContext, replayRun, stepRun, type RunRecord, type RunSession } from './session';
import { simulateStoryRun } from './simulate';
import { cardTier, clientTiers, isTierTable, runTiers, snapshotTiers, TIERS_BEFORE_KEPT, withTiers } from './tiers';
import { verifyStoryRun } from './verify';

const built = modifierRegistry.getAll().map(def => def.id);
const HOP = MODIFIER_IDS.hopscotch;
const OH = MODIFIER_IDS.overseasHire;
const implemented = new Set(built);

/** Changes Tiers in the card data itself for the length of `fn`, as a balance change would. */
function withDataTiers<T>(change: (tier: ModifierTier, id: string) => ModifierTier, fn: () => T): T {
  const before = ALL_MODIFIERS.map(card => card.tier);
  try {
    for (const card of ALL_MODIFIERS) (card as { tier: ModifierTier }).tier = change(card.tier, card.id);
    return fn();
  } finally {
    ALL_MODIFIERS.forEach((card, i) => ((card as { tier: ModifierTier }).tier = before[i]));
  }
}

/** Every Tier moved one step (B to A, A to S, S to B): a big balance change. */
const shuffleTiers = (tier: ModifierTier): ModifierTier => (tier === 'B' ? 'A' : tier === 'A' ? 'S' : 'B');

/** Every reward and Roost offer a replayed run showed, in order. */
function offersOf(record: RunRecord): string[][] {
  const ctx = recordContext(record);
  let session: RunSession = newSession(record, ctx);
  const out: string[][] = [];
  for (const action of record.actions) {
    const step = stepRun(session, action, ctx);
    if (step.error) break;
    session = step.session;
    const p = session.pending;
    if (p.t === 'reward') out.push([...p.offer]);
    if (p.t === 'roost') out.push([...p.stock.cards.map(c => c.id)]);
  }
  return out;
}

describe('a Story run keeps the card Tiers it started with', () => {
  it('snapshots today\'s Tiers and reads a run\'s own Tiers first', () => {
    expect(snapshotTiers([HOP, OH])).toEqual({ [HOP]: 'A', [OH]: 'B' });
    expect(cardTier(OH, { [OH]: 'A' })).toBe('A');
    expect(withTiers({ [OH]: 'A' }, () => cardTier(OH))).toBe('A');
    // Outside a run, and for a run without Tiers: today's.
    expect(cardTier(OH)).toBe('B');
    expect(withTiers(undefined, () => cardTier(OH))).toBe('B');
  });

  it('Tower 5 reward offers draw by the run\'s Tiers, not the card data', () => {
    const record: RunRecord = { version: 2, id: 't', tower: 5, seed: 21, teachingMap: false, bonuses: {}, implemented: built, costs: snapshotCosts(built), tiers: snapshotTiers(built), actions: [] };
    const run = newSession(record, recordContext(record)).run;
    const pinned = withTiers(record.tiers, () => cardRewardOffer(run, implemented, 3)[0]);
    // The card data changes: offers read live would change, the run's own do not.
    withDataTiers(shuffleTiers, () => {
      expect(withTiers(record.tiers, () => cardRewardOffer(run, implemented, 3)[0])).toEqual(pinned);
      expect(cardRewardOffer(run, implemented, 3)[0]).not.toEqual(pinned);
      // A "Tier S only" pick too.
      const sOnly = withTiers(record.tiers, () => cardRewardOffer(run, implemented, 3, undefined, undefined, ['S'])[0]);
      for (const id of sOnly) expect(record.tiers![id]).toBe('S');
    });
  });

  it('a Tower 5 run replays and verifies with its own Tiers after the card data changes', () => {
    const record: RunRecord = { version: 2, id: 'pinned', tower: 5, seed: 7, teachingMap: false, bonuses: {}, implemented: built, costs: snapshotCosts(built), tiers: snapshotTiers(built), actions: [] };
    const played = simulateStoryRun(record, 14).record;
    const offers = offersOf(played);
    expect(offers.length).toBeGreaterThan(1);
    withDataTiers(shuffleTiers, () => {
      // Pinned: the same offers, and the proof still checks out.
      expect(offersOf(played)).toEqual(offers);
      expect(replayRun(played).error).toBeNull();
      const checked = verifyStoryRun(played);
      expect(checked.ok ? null : checked.reason).toBeNull();
      // The same run read with the changed data would not be the run that was played.
      const { tiers: _tiers, ...unpinned } = played;
      expect(offersOf({ ...unpinned, actions: played.actions })).not.toEqual(offers);
    });
  }, 120_000);

  it('the server compares the opening with the run it issued: Tiers included', () => {
    const record: RunRecord = { version: 2, id: 'issued', tower: 5, seed: 3, teachingMap: false, bonuses: {}, implemented: built, costs: snapshotCosts(built), tiers: snapshotTiers(built), actions: [] };
    const { actions: _actions, ...issued } = record;
    expect(verifyStoryRun(record, { issued }).ok).toBe(true);
    expect(verifyStoryRun(record, { issued: { ...issued, tiers: { ...issued.tiers, [OH]: 'A' } } }).ok).toBe(false);
    const { tiers: _tiers, ...none } = issued;
    expect(verifyStoryRun(record, { issued: none }).ok).toBe(false);
  });

  it('rejects a bad Tier table', () => {
    expect(isTierTable({ [OH]: 'B' }, 400)).toBe(true);
    expect(isTierTable({ [OH]: 'C' }, 400)).toBe(false);
    expect(isTierTable({ [OH]: 1 }, 400)).toBe(false);
    expect(isTierTable(['B'], 400)).toBe(false);
    expect(isTierTable(Object.fromEntries(built.map(id => [id, 'B'])), 1)).toBe(false);
    const bad = { version: 2, id: 'x', tower: 5, seed: 1, teachingMap: false, bonuses: {}, implemented: built, tiers: { [OH]: 'SSS' }, actions: [] } as unknown as RunRecord;
    expect(verifyStoryRun(bad).ok).toBe(false);
  });
});

describe('a run recorded before Tiers were kept', () => {
  it('reads today\'s Tiers, except Overseas Hire at A and Hopscotch at B when it started before #854', () => {
    expect(cardTier(HOP)).toBe('A');
    expect(cardTier(OH)).toBe('B');
    // No costs: from before 5 Dec, so before Hopscotch went to A.
    const noCosts = runTiers({});
    expect(noCosts[HOP]).toBe('B');
    expect(noCosts[OH]).toBe('A');
    for (const id of built) if (id !== HOP && id !== OH) expect(noCosts[id]).toBe(cardTier(id));
    // Costs kept, Hopscotch at 2: started before #854 (it changed cost and Tier together).
    expect(runTiers({ costs: { ...snapshotCosts(built), [HOP]: 2 } })[HOP]).toBe('B');
    // Hopscotch at 3: started after #854, so already Tier A. Overseas Hire was still A.
    const after = runTiers({ costs: snapshotCosts(built) });
    expect(after[HOP]).toBe('A');
    expect(after[OH]).toBe('A');
    // A run of its own keeps exactly its own.
    const own = snapshotTiers(built);
    expect(runTiers({ tiers: own })).toBe(own);
  });

  it('replays Hopscotch as Tier B: a "Tier B only" pick may offer it', () => {
    const record: RunRecord = { version: 2, id: 'old-hop', tower: 5, seed: 9, teachingMap: false, bonuses: {}, implemented: built, actions: [] };
    const ctx = recordContext(record);
    expect(ctx.tiers![HOP]).toBe('B');
    const run = newSession(record, ctx).run;
    const bOnly = (tiers: typeof ctx.tiers) => withTiers(tiers, () => {
      // Every Tier B card, by asking for more than there are.
      return cardRewardOffer(run, implemented, 400, undefined, undefined, ['B'])[0];
    });
    expect(bOnly(ctx.tiers)).toContain(HOP);
    expect(bOnly(ctx.tiers)).not.toContain(OH);
    expect(bOnly(undefined)).not.toContain(HOP);
    expect(bOnly(undefined)).toContain(OH);
  });

  // Played with an explicit table of the Tiers the game had before they were kept (Overseas Hire A),
  // then read without it: the legacy reading must give exactly the same offers. Seeds where the
  // old Tiers change the offers, so a wrong guess fails.
  it('a run with costs but no Tiers (after #854) replays with Overseas Hire A and Hopscotch A', () => {
    const before = { ...snapshotTiers(built), [OH]: 'A' as const };
    const record: RunRecord = { version: 2, id: 'legacy-costs', tower: 5, seed: 1, teachingMap: false, bonuses: {}, implemented: built, costs: snapshotCosts(built), tiers: before, actions: [] };
    const played = simulateStoryRun(record, 14).record;
    const { tiers: _tiers, ...tierless } = played;
    expect(offersOf(tierless)).toEqual(offersOf(played));
    // The old Tiers matter on this seed: today's would show other offers.
    expect(offersOf({ ...played, tiers: snapshotTiers(built) })).not.toEqual(offersOf(played));
    const checked = verifyStoryRun(tierless);
    expect(checked.ok ? null : checked.reason).toBeNull();
  }, 120_000);

  it('a run with no costs and no Tiers (before #854) replays with Overseas Hire A and Hopscotch B', () => {
    const before = { ...snapshotTiers(built), [OH]: 'A' as const, [HOP]: 'B' as const };
    const record: RunRecord = { version: 2, id: 'legacy-none', tower: 5, seed: 17, teachingMap: false, bonuses: {}, implemented: built, tiers: before, actions: [] };
    const played = simulateStoryRun(record, 14).record;
    const { tiers: _tiers, ...tierless } = played;
    expect(tierless.costs).toBeUndefined();
    expect(offersOf(tierless)).toEqual(offersOf(played));
    expect(offersOf({ ...played, tiers: snapshotTiers(built) })).not.toEqual(offersOf(played));
    const checked = verifyStoryRun(tierless);
    expect(checked.ok ? null : checked.reason).toBeNull();
  }, 120_000);

  it('the frozen table is the game\'s Tiers before they were kept: today\'s, with Overseas Hire still A', () => {
    expect(TIERS_BEFORE_KEPT).toEqual({ ...snapshotTiers(ALL_MODIFIERS.map(c => c.id)), [OH]: 'A' });
  });

  it('the server freezes Tiers into every new run: today\'s for a client that asks, else the ones an old client knows', () => {
    const costs = snapshotCosts(built);
    expect(clientTiers(built, true, costs)).toEqual(snapshotTiers(built));
    const old = clientTiers(built, false, costs);
    expect(old[OH]).toBe('A');
    expect(old[HOP]).toBe('A');
    // Exactly what that client reads for a record without Tiers.
    for (const id of built) expect(old[id]).toBe(runTiers({ costs })[id]);
  });
});
