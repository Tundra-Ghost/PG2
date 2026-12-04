import { ALL_MODIFIERS } from '../modifiers/data';
import type { StatKey } from '../achievements/rules';
import { COLLECTION, FRAME_ITEMS, MIX_TYPES_FOR_SETS, PIGEON_PAGE_ITEMS, getItem } from './catalog';
import { masteryLevel } from './mastery';
import type { ProgressionSave } from './save';

const CARDS = new Map(ALL_MODIFIERS.map(card => [card.id, card]));

/**
 * The stats the Mastery and Collection achievements read (docs/progression.md
 * section 6). They come from the progression save and owned items, which already
 * follow the anti-farming rules, so these cannot be farmed with short games.
 */
export function progressionStats(save: ProgressionSave, owned: Record<string, string>, avatarSlotsFilled = 0): Partial<Record<StatKey, number>> {
  const levels = Object.entries(save.mastery.cards).map(([id, entry]) => ({ card: CARDS.get(id), level: masteryLevel(entry.xp) }));
  const ownedItems = Object.keys(owned).map(getItem).filter(item => item !== undefined);
  const sets = new Set(COLLECTION.filter(item => item.kind === 'pieces' && item.source.type !== 'default').map(item => item.set!));
  const fullSets = [...sets].filter(set => `pieces:${set}` in owned || MIX_TYPES_FOR_SETS.every(type => `piece:${set}:${type}` in owned)).length;
  return {
    masteryMaxLevel: Math.max(1, ...levels.map(entry => entry.level)),
    masteryLevel5Count: levels.filter(entry => entry.level >= 5).length,
    masteryLevel3Count: levels.filter(entry => entry.level >= 3).length,
    masteryCategoriesAt3: new Set(levels.filter(entry => entry.level >= 3 && entry.card).map(entry => entry.card!.category)).size,
    masteryCurseAt5: levels.filter(entry => entry.level >= 5 && entry.card?.category === 'B').length,
    trinketsSocketed: Object.values(save.sockets).flat().filter(Boolean).length,
    itemsFound: ownedItems.filter(item => item.source.type !== 'default').length,
    itemsCollected: ownedItems.length,
    boardsCollected: ownedItems.filter(item => item.kind === 'board' && item.source.type !== 'achievement').length,
    fullSets,
    eventItems: ownedItems.filter(item => item.source.type === 'event').length,
    avatarSlotsFilled,
    mythicsHeld: ownedItems.filter(item => item.rarity === 'mythic').length,
    framesHeld: FRAME_ITEMS.filter(id => id in owned).length,
    pigeonPageHeld: PIGEON_PAGE_ITEMS.filter(id => id in owned).length,
  };
}

/** Stats only the server may set for an account: Mastery is counted there. */
export const MASTERY_STATS: readonly StatKey[] = ['masteryMaxLevel', 'masteryLevel5Count', 'masteryLevel3Count', 'masteryCategoriesAt3', 'masteryCurseAt5'];

/** Highest Mastery level among drafted cards (Purist). */
export function draftMasteryOf(save: ProgressionSave, drafted: readonly string[]): number {
  return Math.max(1, ...drafted.map(id => masteryLevel(save.mastery.cards[id]?.xp ?? 0)));
}
