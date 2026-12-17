import { apiCall } from './online/account';

/**
 * "Reset my account" on this device. Each feature that keeps progress in this
 * browser registers what to clear, so a new store (Mastery, Trinkets, ...)
 * adds itself with registerLocalReset and is never missed.
 *
 * Never cleared: the account session, settings, the tutorial flag, your own
 * puzzles, and ELO (kept on the profile, and owned by the server when signed in).
 */
export type LocalResetHook = (store: Storage) => void;

const hooks = new Map<string, LocalResetHook>();

export function registerLocalReset(name: string, hook: LocalResetHook): void {
  hooks.set(name, hook);
}

/** Registers a hook that removes these storage keys. */
export function registerLocalResetKeys(name: string, keys: string[]): void {
  registerLocalReset(name, store => {
    for (const key of keys) store.removeItem(key);
  });
}

export function localResetNames(): string[] {
  return [...hooks.keys()];
}

/** The word the player types to confirm. Same as the server's. */
export const RESET_CONFIRM_WORD = 'RESET';

const PROFILE_KEY = 'pg2-profile';
/** profile.ts reads this once, on the next load (RESET_SEED_KEY there). */
const SEED_KEY = 'pg2-profile-reset';

// What a reset clears today. Keys belong to: achievements.ts, achievementPins.ts, favorites.ts,
// skins/choice.ts, replays.ts, savedBotGames.ts, story/storySave.ts and progression.ts.
registerLocalResetKeys('achievements', ['pg2-achievements', 'pg2-achievement-pins']);
registerLocalResetKeys('favorites', ['pg2-favorite-modifiers']);
registerLocalResetKeys('skins', ['pg2-skins']);
registerLocalResetKeys('match history', ['pigeon-chess-replays', 'pigeon-chess-replays-fetched', 'pigeon-chess-replays-pinned', 'pigeon-chess-bot-games']);
registerLocalResetKeys('story runs', ['pigeon-chess:story:v1']);
registerLocalResetKeys('collection', ['pg2-progression']);
// New-unlock notices already shown (unlocks.ts), so unlocks earned again after a reset toast again.
registerLocalReset('unlock notices', store => {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key?.startsWith('pg2-unlock-notices:')) keys.push(key);
  }
  for (const key of keys) store.removeItem(key);
});
// The once-per-player lists of puzzles solved and replays watched (achievements.ts), so they count again for Stats.
registerLocalReset('puzzle and replay lists', store => {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key && (key.startsWith('pg2-puzzles-solved:') || key.startsWith('pg2-replays-watched:'))) keys.push(key);
  }
  for (const key of keys) store.removeItem(key);
});
// The profile: stats, match history, titles, avatar and motto go; the name and ELO stay.
registerLocalReset('profile', store => {
  const raw = store.getItem(PROFILE_KEY);
  if (!raw) return;
  try {
    const old = JSON.parse(raw) as { displayName?: unknown; elo?: unknown; region?: unknown };
    store.removeItem(PROFILE_KEY);
    // Kept so the game does not ask for a name again; everything else starts fresh on next load.
    store.setItem(
      SEED_KEY,
      JSON.stringify({ displayName: old.displayName, elo: old.elo, region: old.region }),
    );
  } catch {
    store.removeItem(PROFILE_KEY);
  }
});

/** Runs every local hook. A broken hook doesn't stop the others. */
export function resetLocalProgress(store: Storage = localStorage): string[] {
  const failed: string[] = [];
  for (const [name, hook] of hooks) {
    try {
      hook(store);
    } catch {
      failed.push(name);
    }
  }
  return failed;
}

/** Written on every reset so other open tabs reload instead of saving their old copy back. */
const RESET_SIGNAL_KEY = 'pg2-reset-at';
/** The last server reset this browser has applied, per account. */
const seenKey = (userId: string) => `pg2-reset-seen:${userId}`;

/** Clears this browser's progress and tells other tabs. The caller reloads. */
export function resetThisBrowser(userId: string | null, resetAt: number | null, store: Storage = localStorage): void {
  resetLocalProgress(store);
  try {
    if (userId && resetAt !== null) store.setItem(seenKey(userId), String(resetAt));
    store.setItem(RESET_SIGNAL_KEY, String(Date.now()));
  } catch {
    // Storage blocked: nothing else to tell.
  }
}

/** Other tabs reload at once when this browser resets, so they can't upload their old copy. */
export function watchForReset(): void {
  window.addEventListener('storage', event => {
    if (event.key === (import.meta.env.VITE_ROOST_BETA === '1' ? 'winter-preview/' : '') + RESET_SIGNAL_KEY) window.location.reload();
  });
}

/**
 * On sign-in: if the account was reset on another device after this browser last
 * saw a reset, this browser's copy is old. Wipe it before anything syncs.
 * True when the caller should reload.
 */
export async function applyRemoteReset(userId: string, store: Storage = localStorage): Promise<boolean> {
  let lastResetAt: number | null = null;
  try {
    const res = await apiCall('/api/account/reset');
    if (!res.ok) return false;
    lastResetAt = ((await res.json()) as { lastResetAt?: unknown }).lastResetAt as number | null;
  } catch {
    return false;
  }
  if (typeof lastResetAt !== 'number') return false;
  let seen = 0;
  try {
    seen = Number(store.getItem(seenKey(userId)) ?? 0);
  } catch {
    return false;
  }
  if (seen >= lastResetAt) return false;
  resetThisBrowser(userId, lastResetAt, store);
  return true;
}

/** Asks the server to reset a signed-in account. Resolves to an error message, or null when done. */
export async function resetServerAccount(confirm: string): Promise<{ error: string } | { lastResetAt: number }> {
  try {
    const res = await apiCall('/api/account/reset', { body: { confirm } });
    if (res.ok) return { lastResetAt: ((await res.json()) as { lastResetAt: number }).lastResetAt };
    const body = (await res.json().catch(() => ({}))) as { error?: string; nextAllowedAt?: number };
    if (res.status === 429 && body.nextAllowedAt) {
      return { error: `You can reset your account once every 30 days. Next chance: ${new Date(body.nextAllowedAt).toLocaleDateString()}.` };
    }
    return { error: body.error ?? 'Could not reset the account.' };
  } catch {
    return { error: 'Could not reach the server.' };
  }
}

const RESET_NOTICE_KEY = 'pigeon-chess-reset-notice';

/** Remembers, across the reload that follows a reset, to say it worked (#412). */
export function markResetNotice(kind: 'account' | 'device', store: Storage = sessionStorage): void {
  try {
    store.setItem(RESET_NOTICE_KEY, kind);
  } catch {
    // Storage blocked: the reset still happened, just without the message.
  }
}

/** The reset to report after the reload, once. */
export function takeResetNotice(store: Storage = sessionStorage): 'account' | 'device' | null {
  try {
    const kind = store.getItem(RESET_NOTICE_KEY);
    store.removeItem(RESET_NOTICE_KEY);
    return kind === 'account' || kind === 'device' ? kind : null;
  } catch {
    return null;
  }
}
