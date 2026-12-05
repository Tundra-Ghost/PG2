import { prngStep } from '../engine/prng';
import { changeComposure, changeFeathers, type RunBoon, type RunState } from './run';
import { boonDef, type BoonPieceType } from './boons';
import { napkinDef } from './napkins';
import { BOON_IDS as B, RARITY_WEIGHTS, type ShopRarity } from './shopIds';
import { shopRngStart } from './napkinHand';
import type { TowerId } from './towers';

/**
 * The Boon shop and the Perks (docs/design/story-run-shop.md section 1): prices,
 * stock and buying. Board and Piece Boons only change matches (the engine reads
 * `run.boons`); Perks change the run and are applied here and where noted.
 */

/** Something for sale: a Boon or a Napkin, at its price now. */
export interface ShopItem {
  id: string;
  price: number;
}

export const NAPKIN_PRICES: Readonly<Record<ShopRarity, number>> = { common: 12, uncommon: 20, rare: 30 };
/** The Roost's Boon shelf and Napkin row (sections 1.1 and 3.4). */
export const ROOST_BOONS = 2;
export const ROOST_NAPKINS = 2;
/** Lucky Crumb: skipping a card reward pays this. */
export const LUCKY_CRUMB_FEATHERS = 15;
/** Curse Jar: per curse per match won, at most this a match. */
export const CURSE_JAR_FEATHERS = 3;
export const CURSE_JAR_MAX = 12;
/** Comfy Cushion is not stocked once max Composure is this or more. */
export const COMFY_CUSHION_CAP = 4;

const round5 = (n: number) => Math.round(n / 5) * 5;
const floor5 = (n: number) => Math.floor(n / 5) * 5;

export const hasBoon = (run: Pick<RunState, 'boons'>, id: string): boolean => Boolean(run.boons?.some(b => b.id === id));

/** A Boon's price in a Tower: x1.0 in Tower 1, then x1.1 to x1.4, rounded to the nearest 5. */
export function towerBoonPrice(base: number, tower: TowerId): number {
  return round5(base * (1 + 0.1 * (tower - 1)));
}

/** Loyalty Stamp Card (K2): 15% off at the Roost and the Bread Cart, rounded down to 5. */
export function loyaltyPrice(run: Pick<RunState, 'boons'>, price: number): number {
  return hasBoon(run, B.loyaltyStampCard) ? floor5(price * 0.85) : price;
}

export function boonPrice(run: RunState, id: string): number {
  return loyaltyPrice(run, towerBoonPrice(boonDef(id)?.price ?? 0, run.tower));
}

export function napkinPrice(run: RunState, id: string): number {
  return loyaltyPrice(run, NAPKIN_PRICES[napkinDef(id)?.rarity ?? 'common']);
}

/** Starting squares (as White) of each piece type a Piece Boon may target. */
export const BOON_TARGET_SQUARES: Readonly<Record<BoonPieceType, readonly string[]>> = {
  pawn: ['a2', 'b2', 'c2', 'd2', 'e2', 'f2', 'g2', 'h2'],
  knight: ['b1', 'g1'],
  bishop: ['c1', 'f1'],
  rook: ['a1', 'h1'],
};

function squareType(square: string | undefined): BoonPieceType | null {
  if (!square) return null;
  for (const [type, squares] of Object.entries(BOON_TARGET_SQUARES)) if (squares.includes(square)) return type as BoonPieceType;
  return null;
}

/** The piece slot a held or new Piece Boon takes. */
export function pieceSlotOf(boon: RunBoon): BoonPieceType | null {
  const def = boonDef(boon.id);
  if (def?.slot !== 'piece') return null;
  return def.pieceSlot ?? squareType(boon.target);
}

/** A Piece Boon's target mirrored for Black: b1 becomes b8 (section 1.2). */
export function boonTargetFor(target: string, viktor: 'white' | 'black'): string {
  return viktor === 'white' ? target : `${target[0]}${9 - Number(target.slice(1))}`;
}

/** Whether a Boon may be stocked now: not owned, its needs met, no better Board Boon held. */
export function boonStockable(run: RunState, id: string): boolean {
  const def = boonDef(id);
  if (!def || hasBoon(run, id)) return false;
  if (def.needs && !hasBoon(run, def.needs)) return false;
  // A better version held: Both Leaves Out beats Folding Leaf.
  if ((run.boons ?? []).some(b => boonDef(b.id)?.needs === id)) return false;
  if (id === B.comfyCushion && run.maxComposure >= COMFY_CUSHION_CAP) return false;
  return true;
}

/** Draws up to `count` different stockable Boons by rarity weight, from the shop stream. */
export function boonStock(run: RunState, pool: readonly string[], count: number): [ShopItem[], RunState] {
  let state = run.shopRng ?? shopRngStart(run.seed);
  const left = pool.filter(id => boonStockable(run, id));
  const out: ShopItem[] = [];
  while (out.length < count && left.length) {
    const total = left.reduce((sum, id) => sum + RARITY_WEIGHTS[boonDef(id)!.rarity], 0);
    const [f, next] = prngStep(state);
    state = next;
    let roll = f * total;
    let at = left.length - 1;
    for (let i = 0; i < left.length; i++) {
      roll -= RARITY_WEIGHTS[boonDef(left[i])!.rarity];
      if (roll < 0) {
        at = i;
        break;
      }
    }
    const id = left.splice(at, 1)[0];
    out.push({ id, price: boonPrice(run, id) });
  }
  return [out, { ...run, shopRng: state }];
}

/** Napkins for sale, priced. */
export function napkinStock(ids: readonly string[], run: RunState): ShopItem[] {
  return ids.map(id => ({ id, price: napkinPrice(run, id) }));
}

/**
 * Buys a Boon at `price`. A Board Boon replaces the one held; a Piece Boon
 * replaces the one in its slot. Returns the run or why not.
 */
export function buyBoon(run: RunState, id: string, price: number, target?: string): RunState | string {
  if (run.status !== 'active') return 'The run is over.';
  const def = boonDef(id);
  if (!def || !boonStockable(run, id)) return 'Not for sale.';
  if (run.feathers < price) return 'Not enough Feathers.';
  let boon: RunBoon = { id };
  if (def.slot === 'piece' && def.targets) {
    const type = squareType(target);
    if (!type || !def.targets.includes(type)) return 'Pick one of your pieces this Boon fits.';
    boon = { id, target };
  } else if (target !== undefined) {
    return 'This Boon takes no piece.';
  }
  let boons = run.boons ?? [];
  if (def.slot === 'board') boons = boons.filter(b => boonDef(b.id)?.slot !== 'board');
  if (def.slot === 'piece') {
    const slot = pieceSlotOf(boon);
    boons = boons.filter(b => pieceSlotOf(b) !== slot);
  }
  let next: RunState = { ...changeFeathers(run, -price), boons: [...boons, boon] };
  // Comfy Cushion (K5): +1 max Composure and recover 1 now.
  if (id === B.comfyCushion) next = changeComposure({ ...next, maxComposure: next.maxComposure + 1 }, 1);
  return next;
}

/** Curse Jar (K8): Feathers for a match won with this many curses. */
export function curseJarFeathers(run: Pick<RunState, 'boons'>, curses: number): number {
  return hasBoon(run, B.curseJar) ? Math.min(CURSE_JAR_MAX, curses * CURSE_JAR_FEATHERS) : 0;
}
