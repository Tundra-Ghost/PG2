/**
 * Counters the browser reports, for things that run only there (docs/stats/catalog.md,
 * "New logging"). Plain counts, never event logs, and never trusted for records.
 */
export const STAT_COUNTER_KEYS = ['puzzlesSolved', 'replaysWatched'] as const;

export type StatCounterKey = (typeof STAT_COUNTER_KEYS)[number];

export type StatCounters = Partial<Record<StatCounterKey, number>>;

export function isStatCounterKey(key: unknown): key is StatCounterKey {
  return (STAT_COUNTER_KEYS as readonly unknown[]).includes(key);
}
