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
