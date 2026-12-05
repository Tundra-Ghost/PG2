import { BOONS } from './boons';
import { HOUSE_RULES } from './houseRules';
import { NAPKINS } from './napkins';
import { NAPKIN_IDS } from './shopIds';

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

/** What a player has done in Story so far, for Rare Napkin unlocks. */
export interface NapkinUnlockProgress {
  /**
   * Story runs played: finished, won, lost or quit, with at least one match
   * (runCountsAsFinished). Missing on saves from before it was kept: 0.
   */
  runsPlayed?: number;
  /** Towers whose boss has been beaten. */
  cleared: readonly number[];
}

/**
 * Rare Napkins join the pack pool once unlocked (section 3.5): by runs played,
 * or by beating a boss. The thresholds are a first cut for the balance analyst.
 */
export const RARE_NAPKIN_UNLOCKS: readonly { id: string; runs?: number; tower?: number; how: string }[] = [
  { id: NAPKIN_IDS.eraser, runs: 2, how: 'Finish 2 Story runs.' },
  { id: NAPKIN_IDS.rainCheck, runs: 4, how: 'Finish 4 Story runs.' },
  { id: NAPKIN_IDS.doubleEspresso, runs: 6, how: 'Finish 6 Story runs.' },
  { id: NAPKIN_IDS.backFromLunch, runs: 10, how: 'Finish 10 Story runs.' },
  { id: NAPKIN_IDS.promotionSlip, tower: 1, how: 'Beat the Tower 1 boss.' },
];

/**
 * True when a run counts toward "Finish N Story runs": Viktor played at least
 * one match in it. A run started and quit before any match does not count, so
 * starting and quitting runs never unlocks Rare Napkins.
 */
export function runCountsAsFinished(actions: readonly { t: string }[]): boolean {
  return actions.some(a => a.t === 'match');
}

/** The Rare Napkins this player has unlocked. */
export function rareNapkinUnlocks(progress: NapkinUnlockProgress): string[] {
  return RARE_NAPKIN_UNLOCKS.filter(u => (u.runs !== undefined && (progress.runsPlayed ?? 0) >= u.runs) || (u.tower !== undefined && progress.cleared.includes(u.tower))).map(u => u.id);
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
