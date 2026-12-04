import { activeQuirk, getQuirk, type ProgressionSave } from './gameCoreLite';

/**
 * The name of the Quirk a card brings into Story matches, for the loadout
 * badge: picked, ready and unlocked by Mastery, the same check the match
 * uses (matchQuirks). Null when it brings none.
 */
export function activeQuirkName(cardId: string, save: Pick<ProgressionSave, 'picks' | 'mastery'>): string | null {
  const id = activeQuirk(cardId, save.picks, save.mastery);
  return id ? getQuirk(id)?.name ?? null : null;
}
