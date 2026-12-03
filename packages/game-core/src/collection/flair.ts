import upgradesJson from '../../data/upgrades.json';
import { ALL_MODIFIERS } from '../modifiers/data';

/**
 * Mastery flair (docs/progression.md 1.2, owner decision 7): a frame from Mastery 2
 * and a card title at Mastery 5. Looks only, never rules, so it shows in every
 * mode, ranked included.
 */
export type MasteryFrame = 'bronze' | 'silver' | 'gold';

export interface MasteryFlair {
  level: number;
  frame: MasteryFrame | null;
  /** The card title, from Mastery 5. */
  title: string | null;
}

const TITLES = (upgradesJson as { titles?: Record<string, string> }).titles ?? {};
const NAMES = new Map(ALL_MODIFIERS.map(card => [card.id, card.name]));

export function masteryFlair(cardId: string, level: number): MasteryFlair {
  const frame: MasteryFrame | null = level >= 5 ? 'gold' : level >= 4 ? 'silver' : level >= 2 ? 'bronze' : null;
  const title = level >= 5 ? TITLES[cardId] ?? `Master of ${NAMES.get(cardId) ?? cardId}` : null;
  return { level, frame, title };
}
