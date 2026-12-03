import { prngPickIndex, prngStep } from '../engine/prng';
import { COLLECTION } from './catalog';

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

/** The Trinket a Story win drops, or null. `match` counts the run's matches from 0. */
export function storyDrop(runSeed: number, match: number): string | null {
  const pool = DROP_POOL;
  if (pool.length === 0) return null;
  const [roll, state] = prngStep(mix(runSeed, match));
  if (Math.floor(roll * DROP_CHANCE) !== 0) return null;
  const [index] = prngPickIndex(state, pool.length);
  return pool[index];
}
