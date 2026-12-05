import type { ShopRarity } from './shopIds';

/** Where a Boon sits (section 1.2): one Board Boon, one Piece Boon per piece type, any number of Perks. */
export type BoonSlot = 'board' | 'piece' | 'perk';

/** A Boon (docs/design/story-run-shop.md section 1.4). */
export interface BoonDef {
  id: string;
  name: string;
  rarity: ShopRarity;
  slot: BoonSlot;
  /** Price in Tower 1, before the Tower step-up. */
  price: number;
  /** The rule in plain words. */
  rule: string;
}

/** The built Boons. A run keeps the ids built when it started (`boonPool`). */
export const BOONS: readonly BoonDef[] = [];

export function boonDef(id: string): BoonDef | undefined {
  return BOONS.find(b => b.id === id);
}
