import type { ModifierCard } from '@pigeon-chess/game-core';

/** The ways the draft grid can be ordered. */
export type DraftSort =
  | 'favorites'
  | 'cost-asc'
  | 'cost-desc'
  | 'name'
  | 'category'
  | 'tier'
  | 'mastery'
  | 'recent';

export const DRAFT_SORTS: { value: DraftSort; label: string; description: string }[] = [
  { value: 'favorites', label: 'Favorites first', description: 'Starred cards on top' },
  { value: 'cost-asc', label: 'Cost: low to high', description: 'Cheapest first, curses on top' },
  { value: 'cost-desc', label: 'Cost: high to low', description: 'Most expensive first' },
  { value: 'name', label: 'Name', description: 'A to Z' },
  { value: 'category', label: 'Category', description: 'Board, Cursed, Abilities, Fog, Army' },
  { value: 'tier', label: 'Tier', description: 'S, then A, then B' },
  { value: 'mastery', label: 'Mastery level', description: 'Your best cards first' },
  { value: 'recent', label: 'Recently used', description: 'Cards from your last matches first' },
];

export const DEFAULT_SORT: DraftSort = 'favorites';

const TIER_ORDER: Record<string, number> = { S: 0, A: 1, B: 2 };

export interface SortContext {
  /** Starred card ids. */
  favorites: readonly string[];
  /** Card id -> Mastery level. Missing means 0. */
  mastery: Readonly<Record<string, number>>;
  /** Card ids from the newest match back, without repeats. */
  recent: readonly string[];
}

/**
 * The cards in the chosen order. Ties keep the bible's order, so the grid is
 * steady when many cards share a value.
 */
export function sortDraftCards(cards: readonly ModifierCard[], sort: DraftSort, ctx: SortContext): ModifierCard[] {
  const index = new Map(cards.map((card, i) => [card.id, i]));
  const byBible = (a: ModifierCard, b: ModifierCard) => index.get(a.id)! - index.get(b.id)!;
  const recentRank = new Map(ctx.recent.map((id, i) => [id, i]));
  const compare: (a: ModifierCard, b: ModifierCard) => number = (() => {
    switch (sort) {
      case 'cost-asc':
        return (a, b) => a.cost - b.cost;
      case 'cost-desc':
        return (a, b) => b.cost - a.cost;
      case 'name':
        return (a, b) => a.name.localeCompare(b.name);
      case 'category':
        return (a, b) => a.category.localeCompare(b.category);
      case 'tier':
        return (a, b) => (TIER_ORDER[a.tier] ?? 9) - (TIER_ORDER[b.tier] ?? 9);
      case 'mastery':
        return (a, b) => (ctx.mastery[b.id] ?? 0) - (ctx.mastery[a.id] ?? 0);
      case 'recent':
        return (a, b) => (recentRank.get(a.id) ?? Infinity) - (recentRank.get(b.id) ?? Infinity);
      case 'favorites':
      default:
        return (a, b) => Number(ctx.favorites.includes(b.id)) - Number(ctx.favorites.includes(a.id));
    }
  })();
  return [...cards].sort((a, b) => compare(a, b) || byBible(a, b));
}

/** Card ids from the newest match back, each once. */
export function recentCardIds(history: readonly { draftedModifierIds: readonly string[] }[]): string[] {
  const seen = new Set<string>();
  for (const match of history) for (const id of match.draftedModifierIds) seen.add(id);
  return [...seen];
}

/** True when this side cannot pay for the card with the points it has left. */
export function cantAfford(card: ModifierCard, remaining: number): boolean {
  return card.cost > 0 && card.cost > remaining;
}

/**
 * The cards to show once the afford filter runs. A card this side already
 * picked always stays, even if it now costs more than the points left.
 */
export function visibleDraftCards(
  list: readonly ModifierCard[],
  { picked, remaining, hide }: { picked: readonly string[]; remaining: number; hide: boolean },
): { cards: ModifierCard[]; hidden: number } {
  if (!hide) return { cards: [...list], hidden: 0 };
  const cards = list.filter(card => picked.includes(card.id) || !cantAfford(card, remaining));
  return { cards, hidden: list.length - cards.length };
}

/**
 * True when taking `cardId` back would leave the other picks over budget.
 * That happens with a curse: its negative cost was paying for the rest.
 */
export function removalBreaksBudget(picks: readonly ModifierCard[], cardId: string, budget: number): boolean {
  const rest = picks.filter(card => card.id !== cardId).reduce((sum, card) => sum + card.cost, 0);
  return rest > budget;
}

/** Mastery levels from a progression save, used only when the save is this player's. */
export function masteryFor(
  saved: { owner: string | null; save: { mastery: { cards: Record<string, { xp?: number } | undefined> } } } | null,
  player: string | null,
  level: (xp: number) => number,
): Record<string, number> {
  if (!saved || saved.owner !== player) return {};
  const out: Record<string, number> = {};
  for (const [id, entry] of Object.entries(saved.save.mastery.cards)) out[id] = level(entry?.xp ?? 0);
  return out;
}

interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const SORT_KEY = 'pg2-draft-sort';

function storage(): KeyValueStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

const isSort = (value: unknown): value is DraftSort => DRAFT_SORTS.some(sort => sort.value === value);

function readAll(store: KeyValueStore | null): Record<string, unknown> {
  try {
    const parsed = JSON.parse(store?.getItem(SORT_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/** The last sort this player chose. `player` is the account name, or null for a guest. */
export function readDraftSort(player: string | null, store: KeyValueStore | null = storage()): DraftSort {
  const saved = readAll(store)[player ?? ''];
  return isSort(saved) ? saved : DEFAULT_SORT;
}

export function writeDraftSort(player: string | null, sort: DraftSort, store: KeyValueStore | null = storage()): void {
  try {
    store?.setItem(SORT_KEY, JSON.stringify({ ...readAll(store), [player ?? '']: sort }));
  } catch {
    // Storage full or blocked: the choice lasts until the screen closes.
  }
}

/**
 * Ranked hides the cards it keeps out (RANKED_BANNED) instead of greying them
 * out: a phone grid would hold a dozen cards nobody can pick. A card either
 * side already holds stays (a room saved before a card was banned).
 */
export function rankedDraftCards(
  list: readonly ModifierCard[],
  { banned, held }: { banned: readonly string[]; held: readonly string[] },
): ModifierCard[] {
  return list.filter(card => !banned.includes(card.id) || held.includes(card.id));
}

/** The line above a Ranked grid: how many cards are left out, and their names. Null when none are. */
export function rankedOutNote(
  all: readonly ModifierCard[],
  { banned, implemented, held = [] }: { banned: readonly string[]; implemented: ReadonlySet<string>; held?: readonly string[] },
): { summary: string; names: string[] } | null {
  const names = all.filter(card => banned.includes(card.id) && implemented.has(card.id) && !held.includes(card.id)).map(card => card.name);
  if (names.length === 0) return null;
  // "not in Ranked", not "Casual only": some come back to Ranked after Season 1.
  return { summary: `${names.length} ${names.length === 1 ? 'card is' : 'cards are'} not in Ranked`, names };
}

/** True when a Ranked search matches only cards Ranked keeps out, so the empty grid can say why. */
export function searchHitsRankedOut(all: readonly ModifierCard[], query: string, banned: readonly string[]): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return false;
  return all.some(card => banned.includes(card.id) && card.name.toLowerCase().includes(needle));
}
