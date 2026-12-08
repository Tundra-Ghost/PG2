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
 * Whether new runs get the shop. On since 6 Dec 2026, after its screens and the
 * launch balance fixes shipped (owner approved). A run whose pools are empty
 * still plays exactly like a version 2 run. Tests pass pools of their own.
 */
export const SHOP_LIVE = true;

// Rare Napkin unlocks live in rareNapkins.ts (data only, so the menu can read them).
export { RARE_NAPKIN_UNLOCKS, rareNapkinUnlocks, type NapkinUnlockProgress } from './rareNapkins';

/**
 * True when a run counts toward "Finish N Story runs": Viktor played at least
 * one match in it. A run started and quit before any match does not count, so
 * starting and quitting runs never unlocks Rare Napkins.
 */
export function runCountsAsFinished(actions: readonly { t: string }[]): boolean {
  return actions.some(a => a.t === 'match');
}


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
