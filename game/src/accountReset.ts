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
registerLocalResetKeys('match history', ['pigeon-chess-replays', 'pigeon-chess-replays-fetched', 'pigeon-chess-bot-games']);
registerLocalResetKeys('story runs', ['pigeon-chess:story:v1']);
registerLocalResetKeys('collection', ['pg2-progression']);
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

/** Asks the server to reset a signed-in account. Resolves to an error message, or null when done. */
export async function resetServerAccount(confirm: string): Promise<string | null> {
  try {
    const res = await apiCall('/api/account/reset', { body: { confirm } });
    if (res.ok) return null;
    const body = (await res.json().catch(() => ({}))) as { error?: string; nextAllowedAt?: number };
    if (res.status === 429 && body.nextAllowedAt) {
      return `You can reset your account once every 30 days. Next chance: ${new Date(body.nextAllowedAt).toLocaleDateString()}.`;
    }
    return body.error ?? 'Could not reset the account.';
  } catch {
    return 'Could not reach the server.';
  }
}
