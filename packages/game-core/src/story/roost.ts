import { ALL_MODIFIERS } from '../modifiers/data';
import {
  addCard,
  addRelic,
  canAfford,
  changeComposure,
  changeFeathers,
  isCurse,
  madness,
  maxRelics,
  POUCH_HELD,
  pouchHeld,
  replaceRelic,
  removeCard,
  runRandom,
  SKIP_CARD_FEATHERS,
  type RunState,
} from './run';
import { roostPrices, towerPool } from './pools';
import { RELIC_IDS } from './relicIds';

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
export function cardRewardOffer(run: RunState, implemented: ReadonlySet<string>, count = 3, costs?: readonly number[], category?: string): [string[], RunState] {
  const pool = towerPool(run.tower);
  const ok = (id: string) => implemented.has(id) && !isCurse(id) && !run.loadout.includes(id) && CARDS.has(id)
    && (!costs || costs.includes(CARDS.get(id)!.cost)) && (!category || CARDS.get(id)!.category === category);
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
  /** The Seed Packet (Tower 3): a pool card the screen keeps hidden until bought. */
  packet?: { id: string; price: number } | null;
}

/** A card's Roost price from its point cost. */
export function cardPrice(run: RunState, cardId: string): number {
  const prices = roostPrices(run.tower).cardByCost;
  const top = prices[5] !== undefined ? 5 : 4;
  const cost = Math.min(top, Math.max(1, CARDS.get(cardId)?.cost ?? 1));
  return cost === 5 ? prices[5]! : prices[cost as 1 | 2 | 3 | 4];
}

/** The Roost's stock: 3 pool cards (never curses, owned or events-only) and 1 relic not held. */
export function rollRoostStock(run: RunState, implemented: ReadonlySet<string>): [RoostStock, RunState] {
  const pool = towerPool(run.tower);
  const cards = pool.cards.filter(id => implemented.has(id) && !isCurse(id) && !run.loadout.includes(id) && !pool.eventsOnly.includes(id));
  const [ids, s1] = drawDistinct(run, cards, 3);
  const relics = pool.roostRelics.filter(id => !run.relics.includes(id));
  const [relic, s2] = drawDistinct(s1, relics, 1);
  const prices = roostPrices(run.tower);
  const stock: RoostStock = { cards: ids.map(id => ({ id, price: cardPrice(run, id) })), relic: relic[0] ? { id: relic[0], price: prices.relic } : null };
  if (prices.seedPacket === undefined) return [stock, s2];
  // The Seed Packet: one more pool card, never one of the three on show.
  const [packet, s3] = drawDistinct(s2, cards.filter(id => !ids.includes(id)), 1);
  return [{ ...stock, packet: packet[0] ? { id: packet[0], price: prices.seedPacket } : null }, s3];
}

/** Buys the Seed Packet: its card is only shown once paid for. */
export function buyPacket(run: RunState, stock: RoostStock): Purchase {
  if (run.status !== 'active') return { run, stock, error: OVER };
  const item = stock.packet;
  if (!item) return { run, stock, error: 'Not in stock.' };
  if (run.loadout.includes(item.id)) return { run, stock, error: 'Already owned.' };
  if (!canAfford(run, item.price)) return { run, stock, error: 'Not enough Feathers.' };
  return { run: addCard(changeFeathers(run, -item.price), item.id), stock: { ...stock, packet: null }, error: null };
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
  const full = run.relics.length >= maxRelics(run);
  if (full && (!replaceId || !run.relics.includes(replaceId))) return { run, stock, error: 'No room for another relic. Pick one to replace.' };
  if (full && pouchHeld(run, replaceId!)) return { run, stock, error: POUCH_HELD };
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
  return changeFeathers(removeCard(run, cardId), sellPrice(run));
}

/** What selling a card pays: the Compost Bin makes it 20 (tower-3.md section 7). */
export function sellPrice(run: RunState): number {
  return run.relics.includes(RELIC_IDS.compostBin) ? COMPOST_BIN_SELL : roostPrices(run.tower).sell;
}

export const COMPOST_BIN_SELL = 20;

/**
 * Repair a card (the Clock Shop, tower-2.md section 6): swap an owned non-curse
 * card for a random pool card with the same cost, not owned, built, and not
 * events-only. Seeded from the run.
 */
export function repairOptions(run: RunState, cardId: string, implemented: ReadonlySet<string>): string[] {
  const pool = towerPool(run.tower);
  const cost = CARDS.get(cardId)?.cost;
  return pool.cards.filter(id => id !== cardId && implemented.has(id) && !isCurse(id) && !run.loadout.includes(id)
    && !pool.eventsOnly.includes(id) && CARDS.get(id)?.cost === cost);
}

export function repairCard(run: RunState, cardId: string, implemented: ReadonlySet<string>): RunState | string {
  if (run.status !== 'active') return OVER;
  const price = roostPrices(run.tower).repair;
  if (price === undefined) return 'This shop does not repair cards.';
  if (!run.loadout.includes(cardId)) return 'Not in your loadout.';
  if (isCurse(cardId)) return 'Curses cannot be repaired.';
  const options = repairOptions(run, cardId, implemented);
  if (!options.length) return 'No card of that cost to swap in.';
  if (!canAfford(run, price)) return 'Not enough Feathers.';
  const [f, next] = runRandom(changeFeathers(run, -price));
  const swap = options[Math.floor(f * options.length)];
  return addCard(removeCard(next, cardId), swap);
}

/**
 * Change of coat (the Cloakroom, tower-4.md section 6): swap an owned non-curse
 * card for a random pool card of the same category, not owned, built, and not
 * events-only. Seeded from the run.
 */
export function recoatOptions(run: RunState, cardId: string, implemented: ReadonlySet<string>): string[] {
  const pool = towerPool(run.tower);
  const category = CARDS.get(cardId)?.category;
  return pool.cards.filter(id => id !== cardId && implemented.has(id) && !isCurse(id) && !run.loadout.includes(id)
    && !pool.eventsOnly.includes(id) && CARDS.get(id)?.category === category);
}

export function recoatCard(run: RunState, cardId: string, implemented: ReadonlySet<string>): RunState | string {
  if (run.status !== 'active') return OVER;
  const price = roostPrices(run.tower).recoat;
  if (price === undefined) return 'This shop does not change coats.';
  if (!run.loadout.includes(cardId)) return 'Not in your loadout.';
  if (isCurse(cardId)) return 'Curses cannot be swapped.';
  const options = recoatOptions(run, cardId, implemented);
  if (!options.length) return 'No card of that category to swap in.';
  if (!canAfford(run, price)) return 'Not enough Feathers.';
  const [f, next] = runRandom(changeFeathers(run, -price));
  return addCard(removeCard(next, cardId), options[Math.floor(f * options.length)]);
}
