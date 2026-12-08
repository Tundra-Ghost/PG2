import { activeQuirk, getQuirk, masteryLevel, QUIRK_LEVEL, quirksFor, type ProgressionSave } from './gameCoreLite';
import { pick } from './components/Scrapbook/scrapbookView';

/**
 * The name of the Quirk a card brings into Story matches, for the loadout
 * badge: picked, ready and unlocked by Mastery, the same check the match
 * uses (matchQuirks). Null when it brings none.
 */
export function activeQuirkName(cardId: string, save: Pick<ProgressionSave, 'picks' | 'mastery'>): string | null {
  const id = activeQuirk(cardId, save.picks, save.mastery);
  return id ? getQuirk(id)?.name ?? null : null;
}

/** What the loadout badge offers for a card (modifier-upgrades.md 6.1). */
export interface QuirkMenu {
  /** The Quirk it brings now, or null. */
  active: string | null;
  options: { id: string; name: string; text: string; ready: boolean }[];
}

/**
 * The Quirks a card can switch between from the Story loadout: only once its
 * Mastery has unlocked Quirks. Null for a card with no Quirks or below Mastery 4,
 * so the badge shows nothing.
 */
export function quirkMenu(cardId: string, save: Pick<ProgressionSave, 'picks' | 'mastery'>): QuirkMenu | null {
  const list = quirksFor(cardId);
  if (!list.length) return null;
  if (masteryLevel(save.mastery.cards[cardId]?.xp ?? 0) < QUIRK_LEVEL) return null;
  return {
    active: activeQuirk(cardId, save.picks, save.mastery),
    options: list.map(q => ({ id: q.id, name: q.name, text: q.text, ready: q.ready !== false })),
  };
}

/** Switches a card's Quirk from the loadout badge: the same pick the Scrapbook makes (null: the base card). */
export function pickQuirk(save: ProgressionSave, cardId: string, quirkId: string | null): ProgressionSave {
  return pick(save, cardId, 'quirk', quirkId);
}
