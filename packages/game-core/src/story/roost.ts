import { ALL_MODIFIERS } from '../modifiers/data';
import {
  addCard,
  addRelic,
  canAfford,
  changeComposure,
  changeFeathers,
  isCurse,
  madness,
  MAX_RELICS,
  replaceRelic,
  removeCard,
  runRandom,
  SKIP_CARD_FEATHERS,
  type RunState,
} from './run';
import { roostPrices, towerPool } from './pools';

/**
 * Card rewards and the Roost (docs/story/README.md sections 3 and 4,
 * tower-1.md sections 4 and 6). All offers come from the run's PRNG.
 */

const CARDS = new Map(ALL_MODIFIERS.map(card => [card.id, card]));

/** Draws up to `count` distinct ids from `ids` with the run's PRNG. */
function drawDistinct(run: RunState, ids: readonly string[], count: number): [string[], RunState] {
  const left = [...ids];
  const out: string[] = [];
  let state = run;
  while (out.length < count && left.length) {
    const [f, next] = runRandom(state);
    state = next;
    out.push(left.splice(Math.floor(f * left.length), 1)[0]);
  }
  return [out, state];
}

/** Madness at which rewards may offer one card from outside the pool (README section 6). */
export const HIDDEN_CARD_MADNESS = 51;

/**
 * A match reward: pick 1 of 3. Never a curse, an owned card, an unbuilt card,
 * or a Roost-or-events-only card. At Madness 51+, one of the three may be
 * any built card from outside the pool.
 */
export function cardRewardOffer(run: RunState, implemented: ReadonlySet<string>, count = 3): [string[], RunState] {
  const pool = towerPool(run.tower);
  const ok = (id: string) => implemented.has(id) && !isCurse(id) && !run.loadout.includes(id) && CARDS.has(id);
  const inPool = pool.cards.filter(id => ok(id) && !pool.notReward.includes(id) && !pool.eventsOnly.includes(id));
  let state = run;
  let hidden: string[] = [];
  if (madness(run.loadout) >= HIDDEN_CARD_MADNESS) {
    const outside = ALL_MODIFIERS.map(c => c.id).filter(id => ok(id) && !pool.cards.includes(id));
    const [f, next] = runRandom(state);
    state = next;
    if (f < 0.5) [hidden, state] = drawDistinct(state, outside, 1);
  }
  const [picked, after] = drawDistinct(state, inPool, count - hidden.length);
  if (!hidden.length) return [picked, after];
  // The outside card goes in a seeded slot, so its place never gives it away.
  const [f, last] = runRandom(after);
  const offer = [...picked];
  offer.splice(Math.floor(f * (offer.length + 1)), 0, hidden[0]);
  return [offer, last];
}

/** Takes a reward card. */
export function takeRewardCard(run: RunState, offer: readonly string[], cardId: string): RunState {
  return offer.includes(cardId) ? addCard(run, cardId) : run;
}

/** Skips the reward for Feathers. */
export function skipReward(run: RunState): RunState {
  return changeFeathers(run, SKIP_CARD_FEATHERS);
}

export interface RoostStock {
  cards: { id: string; price: number }[];
  relic: { id: string; price: number } | null;
}

/** A card's Roost price from its point cost. */
export function cardPrice(run: RunState, cardId: string): number {
  const prices = roostPrices(run.tower).cardByCost;
  const cost = Math.min(4, Math.max(1, CARDS.get(cardId)?.cost ?? 1)) as 1 | 2 | 3 | 4;
  return prices[cost];
}

/** The Roost's stock: 3 pool cards (never curses, owned or events-only) and 1 relic not held. */
export function rollRoostStock(run: RunState, implemented: ReadonlySet<string>): [RoostStock, RunState] {
  const pool = towerPool(run.tower);
  const cards = pool.cards.filter(id => implemented.has(id) && !isCurse(id) && !run.loadout.includes(id) && !pool.eventsOnly.includes(id));
  const [ids, s1] = drawDistinct(run, cards, 3);
  const relics = pool.roostRelics.filter(id => !run.relics.includes(id));
  const [relic, s2] = drawDistinct(s1, relics, 1);
  const price = roostPrices(run.tower).relic;
  return [{ cards: ids.map(id => ({ id, price: cardPrice(run, id) })), relic: relic[0] ? { id: relic[0], price } : null }, s2];
}

export interface Purchase {
  run: RunState;
  stock: RoostStock;
  /** Why it did not go through, or null. */
  error: string | null;
}

const OVER = 'The run is over.';

export function buyCard(run: RunState, stock: RoostStock, cardId: string): Purchase {
  if (run.status !== 'active') return { run, stock, error: OVER };
  const item = stock.cards.find(c => c.id === cardId);
  if (!item) return { run, stock, error: 'Not in stock.' };
  if (run.loadout.includes(cardId)) return { run, stock, error: 'Already owned.' };
  if (!canAfford(run, item.price)) return { run, stock, error: 'Not enough Feathers.' };
  const next = addCard(changeFeathers(run, -item.price), cardId);
  return { run: next, stock: { ...stock, cards: stock.cards.filter(c => c.id !== cardId) }, error: null };
}

/** Buys the relic. With 3 held, `replaceId` names the one it replaces (README section 5). */
export function buyRelic(run: RunState, stock: RoostStock, replaceId?: string): Purchase {
  if (run.status !== 'active') return { run, stock, error: OVER };
  if (!stock.relic) return { run, stock, error: 'Not in stock.' };
  if (run.relics.includes(stock.relic.id)) return { run, stock, error: 'Already held.' };
  if (!canAfford(run, stock.relic.price)) return { run, stock, error: 'Not enough Feathers.' };
  const full = run.relics.length >= MAX_RELICS;
  if (full && (!replaceId || !run.relics.includes(replaceId))) return { run, stock, error: 'No room for another relic. Pick one to replace.' };
  const paid = changeFeathers(run, -stock.relic.price);
  const next = full ? replaceRelic(paid, replaceId!, stock.relic.id) : addRelic(paid, stock.relic.id);
  return { run: next, stock: { ...stock, relic: null }, error: null };
}

/** The price to remove a curse now: it rises with each removal this run. */
export function curseRemovalPrice(run: RunState, discount = 0): number {
  const p = roostPrices(run.tower);
  return Math.max(0, p.curseRemoval + p.curseRemovalStep * run.curseRemovals - discount);
}

/** Removes a curse for Feathers. `discount` is Sweeping Up's 10. */
export function removeCurse(run: RunState, cardId: string, discount = 0): RunState | string {
  if (run.status !== 'active') return OVER;
  if (!run.loadout.includes(cardId) || !isCurse(cardId)) return 'Not a curse in your loadout.';
  const price = curseRemovalPrice(run, discount);
  if (!canAfford(run, price)) return 'Not enough Feathers.';
  return { ...removeCard(changeFeathers(run, -price), cardId), curseRemovals: run.curseRemovals + 1 };
}

/** The juice box: recover 1 Composure. */
export function buyComposure(run: RunState): RunState | string {
  if (run.status !== 'active') return OVER;
  const price = roostPrices(run.tower).composure;
  if (run.composure >= run.maxComposure) return 'Composure is full.';
  if (!canAfford(run, price)) return 'Not enough Feathers.';
  return changeComposure(changeFeathers(run, -price), 1);
}

/** Sells a card. Curses cannot be sold. */
export function sellCard(run: RunState, cardId: string): RunState | string {
  if (run.status !== 'active') return OVER;
  if (!run.loadout.includes(cardId)) return 'Not in your loadout.';
  if (isCurse(cardId)) return 'Curses cannot be sold.';
  return changeFeathers(removeCard(run, cardId), roostPrices(run.tower).sell);
}
