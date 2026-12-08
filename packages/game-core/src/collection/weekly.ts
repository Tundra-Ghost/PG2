import { ALL_MODIFIERS } from '../modifiers/data';
import { MODIFIER_IDS } from '../modifiers/ids';
import scheduleJson from '../../data/weekly-rotation.json';

const SCHEDULE = scheduleJson as { startWeek: number; cards: string[] };

/**
 * Modifier of the Week (TODO "Discord and community"): one card is featured each week, the same
 * for every player. Weeks start on Monday at 00:00 UTC. The schedule is a committed list of every
 * card, so each card comes up once before any comes up again.
 */

/**
 * Cards never featured: the capture-streak cards (draft STREAK_ONLY), while the streak is not
 * announced. A test keeps this in step with STREAK_ONLY.
 */
export const NOT_FEATURED: readonly string[] = [MODIFIER_IDS.whackAMole];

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

/** True for a card that may be featured: it exists and is not held back. */
function featurable(id: string): boolean {
  return !NOT_FEATURED.includes(id) && ALL_MODIFIERS.some(card => card.id === id);
}

/**
 * Every card that can be featured, in schedule order (data/weekly-rotation.json). The schedule is
 * committed, not computed, so adding a card never changes the card of the current or a past
 * week: new cards are appended at the end, and a test fails if one is missing.
 */
export function weeklyRotation(): string[] {
  return SCHEDULE.cards.filter(featurable);
}

/** The card featured in the week holding `at`. */
export function modifierOfTheWeek(at: Date | string | number): string {
  const cards = SCHEDULE.cards;
  const n = cards.length;
  const start = (((weekNumber(at) - SCHEDULE.startWeek) % n) + n) % n;
  // A removed or held-back card is skipped: the next one in the schedule stands in.
  for (let step = 0; step < n; step++) {
    const id = cards[(start + step) % n];
    if (featurable(id)) return id;
  }
  return cards[start];
}
