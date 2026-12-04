import type { DatabaseSync } from 'node:sqlite';
import type { Color, TimeControlId } from '@pigeon-chess/game-core';
import { ELO_FLOOR, type Ratings } from './ratings';

/**
 * Fair play: finished games, player reports, automatic flags, sanctions
 * (warn, mute, ranked ban) and rating rollback. Moderators act on it from the
 * Moderation tab; every action goes to the shared audit log.
 *
 * Flags are worked out on demand from saved games and reports, so each one can
 * say exactly why it fired. Nothing here runs an engine.
 */

/** One finished online game with at least one account, saved for moderators. */
export interface FinishedGame {
  /** Room codes are reused once a room expires, so a game is found by its own id (PlayerGame.gameId). */
  roomId: string;
  finishedAt: number;
  kind: 'ranked' | 'casual';
  status: string;
  winner: Color | 'draw';
  plies: number;
  timeControl: TimeControlId;
  replayId: string | null;
  seats: Record<Color, { id: string | null; before: number | null; delta: number | null; thinkMs: number[] }>;
}

/** A saved game seen from one player's side. */
export interface PlayerGame {
  gameId: number;
  roomId: string;
  finishedAt: number;
  kind: 'ranked' | 'casual';
  status: string;
  result: 'win' | 'loss' | 'draw';
  color: Color;
  plies: number;
  timeControl: string;
  replayId: string | null;
  opponentId: string | null;
  opponent: string;
  before: number | null;
  delta: number | null;
  opponentBefore: number | null;
  opponentDelta: number | null;
  thinkMs: number[];
  rolledBack: boolean;
}

export const REPORT_REASONS = ['cheating', 'abuse', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const MAX_REPORT_NOTE = 300;
/** Reports one player may file per REPORT_WINDOW_MS. */
export const REPORTS_PER_DAY = 10;
const REPORT_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface Report {
  id: number;
  at: number;
  reporterId: string;
  reporter: string;
  targetId: string;
  roomId: string;
  reason: ReportReason;
  note: string;
  open: boolean;
}

export type SanctionKind = 'warn' | 'mute' | 'ranked_ban';
export interface Sanction {
  id: number;
  userId: string;
  kind: SanctionKind;
  reason: string;
  createdAt: number;
  createdBy: string;
  endsAt: number | null;
  liftedAt: number | null;
  seenAt: number | null;
}

export interface Flag {
  code: 'upsets' | 'fast_moves' | 'elo_jump' | 'abandons' | 'reports' | 'win_trading' | 'fed_wins';
  why: string;
}

// ── Flag thresholds. Kept here so docs/admin.md and the tests read the same numbers. ──
/** Games older than this never count toward a flag. */
export const FLAG_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
export const UPSET_GAP = 200;
export const UPSET_MIN_WINS = 5;
export const UPSET_MIN_RATE = 0.8;
/** Own moves in one game before its timing counts. */
export const FAST_MIN_MOVES = 30;
export const FAST_MEDIAN_MS = 2000;
/** Spread of think times over their mean. Humans vary a lot; a script does not. */
export const FAST_MAX_SPREAD = 0.3;
export const FAST_MIN_GAMES = 3;
export const JUMP_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
export const JUMP_POINTS = 200;
export const ABANDON_MIN = 3;
export const REPORT_MIN_REPORTERS = 3;
export const NEW_ACCOUNT_MS = 14 * 24 * 60 * 60 * 1000;
export const TRADE_MIN_WINS = 4;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Standard deviation over mean. 0 for no spread. */
export function spread(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean === 0) return 0;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / mean;
}

/**
 * Every flag for one player, each with a plain reason. Pure, so it is easy to
 * test. `games` and `reports` should already be limited to what counts (inside
 * the window and after the last dismissal).
 */
export function flagsFor(input: {
  games: PlayerGame[];
  reports: Pick<Report, 'reporterId'>[];
  accountCreatedAt: number;
  now: number;
  /** Opponent account ids to their age in ms, for win-trading. */
  accountAge: (id: string) => number | null;
  /** Usernames for reasons. */
  nameOf: (id: string) => string;
}): Flag[] {
  const { games, reports, now } = input;
  const flags: Flag[] = [];
  const ranked = games.filter(g => g.kind === 'ranked' && g.before !== null && g.opponentBefore !== null);

  const upsets = ranked.filter(g => g.opponentBefore! - g.before! >= UPSET_GAP);
  const upsetWins = upsets.filter(g => g.result === 'win').length;
  if (upsetWins >= UPSET_MIN_WINS && upsetWins / upsets.length >= UPSET_MIN_RATE) {
    flags.push({ code: 'upsets', why: `Won ${upsetWins} of ${upsets.length} ranked games against players rated ${UPSET_GAP}+ higher.` });
  }

  const fast = games.filter(g => g.thinkMs.length >= FAST_MIN_MOVES && median(g.thinkMs) < FAST_MEDIAN_MS && spread(g.thinkMs) < FAST_MAX_SPREAD);
  if (fast.length >= FAST_MIN_GAMES) {
    const med = Math.round(median(fast.flatMap(g => g.thinkMs)) / 100) / 10;
    flags.push({ code: 'fast_moves', why: `${fast.length} long games (${FAST_MIN_MOVES}+ own moves) with fast, even move times: median ${med}s, almost no variation.` });
  }

  const recent = ranked.filter(g => now - g.finishedAt <= JUMP_WINDOW_MS && !g.rolledBack);
  const gained = recent.reduce((sum, g) => sum + (g.delta ?? 0), 0);
  if (gained >= JUMP_POINTS) flags.push({ code: 'elo_jump', why: `Gained ${gained} rating points in the last 7 days over ${recent.length} ranked games.` });

  const abandons = games.filter(g => g.status === 'abandoned' && g.result === 'loss').length;
  if (abandons >= ABANDON_MIN) flags.push({ code: 'abandons', why: `Left ${abandons} games until they expired.` });

  const reporters = new Set(reports.map(r => r.reporterId));
  if (reporters.size >= REPORT_MIN_REPORTERS) flags.push({ code: 'reports', why: `Reported by ${reporters.size} different players.` });

  const winsBy = new Map<string, number>();
  const lossesTo = new Map<string, number>();
  for (const g of ranked) {
    if (!g.opponentId) continue;
    if (g.result === 'win') winsBy.set(g.opponentId, (winsBy.get(g.opponentId) ?? 0) + 1);
    if (g.result === 'loss') lossesTo.set(g.opponentId, (lossesTo.get(g.opponentId) ?? 0) + 1);
  }
  const totalWins = ranked.filter(g => g.result === 'win').length;
  if (now - input.accountCreatedAt < NEW_ACCOUNT_MS) {
    for (const [id, wins] of winsBy) {
      if (wins >= TRADE_MIN_WINS && wins * 2 >= totalWins) {
        flags.push({ code: 'win_trading', why: `New account: ${wins} of its ${totalWins} ranked wins came from ${input.nameOf(id)}.` });
      }
    }
  }
  for (const [id, losses] of lossesTo) {
    const age = input.accountAge(id);
    if (losses >= TRADE_MIN_WINS && age !== null && age < NEW_ACCOUNT_MS) {
      flags.push({ code: 'fed_wins', why: `Lost ${losses} ranked games to new account ${input.nameOf(id)}.` });
    }
  }
  return flags;
}

/** Points to take back for rolling back games: the player's gains, and each opponent's losses. */
export function rollbackPlan(games: PlayerGame[]): { gameId: number; roomId: string; player: number; opponentId: string | null; opponent: number }[] {
  return games
    .filter(g => g.kind === 'ranked' && !g.rolledBack && (g.delta ?? 0) > 0)
    .map(g => ({
      gameId: g.gameId,
      roomId: g.roomId,
      player: -(g.delta ?? 0),
      opponentId: g.opponentId,
      opponent: g.opponentId && (g.opponentDelta ?? 0) < 0 ? -(g.opponentDelta ?? 0) : 0,
    }));
}

export interface RatingPoint {
  at: number;
  elo: number;
  delta: number;
  /** 'game' for a ranked result, 'rollback' for a moderator change. */
  source: 'game' | 'rollback';
  roomId: string | null;
}

export interface Conduct {
  recordGame(game: FinishedGame): void;
  /** Games this account played, newest first. */
  gamesOf(userId: string, limit?: number): PlayerGame[];
  /** The other account in a game the reporter sat in, or why not. */
  report(reporterId: string, roomId: string, reason: unknown, note: unknown, liveSeats: Record<Color, string | null> | null):
    | { ok: true }
    | { ok: false; status: number; error: string };
  reportsAgainst(userId: string): Report[];
  flags(userId: string): Flag[];
  /** Players with open reports or flags, most reasons first. */
  queue(): { userId: string; username: string; reports: number; flags: Flag[]; lastAt: number }[];
  dismiss(userId: string): void;
  sanction(userId: string, kind: SanctionKind, reason: string, by: string, days: number | null): Sanction;
  lift(userId: string, kind: 'mute' | 'ranked_ban'): boolean;
  sanctions(userId: string): Sanction[];
  isMuted(userId: string): boolean;
  isRankedBanned(userId: string): boolean;
  /** Warnings not yet shown, and what is active now. For the player's own screen. */
  status(userId: string): { warnings: { id: number; reason: string; at: number }[]; mutedUntil: number | null | false; rankedBanUntil: number | null | false };
  markSeen(userId: string, id: number): boolean;
  /** Rolls back the chosen ranked games. Returns the points taken. */
  rollback(userId: string, gameIds: number[], by: string, reason: string): { rolledBack: string[]; points: number };
  ratingHistory(userId: string): RatingPoint[];
  /** Told about rolled-back games once saved, e.g. so player stats drop their ELO. Errors are logged, never thrown. */
  onRollback(hook: (games: { roomId: string; finishedAt: number; userIds: string[] }[]) => void): void;
}

export function createConduct(db: DatabaseSync, ratings: Ratings, now: () => number = Date.now): Conduct {
  db.exec(`CREATE TABLE IF NOT EXISTS game_result (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    roomId TEXT NOT NULL,
    finishedAt INTEGER NOT NULL,
    kind TEXT NOT NULL,
    status TEXT NOT NULL,
    winner TEXT NOT NULL,
    plies INTEGER NOT NULL,
    timeControl TEXT NOT NULL,
    replayId TEXT,
    whiteId TEXT, whiteBefore INTEGER, whiteDelta INTEGER, whiteThink TEXT NOT NULL,
    blackId TEXT, blackBefore INTEGER, blackDelta INTEGER, blackThink TEXT NOT NULL,
    rolledBackAt INTEGER
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS game_result_white ON game_result (whiteId, finishedAt)');
  db.exec('CREATE INDEX IF NOT EXISTS game_result_black ON game_result (blackId, finishedAt)');
  db.exec(`CREATE TABLE IF NOT EXISTS player_report (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at INTEGER NOT NULL,
    reporterId TEXT NOT NULL,
    targetId TEXT NOT NULL,
    roomId TEXT NOT NULL,
    reason TEXT NOT NULL,
    note TEXT NOT NULL,
    UNIQUE (reporterId, roomId, targetId)
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS account_sanction (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId TEXT NOT NULL,
    kind TEXT NOT NULL,
    reason TEXT NOT NULL,
    createdAt INTEGER NOT NULL,
    createdBy TEXT NOT NULL,
    endsAt INTEGER,
    liftedAt INTEGER,
    seenAt INTEGER
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS conduct_dismissal (
    userId TEXT PRIMARY KEY,
    at INTEGER NOT NULL
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS rating_adjustment (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId TEXT NOT NULL,
    at INTEGER NOT NULL,
    delta INTEGER NOT NULL,
    elo INTEGER NOT NULL,
    roomId TEXT,
    byId TEXT NOT NULL,
    reason TEXT NOT NULL
  )`);

  const q = {
    insertGame: db.prepare(`INSERT INTO game_result
      (roomId, finishedAt, kind, status, winner, plies, timeControl, replayId,
       whiteId, whiteBefore, whiteDelta, whiteThink, blackId, blackBefore, blackDelta, blackThink)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    gamesOf: db.prepare(`SELECT g.*, wu.username AS whiteName, bu.username AS blackName FROM game_result g
      LEFT JOIN user wu ON wu.id = g.whiteId LEFT JOIN user bu ON bu.id = g.blackId
      WHERE (g.whiteId = ? OR g.blackId = ?) AND g.finishedAt >= ? ORDER BY g.finishedAt DESC, g.id DESC LIMIT ?`),
    // A reused room code: the reporter's most recent game under it.
    gameByRoom: db.prepare(`SELECT whiteId, blackId FROM game_result WHERE roomId = ? AND (whiteId = ? OR blackId = ?)
      ORDER BY finishedAt DESC, id DESC LIMIT 1`),
    markRolledBack: db.prepare('UPDATE game_result SET rolledBackAt = ? WHERE id = ? AND rolledBackAt IS NULL'),
    insertReport: db.prepare('INSERT OR IGNORE INTO player_report (at, reporterId, targetId, roomId, reason, note) VALUES (?, ?, ?, ?, ?, ?)'),
    reportsSince: db.prepare('SELECT COUNT(*) AS n FROM player_report WHERE reporterId = ? AND at >= ?'),
    reportsAgainst: db.prepare(`SELECT r.*, u.username AS reporter FROM player_report r LEFT JOIN user u ON u.id = r.reporterId
      WHERE r.targetId = ? ORDER BY r.id DESC LIMIT 100`),
    openReportTargets: db.prepare(`SELECT r.targetId AS userId, COUNT(*) AS n, MAX(r.at) AS lastAt FROM player_report r
      LEFT JOIN conduct_dismissal d ON d.userId = r.targetId WHERE d.at IS NULL OR r.at > d.at GROUP BY r.targetId`),
    recentPlayers: db.prepare(`SELECT id, MAX(finishedAt) AS lastAt FROM (
      SELECT whiteId AS id, finishedAt FROM game_result WHERE finishedAt >= ? AND whiteId IS NOT NULL
      UNION ALL SELECT blackId AS id, finishedAt FROM game_result WHERE finishedAt >= ? AND blackId IS NOT NULL) GROUP BY id`),
    dismissedAt: db.prepare('SELECT at FROM conduct_dismissal WHERE userId = ?'),
    dismiss: db.prepare('INSERT INTO conduct_dismissal (userId, at) VALUES (?, ?) ON CONFLICT(userId) DO UPDATE SET at = excluded.at'),
    user: db.prepare('SELECT username, createdAt FROM user WHERE id = ?'),
    insertSanction: db.prepare('INSERT INTO account_sanction (userId, kind, reason, createdAt, createdBy, endsAt) VALUES (?, ?, ?, ?, ?, ?)'),
    sanctions: db.prepare('SELECT * FROM account_sanction WHERE userId = ? ORDER BY id DESC LIMIT 100'),
    active: db.prepare(`SELECT * FROM account_sanction WHERE userId = ? AND kind = ? AND liftedAt IS NULL
      AND (endsAt IS NULL OR endsAt > ?) ORDER BY id DESC LIMIT 1`),
    lift: db.prepare(`UPDATE account_sanction SET liftedAt = ? WHERE userId = ? AND kind = ? AND liftedAt IS NULL
      AND (endsAt IS NULL OR endsAt > ?)`),
    unseen: db.prepare("SELECT id, reason, createdAt AS at FROM account_sanction WHERE userId = ? AND kind = 'warn' AND seenAt IS NULL ORDER BY id"),
    seen: db.prepare("UPDATE account_sanction SET seenAt = ? WHERE id = ? AND userId = ? AND kind = 'warn' AND seenAt IS NULL"),
    insertAdjustment: db.prepare('INSERT INTO rating_adjustment (userId, at, delta, elo, roomId, byId, reason) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    adjustments: db.prepare('SELECT at, delta, elo, roomId FROM rating_adjustment WHERE userId = ?'),
  };

  type GameRow = {
    id: number; roomId: string; finishedAt: number; kind: string; status: string; winner: string; plies: number; timeControl: string;
    replayId: string | null; rolledBackAt: number | null;
    whiteId: string | null; whiteBefore: number | null; whiteDelta: number | null; whiteThink: string; whiteName: string | null;
    blackId: string | null; blackBefore: number | null; blackDelta: number | null; blackThink: string; blackName: string | null;
  };
  const parseThink = (raw: string): number[] => {
    try {
      const value = JSON.parse(raw) as unknown;
      return Array.isArray(value) ? value.filter((n): n is number => typeof n === 'number') : [];
    } catch {
      return [];
    }
  };
  const gamesOf = (userId: string, limit = 50, since = 0): PlayerGame[] =>
    (q.gamesOf.all(userId, userId, since, limit) as GameRow[]).map(row => {
      const color: Color = row.whiteId === userId ? 'white' : 'black';
      const other: Color = color === 'white' ? 'black' : 'white';
      const pick = <K extends 'Id' | 'Before' | 'Delta' | 'Think' | 'Name'>(c: Color, k: K) => row[`${c}${k}` as `white${K}`];
      return {
        gameId: row.id,
        roomId: row.roomId,
        finishedAt: row.finishedAt,
        kind: row.kind === 'ranked' ? 'ranked' : 'casual',
        status: row.status,
        result: row.winner === 'draw' ? 'draw' : row.winner === color ? 'win' : 'loss',
        color,
        plies: row.plies,
        timeControl: row.timeControl,
        replayId: row.replayId,
        opponentId: pick(other, 'Id') as string | null,
        opponent: (pick(other, 'Name') as string | null) ?? 'Guest',
        before: pick(color, 'Before') as number | null,
        delta: pick(color, 'Delta') as number | null,
        opponentBefore: pick(other, 'Before') as number | null,
        opponentDelta: pick(other, 'Delta') as number | null,
        thinkMs: parseThink(pick(color, 'Think') as string),
        rolledBack: row.rolledBackAt !== null,
      };
    });

  const userOf = (id: string) => q.user.get(id) as { username: string; createdAt: string | number } | undefined;
  const createdMs = (raw: string | number) => (typeof raw === 'number' ? raw : Date.parse(raw));
  const dismissedAt = (userId: string) => (q.dismissedAt.get(userId) as { at: number } | undefined)?.at ?? 0;

  const reportsAgainst = (userId: string): Report[] => {
    const since = dismissedAt(userId);
    return (q.reportsAgainst.all(userId) as (Omit<Report, 'open'> & { reporter: string | null })[]).map(r => ({
      ...r,
      reporter: r.reporter ?? 'deleted account',
      open: r.at > since,
    }));
  };

  const flags = (userId: string): Flag[] => {
    const user = userOf(userId);
    if (!user) return [];
    const since = Math.max(now() - FLAG_WINDOW_MS, dismissedAt(userId));
    return flagsFor({
      games: gamesOf(userId, 500, since + 1),
      reports: reportsAgainst(userId).filter(r => r.open),
      accountCreatedAt: createdMs(user.createdAt),
      now: now(),
      accountAge: id => {
        const other = userOf(id);
        return other ? now() - createdMs(other.createdAt) : null;
      },
      nameOf: id => userOf(id)?.username ?? 'a deleted account',
    });
  };

  const rollbackHooks: ((games: { roomId: string; finishedAt: number; userIds: string[] }[]) => void)[] = [];
  const active = (userId: string, kind: SanctionKind) => q.active.get(userId, kind, now()) as Sanction | undefined;
  const until = (sanction: Sanction | undefined) => (sanction ? sanction.endsAt : false);

  return {
    recordGame(game) {
      const { white, black } = game.seats;
      q.insertGame.run(
        game.roomId, game.finishedAt, game.kind, game.status, game.winner, game.plies, game.timeControl, game.replayId,
        white.id, white.before, white.delta, JSON.stringify(white.thinkMs),
        black.id, black.before, black.delta, JSON.stringify(black.thinkMs),
      );
    },
    gamesOf: (userId, limit) => gamesOf(userId, limit),
    report(reporterId, roomId, rawReason, rawNote, liveSeats) {
      if (typeof roomId !== 'string' || !/^[A-Z0-9]{4,12}$/.test(roomId)) return { ok: false, status: 400, error: 'Unknown game.' };
      const reason = REPORT_REASONS.find(r => r === rawReason);
      if (!reason) return { ok: false, status: 400, error: 'Pick a reason.' };
      const note = typeof rawNote === 'string' ? rawNote.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim() : '';
      if (note.length > MAX_REPORT_NOTE) return { ok: false, status: 400, error: `Keep the note under ${MAX_REPORT_NOTE} characters.` };
      const saved = q.gameByRoom.get(roomId, reporterId, reporterId) as { whiteId: string | null; blackId: string | null } | undefined;
      const seats = liveSeats ?? (saved ? { white: saved.whiteId, black: saved.blackId } : null);
      if (!seats || (seats.white !== reporterId && seats.black !== reporterId)) {
        return { ok: false, status: 403, error: 'You can only report someone you played.' };
      }
      const targetId = seats.white === reporterId ? seats.black : seats.white;
      if (!targetId) return { ok: false, status: 400, error: 'Guests cannot be reported.' };
      if (targetId === reporterId) return { ok: false, status: 400, error: 'You cannot report yourself.' };
      const at = now();
      if ((q.reportsSince.get(reporterId, at - REPORT_WINDOW_MS) as { n: number }).n >= REPORTS_PER_DAY) {
        return { ok: false, status: 429, error: 'You have sent a lot of reports today. Try again tomorrow.' };
      }
      const result = q.insertReport.run(at, reporterId, targetId, roomId, reason, note);
      if (Number(result.changes) === 0) return { ok: false, status: 409, error: 'You already reported this game.' };
      return { ok: true };
    },
    reportsAgainst,
    flags,
    queue() {
      const entries = new Map<string, { reports: number; lastAt: number }>();
      for (const row of q.openReportTargets.all() as { userId: string; n: number; lastAt: number }[]) {
        entries.set(row.userId, { reports: row.n, lastAt: row.lastAt });
      }
      const since = now() - FLAG_WINDOW_MS;
      for (const row of q.recentPlayers.all(since, since) as { id: string; lastAt: number }[]) {
        if (!entries.has(row.id)) entries.set(row.id, { reports: 0, lastAt: row.lastAt });
      }
      const list = [];
      for (const [userId, entry] of entries) {
        const user = userOf(userId);
        if (!user) continue;
        const found = flags(userId);
        if (entry.reports === 0 && found.length === 0) continue;
        list.push({ userId, username: user.username, reports: entry.reports, flags: found, lastAt: entry.lastAt });
      }
      return list.sort((a, b) => b.flags.length + b.reports - (a.flags.length + a.reports) || b.lastAt - a.lastAt).slice(0, 200);
    },
    dismiss(userId) {
      q.dismiss.run(userId, now());
    },
    sanction(userId, kind, reason, by, days) {
      const at = now();
      const endsAt = days ? at + days * 24 * 60 * 60 * 1000 : null;
      // A new mute or ranked ban replaces the old one rather than stacking.
      if (kind !== 'warn') q.lift.run(at, userId, kind, at);
      const result = q.insertSanction.run(userId, kind, reason, at, by, endsAt);
      return { id: Number(result.lastInsertRowid), userId, kind, reason, createdAt: at, createdBy: by, endsAt, liftedAt: null, seenAt: null };
    },
    lift(userId, kind) {
      return Number(q.lift.run(now(), userId, kind, now()).changes) > 0;
    },
    sanctions(userId) {
      return q.sanctions.all(userId) as unknown as Sanction[];
    },
    isMuted: userId => active(userId, 'mute') !== undefined,
    isRankedBanned: userId => active(userId, 'ranked_ban') !== undefined,
    status(userId) {
      return {
        warnings: q.unseen.all(userId) as { id: number; reason: string; at: number }[],
        mutedUntil: until(active(userId, 'mute')),
        rankedBanUntil: until(active(userId, 'ranked_ban')),
      };
    },
    markSeen(userId, id) {
      return Number(q.seen.run(now(), id, userId).changes) > 0;
    },
    rollback(userId, gameIds, by, reason) {
      const wanted = new Set(gameIds);
      const games = gamesOf(userId, 1000).filter(g => wanted.has(g.gameId));
      const plan = rollbackPlan(games);
      let points = 0;
      const at = now();
      const adjust = (id: string, delta: number, roomId: string) => {
        const before = ratings.get(id);
        const after = Math.max(ELO_FLOOR, before + delta);
        ratings.set(id, after);
        q.insertAdjustment.run(id, at, after - before, after, roomId, by, reason);
        return after - before;
      };
      db.exec('BEGIN');
      try {
        for (const step of plan) {
          points -= adjust(userId, step.player, step.roomId);
          if (step.opponentId && step.opponent > 0) adjust(step.opponentId, step.opponent, step.roomId);
          q.markRolledBack.run(at, step.gameId);
        }
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      const rolled = new Set(plan.map(step => step.gameId));
      const hit = games
        .filter(g => rolled.has(g.gameId))
        .map(g => ({ roomId: g.roomId, finishedAt: g.finishedAt, userIds: [userId, ...(g.opponentId ? [g.opponentId] : [])] }));
      for (const hook of rollbackHooks) {
        try {
          hook(hit);
        } catch (error) {
          console.error('rollback hook failed', error);
        }
      }
      return { rolledBack: plan.map(step => step.roomId), points };
    },
    onRollback(hook) {
      rollbackHooks.push(hook);
    },
    ratingHistory(userId) {
      const points: RatingPoint[] = gamesOf(userId, 500)
        .filter(g => g.kind === 'ranked' && g.before !== null && g.delta !== null)
        .map(g => ({ at: g.finishedAt, elo: g.before! + g.delta!, delta: g.delta!, source: 'game' as const, roomId: g.roomId }));
      for (const row of q.adjustments.all(userId) as { at: number; delta: number; elo: number; roomId: string | null }[]) {
        points.push({ at: row.at, elo: row.elo, delta: row.delta, source: 'rollback', roomId: row.roomId });
      }
      return points.sort((a, b) => b.at - a.at || (a.source === 'rollback' ? -1 : 1));
    },
  };
}
