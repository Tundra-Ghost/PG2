import { createHmac, randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

/**
 * Guards for achievements a player could farm with a second account (BUGS.md known limits):
 * Unstoppable (10 ranked wins in a row) and Tag Team (5 2v1 wins with a friend). A win counts
 * only against (or with) an established account, at most twice a day per opponent or partner.
 * Unstoppable also skips an opponent on the same device (a random per-browser id, hashed).
 * Addresses are never used: friends share a house and strangers share a mobile carrier.
 */

/** Ranked games the other player must have played. */
export const FARM_MIN_RATED_GAMES = 5;
/** Counted wins against the same opponent (or with the same partner) per day. */
export const FARM_WINS_PER_DAY = 2;

/**
 * Key for device hashes. Random per process and never saved, so a hash only compares two
 * devices seen by this server run. The device id itself is never stored.
 */
const HASH_KEY = randomBytes(32);

/** A device id sent by the browser (online/deviceId.ts): a random UUID-like string, or nothing. */
export function validDeviceId(raw: unknown): string | undefined {
  return typeof raw === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(raw) ? raw : undefined;
}

/** A one-way hash of a device id, for the same-device check. Held in memory only. */
export function deviceHash(id: string): string {
  return createHmac('sha256', HASH_KEY).update(id).digest('hex').slice(0, 32);
}

export interface FarmCheck {
  userId: string;
  /** The opponent (ranked) or partner (2v1). Null: a guest, never established. */
  otherId: string | null;
  /**
   * Device hashes of the two players (Unstoppable only). Equal: the same device, not counted.
   * Missing (an older app, blocked storage): not checked.
   */
  myDevice?: string;
  otherDevice?: string;
  /** Only a win can farm: a loss or draw always counts (it ends a streak). */
  win: boolean;
  /** The other player's ranked-game count already includes this game (a ranked room rates before it judges). */
  rated?: boolean;
}

export interface FarmGuard {
  /** True if this game may count for the guarded achievements. Records the win when it counts. */
  counts(check: FarmCheck): boolean;
}

export function createFarmGuard(db: DatabaseSync, ratedGames: (userId: string) => number, now: () => number = Date.now): FarmGuard {
  db.exec(`CREATE TABLE IF NOT EXISTS farm_win (
    user_id TEXT NOT NULL,
    other_id TEXT NOT NULL,
    day TEXT NOT NULL,
    n INTEGER NOT NULL,
    PRIMARY KEY (user_id, other_id, day)
  )`);
  const read = db.prepare('SELECT n FROM farm_win WHERE user_id = ? AND other_id = ? AND day = ?');
  const bump = db.prepare(`INSERT INTO farm_win (user_id, other_id, day, n) VALUES (?, ?, ?, 1)
    ON CONFLICT(user_id, other_id, day) DO UPDATE SET n = n + 1`);
  const prune = db.prepare('DELETE FROM farm_win WHERE day < ?');
  const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  let pruned = '';
  return {
    counts({ userId, otherId, myDevice, otherDevice, win, rated }) {
      if (!win) return true;
      if (!otherId || otherId === userId) return false;
      if (myDevice && otherDevice && myDevice === otherDevice) return false;
      // Games before this one: a ranked room has already counted this game for both players.
      if (ratedGames(otherId) - (rated ? 1 : 0) < FARM_MIN_RATED_GAMES) return false;
      const day = dayOf(now());
      // Old days are never read again: keep the table small.
      if (pruned !== day) {
        prune.run(day);
        pruned = day;
      }
      const n = (read.get(userId, otherId, day) as { n: number } | undefined)?.n ?? 0;
      if (n >= FARM_WINS_PER_DAY) return false;
      bump.run(userId, otherId, day);
      return true;
    },
  };
}
