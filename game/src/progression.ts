import {
  emptyProgression,
  grantItems,
  normalizeProgression,
  serverOnlyClearItem,
  storyClearRewards,
  type ProgressionSave,
} from './gameCoreLite';

/**
 * This browser's progression save (docs/progression.md): items found, and later
 * Mastery, Trinkets and the avatar. A guest's lives only here; a signed-in
 * player's is kept on the server and this is the last copy it sent.
 */
export const PROGRESSION_KEY = 'pg2-progression';
/** The Story save's key (story/storySave.ts). Read here so the menu need not load the engine. */
const STORY_KEY = 'pigeon-chess:story:v1';

interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function storage(): KeyValueStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export interface SavedProgression {
  owner: string | null;
  save: ProgressionSave;
}

export function readProgression(store: KeyValueStore | null = storage()): SavedProgression | null {
  try {
    const raw = store?.getItem(PROGRESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { owner?: unknown; save?: unknown };
    return { owner: typeof parsed.owner === 'string' ? parsed.owner : null, save: normalizeProgression(parsed.save) };
  } catch {
    return null;
  }
}

export function writeProgression(saved: SavedProgression, store: KeyValueStore | null = storage()): void {
  try {
    store?.setItem(PROGRESSION_KEY, JSON.stringify(saved));
  } catch {
    // Storage full or blocked: the save lasts until the tab closes.
  }
}

/**
 * Items from Towers this browser has cleared, so clears made before this save existed still count.
 * For an account's copy, not the clear titles, Gerald skins and frames: only the server gives those.
 */
export function storyClearItems(store: KeyValueStore | null = storage()): string[] {
  try {
    const raw = store?.getItem(STORY_KEY);
    const cleared = raw ? (JSON.parse(raw) as { cleared?: unknown }).cleared : [];
    const items = Array.isArray(cleared) ? cleared.flatMap(tower => (typeof tower === 'number' ? storyClearRewards(tower) : [])) : [];
    return readProgression(store)?.owner ? items.filter(id => !serverOnlyClearItem(id)) : items;
  } catch {
    return [];
  }
}

const EVENT = 'pg2:items-found';

/** Call when the player finds items (a Tower clear, an event). The progression hook saves them. */
export function reportItemsFound(ids: string[]): void {
  if (typeof window === 'undefined' || ids.length === 0) return;
  window.dispatchEvent(new CustomEvent<string[]>(EVENT, { detail: ids }));
}

/** Fired when the server paid something for a checked Story run, so the account's saves are read again. */
export const STORY_PAID_EVENT = 'pg2:story-paid';

export function onStoryPaid(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(STORY_PAID_EVENT, listener);
  return () => window.removeEventListener(STORY_PAID_EVENT, listener);
}

const DROP_EVENT = 'pg2:story-drop';

/** A Story win dropped a Trinket. Kept as a new item, or turned into Mastery XP when already owned. */
export function reportStoryDrop(seed: number, match: number, tower?: number): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<{ seed: number; match: number; tower?: number }>(DROP_EVENT, { detail: { seed, match, tower } }));
}

export function onStoryDrop(listener: (drop: { seed: number; match: number; tower?: number }) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => listener((event as CustomEvent<{ seed: number; match: number; tower?: number }>).detail);
  window.addEventListener(DROP_EVENT, handler);
  return () => window.removeEventListener(DROP_EVENT, handler);
}

export function onItemsFound(listener: (ids: string[]) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => listener((event as CustomEvent<string[]>).detail);
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}

export { emptyProgression, grantItems };
