import type { FirstKey, PersonalRecordKey, StatCounterKey, StatsVisibility } from '../gameCoreLite';
import type { OwnStats } from '../components/PlayerStats/statsView';
import { apiCall, readToken, sendOnce } from './account';

/** Player stats (docs/stats/catalog.md). The server keeps them; these only read and set the visibility. */

export interface RecordsBoard {
  records: { key: PersonalRecordKey; entries: { name: string; value: number; at: number }[] }[];
  firsts: { key: FirstKey; name: string; at: number }[];
  players: number;
}

export async function fetchOwnStats(): Promise<{ stats: OwnStats; visibility: StatsVisibility }> {
  const res = await apiCall('/api/stats/me');
  if (!res.ok) throw new Error(`stats fetch failed: ${res.status}`);
  return (await res.json()) as { stats: OwnStats; visibility: StatsVisibility };
}

export async function fetchRecordsBoard(): Promise<RecordsBoard> {
  const res = await apiCall('/api/stats/records');
  if (!res.ok) throw new Error(`records fetch failed: ${res.status}`);
  return (await res.json()) as RecordsBoard;
}

export async function saveStatsVisibility(visibility: StatsVisibility): Promise<void> {
  const res = await apiCall('/api/stats/visibility', { method: 'PUT', body: { visibility } });
  if (!res.ok) throw new Error(`visibility save failed: ${res.status}`);
}

/**
 * Adds one to a Stats counter (puzzles solved, replays watched) for a signed-in player.
 * Fire and forget: one try, never waking a sleeping server, and a failure never bothers the player.
 */
export async function countStat(key: StatCounterKey, send = sendOnce, token = readToken): Promise<void> {
  if (!token()) return;
  try {
    await send('/api/stats/count', { method: 'POST', body: { key } });
  } catch {
    // Offline or asleep: this one is not counted.
  }
}
