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

/** Today's pools, for a run that starts now. Rare Napkins join `napkinPool` once unlocked (section 3.5). */
export function snapshotRunPools(): RunPools {
  return {
    boonPool: BOONS.map(b => b.id),
    napkinPool: NAPKINS.map(n => n.id),
    housePool: HOUSE_RULES.map(h => h.id),
  };
}
