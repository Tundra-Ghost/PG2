import type { ShopRarity } from './shopIds';

/** Map Napkins are played between matches; Match Napkins during a match (section 3.3). */
export type NapkinKind = 'map' | 'match';

/** A Napkin (docs/design/story-run-shop.md section 3.6). */
export interface NapkinDef {
  id: string;
  name: string;
  rarity: ShopRarity;
  kind: NapkinKind;
  /** The rule in plain words. */
  rule: string;
}

/** The built Napkins. A run keeps the ids it could draw when it started (`napkinPool`). */
export const NAPKINS: readonly NapkinDef[] = [];

export function napkinDef(id: string): NapkinDef | undefined {
  return NAPKINS.find(n => n.id === id);
}
