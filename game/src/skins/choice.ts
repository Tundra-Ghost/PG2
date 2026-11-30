import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { DEFAULT_SKINS, normalizeSkins, sameSkins, type SkinChoice } from '../gameCoreLite';
import { fetchSkins, saveSkins, type Account } from '../online/account';
import type { SyncState } from '../online/useAccount';
import { boardSkinsFor, type BoardSkins } from './packs';

/**
 * The player's skin packs (#245). A guest's live in this browser. A signed-in
 * player's are kept on the account, so they follow them to other devices;
 * this is the last copy. Packs are free, so any choice is always allowed.
 */
export const SKINS_KEY = 'pg2-skins';

export interface SavedSkins {
  /** The account's username, or null for a guest. */
  owner: string | null;
  choice: SkinChoice;
  /** Changed while signed in, and the server has not taken it yet. */
  unsent: boolean;
}

export interface SkinApi {
  fetch(): Promise<unknown>;
  save(choice: SkinChoice): Promise<unknown>;
}

const SERVER: SkinApi = { fetch: fetchSkins, save: saveSkins };

function read(): SavedSkins {
  try {
    const raw = localStorage.getItem(SKINS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<keyof SavedSkins, unknown>>;
      return {
        owner: typeof parsed.owner === 'string' ? parsed.owner : null,
        choice: normalizeSkins(parsed.choice),
        unsent: parsed.unsent === true,
      };
    }
  } catch {
    // Unreadable or blocked: start from the defaults.
  }
  return { owner: null, choice: DEFAULT_SKINS, unsent: false };
}

let current: SavedSkins = read();
/** The username choices are sent to once the account has synced, or null. */
let signedInAs: string | null = null;
let api: SkinApi = SERVER;
const listeners = new Set<() => void>();

function set(next: SavedSkins) {
  current = next;
  try {
    localStorage.setItem(SKINS_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the choice lasts until the tab closes.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const currentSkins = (): SavedSkins => current;
const snapshot = () => current.choice;

function upload(username: string, choice: SkinChoice) {
  void api.save(choice).then(
    () => {
      if (current.owner === username && current.choice === choice) set({ ...current, unsent: false });
    },
    () => {
      // Stays unsent: the next sign-in sends it.
    },
  );
}

/** Pick a piece set, board theme or move effect. */
export function setSkinChoice(patch: Partial<SkinChoice>): void {
  const choice = normalizeSkins({ ...current.choice, ...patch });
  if (sameSkins(choice, current.choice)) return;
  const owner = signedInAs ?? current.owner;
  set({ owner, choice, unsent: owner !== null });
  if (signedInAs) upload(signedInAs, choice);
}

/** The player's own choice, kept in step across components. */
export function useSkinChoice(): SkinChoice {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** The player's choice on both sides of the board: local, bot and puzzle games. */
export function useOwnBoardSkins(): BoardSkins {
  const choice = useSkinChoice();
  return useMemo(() => boardSkinsFor(choice), [choice]);
}

/**
 * Signing in as `username`. This account's unsent choice goes up. Otherwise
 * the account's saved choice wins; an account with none takes this
 * browser's. Exported for tests.
 */
export async function signInSkins(username: string, server: SkinApi = SERVER, session = { stale: false }): Promise<void> {
  api = server;
  const before = current;
  const mine = before.owner === username;
  if (!mine && before.owner !== null) {
    // Another account's looks: show the defaults until this account's arrive.
    set({ owner: username, choice: DEFAULT_SKINS, unsent: false });
  } else {
    set({ ...before, owner: username });
  }
  const sent = current.choice;
  try {
    const saved = mine && before.unsent ? null : await server.fetch();
    if (session.stale) return;
    signedInAs = username;
    if (current.choice !== sent) {
      // Picked while the request ran: keep it and send it.
      upload(username, current.choice);
    } else if (saved) {
      set({ owner: username, choice: normalizeSkins(saved), unsent: false });
    } else {
      upload(username, current.choice);
    }
  } catch {
    // Server unreachable: keep what is shown. A later change marks it unsent.
    if (!session.stale) signedInAs = username;
  }
}

/** Signed out: the looks stay, as a guest's. */
export function signOutSkins(): void {
  signedInAs = null;
  if (current.owner !== null) set({ owner: null, choice: current.choice, unsent: false });
}

/** Keeps skins in step with the account. Call once, in App. */
export function useSkinSync({ account, ready, sync }: { account: Account | null; ready: boolean; sync: SyncState }): void {
  const username = account?.username ?? null;
  const signedIn = username !== null && sync === 'synced';
  useEffect(() => {
    if (!signedIn || !username) return;
    const session = { stale: false };
    void signInSkins(username, SERVER, session);
    return () => {
      session.stale = true;
      signedInAs = null;
    };
  }, [signedIn, username]);
  useEffect(() => {
    if (ready && !username) signOutSkins();
  }, [ready, username]);
}

export function resetSkinsForTest(saved: SavedSkins = { owner: null, choice: DEFAULT_SKINS, unsent: false }): void {
  signedInAs = null;
  api = SERVER;
  set(saved);
}
