import { prngPickIndex, prngStep } from '../engine/prng';
import { COLLECTION, getItem } from './catalog';
import { applyDuplicateXp, type MasteryUpdate } from './mastery';
import type { ProgressionSave } from './save';

/**
 * Random Trinket drops in Story (owner decision 3). After a Story match win there
 * is a 1 in 6 chance of a Trinket from the drop pool (it may already be owned, and is
 * then just kept). The roll is seeded
 * from the run seed and the match number, so it never depends on Math.random and
 * the same win always gives the same answer.
 */
export const DROP_CHANCE = 6;

/** Trinkets that can drop. */
export const DROP_POOL: readonly string[] = COLLECTION.filter(item => item.kind === 'trinket' && item.source.type === 'story' && item.source.ref === 'drop').map(item => item.id);

function mix(seed: number, n: number): number {
  // A small integer hash so neighbouring matches roll differently.
  let h = (seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  return (h ^ (h >>> 13)) >>> 0 || 1;
}

/**
 * A Tower's home Trinket drops twice as often as any other (tower-2.md section 8:
 * in Tower 2 the roll favours Slow Motion 2 to 1). The 1 in 6 chance is the same.
 */
export const TOWER_DROP_FAVOURITE: Readonly<Partial<Record<number, string>>> = { 2: 'trinket:slow_motion' };

function dropPool(tower?: number): readonly string[] {
  const favourite = tower === undefined ? undefined : TOWER_DROP_FAVOURITE[tower];
  return favourite && DROP_POOL.includes(favourite) ? [...DROP_POOL, favourite] : DROP_POOL;
}

/** The Trinket a Story win drops, or null. `match` counts the run's matches from 0. `tower` weights its home Trinket. */
export function storyDrop(runSeed: number, match: number, tower?: number): string | null {
  const pool = dropPool(tower);
  if (pool.length === 0) return null;
  const [roll, state] = prngStep(mix(runSeed, match));
  if (Math.floor(roll * DROP_CHANCE) !== 0) return null;
  const [index] = prngPickIndex(state, pool.length);
  return pool[index];
}

/** The key a Story drop is counted under, so the same win's drop counts once. */
export const dropKey = (runSeed: number, match: number) => `drop:${runSeed >>> 0}:${match}`;

/**
 * A Story drop of a Trinket the player already has turns into Mastery XP for the
 * Trinket's card (section 1.3). Null when the drop is not a duplicate (or is not a
 * drop at all), so the caller just keeps the item.
 */
export function duplicateDrop(save: ProgressionSave, runSeed: number, match: number, now = new Date().toISOString(), tower?: number): MasteryUpdate | null {
  const trinket = storyDrop(runSeed, match, tower);
  if (!trinket || !save.found[trinket]) return null;
  const card = getItem(trinket)?.card;
  if (!card) return null;
  return applyDuplicateXp(save.mastery, card, dropKey(runSeed, match), now);
}
