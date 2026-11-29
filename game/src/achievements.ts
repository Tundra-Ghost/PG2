import {
  applyGame,
  countEvent,
  emptyProgress,
  mergeProgress,
  normalizeProgress,
  type AchievementProgress,
  type GameFacts,
  type ProgressUpdate,
  type StatKey,
} from './gameCoreLite';
import { achievementStatsFromProfile, type LocalProfile } from './profile';

/**
 * This browser's achievements (#275). A guest's live only here; a signed-in
 * player's are kept on the server and this is the last copy it sent.
 */
export const ACHIEVEMENTS_KEY = 'pg2-achievements';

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

/** Saved progress and whose it is: an account's username, or null for a guest. */
export interface SavedAchievements {
  owner: string | null;
  progress: AchievementProgress;
}

/** The saved progress, or null the very first time (before anything was saved). */
export function readAchievements(store: KeyValueStore | null = storage()): SavedAchievements | null {
  try {
    const raw = store?.getItem(ACHIEVEMENTS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { owner?: unknown; progress?: unknown };
    return { owner: typeof parsed.owner === 'string' ? parsed.owner : null, progress: normalizeProgress(parsed.progress) };
  } catch {
    return null;
  }
}

export function writeAchievements(saved: SavedAchievements, store: KeyValueStore | null = storage()): void {
  try {
    store?.setItem(ACHIEVEMENTS_KEY, JSON.stringify(saved));
  } catch {
    // Storage full or blocked: progress lasts until the tab closes.
  }
}

/**
 * Folds the profile's stats and old unlocks into the progress, so nothing earned
 * before #275 is lost and the starter counts keep up with the profile.
 */
export function withProfile(progress: AchievementProgress, profile: LocalProfile): ProgressUpdate {
  return mergeProgress(progress, {
    ...emptyProgress(),
    unlocked: { ...profile.unlockedAchievements },
    counters: achievementStatsFromProfile(profile),
  });
}

/**
 * Ids in `next` that `before` did not have: what a toast should announce.
 * Ids in `known` (already on the profile, so earned earlier) are never announced.
 */
export function newlyUnlocked(before: AchievementProgress, next: AchievementProgress, known: Record<string, string> = {}): string[] {
  return Object.keys(next.unlocked).filter(id => !before.unlocked[id] && !known[id]);
}

export function recordLocalGame(progress: AchievementProgress, facts: GameFacts): ProgressUpdate {
  return applyGame(progress, facts);
}

export function recordLocalEvent(progress: AchievementProgress, key: StatKey): ProgressUpdate {
  return countEvent(progress, key);
}

const EVENT = 'pg2:achievement-event';

/**
 * Call when the player finishes watching a replay (#274). Counts toward
 * Instant Replay, which stays hidden until LIVE_FEATURES.replays is true.
 */
export function reportReplayWatched(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<StatKey>(EVENT, { detail: 'replaysWatched' }));
}

/** Listens for events reported with the functions above. Returns a stop function. */
export function onAchievementEvent(listener: (key: StatKey) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => listener((event as CustomEvent<StatKey>).detail);
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
