import { DatabaseSync } from 'node:sqlite';
import type { Square } from '@pigeon-chess/game-core';
import { describe, expect, it } from 'vitest';
import { createConduct } from './conduct';
import Fastify from 'fastify';
import type { Accounts } from './accounts';
import { createPlayerStats, ownStatsView, publicStatsView, registerPlayerStatsRoutes, STAT_COUNTS_PER_HOUR } from './playerStats';
import { createRatings } from './ratings';
import { RoomManager, onlineStatKey, type Player } from './rooms';
import { backfillStats } from './statsBackfill';
import { MemoryReplays } from './store';

const ALICE: Player = { id: 'u-alice', username: 'Alice' };
const BOB: Player = { id: 'u-bob', username: 'Bob' };

function setup() {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE user (id TEXT PRIMARY KEY, username TEXT, createdAt INTEGER)');
  db.exec("INSERT INTO user VALUES ('u-alice', 'Alice', 0), ('u-bob', 'Bob', 0)");
  const ratings = createRatings(db);
  const conduct = createConduct(db, ratings);
  const stats = createPlayerStats(db);
  const replays = new MemoryReplays();
  const rooms = new RoomManager();
  rooms.replays = replays;
  rooms.results = conduct;
  rooms.playerStats = stats;
  rooms.ratings = ratings;
  conduct.onRollback(games => {
    for (const game of games) for (const id of game.userIds) stats.dropElo(id, onlineStatKey(game.roomId, game.finishedAt));
  });
  return { db, rooms, stats, replays, conduct };
}

/** Alice (White) plays Bob; the moves are "e2e4"-style, White first. */
function playGame(rooms: RoomManager, moves: string[], white = ALICE, black: Player | null = BOB, ranked = false) {
  const created = rooms.create(white, { casual: !ranked });
  if (!created.ok) throw new Error(created.reason);
  rooms.join(created.roomId, undefined, black ?? undefined);
  moves.forEach((m, i) => {
    const ack = rooms.move(created.roomId, i % 2 === 0 ? 'white' : 'black', { from: m.slice(0, 2) as Square, to: m.slice(2, 4) as Square });
    if (!ack.ok) throw new Error(`${m}: ${JSON.stringify(ack)}`);
  });
  return created.roomId;
}

const FOOLS = ['f2f3', 'e7e5', 'g2g4', 'd8h4'];
const SCHOLAR = ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'];

describe('player stats from online games', () => {
  it("counts a finished game once for each account", () => {
    const { rooms, stats } = setup();
    playGame(rooms, FOOLS);
    const alice = stats.totals(ALICE.id);
    const bob = stats.totals(BOB.id);
    expect(alice.all).toEqual({ games: 1, wins: 0, losses: 1, draws: 0 });
    expect(bob.all).toEqual({ games: 1, wins: 1, losses: 0, draws: 0 });
    expect(bob.mates).toBe(1);
    expect(bob.mateBy.queen).toBe(1);
    expect(bob.records.fastestWinMoves?.value).toBe(2);
    expect(alice.byKind.casual?.losses).toBe(1);
    expect(alice.opponents).toEqual({ 'u-bob': 1 });
  });

  it('gives a guest nothing and keeps the game out of records', () => {
    const { rooms, stats } = setup();
    playGame(rooms, SCHOLAR, ALICE, null);
    const alice = stats.totals(ALICE.id);
    expect(alice.all.wins).toBe(1);
    expect(alice.guestGames).toBe(1);
    expect(alice.records.fastestWinMoves).toBeUndefined();
  });

  it('never sends other accounts ids in the player view', () => {
    const { rooms, stats } = setup();
    playGame(rooms, FOOLS);
    const view = ownStatsView(stats.totals(ALICE.id), id => (id === BOB.id ? 'Bob' : null));
    expect(JSON.stringify(view)).not.toContain('u-bob');
    expect(view.mostPlayed).toEqual({ name: 'Bob', games: 1 });
    expect(view.distinctOpponents).toBe(1);
  });

  it('rebuilds when an older game arrives late', () => {
    const { rooms, stats } = setup();
    playGame(rooms, SCHOLAR);
    const before = stats.totals(ALICE.id);
    const late = { ...stats.lines(ALICE.id)[0], gameKey: 'late', finishedAt: before.firstAt! - 1000, result: 'loss' as const };
    expect(stats.record(ALICE.id, late)).toBe(true);
    expect(stats.record(ALICE.id, late)).toBe(false);
    const after = stats.totals(ALICE.id);
    expect(after.all.games).toBe(2);
    // The late loss came first, so the streak is the later win.
    expect(after.streak.win).toBe(1);
  });
});

describe('rolled-back ranked games', () => {
  it('keep counting as games but lose their ELO, live and in a backfill', () => {
    const { db, rooms, stats, replays, conduct } = setup();
    playGame(rooms, FOOLS, ALICE, BOB, true);
    const bob = stats.totals(BOB.id);
    expect(bob.byKind.ranked?.wins).toBe(1);
    expect(bob.records.peakElo?.value).toBeGreaterThan(1200);
    const gameId = conduct.gamesOf(BOB.id, 10)[0].gameId;
    conduct.rollback(BOB.id, [gameId], 'mod', 'test');
    const after = stats.totals(BOB.id);
    expect(after.all.wins).toBe(1);
    expect(after.records.peakElo).toBeUndefined();
    db.exec('DELETE FROM player_game_stat; DELETE FROM player_stat_total');
    backfillStats(db, replays, stats, { dryRun: false });
    expect(stats.totals(BOB.id)).toEqual(after);
  });
});

describe('stats backfill', () => {
  it('rebuilds the same totals from game_result and replays', () => {
    const { db, rooms, stats, replays } = setup();
    playGame(rooms, FOOLS);
    playGame(rooms, SCHOLAR);
    playGame(rooms, ['e2e4', 'e7e5'], BOB, ALICE);
    const resigned = playGame(rooms, ['d2d4', 'd7d5'], ALICE, BOB);
    rooms.resign(resigned, 'black');
    const live = { alice: stats.totals(ALICE.id), bob: stats.totals(BOB.id) };
    expect(live.alice.all.games).toBe(3);

    // Wipe the stats, as before the pipeline existed, then backfill.
    db.exec('DELETE FROM player_game_stat; DELETE FROM player_stat_total');
    const dry = backfillStats(db, replays, null, { dryRun: true });
    expect(dry).toMatchObject({ resultRows: 3, seats: 6, withReplay: 3, replayMissing: 0, replayFailed: 0, newLines: 0 });
    expect(stats.totals(ALICE.id).all.games).toBe(0);

    const run = backfillStats(db, replays, stats, { dryRun: false });
    expect(run).toMatchObject({ newLines: 6, mismatches: [] });
    expect(stats.totals(ALICE.id)).toEqual(live.alice);
    expect(stats.totals(BOB.id)).toEqual(live.bob);

    // Running it again adds nothing.
    expect(backfillStats(db, replays, stats, { dryRun: false }).newLines).toBe(0);
    expect(stats.totals(ALICE.id)).toEqual(live.alice);
  });

  it('falls back to the result row when the replay is gone', () => {
    const { db, rooms, stats } = setup();
    playGame(rooms, SCHOLAR);
    db.exec('DELETE FROM player_game_stat; DELETE FROM player_stat_total');
    const run = backfillStats(db, new MemoryReplays(), stats, { dryRun: false });
    expect(run).toMatchObject({ replayMissing: 1, newLines: 2, mismatches: [] });
    const alice = stats.totals(ALICE.id);
    expect(alice.all.wins).toBe(1);
    expect(alice.detailGames).toBe(0);
    expect(alice.myMoves).toBe(4);
  });

  it('skips games from before an account reset', () => {
    const { db, rooms, stats, replays } = setup();
    playGame(rooms, SCHOLAR);
    db.exec('DELETE FROM player_game_stat; DELETE FROM player_stat_total');
    db.exec('CREATE TABLE account_reset (id INTEGER PRIMARY KEY, userId TEXT, at INTEGER, hooks TEXT)');
    db.prepare('INSERT INTO account_reset (userId, at, hooks) VALUES (?, ?, ?)').run(ALICE.id, Date.now() + 1000, '[]');
    const run = backfillStats(db, replays, stats, { dryRun: false });
    expect(run).toMatchObject({ skippedReset: 1, mismatches: [] });
    expect(stats.totals(ALICE.id).all.games).toBe(0);
    expect(stats.totals(BOB.id).all.games).toBe(1);
  });
});

describe('records and firsts', () => {
  it('gives a first to the earliest player, even when a backfill finds an older one', () => {
    const { db, rooms, stats } = setup();
    playGame(rooms, SCHOLAR);
    const line = stats.lines(ALICE.id)[0];
    const pawnMate = (key: string, at: number) => ({ ...line, gameKey: key, finishedAt: at, mate: { ...line.mate!, by: 'pawn' as const } });
    const holder = () => {
      stats.setVisibility(ALICE.id, 'summary'); // also clears the board cache
      return stats.board().firsts.find(f => f.key === 'pawn-mate');
    };
    stats.record(BOB.id, pawnMate('b1', line.finishedAt + 5000));
    expect(holder()).toMatchObject({ name: 'Bob' });
    stats.record(ALICE.id, pawnMate('a0', line.finishedAt - 5000));
    expect(holder()).toEqual({ key: 'pawn-mate', name: 'Alice', at: line.finishedAt - 5000 });
    stats.record(BOB.id, pawnMate('b2', line.finishedAt + 9000));
    expect(holder()?.name).toBe('Alice');
    // Banned: the first passes to the next player. Renamed: the board shows today's name.
    db.exec('CREATE TABLE account_ban (userId TEXT PRIMARY KEY)');
    db.prepare('INSERT INTO account_ban (userId) VALUES (?)').run(ALICE.id);
    db.prepare("UPDATE user SET username = 'Robert' WHERE id = ?").run(BOB.id);
    expect(holder()).toMatchObject({ name: 'Robert', at: line.finishedAt + 5000 });
  });

  it('takes an ELO first back when its game is rolled back', () => {
    const { rooms, stats, conduct } = setup();
    playGame(rooms, FOOLS, ALICE, BOB, true);
    expect(stats.totals(BOB.id).milestones['first-ranked-win']).toBeDefined();
    conduct.rollback(BOB.id, [conduct.gamesOf(BOB.id, 10)[0].gameId], 'mod', 'test');
    // The win still happened; only rating firsts depend on ELO.
    const after = stats.totals(BOB.id);
    expect(Object.keys(after.milestones).filter(k => k.startsWith('elo-'))).toEqual([]);
  });

  it('never gives the 10-win streak first for bot or local wins', () => {
    const { rooms, stats } = setup();
    playGame(rooms, SCHOLAR);
    const line = stats.lines(ALICE.id)[0];
    for (let i = 0; i < 12; i++) stats.record(ALICE.id, { ...line, gameKey: `local${i}`, kind: 'local', detail: false, finishedAt: line.finishedAt + 10 + i });
    stats.record(ALICE.id, { ...line, gameKey: 'online2', finishedAt: line.finishedAt + 100 });
    expect(stats.totals(ALICE.id).milestones['win-streak-10']).toBeUndefined();
  });

  it('records ELO firsts from ranked games only', () => {
    const { rooms, stats } = setup();
    playGame(rooms, SCHOLAR);
    const line = stats.lines(ALICE.id)[0];
    stats.record(ALICE.id, { ...line, gameKey: 'r1', finishedAt: line.finishedAt + 1, kind: 'casual', eloBefore: 1990, eloDelta: 20 });
    expect(stats.totals(ALICE.id).milestones['elo-2000']).toBeUndefined();
    stats.record(ALICE.id, { ...line, gameKey: 'r2', finishedAt: line.finishedAt + 2, kind: 'ranked', eloBefore: 1990, eloDelta: 20 });
    expect(stats.totals(ALICE.id).milestones['elo-2000']).toBe(line.finishedAt + 2);
    expect(stats.totals(ALICE.id).milestones['first-ranked-win']).toBe(line.finishedAt + 2);
  });

  it('gives no firsts for bot games the browser reports', () => {
    const { rooms, stats } = setup();
    playGame(rooms, SCHOLAR);
    const line = stats.lines(ALICE.id)[0];
    stats.record(BOB.id, { ...line, gameKey: 'client:x', kind: 'bot', detail: false, mate: { ...line.mate!, by: 'pawn' } });
    expect(stats.totals(BOB.id).milestones).toEqual({});
  });

  it('ranks game-wide records and hides players who ask', () => {
    const { rooms, stats } = setup();
    playGame(rooms, FOOLS);
    playGame(rooms, SCHOLAR);
    stats.setVisibility(BOB.id, 'hidden');
    const fastest = stats.board().records.find(r => r.key === 'fastestWinMoves')!;
    // Bob's Fool's mate (2 moves) beats Alice's Scholar's mate (4).
    expect(fastest.entries.map(e => [e.name, e.value])).toEqual([['A pigeon', 2], ['Alice', 4]]);
    expect(JSON.stringify(stats.board())).not.toMatch(/u-alice|u-bob/);
  });

  it('shows other players only what they chose', () => {
    const { rooms, stats } = setup();
    playGame(rooms, SCHOLAR);
    const totals = stats.totals(ALICE.id);
    expect(publicStatsView(totals, 'hidden')).toBeNull();
    const summary = publicStatsView(totals, 'summary')!;
    expect(summary).toEqual({ level: 'summary', summary: { all: totals.all, peakElo: null, favouriteCard: null, longestWinStreak: 1 } });
    const full = publicStatsView(totals, 'full')!;
    expect(JSON.stringify(full)).not.toContain('u-bob');
    expect(full.totals!.streak.losingBest).toBe(0);
    expect(stats.visibility(ALICE.id)).toBe('summary');
  });
});

describe('browser-reported counters', () => {
  it('counts puzzles solved and replays watched per account', () => {
    const { stats } = setup();
    expect(stats.counters(ALICE.id)).toEqual({ puzzlesSolved: 0, replaysWatched: 0 });
    stats.count(ALICE.id, 'puzzlesSolved');
    expect(stats.count(ALICE.id, 'puzzlesSolved')).toBe(2);
    stats.count(ALICE.id, 'replaysWatched');
    expect(stats.counters(ALICE.id)).toEqual({ puzzlesSolved: 2, replaysWatched: 1 });
    expect(stats.counters(BOB.id)).toEqual({ puzzlesSolved: 0, replaysWatched: 0 });
  });

  it('has a sign-in-only route that takes known keys and shows in /api/stats/me', async () => {
    const { db, stats } = setup();
    db.exec('CREATE TABLE account_ban (userId TEXT PRIMARY KEY, reason TEXT NOT NULL, bannedAt INTEGER NOT NULL)');
    const app = Fastify();
    const accounts = {
      db,
      userIdFor: async (headers: Record<string, unknown>) => (headers.authorization === 'Bearer alice' ? ALICE.id : null),
    } as unknown as Accounts;
    registerPlayerStatsRoutes(app, accounts, stats);
    const post = (key: unknown, auth = 'Bearer alice') =>
      app.inject({ method: 'POST', url: '/api/stats/count', headers: { authorization: auth }, payload: { key } });
    expect((await post('puzzlesSolved', 'Bearer nobody')).statusCode).toBe(401);
    expect((await post('elo')).statusCode).toBe(400);
    const ok = await post('replaysWatched');
    expect(ok.json()).toEqual({ key: 'replaysWatched', count: 1 });
    const me = await app.inject({ method: 'GET', url: '/api/stats/me', headers: { authorization: 'Bearer alice' } });
    expect(me.json().stats.counters).toEqual({ puzzlesSolved: 0, replaysWatched: 1 });
    // Counters are for the player only: never on the public page, even at "full".
    stats.setVisibility(ALICE.id, 'full');
    const pub = await app.inject({ method: 'GET', url: '/api/stats/player/Alice' });
    expect(pub.statusCode).toBe(200);
    expect(JSON.stringify(pub.json())).not.toContain('replaysWatched');
    // A cap per hour, so one account can't grow a counter without end.
    for (let i = 1; i < STAT_COUNTS_PER_HOUR; i++) await post('puzzlesSolved');
    expect((await post('puzzlesSolved')).statusCode).toBe(429);
    await app.close();
  });
});
