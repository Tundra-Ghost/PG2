import { prngStep } from '../engine/prng';
import type { RunState } from './run';
import { napkinDef } from './napkins';
import { BOON_IDS, RARITY_WEIGHTS, type ShopRarity } from './shopIds';

/**
 * Napkin hand rules (docs/design/story-run-shop.md section 3): the starting
 * pack, the hand limit and seeded draws. Pure functions.
 */

export const STARTING_PACK_SIZE = 5;
export const HAND_LIMIT = 7;

/** Mixes the run seed into the shop's own PRNG stream. */
const SHOP_STREAM = 0x5a17c0de;
/** The starting pack comes from a stream of its own, so it is the same whatever else the run does. */
const PACK_STREAM = 0x6e61706b;

/** The shop stream's first state for a run seed. */
export function shopRngStart(seed: number): number {
  return Math.imul(seed | 0, 0x9e3779b1) ^ SHOP_STREAM;
}

/** Napkins Viktor may hold: 7, or 8 with Card Sleeve (K6). */
export function handLimit(run: Pick<RunState, 'boons'>): number {
  return HAND_LIMIT + (run.boons?.some(b => b.id === BOON_IDS.cardSleeve) ? 1 : 0);
}

const rarityOf = (id: string): ShopRarity => napkinDef(id)?.rarity ?? 'common';

type Rng = { state: number };

function next(rng: Rng): number {
  const [f, state] = prngStep(rng.state);
  rng.state = state;
  return f;
}

/** One id from `left`, by rarity weight. Removes it from `left`. */
function weightedTake(left: string[], rng: Rng): string | null {
  if (!left.length) return null;
  const total = left.reduce((sum, id) => sum + RARITY_WEIGHTS[rarityOf(id)], 0);
  let roll = next(rng) * total;
  for (let i = 0; i < left.length; i++) {
    roll -= RARITY_WEIGHTS[rarityOf(left[i])];
    if (roll < 0) return left.splice(i, 1)[0];
  }
  return left.pop()!;
}

/** One id of a rarity from `left`, evenly; falls back to a weighted draw when that rarity has none left. */
function takeOf(left: string[], rarity: ShopRarity, rng: Rng): string | null {
  const of = left.filter(id => rarityOf(id) === rarity);
  if (!of.length) return weightedTake(left, rng);
  const pick = of[Math.floor(next(rng) * of.length)];
  left.splice(left.indexOf(pick), 1);
  return pick;
}

/**
 * The starting pack (section 3.2): 3 Common, 1 Uncommon and 1 more by the
 * rarity weights, no duplicates. Drawn from the run seed alone, every run,
 * the first one too. A small pool gives a smaller pack.
 */
export function startingPack(seed: number, pool: readonly string[]): string[] {
  const rng: Rng = { state: Math.imul(seed | 0, 0x85ebca6b) ^ PACK_STREAM };
  const left = [...pool];
  const out: string[] = [];
  const plan: (ShopRarity | null)[] = ['common', 'common', 'common', 'uncommon', null];
  for (const rarity of plan) {
    const pick = rarity ? takeOf(left, rarity, rng) : weightedTake(left, rng);
    if (pick) out.push(pick);
  }
  return out;
}

/**
 * `count` different Napkins from the pool by rarity weight, from the run's shop
 * stream. Returns them with the run moved on. Used for picks, Scribble and stock.
 */
export function drawNapkins(run: RunState, pool: readonly string[], count: number): [string[], RunState] {
  const rng: Rng = { state: run.shopRng ?? shopRngStart(run.seed) };
  const left = [...pool];
  const out: string[] = [];
  while (out.length < count && left.length) out.push(weightedTake(left, rng)!);
  return [out, { ...run, shopRng: rng.state }];
}

/** Whether one more Napkin fits in hand. */
export function handHasRoom(run: RunState): boolean {
  return (run.napkins ?? []).length < handLimit(run);
}

/** Adds a Napkin to the hand. The caller checks the room first (a full hand asks for a discard). */
export function addNapkin(run: RunState, napkinId: string): RunState {
  return { ...run, napkins: [...(run.napkins ?? []), napkinId] };
}

/** Removes one copy of a Napkin from the hand. */
export function removeNapkin(run: RunState, napkinId: string): RunState {
  const hand = [...(run.napkins ?? [])];
  const at = hand.indexOf(napkinId);
  if (at >= 0) hand.splice(at, 1);
  return { ...run, napkins: hand };
}
