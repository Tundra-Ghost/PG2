import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { ALL_MODIFIERS } from '../modifiers/data';
import { MODIFIER_IDS } from '../modifiers/ids';
import { modifierRegistry } from '../modifiers/registry';
import { endRun, startRun, isCurse, type RunState } from './run';
import { TOWER_1_POOL } from './pools';
import {
  curseOptions,
  buyCard,
  buyComposure,
  buyRelic,
  cardPrice,
  cardRewardOffer,
  curseRemovalPrice,
  removeCurse,
  rollRoostStock,
  sellCard,
  skipReward,
  takeRewardCard,
} from './roost';

const built = new Set(modifierRegistry.getAll().map(def => def.id));
const run = (over: Partial<RunState> = {}): RunState => ({ ...startRun({ tower: 1, seed: 99 }), ...over });

describe('Tower 1 pool', () => {
  it('only lists real cards', () => {
    const ids = new Set(ALL_MODIFIERS.map(c => c.id));
    for (const id of TOWER_1_POOL.cards) expect(ids.has(id)).toBe(true);
  });
});

describe('card rewards', () => {
  it('offers 3 distinct pool cards, seeded', () => {
    const [a] = cardRewardOffer(run(), built);
    const [b] = cardRewardOffer(run(), built);
    expect(a).toEqual(b);
    expect(new Set(a).size).toBe(3);
    for (const id of a) expect(TOWER_1_POOL.cards).toContain(id);
  });

  it('never offers curses, owned, unbuilt, Roost-only or events-only cards', () => {
    const owned = [MODIFIER_IDS.crabRave, MODIFIER_IDS.hopscotch];
    const unbuilt = new Set([...built].filter(id => id !== MODIFIER_IDS.theBirds));
    for (let seed = 0; seed < 200; seed++) {
      const [offer] = cardRewardOffer(run({ seed, rngState: seed, loadout: owned }), unbuilt);
      for (const id of offer) {
        expect(isCurse(id)).toBe(false);
        expect(owned).not.toContain(id);
        expect(id).not.toBe(MODIFIER_IDS.theBirds);
        expect(id).not.toBe(MODIFIER_IDS.hatchery);
        expect(id).not.toBe(MODIFIER_IDS.gerald);
      }
    }
  });

  it('at Madness 51+ sometimes offers one card from outside the pool', () => {
    const cursed = [MODIFIER_IDS.blessYou, 'MOD-B001', 'MOD-B006'];
    let outside = 0;
    for (let seed = 0; seed < 100; seed++) {
      const [offer] = cardRewardOffer(run({ rngState: seed, loadout: cursed }), built);
      expect(offer).toHaveLength(3);
      outside += offer.filter(id => !TOWER_1_POOL.cards.includes(id)).length;
    }
    expect(outside).toBeGreaterThan(0);
    for (let seed = 0; seed < 50; seed++) {
      const [offer] = cardRewardOffer(run({ rngState: seed }), built);
      expect(offer.every(id => TOWER_1_POOL.cards.includes(id))).toBe(true);
    }
  });

  it('skipping pays 8 Feathers', () => {
    expect(skipReward(run()).feathers).toBe(18);
  });
});

describe('the Roost', () => {
  it('prices cards by point cost', () => {
    expect(cardPrice(run(), MODIFIER_IDS.monumentToGerald)).toBe(15);
    expect(cardPrice(run(), MODIFIER_IDS.crabRave)).toBe(30);
    expect(cardPrice(run(), MODIFIER_IDS.hatchery)).toBe(38);
  });

  it('stocks 3 cards and a relic from the seed, never curses or owned cards', () => {
    const r = run({ loadout: [MODIFIER_IDS.crabRave] });
    const [a] = rollRoostStock(r, built);
    const [b] = rollRoostStock(r, built);
    expect(a).toEqual(b);
    expect(a.cards).toHaveLength(3);
    expect(a.relic?.price).toBe(40);
    for (const c of a.cards) {
      expect(isCurse(c.id)).toBe(false);
      expect(c.id).not.toBe(MODIFIER_IDS.crabRave);
    }
  });

  it('buys a card, which leaves stock; refuses without Feathers', () => {
    const [stock] = rollRoostStock(run(), built);
    const item = stock.cards[0];
    expect(buyCard(run(), stock, item.id).error).toBe('Not enough Feathers.');
    const bought = buyCard(run({ feathers: 100 }), stock, item.id);
    expect(bought.error).toBeNull();
    expect(bought.run.feathers).toBe(100 - item.price);
    expect(bought.run.loadout).toContain(item.id);
    expect(bought.stock.cards.map(c => c.id)).not.toContain(item.id);
  });

  it('buys a relic only with room', () => {
    const [stock] = rollRoostStock(run(), built);
    expect(buyRelic(run({ feathers: 50 }), stock).run.relics).toEqual([stock.relic!.id]);
    expect(buyRelic(run({ feathers: 50, relics: ['x', 'y', 'z'] }), stock).error).toMatch(/No room for another relic/);
  });

  it('curse removal costs 25, then 10 more each time', () => {
    let r = run({ feathers: 100, loadout: [MODIFIER_IDS.blessYou, MODIFIER_IDS.conscientiousObjector] });
    expect(curseRemovalPrice(r)).toBe(25);
    r = removeCurse(r, MODIFIER_IDS.blessYou) as RunState;
    expect(r.feathers).toBe(75);
    expect(curseRemovalPrice(r)).toBe(35);
    expect(curseRemovalPrice(r, 10)).toBe(25);
    expect(removeCurse(r, MODIFIER_IDS.crabRave)).toBe('Not a curse in your loadout.');
  });

  it('sells a card for 10, never a curse', () => {
    const r = run({ loadout: [MODIFIER_IDS.crabRave, MODIFIER_IDS.blessYou] });
    expect((sellCard(r, MODIFIER_IDS.crabRave) as RunState).feathers).toBe(20);
    expect(sellCard(r, MODIFIER_IDS.blessYou)).toBe('Curses cannot be sold.');
  });

  it('the juice box recovers 1 Composure for 30', () => {
    expect(buyComposure(run({ feathers: 40 }))).toBe('Composure is full.');
    const r = buyComposure(run({ feathers: 40, composure: 2 })) as RunState;
    expect(r).toMatchObject({ composure: 3, feathers: 10 });
  });

  it('an ended run cannot shop', () => {
    const ended = endRun(run({ feathers: 200, composure: 2, loadout: [MODIFIER_IDS.blessYou, MODIFIER_IDS.crabRave] }), 'abandoned');
    const [stock] = rollRoostStock(run(), built);
    expect(buyCard(ended, stock, stock.cards[0].id).error).toBe('The run is over.');
    expect(buyRelic(ended, stock).error).toBe('The run is over.');
    expect(removeCurse(ended, MODIFIER_IDS.blessYou)).toBe('The run is over.');
    expect(buyComposure(ended)).toBe('The run is over.');
    expect(sellCard(ended, MODIFIER_IDS.crabRave)).toBe('The run is over.');
  });

  it('a fourth relic replaces one Viktor picks, or is refused', () => {
    const [stock] = rollRoostStock(run(), built);
    const full = run({ feathers: 50, relics: ['x', 'y', 'z'] });
    expect(buyRelic(full, stock).error).toMatch(/Pick one to replace/);
    const r = buyRelic(full, stock, 'y');
    expect(r.error).toBeNull();
    expect(r.run.relics).toEqual(['x', stock.relic!.id, 'z']);
    expect(r.run.feathers).toBe(10);
  });

  it('the juice box needs 30 Feathers', () => {
    expect(buyComposure(run({ feathers: 29, composure: 2 }))).toBe('Not enough Feathers.');
  });
});

describe('offer edge cases', () => {
  it('a short pool gives a short offer and stock', () => {
    const few = new Set([MODIFIER_IDS.crabRave, MODIFIER_IDS.hopscotch]);
    const [offer] = cardRewardOffer(run(), few);
    expect([...offer].sort()).toEqual([...few].sort());
    const [stock] = rollRoostStock(run(), few);
    expect(stock.cards).toHaveLength(2);
  });

  it('takeRewardCard only takes a card from the offer', () => {
    const [offer] = cardRewardOffer(run(), built);
    expect(takeRewardCard(run(), offer, offer[1]).loadout).toEqual([offer[1]]);
    expect(takeRewardCard(run(), offer, 'MOD-B001').loadout).toEqual([]);
  });

  it('offers at most one outside card, in any slot', () => {
    const cursed = [MODIFIER_IDS.blessYou, 'MOD-B001', 'MOD-B006'];
    const slots = new Set<number>();
    for (let seed = 0; seed < 200; seed++) {
      const [offer] = cardRewardOffer(run({ rngState: seed, loadout: cursed }), built);
      const outside = offer.map((id, i) => (TOWER_1_POOL.cards.includes(id) ? -1 : i)).filter(i => i >= 0);
      expect(outside.length).toBeLessThanOrEqual(1);
      outside.forEach(i => slots.add(i));
    }
    expect(slots.size).toBeGreaterThan(1);
  });
});

describe('Story curses and the capture streak', () => {
  it('never offers Whack-A-Mole: it needs a draft with the streak on, and a Story loadout could never start', () => {
    const implemented = new Set(modifierRegistry.getAll().map(def => def.id));
    expect(curseOptions(run(), implemented, [1, 2, 3])).not.toContain(MODIFIER_IDS.whackAMole);
    expect(curseOptions(run(), implemented, [1, 2, 3]).length).toBeGreaterThan(0);
  });
});
