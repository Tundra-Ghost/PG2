import {
  ALL_MODIFIERS,
  COLLECTION,
  fitsSlot,
  getItem,
  isCoachItem,
  masteryLevel,
  masteryProgress,
  QUIRK_LEVEL,
  quirksFor,
  quirkReady,
  slotsFor,
  STYLE_LEVEL,
  stylesFor,
  tabOf,
  TRINKETS,
  type CollectionItem,
  type CollectionTab,
  type ProgressionSave,
  type QuirkDef,
  type StyleDef,
  type TrinketSlot,
  BUILT_NAPKINS,
  NAPKIN_TABLE,
  type NapkinDef,
} from '../../gameCoreLite';
import type { NapkinAlbum } from '../../story/napkinAlbum';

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
  /** Style pick (Mastery 2): null when the card has no Styles. */
  style: { open: boolean; level: number; picked: string | null; options: readonly StyleDef[] } | null;
  /** Quirk pick (Mastery 4): null when the card has no Quirks. Options waiting for a picker have `ready: false`. */
  quirk: { open: boolean; level: number; picked: string | null; options: { quirk: QuirkDef; ready: boolean }[] } | null;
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
        style: stylesFor(card.id).length
          ? { open: level >= STYLE_LEVEL, level: STYLE_LEVEL, picked: save.picks[card.id]?.style ?? null, options: stylesFor(card.id) }
          : null,
        quirk: quirksFor(card.id).length
          ? { open: level >= QUIRK_LEVEL, level: QUIRK_LEVEL, picked: save.picks[card.id]?.quirk ?? null, options: quirksFor(card.id).map(quirk => ({ quirk, ready: quirkReady(quirk.id) })) }
          : null,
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
  // Empty lists stay, so a sync can't bring back a Trinket that was taken out.
  return { ...save, sockets };
}

/** The save with a card's Style or Quirk changed (null clears it). Free to change between matches. */
export function pick(save: ProgressionSave, cardId: string, kind: 'style' | 'quirk', id: string | null): ProgressionSave {
  const current = { ...(save.picks[cardId] ?? {}) };
  if (id) current[kind] = id;
  else delete current[kind];
  // An empty pick stays, so a sync can't bring back an old one.
  return { ...save, picks: { ...save.picks, [cardId]: current } };
}

/** A page of the Scrapbook: a section of the collection, or the card Mastery page. */
export interface ScrapbookPage {
  id: string;
  label: string;
  /** Which catalog items are on it. Left out on the Cards page. */
  has?: (item: CollectionItem) => boolean;
}

/** The Coach's items (catalog.ts isCoachItem). The Pigeon parts page matches Fully Feathered's count. */
const fromCoach = isCoachItem;

/**
 * The Scrapbook's pages, in order. Mythics and Story finds gather items that also
 * sit on their own section's page, so the totals at the top count each item once.
 */
export const SCRAPBOOK_PAGES: readonly ScrapbookPage[] = [
  { id: 'pieces', label: 'Piece sets', has: item => item.kind === 'pieces' || item.kind === 'piece' },
  { id: 'boards', label: 'Boards', has: item => item.kind === 'board' },
  { id: 'moves', label: 'Move effects', has: item => item.kind === 'move' },
  { id: 'pigeon', label: 'Pigeon parts', has: item => item.kind === 'avatar' && !fromCoach(item) },
  { id: 'coach', label: 'Coach whistles', has: item => fromCoach(item) && item.kind !== 'frame' },
  { id: 'titles', label: 'Titles and frames', has: item => item.kind === 'frame' || (item.kind === 'title' && !fromCoach(item)) },
  { id: 'trinkets', label: 'Trinkets', has: item => item.kind === 'trinket' },
  { id: 'keepsakes', label: 'Keepsakes', has: item => item.kind === 'keepsake' },
  { id: 'gerald', label: 'Gerald', has: item => item.kind === 'companion' },
  { id: 'mythics', label: 'Mythics', has: item => item.rarity === 'mythic' },
  { id: 'story', label: 'Story finds', has: item => item.source.type === 'story' },
  { id: 'cards', label: 'Card Mastery' },
];

/** Items on one page: owned first, then rarest first, then by name. */
export function pageItems(page: ScrapbookPage, owned: Record<string, string>): ItemView[] {
  if (!page.has) return [];
  return COLLECTION.filter(page.has)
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

/** "12 of 40" for a page, or null on the Cards page. */
export function pageCount(page: ScrapbookPage, owned: Record<string, string>): { found: number; total: number } | null {
  if (!page.has) return null;
  const items = COLLECTION.filter(page.has);
  return { found: items.filter(item => item.id in owned).length, total: items.length };
}

/** Kinds that can be worn or used, so a found one offers "Use in Skins". */
export function equippable(item: CollectionItem): boolean {
  return ['pieces', 'piece', 'board', 'move', 'avatar', 'companion'].includes(item.kind) && !item.planned;
}

/**
 * The Napkin Album page (docs/design/story-run-shop.md section 3.5): Story
 * Napkins played at least once. Looks only. The page shows only once a Napkin
 * has been played, so it never appears before the run shop is open.
 */
export const NAPKIN_PAGE: ScrapbookPage = { id: 'napkins', label: 'Napkin Album' };

/** The Scrapbook's pages, with the Napkin Album last once it has a Napkin in it. */
export function scrapbookPages(album: NapkinAlbum): readonly ScrapbookPage[] {
  return Object.keys(album).length ? [...SCRAPBOOK_PAGES, NAPKIN_PAGE] : SCRAPBOOK_PAGES;
}

/**
 * The first page that shows one of these new finds (#1161): an item's own page, or
 * Card Mastery for a new Style or Quirk. Null when none of them is on a page.
 */
export function firstNewPage(pages: readonly ScrapbookPage[], newKeys: readonly string[]): number | null {
  let first: number | null = null;
  for (const key of newKeys) {
    let at = -1;
    if (key.startsWith('item:')) {
      const item = COLLECTION.find(entry => entry.id === key.slice(5));
      if (item) at = pages.findIndex(page => page.has?.(item) === true);
    } else if (key.startsWith('style:') || key.startsWith('quirk:')) {
      at = pages.findIndex(page => page.id === 'cards');
    }
    if (at >= 0 && (first === null || at < first)) first = at;
  }
  return first;
}

/**
 * Whether new finds move the open page, and to which (#1161). The App fills `newHere` an
 * effect after the Scrapbook mounts, so this runs on each render until it has decided once:
 * the first render with new finds picks, and a page turned by hand or a level-up card
 * (focusCard) decides first. Returns the page to open, or null to stay.
 */
export function newFindsPage(
  pages: readonly ScrapbookPage[],
  newKeys: readonly string[],
  decided: boolean,
  focusCard: boolean,
): { decided: boolean; page: number | null } {
  if (decided || focusCard) return { decided: true, page: null };
  if (!newKeys.length) return { decided: false, page: null };
  return { decided: true, page: firstNewPage(pages, newKeys) };
}

export interface AlbumNapkin {
  napkin: NapkinDef;
  /** ISO date first played, or null while not played yet. */
  playedAt: string | null;
}

/** Every built Napkin: played ones first (in play order), then the rest by rarity and name. */
export function albumNapkins(album: NapkinAlbum): AlbumNapkin[] {
  const order = { common: 0, uncommon: 1, rare: 2 } as const;
  return NAPKIN_TABLE.filter(n => BUILT_NAPKINS.has(n.id))
    .map(napkin => ({ napkin, playedAt: album[napkin.id] ?? null }))
    .sort((a, b) => {
      if (a.playedAt && b.playedAt) return a.playedAt.localeCompare(b.playedAt);
      if (a.playedAt || b.playedAt) return a.playedAt ? -1 : 1;
      return order[a.napkin.rarity] - order[b.napkin.rarity] || a.napkin.name.localeCompare(b.napkin.name);
    });
}

export function albumCount(album: NapkinAlbum): { found: number; total: number } {
  const all = albumNapkins(album);
  return { found: all.filter(n => n.playedAt).length, total: all.length };
}
