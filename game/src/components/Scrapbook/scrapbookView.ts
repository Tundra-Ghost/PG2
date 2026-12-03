import {
  ALL_MODIFIERS,
  COLLECTION,
  fitsSlot,
  getItem,
  masteryLevel,
  masteryProgress,
  slotsFor,
  tabOf,
  TRINKETS,
  type CollectionItem,
  type CollectionTab,
  type ProgressionSave,
  type TrinketSlot,
} from '../../gameCoreLite';

/** What the Scrapbook shows for one catalog item. */
export interface ItemView {
  item: CollectionItem;
  owned: boolean;
  /** ISO date found, empty for starter items. */
  foundAt: string;
  /** Secret and not found: name and hint show as "???". */
  hidden: boolean;
}

export const TAB_LABELS: Record<CollectionTab | 'cards', string> = {
  pieces: 'Pieces',
  boards: 'Boards',
  pigeons: 'Pigeons',
  items: 'Items',
  cards: 'Cards',
};

const RARITY_ORDER = { mythic: 0, epic: 1, rare: 2, common: 3 } as const;

/** Items on one tab: owned first, then by rarity (rarest first), then name. */
export function tabItems(tab: CollectionTab, owned: Record<string, string>): ItemView[] {
  return COLLECTION.filter(item => tabOf(item) === tab)
    .map(item => {
      const has = item.id in owned;
      return { item, owned: has, foundAt: owned[item.id] ?? '', hidden: !has && item.secret === true };
    })
    .sort(
      (a, b) =>
        Number(b.owned) - Number(a.owned) ||
        RARITY_ORDER[a.item.rarity] - RARITY_ORDER[b.item.rarity] ||
        a.item.name.localeCompare(b.item.name),
    );
}

export function foundCount(owned: Record<string, string>): { found: number; total: number } {
  return { found: COLLECTION.filter(item => item.id in owned).length, total: COLLECTION.length };
}

/** One card's Mastery and Trinket slots. */
export interface CardMasteryView {
  id: string;
  name: string;
  category: string;
  xp: number;
  level: number;
  /** XP into this level and what it needs; null at level 5. */
  progress: { into: number; need: number } | null;
  slots: { slot: TrinketSlot; open: boolean; socketed: CollectionItem | null; choices: CollectionItem[] }[];
}

/** Built cards, those with Mastery first (highest first), then by name. */
export function cardMastery(save: ProgressionSave, owned: Record<string, string>): CardMasteryView[] {
  return ALL_MODIFIERS.filter(card => card.prototypeRules)
    .map(card => {
      const xp = save.mastery.cards[card.id]?.xp ?? 0;
      const level = masteryLevel(xp);
      const progress = masteryProgress(xp);
      const sockets = save.sockets[card.id] ?? [];
      return {
        id: card.id,
        name: card.name,
        category: card.category,
        xp,
        level,
        progress: progress ? { into: progress.into, need: progress.need } : null,
        slots: slotsFor(card.id).map((slot, index) => ({
          slot,
          open: level >= slot.level,
          socketed: (sockets[index] && getItem(sockets[index]!)) || null,
          choices: TRINKETS.filter(t => t.id in owned && fitsSlot(t, slot.colour, card.id)),
        })),
      };
    })
    .sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name));
}

/** The save with one slot changed. A Trinket moves off any other slot it was in. */
export function socket(save: ProgressionSave, cardId: string, index: number, trinketId: string | null): ProgressionSave {
  const sockets: ProgressionSave['sockets'] = {};
  for (const [card, list] of Object.entries(save.sockets)) {
    sockets[card] = list.map(id => (trinketId && id === trinketId ? null : id));
  }
  const slots = slotsFor(cardId);
  const list = slots.map((_, i) => sockets[cardId]?.[i] ?? null);
  list[index] = trinketId;
  sockets[cardId] = list;
  for (const [card, entries] of Object.entries(sockets)) if (!entries.some(Boolean)) delete sockets[card];
  return { ...save, sockets };
}
