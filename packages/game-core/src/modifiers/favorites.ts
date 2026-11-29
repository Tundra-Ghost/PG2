import { ALL_MODIFIERS } from './data';

/**
 * Favorite modifiers: cards a player starred in the draft. Kept as a list of
 * ids, oldest star first. The browser and the server both clean lists with
 * these, so a bad or old list can never hold unknown ids or repeats.
 */
const KNOWN = new Set(ALL_MODIFIERS.map(card => card.id));

/** Known modifier ids only, each once, in the order given. */
export function normalizeFavorites(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  for (const id of raw) {
    if (typeof id === 'string' && KNOWN.has(id)) seen.add(id);
  }
  return [...seen];
}

/** Both lists joined: `base` first, then what only `extra` has. */
export function mergeFavorites(base: unknown, extra: unknown): string[] {
  return normalizeFavorites([...normalizeFavorites(base), ...normalizeFavorites(extra)]);
}

/** The list with `id` starred or unstarred. */
export function toggleFavorite(list: readonly string[], id: string): string[] {
  return list.includes(id) ? list.filter(other => other !== id) : normalizeFavorites([...list, id]);
}
