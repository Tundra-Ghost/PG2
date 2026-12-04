import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import {
  addGame,
  emptyTotals,
  foldTotals,
  normalizeTotals,
  type GameStatLine,
  type PlayerTotals,
} from '@pigeon-chess/game-core';
import type { Accounts } from './accounts';

/**
 * Player statistics (docs/stats/catalog.md). Every finished game adds one line
 * per account and folds it into that account's totals row, so the Stats screen
 * reads one row and never scans games.
 */
export interface PlayerStats {
  /** Adds a finished game once (by its key). Returns false if it was already counted. */
  record(userId: string, line: GameStatLine): boolean;
  /** Stores a line without touching the totals (a backfill rebuilds after). Returns false if it was already there. */
  insert(userId: string, line: GameStatLine): boolean;
  totals(userId: string): PlayerTotals;
  /** Folds every stored line again, in finish order. */
  rebuild(userId: string): PlayerTotals;
  /** Every stored line of one account, oldest first. */
  lines(userId: string): GameStatLine[];
  /** A rolled-back ranked game: keeps the game, drops its ELO, and folds again. */
  dropElo(userId: string, gameKey: string): void;
}

/** Browser-reported games (bot, local, Coach) counted per account per hour. */
export const CLIENT_STATS_PER_HOUR = 60;

export function createPlayerStats(db: DatabaseSync): PlayerStats {
  db.exec(`CREATE TABLE IF NOT EXISTS player_game_stat (
    userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    gameKey TEXT NOT NULL,
    finishedAt INTEGER NOT NULL,
    kind TEXT NOT NULL,
    result TEXT NOT NULL,
    data TEXT NOT NULL,
    PRIMARY KEY (userId, gameKey)
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS player_game_stat_time ON player_game_stat (userId, finishedAt)');
  db.exec(`CREATE TABLE IF NOT EXISTS player_stat_total (
    userId TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    games INTEGER NOT NULL,
    updatedAt INTEGER NOT NULL
  )`);
  const q = {
    insert: db.prepare(`INSERT INTO player_game_stat (userId, gameKey, finishedAt, kind, result, data) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(userId, gameKey) DO NOTHING`),
    one: db.prepare('SELECT data FROM player_game_stat WHERE userId = ? AND gameKey = ?'),
    update: db.prepare('UPDATE player_game_stat SET data = ? WHERE userId = ? AND gameKey = ?'),
    lines: db.prepare('SELECT data FROM player_game_stat WHERE userId = ? ORDER BY finishedAt, gameKey'),
    readTotal: db.prepare('SELECT data FROM player_stat_total WHERE userId = ?'),
    writeTotal: db.prepare(`INSERT INTO player_stat_total (userId, data, games, updatedAt) VALUES (?, ?, ?, ?)
      ON CONFLICT(userId) DO UPDATE SET data = excluded.data, games = excluded.games, updatedAt = excluded.updatedAt`),
  };

  const totals = (userId: string): PlayerTotals => {
    const row = q.readTotal.get(userId) as { data: string } | undefined;
    if (!row) return emptyTotals();
    try {
      return normalizeTotals(JSON.parse(row.data));
    } catch {
      return emptyTotals();
    }
  };
  const save = (userId: string, next: PlayerTotals) => {
    q.writeTotal.run(userId, JSON.stringify(next), next.all.games, Date.now());
    return next;
  };
  const lines = (userId: string): GameStatLine[] =>
    (q.lines.all(userId) as { data: string }[]).flatMap(row => {
      try {
        return [JSON.parse(row.data) as GameStatLine];
      } catch {
        return [];
      }
    });
  const insert = (userId: string, line: GameStatLine) =>
    Number(q.insert.run(userId, line.gameKey, line.finishedAt, line.kind, line.result, JSON.stringify(line)).changes) > 0;
  const rebuild = (userId: string) => save(userId, foldTotals(lines(userId)));

  /** Runs `work` in one write transaction, so a backfill and a live game never fold over each other. */
  const atomically = <T>(work: () => T): T => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const out = work();
      db.exec('COMMIT');
      return out;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };

  return {
    record(userId, line) {
      return atomically(() => {
        if (!insert(userId, line)) return false;
        const current = totals(userId);
        // A game older than the newest one counted (a late report) changes streaks: fold again.
        if (current.lastAt !== null && line.finishedAt < current.lastAt) rebuild(userId);
        else save(userId, addGame(current, line));
        return true;
      });
    },
    insert,
    totals,
    rebuild: userId => atomically(() => rebuild(userId)),
    dropElo(userId, gameKey) {
      atomically(() => {
        const row = q.one.get(userId, gameKey) as { data: string } | undefined;
        if (!row) return;
        const line = JSON.parse(row.data) as GameStatLine;
        const next: GameStatLine = { ...line, eloBefore: null, eloDelta: null, opponent: { ...line.opponent, eloBefore: null } };
        q.update.run(JSON.stringify(next), userId, gameKey);
        rebuild(userId);
      });
    },
    lines,
  };
}

/** The player's own view: everything but other accounts' ids. */
export function ownStatsView(totals: PlayerTotals, nameOf: (id: string) => string | null) {
  const { opponents, ...rest } = totals;
  const top = Object.entries(opponents).sort((a, b) => b[1] - a[1])[0];
  return {
    ...rest,
    distinctOpponents: Object.keys(opponents).length,
    mostPlayed: top ? { name: nameOf(top[0]) ?? 'A deleted account', games: top[1] } : null,
  };
}

export function registerPlayerStatsRoutes(app: FastifyInstance, accounts: Accounts, stats: PlayerStats): void {
  const nameQuery = accounts.db.prepare('SELECT username FROM user WHERE id = ?');
  const nameOf = (id: string) => (nameQuery.get(id) as { username: string | null } | undefined)?.username ?? null;
  app.get('/api/stats/me', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    return { stats: ownStatsView(stats.totals(userId), nameOf) };
  });
}
