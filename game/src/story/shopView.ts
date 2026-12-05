import {
  BOON_TARGET_SQUARES,
  boonDef,
  COUPON_FLAG,
  couponPrice,
  napkinDef,
  pieceSlotOf,
  type BoonPieceType,
  type RunState,
  type ShopItem,
  type ShopRarity,
} from '@pigeon-chess/game-core';

/**
 * What the Story shop screens show (story-run-shop.md section 6): the Roost's
 * Boon and Napkin shelves, the Bread Cart strip and the Piece Boon picker.
 * Plain data, so it is tested without a browser.
 */

export interface ShopTileView {
  id: string;
  kind: 'boon' | 'napkin';
  name: string;
  rarity: ShopRarity;
  /** The first sentence of the rule, for the tile. */
  short: string;
  /** The whole rule, behind "Full rules". */
  rule: string;
  /** Price to pay now: halved by a Coupon. */
  price: number;
  /** The shelf price, when a Coupon changes it. */
  fullPrice?: number;
  /** Why it cannot be bought now, or null. */
  blocked: string | null;
  /** Piece Boons with a target: the starting squares that may be picked. Empty when no piece is needed. */
  targets: string[];
  /** What buying it replaces, as words ("Folding Leaf", "Knight School on b1"), or null. */
  replaces: string | null;
}

/** A rarity's shape on the tag, so rarity never rests on colour alone (section 1.2). */
export const RARITY_SHAPE: Readonly<Record<ShopRarity, 'circle' | 'diamond' | 'star'>> = { common: 'circle', uncommon: 'diamond', rare: 'star' };

export const RARITY_WORD: Readonly<Record<ShopRarity, string>> = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare' };

/** The first sentence of a rule. */
export function shortRule(rule: string): string {
  const end = rule.search(/\.(\s|$)/);
  return end < 0 ? rule : rule.slice(0, end + 1);
}

function price(run: Pick<RunState, 'flags'>, item: ShopItem): { price: number; fullPrice?: number } {
  if (!run.flags.includes(COUPON_FLAG)) return { price: item.price };
  return { price: couponPrice(item.price), fullPrice: item.price };
}

/** Starting squares a Piece Boon may target, as White. */
export function boonTargets(id: string): string[] {
  const def = boonDef(id);
  if (def?.slot !== 'piece' || !def.targets) return [];
  return def.targets.flatMap(type => BOON_TARGET_SQUARES[type as BoonPieceType]);
}

/** The Boon a purchase replaces: the Board Boon held, or the Piece Boon in the same slot. */
export function boonReplaces(run: Pick<RunState, 'boons'>, id: string, target?: string): string | null {
  const def = boonDef(id);
  if (!def) return null;
  const held = run.boons ?? [];
  if (def.slot === 'board') {
    const old = held.find(b => boonDef(b.id)?.slot === 'board');
    return old ? boonDef(old.id)?.name ?? null : null;
  }
  if (def.slot !== 'piece') return null;
  const slot = pieceSlotOf(target ? { id, target } : { id });
  if (!slot) return null;
  const old = held.find(b => pieceSlotOf(b) === slot);
  if (!old) return null;
  const name = boonDef(old.id)?.name ?? old.id;
  return old.target ? `${name} on ${old.target}` : name;
}

/** The Boon on a starting square, for the picker's badges. */
export function boonOnSquare(run: Pick<RunState, 'boons'>, square: string): string | null {
  const held = (run.boons ?? []).find(b => b.target === square);
  return held ? boonDef(held.id)?.name ?? held.id : null;
}

export function boonTile(run: Pick<RunState, 'boons' | 'feathers' | 'flags'>, item: ShopItem): ShopTileView | null {
  const def = boonDef(item.id);
  if (!def) return null;
  const cost = price(run, item);
  const targets = boonTargets(item.id);
  return {
    id: item.id,
    kind: 'boon',
    name: def.name,
    rarity: def.rarity,
    short: shortRule(def.rule),
    rule: def.rule,
    ...cost,
    blocked: run.feathers < cost.price ? 'Not enough Feathers' : null,
    targets,
    // A targeted Boon only knows its slot once the piece is picked.
    replaces: targets.length ? null : boonReplaces(run, item.id),
  };
}

export function napkinTile(run: Pick<RunState, 'feathers' | 'flags'>, item: ShopItem): ShopTileView | null {
  const def = napkinDef(item.id);
  if (!def) return null;
  const cost = price(run, item);
  return {
    id: item.id,
    kind: 'napkin',
    name: def.name,
    rarity: def.rarity,
    short: shortRule(def.rule),
    rule: `${def.kind === 'map' ? 'Map Napkin: played between matches.' : 'Match Napkin: one per match, on your turn.'} ${def.rule}`,
    ...cost,
    blocked: run.feathers < cost.price ? 'Not enough Feathers' : null,
    targets: [],
    replaces: null,
  };
}

/** Viktor's two home ranks as White, rank 2 on top, for the picker: [square, piece type]. */
export const PICKER_ROWS: readonly (readonly [string, 'pawn' | 'rook' | 'knight' | 'bishop' | 'queen' | 'king'][])[] = [
  ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(f => [`${f}2`, 'pawn'] as const),
  (['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'] as const).map((type, i) => [`${'abcdefgh'[i]}1`, type] as const),
];
