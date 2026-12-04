import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import {
  addGame,
  emptyTotals,
  FIRST_KEYS,
  foldTotals,
  GAME_RECORD_KEYS,
  HIDDEN_NAME,
  LOWER_IS_BETTER,
  normalizeTotals,
  STATS_VISIBILITY,
  type FirstKey,
  type GameStatLine,
  type PersonalRecordKey,
  type PlayerTotals,
  type StatsVisibility,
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
  visibility(userId: string): StatsVisibility;
  setVisibility(userId: string, level: StatsVisibility): void;
  /** Game-wide records (top 3 each) and firsts, by in-game name. Cached for 10 minutes. */
  board(): GameBoard;
  /** A rolled-back ranked game: keeps the game, drops its ELO, and folds again. */
  dropElo(userId: string, gameKey: string): void;
}

/** Browser-reported games (bot, local, Coach) counted per account per hour. */
export const CLIENT_STATS_PER_HOUR = 60;

export interface BoardEntry {
  name: string;
  value: number;
  at: number;
}

export interface GameBoard {
  records: { key: PersonalRecordKey; entries: BoardEntry[] }[];
  firsts: { key: FirstKey; name: string; at: number }[];
  players: number;
}

/** How long the game-wide board is cached. */
export const BOARD_CACHE_MS = 10 * 60 * 1000;
/** Holders shown per game-wide record. */
export const BOARD_TOP = 3;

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
  // "First player to do X": one row per moment, the earliest player. A backfill can move it earlier, never later.
  db.exec(`CREATE TABLE IF NOT EXISTS game_first (
    key TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    name TEXT NOT NULL,
    at INTEGER NOT NULL
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS stat_visibility (
    userId TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
    level TEXT NOT NULL
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS player_stat_total (
    userId TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    games INTEGER NOT NULL,
    updatedAt INTEGER NOT NULL
  )`);
  const q = {
    first: db.prepare(`INSERT INTO game_first (key, userId, name, at) VALUES (?, ?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET userId = excluded.userId, name = excluded.name, at = excluded.at WHERE excluded.at < game_first.at`),
    firsts: db.prepare('SELECT key, userId, name, at FROM game_first'),
    name: db.prepare('SELECT username FROM user WHERE id = ?'),
    allTotals: db.prepare('SELECT t.userId, t.data, v.level FROM player_stat_total t LEFT JOIN stat_visibility v ON v.userId = t.userId'),
    readVisibility: db.prepare('SELECT level FROM stat_visibility WHERE userId = ?'),
    writeVisibility: db.prepare('INSERT INTO stat_visibility (userId, level) VALUES (?, ?) ON CONFLICT(userId) DO UPDATE SET level = excluded.level'),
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
  const nameOf = (userId: string) => (q.name.get(userId) as { username: string | null } | undefined)?.username ?? null;
  const save = (userId: string, next: PlayerTotals) => {
    q.writeTotal.run(userId, JSON.stringify(next), next.all.games, Date.now());
    const name = nameOf(userId);
    if (name) {
      for (const [key, at] of Object.entries(next.milestones)) if (typeof at === 'number') q.first.run(key, userId, name, at);
    }
    return next;
  };
  const visibility = (userId: string): StatsVisibility => {
    const level = (q.readVisibility.get(userId) as { level: string } | undefined)?.level;
    return (STATS_VISIBILITY as readonly string[]).includes(level ?? '') ? (level as StatsVisibility) : 'summary';
  };
  const banned = (userId: string) => {
    try {
      return Boolean(db.prepare('SELECT 1 FROM account_ban WHERE userId = ?').get(userId));
    } catch {
      return false;
    }
  };
  let boardCache: { at: number; value: GameBoard } | null = null;
  const buildBoard = (): GameBoard => {
    const best = new Map<PersonalRecordKey, (BoardEntry & { userId: string })[]>(GAME_RECORD_KEYS.map(key => [key, []]));
    let players = 0;
    for (const row of q.allTotals.iterate() as Iterable<{ userId: string; data: string; level: string | null }>) {
      if (banned(row.userId)) continue;
      let totals: PlayerTotals;
      try {
        totals = normalizeTotals(JSON.parse(row.data));
      } catch {
        continue;
      }
      if (totals.all.games > 0) players += 1;
      const name = row.level === 'hidden' ? HIDDEN_NAME : (nameOf(row.userId) ?? HIDDEN_NAME);
      for (const key of GAME_RECORD_KEYS) {
        const entry = totals.records[key];
        if (!entry) continue;
        const list = best.get(key)!;
        list.push({ name, value: entry.value, at: entry.at, userId: row.userId });
        const lower = LOWER_IS_BETTER.has(key);
        // Better value first; on a tie, whoever got there first.
        list.sort((a, b) => (lower ? a.value - b.value : b.value - a.value) || a.at - b.at);
        list.length = Math.min(list.length, BOARD_TOP);
      }
    }
    const hidden = new Set(
      (db.prepare("SELECT userId FROM stat_visibility WHERE level = 'hidden'").all() as { userId: string }[]).map(r => r.userId),
    );
    const firsts = (q.firsts.all() as { key: string; userId: string; name: string; at: number }[])
      .filter(row => (FIRST_KEYS as readonly string[]).includes(row.key) && !banned(row.userId))
      .map(row => ({ key: row.key as FirstKey, name: hidden.has(row.userId) ? HIDDEN_NAME : row.name, at: row.at }))
      .sort((a, b) => FIRST_KEYS.indexOf(a.key) - FIRST_KEYS.indexOf(b.key));
    return {
      records: GAME_RECORD_KEYS.map(key => ({ key, entries: best.get(key)!.map(({ name, value, at }) => ({ name, value, at })) })),
      firsts,
      players,
    };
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
    visibility,
    setVisibility(userId, level) {
      q.writeVisibility.run(userId, level);
      boardCache = null;
    },
    board() {
      if (boardCache && Date.now() - boardCache.at < BOARD_CACHE_MS) return boardCache.value;
      boardCache = { at: Date.now(), value: buildBoard() };
      return boardCache.value;
    },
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

/** What another player sees, by the owner's Stats visibility. Never any account ids. */
export function publicStatsView(totals: PlayerTotals, level: StatsVisibility) {
  if (level === 'hidden') return null;
  const favourite = Object.entries(totals.cards).sort((a, b) => b[1].games - a[1].games || a[0].localeCompare(b[0]))[0];
  const summary = {
    all: totals.all,
    peakElo: totals.records.peakElo?.value ?? null,
    favouriteCard: favourite ? favourite[0] : null,
    longestWinStreak: totals.records.longestWinStreak?.value ?? 0,
  };
  if (level === 'summary') return { level, summary };
  // Everything, less what only the player sees: opponents, losing runs and thrown games.
  const { opponents: _opponents, thrown: _thrown, trusted: _trusted, ...rest } = totals;
  return { level, summary, totals: { ...rest, streak: { ...rest.streak, losing: 0, losingBest: 0 } } };
}

export function registerPlayerStatsRoutes(app: FastifyInstance, accounts: Accounts, stats: PlayerStats): void {
  const nameQuery = accounts.db.prepare('SELECT username FROM user WHERE id = ?');
  const nameOf = (id: string) => (nameQuery.get(id) as { username: string | null } | undefined)?.username ?? null;
  app.get('/api/stats/me', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    return { stats: ownStatsView(stats.totals(userId), nameOf), visibility: stats.visibility(userId) };
  });

  app.put('/api/stats/visibility', { bodyLimit: 1024 }, async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    const level = (request.body as { visibility?: unknown } | undefined)?.visibility;
    if (!(STATS_VISIBILITY as readonly unknown[]).includes(level)) return reply.status(400).send({ error: 'Pick summary, full or hidden.' });
    stats.setVisibility(userId, level as StatsVisibility);
    return { visibility: level };
  });

  // Another player's stats, by in-game name, as much as they chose to show.
  const idByName = accounts.db.prepare('SELECT id FROM user WHERE username = ? COLLATE NOCASE');
  app.get('/api/stats/player/:name', async (request, reply) => {
    const name = (request.params as { name?: string }).name ?? '';
    if (!/^[A-Za-z0-9_.-]{1,40}$/.test(name)) return reply.status(404).send({ error: 'No such player.' });
    const row = idByName.get(name) as { id: string } | undefined;
    const view = row ? publicStatsView(stats.totals(row.id), stats.visibility(row.id)) : null;
    if (!row) return reply.status(404).send({ error: 'No such player.' });
    if (!view) return { name, hidden: true };
    return { name: nameOf(row.id) ?? name, ...view };
  });

  // Game-wide records and firsts. Public.
  app.get('/api/stats/records', async () => stats.board());
}
