import type { BuildInfo } from './version';

/**
 * The "Update ready" pop-up. The build writes version.json next to index.html. An open
 * tab asks for it every few minutes and when it comes back into view, and shows a small
 * pop-up when a newer build is live. Reloading first saves everything this tab holds.
 */

/** How often a visible tab checks for a new build. */
export const POLL_MS = 5 * 60_000;

/** The version file, with a cache-buster so neither the browser nor a CDN serves an old copy. */
export function versionUrl(base: string, now: number): string {
  return `${base}version.json?t=${now}`;
}

function isBuild(value: unknown): value is BuildInfo {
  const build = value as BuildInfo | null;
  return !!build && typeof build.version === 'string' && typeof build.commit === 'string';
}

/** A dev build never asks: it has no version file and nothing to update to. */
export function canCheck(local: BuildInfo): boolean {
  return local.version !== '0.0.0-dev' && local.commit !== 'unknown';
}

/** The live build is a different one from this tab's. */
export function isNewBuild(remote: unknown, local: BuildInfo): boolean {
  if (!canCheck(local) || !isBuild(remote)) return false;
  if (remote.version === '0.0.0-dev' || remote.commit === 'unknown') return false;
  return remote.commit !== local.commit || remote.version !== local.version;
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Pick<Response, 'ok' | 'json'>>;

/** The live build, or null when it can't be read (offline, a dev server, a bad file). */
export async function fetchLiveBuild(url: string, fetchFn: FetchLike = fetch): Promise<BuildInfo | null> {
  try {
    const res = await fetchFn(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const body: unknown = await res.json();
    return isBuild(body) ? body : null;
  } catch {
    return null;
  }
}

/** What the tab is doing, for deciding whether a reload would lose anything. */
export interface ReloadContext {
  /** The screen under Settings, if Settings is open. */
  screen: string;
  /** The match on the board is still being played. */
  matchActive: boolean;
  /** That match is in the saved games, so a reload reopens it. */
  matchSaved: boolean;
  /** It is a Story match. Its result is recorded when the player leaves the board. */
  story: boolean;
}

/**
 * Null when the tab can reload now. 'match' while a match that has no save is on the board:
 * the pop-up waits and says "Update after this match".
 */
/**
 * The "Update ready" pop-up only shows on the main menu (Settings opened from it counts).
 * During any match, draft, lobby or other screen the update waits quietly.
 */
export function updatePromptAllowed(screen: string): boolean {
  return screen === 'menu';
}

export function reloadHold(ctx: ReloadContext): 'match' | null {
  if (ctx.screen !== 'game') return null;
  // A Story match reopens from its save, finished or not. Its result is recorded when the
  // player leaves the board, so an unsaved one waits even once it has ended.
  if (ctx.story) return ctx.matchSaved ? null : 'match';
  return ctx.matchActive && !ctx.matchSaved ? 'match' : null;
}

type Saver = () => void;
const savers = new Set<Saver>();

/** Runs `save` just before an update reload. Returns a function that removes it. */
export function onBeforeUpdateReload(save: Saver): () => void {
  savers.add(save);
  return () => {
    savers.delete(save);
  };
}

/**
 * Saves everything, then reloads. Each saver runs even if another throws, so one bad save
 * can't stop the rest. Returns how many savers failed.
 */
export function saveAndReload(reload: () => void = () => window.location.reload()): number {
  let failed = 0;
  for (const save of [...savers]) {
    try {
      save();
    } catch {
      failed += 1;
    }
  }
  reload();
  return failed;
}

type Listener = () => void;
let ready = false;
const listeners = new Set<Listener>();

/** A newer build is live (from version.json, or a code file that went missing after a deploy). */
export function markUpdateReady(): void {
  if (ready) return;
  ready = true;
  for (const listener of [...listeners]) listener();
}

export function updateReady(): boolean {
  return ready;
}

export function onUpdateReady(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** For tests. */
export function resetUpdateState(): void {
  ready = false;
  listeners.clear();
  savers.clear();
}

/** Asked by a failed code-file load: can the tab reload right now without losing a match? */
let canReloadNow: () => boolean = () => true;
export function setReloadGate(gate: () => boolean): void {
  canReloadNow = gate;
}
export function reloadAllowedNow(): boolean {
  try {
    return canReloadNow();
  } catch {
    return true;
  }
}
