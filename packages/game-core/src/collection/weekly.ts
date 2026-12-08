import { ALL_MODIFIERS } from '../modifiers/data';
import { MODIFIER_IDS } from '../modifiers/ids';

/**
 * Modifier of the Week (TODO "Discord and community"): one card is featured each week, the same
 * for every player. Weeks start on Monday at 00:00 UTC. The rotation is a fixed shuffle of every
 * card, so each card comes up once before any comes up again.
 */

/** Cards never featured: Whack-A-Mole is tied to the capture streak, which is not announced yet. */
const NOT_FEATURED: readonly string[] = [MODIFIER_IDS.whackAMole];

/** A win with the featured card that week earns this much more Mastery XP for it. */
export const WEEKLY_MASTERY_BONUS = 1.25;

/** 1970-01-05 was a Monday: week 0 starts there. */
const FIRST_MONDAY_MS = Date.UTC(1970, 0, 5);
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** The week number of a moment (Monday 00:00 UTC to the next Monday). */
export function weekNumber(at: Date | string | number): number {
  return Math.floor((new Date(at).getTime() - FIRST_MONDAY_MS) / WEEK_MS);
}

/** When a week starts and ends (ISO strings), for "until Sunday" text and tests. */
export function weekBounds(week: number): { start: string; end: string } {
  const start = FIRST_MONDAY_MS + week * WEEK_MS;
  return { start: new Date(start).toISOString(), end: new Date(start + WEEK_MS).toISOString() };
}

/** Every card that can be featured, in the fixed rotation order. */
export function weeklyRotation(): string[] {
  const pool = ALL_MODIFIERS.map(card => card.id).filter(id => !NOT_FEATURED.includes(id)).sort();
  // Fisher-Yates with a fixed seed: the same order on every device and the server.
  let seed = 0x5eedc0de;
  // mulberry32: small and the same everywhere. Kept here so collection/ needs no engine.
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

/** The card featured in the week holding `at`. */
export function modifierOfTheWeek(at: Date | string | number): string {
  const rotation = weeklyRotation();
  const week = weekNumber(at);
  return rotation[((week % rotation.length) + rotation.length) % rotation.length];
}
