import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { mergeFavorites, normalizeFavorites, toggleFavorite } from './gameCoreLite';
import { fetchFavorites, mergeFavoritesUp, saveFavorites, type Account } from './online/account';
import type { SyncState } from './online/useAccount';

/**
 * Starred modifiers. A guest's live in this browser; a signed-in player's are
 * kept on the account and this is the last copy. On sign-in a guest's stars
 * join the account, like achievements (#277). Another account's copy never does.
 */
export const FAVORITES_KEY = 'pg2-favorite-modifiers';

export interface SavedFavorites {
  /** The account's username, or null for a guest. */
  owner: string | null;
  ids: string[];
  /** A star changed while signed in that the server has not taken yet. */
  unsent: boolean;
}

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

export function readFavorites(store: KeyValueStore | null = storage()): SavedFavorites {
  try {
    const raw = store?.getItem(FAVORITES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<keyof SavedFavorites, unknown>>;
      return {
        owner: typeof parsed.owner === 'string' ? parsed.owner : null,
        ids: normalizeFavorites(parsed.ids),
        unsent: parsed.unsent === true,
      };
    }
  } catch {
    // Unreadable: start empty.
  }
  return { owner: null, ids: [], unsent: false };
}

function writeFavorites(saved: SavedFavorites, store: KeyValueStore | null = storage()): void {
  try {
    store?.setItem(FAVORITES_KEY, JSON.stringify(saved));
  } catch {
    // Storage full or blocked: stars last until the tab closes.
  }
}

let current: SavedFavorites = readFavorites();
/** The username stars are sent to, or null while signed out or not synced. */
let signedInAs: string | null = null;
const listeners = new Set<() => void>();

function set(next: SavedFavorites) {
  current = next;
  writeFavorites(next);
  listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => current.ids;

/** True while a save is on its way. Saves go one at a time, so the server never ends on an older list. */
let uploading = false;

function upload(owner: string, ids: string[]) {
  if (uploading) return; // The save in flight sends the newest list when it finishes.
  uploading = true;
  api
    .save(ids)
    .then(saved => {
      uploading = false;
      if (current.owner !== owner) return; // Another account since: leave that alone.
      if (current.ids === ids) set({ owner, ids: normalizeFavorites(saved), unsent: false });
      else if (signedInAs === owner) upload(owner, current.ids); // Starred again meanwhile.
    })
    .catch(() => {
      uploading = false;
      // Kept as unsent: the next star, or the next sign-in, sends the whole list.
      if (current.owner === owner) set({ ...current, unsent: true });
    });
}

/** Stars or unstars a modifier. Signed in, the account gets the new list. */
export function toggleFavoriteModifier(id: string): void {
  const ids = toggleFavorite(current.ids, id);
  set({ ...current, ids, unsent: current.owner !== null });
  if (signedInAs !== null && current.owner === signedInAs) upload(signedInAs, ids);
}

/** The starred modifier ids, oldest first, and a toggle. */
export function useFavoriteModifiers(): { favorites: string[]; toggle: (id: string) => void } {
  const favorites = useSyncExternalStore(subscribe, snapshot, snapshot);
  return { favorites, toggle: useCallback(toggleFavoriteModifier, []) };
}

/** Test hook: forget the in-memory copy. */
export function resetFavoritesForTest(saved: SavedFavorites = { owner: null, ids: [], unsent: false }): void {
  current = saved;
  signedInAs = null;
  uploading = false;
  api = SERVER;
}

/** The saved list, for tests. */
export const currentFavorites = (): SavedFavorites => current;

/**
 * Keeps stars in step with the account. Call once, in App.
 * Signing in: a guest's stars (or this account's unsent ones) go up; another
 * account's copy is replaced by the server's. Signing out starts an empty guest list.
 */
export function useFavoriteSync({ account, ready, sync }: { account: Account | null; ready: boolean; sync: SyncState }): void {
  const username = account?.username ?? null;
  const signedIn = username !== null && sync === 'synced';

  useEffect(() => {
    if (!signedIn || !username) return;
    const session = { stale: false };
    void signInFavorites(username, SERVER, session);
    return () => {
      session.stale = true;
      signedInAs = null;
    };
  }, [signedIn, username]);

  useEffect(() => {
    signOutFavorites(ready, username);
  }, [ready, username]);
}

export interface FavoriteApi {
  fetch(): Promise<unknown>;
  save(ids: string[]): Promise<unknown>;
  merge(ids: string[]): Promise<unknown>;
}

const SERVER: FavoriteApi = { fetch: fetchFavorites, save: saveFavorites, merge: mergeFavoritesUp };
let api: FavoriteApi = SERVER;

/**
 * Signing in as `username`. A guest's stars join the account; this account's
 * unsent stars replace the server's; another account's copy is dropped for
 * the server's. Exported for tests.
 */
export async function signInFavorites(username: string, server: FavoriteApi, session = { stale: false }): Promise<void> {
  api = server;
  const before = current;
  const guest = before.owner === null;
  const mine = before.owner === username;
  // Another account's stars never show under this one, even if the server can't be reached.
  set(mine || guest ? { ...before, owner: username } : { owner: username, ids: [], unsent: false });
  const sent = current;
  try {
    const saved = await (guest ? server.merge(before.ids) : mine && before.unsent ? server.save(before.ids) : server.fetch());
    if (session.stale) return;
    signedInAs = username;
    if (current.ids !== sent.ids) {
      // A star tapped while the request ran is kept and sent.
      // A guest's star removed meanwhile stays removed, though the merge reply still has it.
      const ids = guest
        ? mergeFavorites(saved, current.ids).filter(id => current.ids.includes(id) || !before.ids.includes(id))
        : current.ids;
      set({ owner: username, ids, unsent: true });
      upload(username, ids);
    } else {
      set({ owner: username, ids: normalizeFavorites(saved), unsent: false });
    }
  } catch {
    // Server unreachable. A guest list stays a guest list, so the next
    // sign-in merges it instead of replacing the account's stars.
    if (!session.stale && guest) set({ ...current, owner: null, unsent: false });
  }
}

/** Signed out: start an empty guest list, so one account's stars never join the next. */
export function signOutFavorites(ready: boolean, username: string | null): void {
  if (!ready || username || current.owner === null) return;
  set({ owner: null, ids: [], unsent: false });
}
