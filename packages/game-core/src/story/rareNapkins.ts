import { NAPKIN_IDS } from './shopIds';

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
  { id: NAPKIN_IDS.backFromLunch, runs: 8, how: 'Finish 8 Story runs.' },
  { id: NAPKIN_IDS.promotionSlip, tower: 1, how: 'Beat the Tower 1 boss.' },
];

/** The Rare Napkins this player has unlocked. */
export function rareNapkinUnlocks(progress: NapkinUnlockProgress): string[] {
  return RARE_NAPKIN_UNLOCKS.filter(u => (u.runs !== undefined && (progress.runsPlayed ?? 0) >= u.runs) || (u.tower !== undefined && progress.cleared.includes(u.tower))).map(u => u.id);
}
