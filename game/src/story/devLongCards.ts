import { ALL_MODIFIERS } from '../gameCoreLite';

/**
 * Dev builds only: the worst case for map captions. `?story=4:9:shop:long` (story/devStory.ts)
 * turns it on for the tab: every opponent on the map shows the built cards with the longest
 * words, and the cards always show, so map-label-check.cjs measures the hardest captions on
 * every load instead of whatever the random run drew.
 *
 * The flag lives for the tab (sessionStorage) until a jump without `:long`. A run started from the
 * menu in that tab still shows the long names on its map, though its matches use the real cards.
 */
export const DEV_LONG_CARDS_KEY = 'pg2-dev-long-cards';

/** How many cards each opponent shows in the worst case (as many as any opponent has). */
const WORST_CASE_CARDS = 3;

const longestWord = (name: string) => Math.max(...name.split(/[\s-]+/).map(word => word.length));

/** The built cards whose names have the longest words, longest first. Worked out only when asked for. */
export function longestCardIds(): string[] {
  return ALL_MODIFIERS.filter(card => card.prototypeRules)
    .slice()
    .sort((a, b) => longestWord(b.name) - longestWord(a.name) || b.name.length - a.name.length)
    .slice(0, WORST_CASE_CARDS)
    .map(card => card.id);
}

export function devLongCards(): boolean {
  if (!import.meta.env.DEV) return false;
  try {
    return sessionStorage.getItem(DEV_LONG_CARDS_KEY) === '1';
  } catch {
    return false;
  }
}

export function setDevLongCards(on: boolean): void {
  try {
    if (on) sessionStorage.setItem(DEV_LONG_CARDS_KEY, '1');
    else sessionStorage.removeItem(DEV_LONG_CARDS_KEY);
  } catch {
    // Storage blocked: the jump still works, with the run's own cards.
  }
}
