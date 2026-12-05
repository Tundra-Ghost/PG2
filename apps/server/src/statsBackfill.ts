import type { DatabaseSync } from 'node:sqlite';
import {
  parseTimeControl,
  replayRecord,
  statLineFromResult,
  statLineFromState,
  gameTimeMs,
  type Color,
  type GameStatLine,
  type MatchRecord,
} from '@pigeon-chess/game-core';
import type { PlayerStats } from './playerStats';
import { onlineStatKey } from './rooms';
import { storyRunLines } from './storyRuns';

/**
 * Fills player stats from games played before the pipeline (docs/stats/catalog.md).
 * Online 1v1 games come from `game_result`, with full detail when their replay is
 * still kept. Story matches come from `story_run`. Safe to run again: every line
 * is keyed by its game, so nothing is counted twice.
 *
 * Games from before an account's last reset are skipped, so a reset stays a reset.
 * Reads one row at a time and writes one account at a time, to stay small on the server.
 */
export interface BackfillSummary {
  dryRun: boolean;
  resultRows: number;
  seats: number;
  withReplay: number;
  replayMissing: number;
  replayFailed: number;
  skippedReset: number;
  storyRuns: number;
  storyRunsFailed: number;
  storyMatches: number;
  accounts: number;
  newLines: number;
  /** After writing, per account: online lines vs `game_result` rows, which must match. Never names the account. */
  mismatches: string[];
}

interface ResultRow {
  id: number;
  roomId: string;
  finishedAt: number;
  kind: string;
  status: string;
  winner: string;
  plies: number;
  timeControl: string;
  replayId: string | null;
  rolledBackAt: number | null;
  whiteId: string | null; whiteBefore: number | null; whiteDelta: number | null; whiteThink: string;
  blackId: string | null; blackBefore: number | null; blackDelta: number | null; blackThink: string;
}

const tableExists = (db: DatabaseSync, name: string) =>
  Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name));

const numbers = (raw: string): number[] => {
  try {
    const value = JSON.parse(raw) as unknown;
    return Array.isArray(value) ? value.filter((n): n is number => typeof n === 'number') : [];
  } catch {
    return [];
  }
};

const STATUSES = ['checkmate', 'draw', 'resigned', 'abandoned', 'timeout'] as const;

/** The lines one `game_result` row gives, one per account seat. */
export function resultRowLines(
  row: ResultRow,
  replay: MatchRecord | null,
  counters: { withReplay: number; replayMissing: number; replayFailed: number } = { withReplay: 0, replayMissing: 0, replayFailed: 0 },
): { userId: string; line: GameStatLine }[] {
  const status = (STATUSES as readonly string[]).includes(row.status) ? (row.status as (typeof STATUSES)[number]) : null;
  if (!status || (row.winner !== 'white' && row.winner !== 'black' && row.winner !== 'draw')) return [];
  const winner = row.winner as Color | 'draw';
  const kind = row.kind === 'ranked' ? 'ranked' : 'casual';
  const think: Record<Color, number[]> = { white: numbers(row.whiteThink), black: numbers(row.blackThink) };
  const ids: Record<Color, string | null> = { white: row.whiteId, black: row.blackId };
  // A rolled-back game still happened, but its rating change did not.
  const rated = row.rolledBackAt === null;
  const before: Record<Color, number | null> = { white: rated ? row.whiteBefore : null, black: rated ? row.blackBefore : null };
  const delta: Record<Color, number | null> = { white: rated ? row.whiteDelta : null, black: rated ? row.blackDelta : null };

  let finalState = null;
  if (row.replayId) {
    if (!replay) counters.replayMissing += 1;
    else {
      // Under the card rules it was played with (docs/replays.md), and its streak rules.
      const frames = replayRecord(replay)?.frames;
      finalState = frames ? frames[frames.length - 1] : null;
      if (finalState) counters.withReplay += 1;
      else counters.replayFailed += 1;
    }
  }

  const out: { userId: string; line: GameStatLine }[] = [];
  for (const color of ['white', 'black'] as const) {
    const userId = ids[color];
    if (!userId) continue;
    const other: Color = color === 'white' ? 'black' : 'white';
    const gameKey = onlineStatKey(row.roomId, row.finishedAt);
    const result = winner === 'draw' ? 'draw' : winner === color ? 'win' : 'loss';
    const fromBoard =
      finalState && finalState.status !== 'active'
        ? statLineFromState(finalState, color, {
            gameKey,
            kind,
            finishedAt: row.finishedAt,
            result,
            durationMs: gameTimeMs(think.white, think.black),
            timeControl: parseTimeControl(row.timeControl),
            thinkMs: think[color],
            drafted: replay?.modifiers[color] ?? [],
            opponent: { id: ids[other], guest: ids[other] === null, bot: null, eloBefore: before[other] },
            eloBefore: before[color],
            eloDelta: delta[color],
          })
        : null;
    const line =
      fromBoard ??
      statLineFromResult({
        gameKey,
        kind,
        finishedAt: row.finishedAt,
        color,
        status,
        winner,
        plies: row.plies,
        timeControl: parseTimeControl(row.timeControl),
        thinkMs: think[color],
        opponentThinkMs: think[other],
        opponentId: ids[other],
        eloBefore: before[color],
        eloDelta: delta[color],
        opponentEloBefore: before[other],
      });
    out.push({ userId, line });
  }
  return out;
}

export function backfillStats(
  db: DatabaseSync,
  replays: { get(id: string): MatchRecord | null },
  stats: PlayerStats | null,
  options: { dryRun: boolean; log?: (line: string) => void },
): BackfillSummary {
  const log = options.log ?? (() => {});
  const summary: BackfillSummary = {
    dryRun: options.dryRun, resultRows: 0, seats: 0, withReplay: 0, replayMissing: 0, replayFailed: 0, skippedReset: 0,
    storyRuns: 0, storyRunsFailed: 0, storyMatches: 0, accounts: 0, newLines: 0, mismatches: [],
  };
  const resetAt = new Map<string, number>();
  if (tableExists(db, 'account_reset')) {
    for (const row of db.prepare('SELECT userId, MAX(at) AS at FROM account_reset GROUP BY userId').all() as { userId: string; at: number }[]) {
      resetAt.set(row.userId, row.at);
    }
  }
  const keep = (userId: string, at: number) => {
    if (at > (resetAt.get(userId) ?? -Infinity)) return true;
    summary.skippedReset += 1;
    return false;
  };

  // Lines are written as they are read (memory stays flat); each touched account's totals are rebuilt at the end.
  const write = !options.dryRun && stats !== null;
  const touched = new Set<string>();
  const userExists = db.prepare('SELECT 1 FROM user WHERE id = ?');
  const known = new Map<string, boolean>();
  // Inserts go in batches, one short transaction each, so the live server waits a moment at most.
  let batch = 0;
  const BATCH = 200;
  const flush = () => {
    if (batch > 0) db.exec('COMMIT');
    batch = 0;
  };
  const add = (userId: string, line: GameStatLine) => {
    if (!known.has(userId)) known.set(userId, Boolean(userExists.get(userId)));
    // A deleted account keeps its game_result rows but gets no stats.
    if (!known.get(userId)) return;
    touched.add(userId);
    if (!write) return;
    if (batch === 0) db.exec('BEGIN IMMEDIATE');
    try {
      if (stats!.insert(userId, line)) summary.newLines += 1;
    } catch (error) {
      db.exec('ROLLBACK');
      batch = 0;
      throw error;
    }
    batch += 1;
    if (batch >= BATCH) flush();
  };

  if (tableExists(db, 'game_result')) {
    for (const row of db.prepare('SELECT * FROM game_result ORDER BY id').iterate() as Iterable<ResultRow>) {
      summary.resultRows += 1;
      // Same rule as live games: one account in both seats is not a result.
      if (row.whiteId && row.whiteId === row.blackId) continue;
      let replay: MatchRecord | null = null;
      try {
        replay = row.replayId ? replays.get(row.replayId) : null;
      } catch {
        replay = null;
      }
      for (const { userId, line } of resultRowLines(row, replay, summary)) {
        if (!keep(userId, line.finishedAt)) continue;
        summary.seats += 1;
        add(userId, line);
      }
    }
  }

  if (tableExists(db, 'story_run')) {
    for (const row of db.prepare('SELECT * FROM story_run WHERE grantedMatches > 0 ORDER BY createdAt').iterate() as Iterable<Parameters<typeof storyRunLines>[0] & { userId: string }>) {
      summary.storyRuns += 1;
      let lines: GameStatLine[] | null = null;
      try {
        lines = storyRunLines(row);
      } catch {
        lines = null;
      }
      if (!lines) {
        summary.storyRunsFailed += 1;
        continue;
      }
      for (const line of lines) {
        if (!keep(row.userId, line.finishedAt)) continue;
        summary.storyMatches += 1;
        add(row.userId, line);
      }
    }
  }

  flush();
  summary.accounts = touched.size;
  if (write) {
    const games = tableExists(db, 'game_result')
      ? db.prepare(`SELECT COUNT(*) AS n FROM game_result WHERE (whiteId = ? OR blackId = ?) AND finishedAt > ?
          AND (whiteId IS NULL OR blackId IS NULL OR whiteId <> blackId)
          AND status IN ('checkmate', 'draw', 'resigned', 'abandoned', 'timeout') AND winner IN ('white', 'black', 'draw')`)
      : null;
    const lines = db.prepare("SELECT COUNT(*) AS n FROM player_game_stat WHERE userId = ? AND gameKey LIKE 'online:%'");
    for (const userId of touched) {
      stats!.rebuild(userId);
      // Check: every online game of this account since its reset has exactly one line.
      if (games) {
        const want = (games.get(userId, userId, resetAt.get(userId) ?? -1) as { n: number }).n;
        const got = (lines.get(userId) as { n: number }).n;
        if (want !== got) summary.mismatches.push(`an account: ${got} lines for ${want} online games`);
      }
    }
  }
  log(
    `${options.dryRun ? 'Dry run' : 'Backfill'}: ${summary.resultRows} online games, ${summary.seats} account seats, ` +
      `${summary.withReplay} with a replay, ${summary.replayMissing} replays gone, ${summary.replayFailed} replays that no longer play, ` +
      `${summary.storyMatches} Story matches from ${summary.storyRuns} runs (${summary.storyRunsFailed} failed), ` +
      `${summary.skippedReset} skipped for a reset, ${summary.accounts} accounts, ${summary.newLines} new lines, ` +
      `${summary.mismatches.length} mismatches.`,
  );
  return summary;
}
