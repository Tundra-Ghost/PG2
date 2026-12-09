import type { MasteryGainView } from '@pigeon-chess/game-core';

/** Gains kept at most, oldest dropped first: a room reads its own within the same call. */
const MAX_KEPT = 500;

/**
 * The Card Mastery a finished game gave each account, from the progression hook to the room
 * that judged the game (#990). Memory only: a room copies its seat's gain onto the seat.
 */
export function createMasteryGains(max = MAX_KEPT) {
  const kept = new Map<string, MasteryGainView>();
  const key = (userId: string, gameId: string) => `${userId}\n${gameId}`;
  return {
    put(userId: string, gameId: string, gain: MasteryGainView): void {
      kept.set(key(userId, gameId), gain);
      while (kept.size > max) kept.delete(kept.keys().next().value!);
    },
    /** The gain once: a second read gets null. */
    take(userId: string, gameId: string): MasteryGainView | null {
      const k = key(userId, gameId);
      const gain = kept.get(k) ?? null;
      kept.delete(k);
      return gain;
    },
  };
}

/** Cards a gain may name: a draft is far smaller, so anything bigger is not ours. */
const MAX_CARDS = 32;

/** A gain read back from a saved room, or undefined when it is not the shape we save. */
export function restoredGain(raw: unknown): MasteryGainView | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const { gained, xp } = raw as { gained?: unknown; xp?: unknown };
  const numbers = (value: unknown): Record<string, number> | null => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0 || entries.length > MAX_CARDS) return null;
    return entries.every(([, n]) => typeof n === 'number' && Number.isFinite(n) && n >= 0) ? (value as Record<string, number>) : null;
  };
  const g = numbers(gained);
  const x = numbers(xp);
  if (!g || !x || Object.keys(g).some(id => !(id in x))) return undefined;
  return { gained: g, xp: x };
}

