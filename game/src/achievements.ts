import {
  applyGame,
  applyStats,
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

/** An event from outside a game: add one to a stat, or raise it to `value`. */
export interface AchievementEvent {
  key: StatKey;
  value?: number;
}

export function recordLocalEvent(progress: AchievementProgress, key: StatKey, value?: number): ProgressUpdate {
  return value === undefined ? countEvent(progress, key) : applyStats(progress, { [key]: value });
}

const EVENT = 'pg2:achievement-event';
export const REPLAYS_WATCHED_KEY = 'pg2-replays-watched';
export const PUZZLES_SOLVED_KEY = 'pg2-puzzles-solved';
const MAX_REMEMBERED = 500;

function dispatch(detail: AchievementEvent): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<AchievementEvent>(EVENT, { detail }));
}

/** Ids saved under `key`. Adds `id` and returns true if it was new. */
export function rememberOnce(key: string, id: string, store: KeyValueStore | null = storage()): { added: boolean; count: number } {
  let seen: string[] = [];
  try {
    const parsed: unknown = JSON.parse(store?.getItem(key) ?? '[]');
    if (Array.isArray(parsed)) seen = parsed.filter((entry): entry is string => typeof entry === 'string');
  } catch {
    // Damaged: start again.
  }
  if (seen.includes(id)) return { added: false, count: seen.length };
  seen = [...seen, id].slice(-MAX_REMEMBERED);
  try {
    store?.setItem(key, JSON.stringify(seen));
  } catch {
    // Storage blocked: it still counts this once.
  }
  return { added: true, count: seen.length };
}

/**
 * Call when the player finishes watching a replay (#274). Each replay counts
 * once, even after a reload (Instant Replay, Film Study). True when it was new.
 */
export function reportReplayWatched(replayId: string): boolean {
  if (!rememberOnce(ownKey(REPLAYS_WATCHED_KEY), replayId).added) return false;
  dispatch({ key: 'replaysWatched' });
  return true;
}

/** Each player on a shared browser keeps their own list: the account in the saved progress, or the guest. */
function ownKey(key: string): string {
  return `${key}:${readAchievements()?.owner ?? 'guest'}`;
}

/**
 * Call when a built-in puzzle is solved. The stat is the number of different
 * built-in puzzles solved by this player, so replaying one never counts twice (Brain Teaser, Puzzle Box).
 * True when it was new.
 */
export function reportPuzzleSolved(puzzleId: string): boolean {
  if (!rememberOnce(ownKey(PUZZLES_SOLVED_KEY), puzzleId).added) return false;
  dispatch({ key: 'puzzlesSolved' });
  return true;
}

/** Every puzzle this player has solved, built-in or their own (for "Next puzzle"). Never counts for achievements. */
export const PUZZLES_DONE_KEY = 'pg2-puzzles-done';

/** Remembers a solved puzzle of any kind, so "Next puzzle" can skip it. */
export function rememberPuzzleDone(puzzleId: string, store: KeyValueStore | null = storage()): void {
  rememberOnce(ownKey(PUZZLES_DONE_KEY), puzzleId, store);
}

/** Forgets a solve: the player changed that puzzle, so it counts as new for "Next puzzle". */
export function forgetPuzzleDone(puzzleId: string, store: KeyValueStore | null = storage()): void {
  const key = ownKey(PUZZLES_DONE_KEY);
  try {
    const parsed: unknown = JSON.parse(store?.getItem(key) ?? '[]');
    if (!Array.isArray(parsed) || !parsed.includes(puzzleId)) return;
    store?.setItem(key, JSON.stringify(parsed.filter(entry => entry !== puzzleId)));
  } catch {
    // Damaged or blocked: nothing to forget.
  }
}

/** The ids of every puzzle this player has solved: their own and the built-in ones. */
export function readPuzzlesDone(store: KeyValueStore | null = storage()): Set<string> {
  const read = (key: string): string[] => {
    try {
      const parsed: unknown = JSON.parse(store?.getItem(ownKey(key)) ?? '[]');
      return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === 'string') : [];
    } catch {
      return [];
    }
  };
  return new Set([...read(PUZZLES_SOLVED_KEY), ...read(PUZZLES_DONE_KEY)]);
}

/** Listens for events reported with the functions above. Returns a stop function. */
export function onAchievementEvent(listener: (event: AchievementEvent) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => listener((event as CustomEvent<AchievementEvent>).detail);
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
