import type { DatabaseSync } from 'node:sqlite';
import type { Color, RatingChange } from '@pigeon-chess/game-core';

/** Every account starts here. */
export const STARTING_ELO = 1200;
/** How far one game can move a rating. */
export const K_FACTOR = 32;
/** Ratings never drop below this, so a bad streak can't run away. */
export const ELO_FLOOR = 100;

/** Standard Elo: the change for a player rated `mine` against `theirs` with score 1, 0.5 or 0. */
export function eloDelta(mine: number, theirs: number, score: number): number {
  const expected = 1 / (1 + 10 ** ((theirs - mine) / 400));
  return Math.round(K_FACTOR * (score - expected));
}

/**
 * ELO per account. Only the server writes it: ranked games update it when
 * they end, and the profile route reads it. Clients can't set it.
 */
export interface Ratings {
  /** The account's rating, or STARTING_ELO if it has never played a ranked game. */
  get(userId: string): number;
  /** Rates one finished game for both players at once and returns the points each seat gained or lost. */
  record(whiteId: string, blackId: string, winner: Color | 'draw'): RatingChange;
  /** Sets a rating outright, e.g. a moderator's rollback. Doesn't count as a game. */
  set(userId: string, elo: number): void;
  /** Ranked games the account has played. */
  games(userId: string): number;
}

export function createRatings(db: DatabaseSync): Ratings {
  db.exec(`CREATE TABLE IF NOT EXISTS rating (
    userId TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
    elo INTEGER NOT NULL,
    games INTEGER NOT NULL,
    updatedAt INTEGER NOT NULL
  )`);
  const read = db.prepare('SELECT elo FROM rating WHERE userId = ?');
  const readGames = db.prepare('SELECT games FROM rating WHERE userId = ?');
  const write = db.prepare(`INSERT INTO rating (userId, elo, games, updatedAt) VALUES (?, ?, 1, ?)
    ON CONFLICT(userId) DO UPDATE SET elo = excluded.elo, games = games + 1, updatedAt = excluded.updatedAt`);

  const setElo = db.prepare(`INSERT INTO rating (userId, elo, games, updatedAt) VALUES (?, ?, 0, ?)
    ON CONFLICT(userId) DO UPDATE SET elo = excluded.elo, updatedAt = excluded.updatedAt`);

  const get = (userId: string) => (read.get(userId) as { elo: number } | undefined)?.elo ?? STARTING_ELO;

  return {
    get,
    games: userId => (readGames.get(userId) as { games: number } | undefined)?.games ?? 0,
    set(userId, elo) {
      setElo.run(userId, Math.max(ELO_FLOOR, Math.round(elo)), Date.now());
    },
    record(whiteId, blackId, winner) {
      const white = get(whiteId);
      const black = get(blackId);
      const whiteScore = winner === 'draw' ? 0.5 : winner === 'white' ? 1 : 0;
      const nextWhite = Math.max(ELO_FLOOR, white + eloDelta(white, black, whiteScore));
      const nextBlack = Math.max(ELO_FLOOR, black + eloDelta(black, white, 1 - whiteScore));
      const change: RatingChange = { white: nextWhite - white, black: nextBlack - black };
      const now = Date.now();
      db.exec('BEGIN');
      try {
        write.run(whiteId, nextWhite, now);
        write.run(blackId, nextBlack, now);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      return change;
    },
  };
}
