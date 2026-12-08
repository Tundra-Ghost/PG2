import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { FRESH_OFFER_RULES, FRESH_ROOST_RULES, newSession, recordContext, type OfferRules, replayRun, stepRun, type RunAction, type RunRecord, type RunSession } from './session';
import { cardRewardOffer, HIDDEN_CARD_MADNESS, rerollRoostCards, rollRoostStock } from './roost';
import { curseRating, isCurse, madness } from './run';
import { towerPool } from './pools';
import { verifyStoryRun } from './verify';
import { snapshotRunPools, SHOP_RUN_VERSION } from './shopPools';
import { NAPKIN_IDS } from './shopIds';
import type { TowerId } from './towers';

const implemented = modifierRegistry.getAll().map(def => def.id);
const ctx = { implemented: new Set(implemented) };

/** Walks the map winning every match and skipping every card, recording each reward offer. */
function playRun(record: RunRecord): { offers: string[][]; record: RunRecord; session: RunSession } {
  let s = replayRun(record).session;
  // Step as the game does (storySave.ts): with the record's own context, so a record without costs uses the legacy costs.
  const runCtx = recordContext(record);
  const offers: string[][] = [];
  const actions: RunAction[] = [];
  for (let i = 0; i < 120 && s.pending.t !== 'over'; i++) {
    const p = s.pending;
    let a: RunAction;
    if (p.t === 'startPick') a = { t: 'start', cardId: p.offer[0] };
    else if (p.t === 'map') {
      const here = s.at ? s.map.floors.flat().find(n => n.id === s.at)! : null;
      a = { t: 'go', nodeId: here ? here.next[0] : s.map.floors[0][0].id };
    } else if (p.t === 'match') a = { t: 'match', result: 'win' };
    else if (p.t === 'reward') {
      offers.push([...p.offer]);
      a = { t: 'reward', cardId: null };
    } else if (p.t === 'relic') a = { t: 'relic', relicId: null };
    else break;
    const step = stepRun(s, a, runCtx);
    if (step.error) break;
    s = step.session;
    actions.push(a);
  }
  return { offers, record: { ...record, actions }, session: s };
}

function record(tower: TowerId, seed: number, offerRules?: OfferRules): RunRecord {
  return {
    version: SHOP_RUN_VERSION, id: `r${seed}`, tower, seed, teachingMap: false, bonuses: {}, implemented,
    ...snapshotRunPools([], false), ...(offerRules ? { offerRules } : {}), actions: [],
  };
}

describe('fresh card offers', () => {
  it('never repeats a card between rewards while unseen pool cards remain, over many runs', () => {
    let rewards = 0;
    for (const tower of [1, 2, 3, 4, 5] as const) {
      for (let seed = 1; seed <= 20; seed++) {
        const { offers, session } = playRun(record(tower, seed, FRESH_OFFER_RULES));
        // Every card a reward could offer this run (Viktor owns only the starting pick).
        const [eligible] = cardRewardOffer({ ...session.run, offered: [] }, ctx.implemented, 100);
        const seen = new Set<string>(newSession(record(tower, seed, FRESH_OFFER_RULES), ctx).run.offered);
        let last: string[] = [];
        for (const offer of offers) {
          rewards++;
          // Within one offer, never the same card twice; never a card from the offer just before.
          expect(new Set(offer).size).toBe(offer.length);
          for (const id of offer) expect(last).not.toContain(id);
          // As many new cards as the unseen pool still holds.
          const unseenLeft = eligible.filter(id => !seen.has(id)).length;
          const fresh = offer.filter(id => !seen.has(id)).length;
          expect(fresh).toBe(Math.min(offer.length, unseenLeft));
          for (const id of offer) seen.add(id);
          last = offer;
        }
        expect(session.run.offered).toBeDefined();
      }
    }
    expect(rewards).toBeGreaterThan(100);
  });

  it('shows new cards first, then the cards offered longest ago, not the last offer straight back', () => {
    let s = newSession(record(1, 7, FRESH_OFFER_RULES), ctx);
    let run = s.run;
    let previous: string[] = [];
    const firstSeen = new Set<string>(run.offered);
    for (let i = 0; i < 40; i++) {
      const [offer, next] = cardRewardOffer(run, ctx.implemented, 3);
      expect(offer).toHaveLength(3);
      for (const id of offer) expect(previous).not.toContain(id);
      previous = offer;
      for (const id of offer) firstSeen.add(id);
      run = next;
    }
    expect(firstSeen.size).toBeGreaterThan(8);
    s = { ...s, run };
    expect(s.run.offered!.length).toBe(new Set(s.run.offered).size);
  });

  it('is the same for the same seed, so saves and the server rebuild it', () => {
    const a = playRun(record(2, 42, FRESH_OFFER_RULES));
    const b = playRun(record(2, 42, FRESH_OFFER_RULES));
    expect(a.offers).toEqual(b.offers);
    const rebuilt = replayRun(JSON.parse(JSON.stringify(a.record)));
    expect(rebuilt.error).toBeNull();
    expect(rebuilt.session).toEqual(a.session);
    // The run check accepts the new rules (a record with no choices yet, as the server issues it).
    expect(verifyStoryRun(record(2, 42, FRESH_OFFER_RULES)).ok).toBe(true);
  });

  it('keeps the old offers for records without offerRules, so old saves rebuild as played', () => {
    const old = playRun(record(1, 3));
    expect(old.session.run.offered).toBeUndefined();
    expect(replayRun(old.record).session).toEqual(old.session);
    // Old rules allow repeats; the new ones change the offers.
    const fresh = playRun(record(1, 3, FRESH_OFFER_RULES));
    expect(fresh.offers[0]).toBeDefined();
  });

  it('at Madness 51+ prefers an outside card not offered yet', () => {
    const s = newSession(record(1, 11, FRESH_OFFER_RULES), ctx);
    // Curses worth Madness 60 or more in the loadout.
    const curses = [...ctx.implemented].filter(id => isCurse(id) && curseRating(id) >= 3).slice(0, 2);
    let run = { ...s.run, loadout: [...s.run.loadout, ...curses] };
    expect(madness(run.loadout)).toBeGreaterThanOrEqual(HIDDEN_CARD_MADNESS);
    const pool = new Set(towerPool(1).cards);
    const outsideSeen: string[] = [];
    for (let i = 0; i < 30; i++) {
      const [offer, next] = cardRewardOffer(run, ctx.implemented, 3);
      run = next;
      outsideSeen.push(...offer.filter(id => !pool.has(id)));
    }
    expect(outsideSeen.length).toBeGreaterThan(3);
    expect(new Set(outsideSeen).size).toBe(outsideSeen.length);
  });

  it('rejects unknown offer rules', () => {
    const bad = { ...record(1, 3), offerRules: 9 } as unknown as RunRecord;
    expect(verifyStoryRun(bad)).toMatchObject({ ok: false, reason: 'The run has unknown offer rules.' });
  });
});

describe('fresh Roost shelf (#812)', () => {
  /** A run after its starting pick and one reward offer, as in the playtest. */
  function afterReward(tower: TowerId, seed: number, rules: OfferRules) {
    const s = newSession(record(tower, seed, rules), ctx);
    const [reward, run] = cardRewardOffer(s.run, ctx.implemented, 3);
    return { run, seen: new Set(run.offered), reward };
  }

  it('shows cards not offered yet this run, and counts them as offered', () => {
    for (const tower of [1, 2, 3, 4, 5] as const) {
      for (let seed = 1; seed <= 20; seed++) {
        const { run, seen } = afterReward(tower, seed, FRESH_ROOST_RULES);
        expect(run.freshRoost).toBe(true);
        const [stock, after] = rollRoostStock(run, ctx.implemented);
        const ids = stock.cards.map(c => c.id);
        expect(ids.length).toBeGreaterThan(0);
        for (const id of ids) expect(seen).not.toContain(id);
        for (const id of ids) expect(after.offered).toContain(id);
        // The next reward does not offer the shelf's cards straight back.
        const [next] = cardRewardOffer(after, ctx.implemented, 3);
        for (const id of next) expect(ids).not.toContain(id);
      }
    }
  });

  it('a reroll also shows unseen cards first', () => {
    const { run } = afterReward(1, 5, FRESH_ROOST_RULES);
    const [stock, after] = rollRoostStock(run, ctx.implemented);
    const [rerolled, last] = rerollRoostCards(after, stock, ctx.implemented);
    for (const c of rerolled.cards) expect(after.offered).not.toContain(c.id);
    for (const c of rerolled.cards) expect(last.offered).toContain(c.id);
  });

  it('runs on offer rules 2 keep the old shelf, so they rebuild as played', () => {
    const { run } = afterReward(1, 5, FRESH_OFFER_RULES);
    expect(run.freshRoost).toBeUndefined();
    const [stock, after] = rollRoostStock(run, ctx.implemented);
    // The shelf is not remembered as offered on the old rules.
    expect(after.offered).toEqual(run.offered);
    expect(stock.cards.length).toBeGreaterThan(0);
  });

  it('a run through Roosts (buying a shelf card, a Scribble when held) rebuilds the same', () => {
    let roosts = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const start = record(seed % 2 ? 1 : 3, seed, FRESH_ROOST_RULES);
      // The run's own context (costs and shop pools), as a replay uses.
      const runCtx = recordContext(start);
      let s = replayRun(start).session;
      const actions: RunAction[] = [];
      const tryStep = (a: RunAction) => {
        const step = stepRun(s, a, runCtx);
        if (step.error) return false;
        s = step.session;
        actions.push(a);
        return true;
      };
      for (let i = 0; i < 200 && s.pending.t !== 'over'; i++) {
        const p = s.pending;
        if (p.t === 'startPick') tryStep({ t: 'start', cardId: p.offer[0] });
        else if (p.t === 'map') {
          const here = s.at ? s.map.floors.flat().find(n => n.id === s.at)! : null;
          const options = here ? here.next.map(id => s.map.floors.flat().find(n => n.id === id)!) : s.map.floors[0];
          const go = options.find(n => n.type === 'roost') ?? options.find(n => n.type === 'tough') ?? options[0];
          if (!go || !tryStep({ t: 'go', nodeId: go.id })) break;
        } else if (p.t === 'match') tryStep({ t: 'match', result: 'win' });
        else if (p.t === 'reward') tryStep({ t: 'reward', cardId: null });
        else if (p.t === 'relic') tryStep({ t: 'relic', relicId: null });
        else if (p.t === 'napkinPick') tryStep({ t: 'pickNapkin', napkinId: p.offer.includes(NAPKIN_IDS.rerollScribble) ? NAPKIN_IDS.rerollScribble : p.offer[0] ?? null });
        else if (p.t === 'discard') tryStep({ t: 'discard', napkinId: p.incoming });
        else if (p.t === 'cart') tryStep({ t: 'leave' });
        else if (p.t === 'perch') tryStep({ t: 'perch', choice: 'recover' }) || tryStep({ t: 'perch', choice: 'scout' });
        else if (p.t === 'event') {
          if (!p.event.choices.some(c => tryStep({ t: 'choose', choiceId: c.id }))) break;
        } else if (p.t === 'roost') {
          roosts++;
          const seen = new Set(s.run.offered);
          if (p.stock.napkins?.some(n => n.id === NAPKIN_IDS.rerollScribble)) tryStep({ t: 'buyNapkin', napkinId: NAPKIN_IDS.rerollScribble });
          if (s.run.napkins?.includes(NAPKIN_IDS.rerollScribble)) tryStep({ t: 'napkin', napkinId: NAPKIN_IDS.rerollScribble });
          if (s.pending.t === 'roost') {
            // Whatever is on the shelf now is remembered as offered.
            for (const c of s.pending.stock.cards) expect(s.run.offered).toContain(c.id);
            const card = s.pending.stock.cards[0];
            if (card) tryStep({ t: 'buyCard', cardId: card.id });
          }
          expect(seen.size).toBeGreaterThan(0);
          tryStep({ t: 'leave' });
        } else break;
      }
      const played = { ...start, actions };
      const rebuilt = replayRun(JSON.parse(JSON.stringify(played)));
      expect(rebuilt.error).toBeNull();
      expect(rebuilt.session).toEqual(s);
    }
    expect(roosts).toBeGreaterThan(5);
  });

  it('rebuilds the same and passes the run check', () => {
    const a = playRun(record(3, 42, FRESH_ROOST_RULES));
    const rebuilt = replayRun(JSON.parse(JSON.stringify(a.record)));
    expect(rebuilt.error).toBeNull();
    expect(rebuilt.session).toEqual(a.session);
    expect(verifyStoryRun(record(3, 42, FRESH_ROOST_RULES)).ok).toBe(true);
  });
});
