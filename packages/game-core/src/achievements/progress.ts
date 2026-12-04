import { ACHIEVEMENTS, isAchievementLive, type AchievementDefinition } from './data';
import type { GameFacts } from './facts';
import {
  CHECKS,
  COUNTER_KEYS,
  SERVER_ONLY_ACHIEVEMENTS,
  SERVER_ONLY_COUNTERS,
  SET_KEYS,
  STAT_KEYS,
  STREAK_COUNTERS,
  counterKey,
  gameCounts,
  type StatKey,
} from './rules';

/** One player's achievements: what is unlocked (with when) and the counts behind the progress bars. */
export interface AchievementProgress {
  /** Achievement id -> ISO time it was unlocked. */
  unlocked: Record<string, string>;
  counters: Record<string, number>;
  sets: Record<string, string[]>;
  /** Games already counted, newest last, so a game never counts twice. */
  recentGames: string[];
}

export interface ProgressUpdate {
  progress: AchievementProgress;
  /** Ids unlocked by this update, in list order. */
  unlocked: string[];
}

const RECENT_GAMES = 200;
/** Longest id kept, and most entries per list: enough for every modifier. */
const MAX_ID = 40;
const MAX_LIST = 200;
const defs = new Map(ACHIEVEMENTS.map(def => [def.id, def]));

export function emptyProgress(): AchievementProgress {
  return { unlocked: {}, counters: {}, sets: {}, recentGames: [] };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Reads saved or sent progress, dropping anything malformed or unknown. */
export function normalizeProgress(raw: unknown): AchievementProgress {
  const source = isRecord(raw) ? raw : {};
  const progress = emptyProgress();
  const known = new Set(ACHIEVEMENTS.map(def => def.id));
  if (isRecord(source.unlocked)) {
    for (const [id, at] of Object.entries(source.unlocked)) {
      if (known.has(id) && typeof at === 'string') progress.unlocked[id] = at;
    }
  }
  if (isRecord(source.counters)) {
    for (const [key, value] of Object.entries(source.counters)) {
      if (!COUNTER_KEYS.includes(key)) continue;
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) progress.counters[key] = Math.floor(value);
    }
  }
  if (isRecord(source.sets)) {
    for (const [key, value] of Object.entries(source.sets)) {
      if (!SET_KEYS.includes(key) || !Array.isArray(value)) continue;
      progress.sets[key] = [...new Set(value.filter((id): id is string => typeof id === 'string' && id.length <= MAX_ID))].slice(0, MAX_LIST);
    }
  }
  if (Array.isArray(source.recentGames)) {
    progress.recentGames = source.recentGames.filter((id): id is string => typeof id === 'string' && id.length <= 80).slice(-RECENT_GAMES);
  }
  return progress;
}

function passes(id: string, progress: AchievementProgress, facts: GameFacts | null): boolean {
  const check = CHECKS[id];
  if (!check) return false;
  if (check.type === 'collect') return (progress.sets[id]?.length ?? 0) >= check.goal;
  if (check.type === 'game') return facts !== null && gameCounts(facts, defs.get(id)?.where) && check.test(facts);
  if (check.type === 'unlocks') {
    const count = Object.keys(progress.unlocked).filter(other => other !== id && (!check.category || defs.get(other)?.category === check.category)).length;
    return count >= check.goal;
  }
  return (progress.counters[counterKey(id)] ?? 0) >= check.goal;
}

/** Unlocks every live achievement the progress (and the game just played, if any) now earns. */
function settle(progress: AchievementProgress, facts: GameFacts | null, now: string): ProgressUpdate {
  const unlocked: string[] = [];
  const next = { ...progress, unlocked: { ...progress.unlocked } };
  // Twice: an unlock can complete a card that counts unlocks (Crumb Royalty, Scrapbook Keeper).
  for (let pass = 0; pass < 2; pass += 1) {
    for (const def of ACHIEVEMENTS) {
      if (next.unlocked[def.id] || !isAchievementLive(def)) continue;
      if (!passes(def.id, next, facts)) continue;
      next.unlocked[def.id] = now;
      unlocked.push(def.id);
    }
  }
  return { progress: next, unlocked };
}

/** Counts one finished game. A game already counted changes nothing. */
export function applyGame(progress: AchievementProgress, facts: GameFacts, now = new Date().toISOString()): ProgressUpdate {
  if (progress.recentGames.includes(facts.gameId)) return { progress, unlocked: [] };
  const counters = { ...progress.counters };
  const sets = { ...progress.sets };
  for (const [id, check] of Object.entries(CHECKS)) {
    if (!gameCounts(facts, defs.get(id)?.where)) continue;
    if (check.type === 'tally' && check.counts(facts)) counters[id] = (counters[id] ?? 0) + 1;
    if (check.type === 'streak' && check.applies(facts)) counters[id] = facts.result === 'win' ? (counters[id] ?? 0) + 1 : 0;
    if (check.type === 'collect') {
      const added = check.items(facts).filter(item => item.length <= MAX_ID);
      if (added.length > 0) sets[id] = [...new Set([...(sets[id] ?? []), ...added])].slice(0, MAX_LIST);
    }
  }
  const recentGames = [...progress.recentGames, facts.gameId].slice(-RECENT_GAMES);
  return settle({ ...progress, counters, sets, recentGames }, facts, now);
}

/** Raises stats such as ELO or friends. A stat never goes down. */
export function applyStats(
  progress: AchievementProgress,
  stats: Partial<Record<StatKey, number>>,
  now = new Date().toISOString(),
): ProgressUpdate {
  const counters = { ...progress.counters };
  for (const key of STAT_KEYS) {
    const value = stats[key];
    if (typeof value === 'number' && Number.isFinite(value) && value > (counters[key] ?? 0)) counters[key] = Math.floor(value);
  }
  return settle({ ...progress, counters }, null, now);
}

/** Adds one to an event counter, e.g. a replay watched. */
export function countEvent(progress: AchievementProgress, key: StatKey, now = new Date().toISOString()): ProgressUpdate {
  return applyStats(progress, { [key]: (progress.counters[key] ?? 0) + 1 }, now);
}

/**
 * Joins two players' worth of progress, e.g. a guest's into the account on sign-in.
 * Unlocks keep the earliest time, counters the higher value (a streak keeps the
 * base side's), lists every entry.
 * With `trusted: false` the second side is a browser: server-only counters and
 * achievements from it are ignored.
 */
export function mergeProgress(
  base: AchievementProgress,
  incoming: AchievementProgress,
  { trusted = true }: { trusted?: boolean } = {},
  now = new Date().toISOString(),
): ProgressUpdate {
  const unlocked = { ...base.unlocked };
  for (const [id, at] of Object.entries(incoming.unlocked)) {
    if (!trusted && SERVER_ONLY_ACHIEVEMENTS.includes(id)) continue;
    if (!unlocked[id] || at < unlocked[id]) unlocked[id] = at;
  }
  const counters = { ...base.counters };
  for (const [key, value] of Object.entries(incoming.counters)) {
    if (!trusted && SERVER_ONLY_COUNTERS.includes(key)) continue;
    if (STREAK_COUNTERS.includes(key)) {
      if (!(key in counters)) counters[key] = value;
      continue;
    }
    if (value > (counters[key] ?? 0)) counters[key] = value;
  }
  const sets = { ...base.sets };
  for (const [key, values] of Object.entries(incoming.sets)) {
    // A browser's list can't fill a server-only card (Full Deck's Mythic frame).
    if (!trusted && SERVER_ONLY_ACHIEVEMENTS.includes(key)) continue;
    sets[key] = [...new Set([...(sets[key] ?? []), ...values])].slice(0, MAX_LIST);
  }
  // A browser can't mark an online game (judged by the server) as already counted.
  const incomingGames = trusted ? incoming.recentGames : incoming.recentGames.filter(id => !id.startsWith('room:'));
  const recentGames = [...new Set([...base.recentGames, ...incomingGames])].slice(-RECENT_GAMES);
  const merged = settle({ unlocked, counters, sets, recentGames }, null, now);
  // Report as new only what the base side did not have yet.
  return { progress: merged.progress, unlocked: ACHIEVEMENTS.map(def => def.id).filter(id => merged.progress.unlocked[id] && !base.unlocked[id]) };
}

/** How far along a counted achievement is, for its progress bar. Null for one-game achievements. */
export function achievementGoal(id: string, progress: AchievementProgress): { current: number; goal: number } | null {
  const check = CHECKS[id];
  if (!check || check.type === 'game') return null;
  if (check.type === 'unlocks') {
    const current = Object.keys(progress.unlocked).filter(other => other !== id && (!check.category || defs.get(other)?.category === check.category)).length;
    return { current: Math.min(current, check.goal), goal: check.goal };
  }
  const current = check.type === 'collect' ? progress.sets[id]?.length ?? 0 : progress.counters[counterKey(id)] ?? 0;
  return { current: Math.min(current, check.goal), goal: check.goal };
}

/** Achievements the screen shows: coming-soon ones stay out until their feature ships. */
export function visibleAchievements(): AchievementDefinition[] {
  return ACHIEVEMENTS.filter(isAchievementLive);
}
