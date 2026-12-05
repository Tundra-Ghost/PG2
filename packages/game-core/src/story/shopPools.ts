import { BOONS } from './boons';
import { HOUSE_RULES } from './houseRules';
import { NAPKINS } from './napkins';

/**
 * A run's shop pools (docs/design/story-run-shop.md section 4.1): the Boons,
 * Napkins and House Rules that existed when it started. A version 3 run record
 * keeps them, so new content never changes an old run.
 */
export interface RunPools {
  boonPool: string[];
  napkinPool: string[];
  housePool: string[];
}

/** The run record version that has a shop (Boons, Napkins, House Rules). */
export const SHOP_RUN_VERSION = 3;

/**
 * Whether new runs get the shop. Off until its screens ship (section 7, Track S4):
 * a run whose pools are empty plays exactly like a version 2 run, so players
 * never meet a Napkin or Boon they cannot see. Tests pass pools of their own.
 */
export const SHOP_LIVE = false;

/**
 * Today's pools, for a run that starts now. Rare Napkins join the Napkin pool
 * only once unlocked (section 3.5); `unlockedNapkins` lists the player's unlocks.
 */
export function snapshotRunPools(unlockedNapkins: readonly string[] = [], live = SHOP_LIVE): RunPools {
  if (!live) return { boonPool: [], napkinPool: [], housePool: [] };
  return {
    boonPool: BOONS.map(b => b.id),
    napkinPool: NAPKINS.filter(n => n.rarity !== 'rare' || unlockedNapkins.includes(n.id)).map(n => n.id),
    housePool: HOUSE_RULES.map(h => h.id),
  };
}
