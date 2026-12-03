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

let uploading = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
const RETRY_MS = 10_000;

/**
 * Sends the current choice. One request at a time, so a slow earlier pick can
 * never land after a later one; whatever changed meanwhile goes next. A failed
 * send is retried while the player stays signed in.
 */
function upload(username: string) {
  if (uploading) return;
  const choice = current.choice;
  uploading = true;
  void api.save(choice).then(
    saved => {
      uploading = false;
      if (signedInAs !== username || current.owner !== username) return;
      if (current.choice !== choice) upload(username);
      // The server keeps only what the account owns: take its copy if it changed anything.
      else set({ ...current, choice: saved ? normalizeSkins(saved) : choice, unsent: false });
    },
    () => {
      uploading = false;
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = setTimeout(() => {
        retryTimer = null;
        if (signedInAs === username && current.owner === username && current.unsent) upload(username);
      }, RETRY_MS);
    },
  );
}

/** Pick a piece set, board theme or move effect. */
export function setSkinChoice(patch: Partial<SkinChoice>): void {
  const choice = normalizeSkins({ ...current.choice, ...patch });
  if (sameSkins(choice, current.choice)) return;
  // Only a confirmed account copy is marked unsent. Until the account's packs
  // have been read, a pick stays local, so it can never overwrite them.
  set({ owner: current.owner, choice, unsent: signedInAs !== null });
  if (signedInAs) upload(signedInAs);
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
    if (current.choice !== sent || !saved) {
      // Picked while the request ran, this account's unsent pick, or an account with none saved: send it.
      set({ ...current, unsent: true });
      upload(username);
    } else {
      const next = normalizeSkins(saved);
      // Same packs: keep the object, so the board does not redraw.
      set({ owner: username, choice: sameSkins(next, current.choice) ? current.choice : next, unsent: false });
    }
  } catch {
    // Server unreachable: picks stay local and the account's packs are untouched.
    // The next sign-in reads them again.
  }
}

/** Signed out: the looks stay, as a guest's. */
export function signOutSkins(): void {
  signedInAs = null;
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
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
  uploading = false;
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  api = SERVER;
  set(saved);
}
