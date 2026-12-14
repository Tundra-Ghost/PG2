import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearMadness,
  DROP_POOL,
  grantItems,
  replayRun,
  simulateStoryRun,
  snapshotCosts,
  snapshotTiers,
  clientTiers,
  storyClearRewards,
  storyRunRewards,
  verifyStoryRun,
  type RunAction,
  type RunRecord,
  RUN_LIMITS,
} from '@pigeon-chess/game-core';
import { createAccounts, placeholderEmail, type Accounts } from './accounts';
import { createGameServer, type GameServer } from './server';
import { createAchievementStore } from './achievements';
import { createProgressionStore } from './progression';
import { MAX_RUN_ACTIONS, STORY_NOTE, towersMadnessFloor } from './storyRuns';
import { backfillStats } from './statsBackfill';
import { createPlayerStats } from './playerStats';

describe('server-checked Story runs', () => {
  const ORIGIN = 'http://localhost:5173';
  let server: GameServer;
  let accounts: Accounts;
  let url: string;
  /**
   * Seeds for the next new runs, in order. A test that needs a set run fills it; any other run takes
   * the next of FAST_SEEDS, so every test plays the same runs every time. Random seeds made a run take
   * 1 to 48 s, and the file's time swing with them.
   */
  let runSeeds: number[] = [];
  let fallback = 0;
  /** Trinket drop seeds, the same way: set ones first, then 1, 2, 3... so every run's drops are the same each time. */
  let dropSeeds: number[] = [];
  let nextDrop = 1;
  // Timed on Tower 1, with and without the teaching map: about 1.2 to 2.5 s each for a whole run.
  const FAST_SEEDS = [27, 20, 12, 37, 23, 8, 17, 1, 24, 2, 32, 19, 34, 6, 22, 31, 7, 4, 36, 16];

  beforeEach(async () => {
    runSeeds = [];
    fallback = 0;
    dropSeeds = [];
    nextDrop = 1;
    accounts = await createAccounts({
      dbPath: ':memory:',
      secret: 'test-secret-that-is-at-least-32-characters-long',
      baseURL: 'http://127.0.0.1',
      trustedOrigins: [ORIGIN],
    });
    server = createGameServer({ corsOrigin: [ORIGIN], accounts, storyRunSeed: () => runSeeds.shift() ?? FAST_SEEDS[fallback++ % FAST_SEEDS.length], storyDropSeed: () => dropSeeds.shift() ?? nextDrop++ });
    server.app.addHook('onClose', async () => accounts.close());
    await server.app.listen({ port: 0, host: '127.0.0.1' });
    // A run simulated in this process blocks the server for a while. Node's 5 s keep-alive timer would then
    // close the socket fetch is about to reuse, and the next call fails with ECONNRESET.
    server.app.server.keepAliveTimeout = 120_000;
    const address = server.app.server.address();
    if (!address || typeof address === 'string') throw new Error('no port');
    url = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    server.io.close();
    await server.app.close();
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const call = async (path: string, init: { body?: unknown; token?: string } = {}): Promise<{ status: number; body: any }> => {
    const res = await fetch(url + path, {
      method: init.body ? 'POST' : 'GET',
      headers: {
        Origin: ORIGIN,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
    return { status: res.status, body: await res.json() };
  };

  async function signUp(username: string): Promise<string> {
    const res = await fetch(url + '/api/auth/sign-up/email', {
      method: 'POST',
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: placeholderEmail(username), password: 'hunter2hunter2', name: username, username }),
    });
    return ((await res.json()) as { token: string }).token;
  }

  const startRun = async (token: string, teachingMap = true, fresh = true): Promise<RunRecord> => (await call('/api/story/runs', { token, body: { tower: 1, teachingMap, ...(fresh ? { offerRules: 2 } : {}) } })).body.record;
  const sync = (token: string, id: string, actions: RunAction[]) => call(`/api/story/runs/${id}/sync`, { token, body: { actions } });
  const progression = async (token: string) => (await call('/api/progression', { token })).body;

  it('counts a reported bot game once, as a bot game', async () => {
    const token = await signUp('statsbot');
    const facts = {
      gameId: 'bot-1', opponent: 'bot', matchMode: 'quick', bot: 'chick', result: 'win', ending: 'checkmate',
      myMoves: 12, theirMoves: 11, promotions: ['queen'], piecesLeft: 9, timeControl: 'untimed',
    };
    expect((await call('/api/achievements/game', { token, body: { facts } })).status).toBe(200);
    expect((await call('/api/achievements/game', { token, body: { facts } })).status).toBe(200);
    const stats = (await call('/api/stats/me', { token })).body.stats;
    expect(stats.all).toEqual({ games: 1, wins: 1, losses: 0, draws: 0 });
    expect(stats.byKind.bot.wins).toBe(1);
    expect(stats.byBot.chick.wins).toBe(1);
    // Only the habit record; bot games never set a game record.
    expect(Object.keys(stats.records)).toEqual(['mostGamesInADay']);
  });

  it('starts version 3 runs with shop pools; an old row without pools still checks as version 2', async () => {
    const token = await signUp('shopviktor');
    const issued = await startRun(token);
    expect(issued.version).toBe(3);
    expect(issued.offerRules).toBe(2);
    expect(Array.isArray(issued.boonPool) && Array.isArray(issued.napkinPool) && Array.isArray(issued.housePool)).toBe(true);
    const run = simulateStoryRun(issued);
    expect((await sync(token, issued.id, run.record.actions)).body.ok).toBe(true);

    const old = await startRun(token);
    accounts.db.prepare('UPDATE story_run SET pools = NULL WHERE id = ?').run(old.id);
    // An old row has no pools and no offer rules (both live in the pools column).
    const { boonPool: _b, napkinPool: _n, housePool: _h, offerRules: _o, ...v2 } = old;
    const oldRun = simulateStoryRun({ ...v2, version: 2 });
    expect((await sync(token, old.id, oldRun.record.actions)).body.ok).toBe(true);

    // An older client that does not ask for fresh offers gets the old offers, and its run still checks.
    const cached = await startRun(token, true, false);
    expect(cached.offerRules).toBeUndefined();
    const cachedRun = simulateStoryRun(cached);
    expect((await sync(token, cached.id, cachedRun.record.actions)).body.ok).toBe(true);

    // A client that knows the fresh Roost shelf (#812) asks with 2 plus freshRoost and gets offer rules 3; its run checks too.
    const roost = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: true, offerRules: 2, freshRoost: true } })).body.record as RunRecord;
    expect(roost.offerRules).toBe(3);
    const roostRun = simulateStoryRun(roost);
    expect((await sync(token, roost.id, roostRun.record.actions)).body.ok).toBe(true);
  }, 120_000);

  it('Redemption Tree: buys with account Prestige, freezes bonuses into new runs, and keeps the tree after a run pays', async () => {
    const token = await signUp('treeviktor');
    const userId = (accounts.db.prepare('SELECT id FROM user WHERE username = ?').get('treeviktor') as { id: string }).id;
    const buy = async (node: string) => (await call('/api/story/tree', { token, body: { node } })).body;
    expect(await buy('opening-theory')).toMatchObject({ ok: false, note: 'Needs 10 Prestige.' });
    accounts.db.prepare('INSERT INTO story_progress (userId, data, updatedAt) VALUES (?, ?, ?)').run(userId, JSON.stringify({ prestige: 30, runsFinished: 1, runsPlayed: 1, cleared: [], bestMadness: {} }), Date.now());
    expect(await buy('deeper-pockets')).toMatchObject({ ok: false, note: 'Needs Opening Theory.' });
    expect(await buy('thick-skin')).toMatchObject({ ok: true, progress: { prestige: 15, tree: ['thick-skin'] } });
    expect(await buy('thick-skin')).toMatchObject({ ok: false });
    expect(await buy('opening-theory')).toMatchObject({ ok: true, progress: { prestige: 5, tree: ['opening-theory', 'thick-skin'] } });

    // An old client that does not ask for the tree gets no bonuses.
    const old = await startRun(token, false);
    expect(old.bonuses).toEqual({});
    const run = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: false, offerRules: 2, tree: true } })).body.record as RunRecord;
    expect(run.bonuses).toEqual({ starterChoices: 4, composure: 4 });
    const played = simulateStoryRun(run);
    expect(played.session.run.maxComposure).toBe(4);
    const synced = (await sync(token, run.id, played.record.actions)).body;
    expect(synced.ok).toBe(true);
    // The server keeps the bonuses with the run (the browser only sends choices), so they cannot be claimed.
    const row = accounts.db.prepare('SELECT pools FROM story_run WHERE id = ?').get(run.id) as { pools: string };
    expect(JSON.parse(row.pools).bonuses).toEqual({ starterChoices: 4, composure: 4 });
    const progress = (await call('/api/story/progress', { token })).body;
    expect(progress.tree).toEqual(['opening-theory', 'thick-skin']);
  }, 120_000);

  it('Redemption Tree: Familiar Faces checks out on the server, and a purchase mid-run leaves that run alone', async () => {
    const token = await signUp('faceviktor');
    const userId = (accounts.db.prepare('SELECT id FROM user WHERE username = ?').get('faceviktor') as { id: string }).id;
    accounts.db.prepare('INSERT INTO story_progress (userId, data, updatedAt) VALUES (?, ?, ?)').run(userId, JSON.stringify({ prestige: 60, runsFinished: 1, runsPlayed: 1, cleared: [], bestMadness: {} }), Date.now());
    const buy = async (node: string) => (await call('/api/story/tree', { token, body: { node } })).body;
    expect((await buy('bread-in-pocket')).ok).toBe(true);
    expect((await buy('familiar-faces')).ok).toBe(true);
    const run = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: false, offerRules: 2, tree: true } })).body.record as RunRecord;
    expect(run.bonuses).toEqual({ feathers: 25, starterRelics: true });
    // Bought while the run is open: the run keeps the bonuses it started with.
    expect((await buy('thick-skin')).ok).toBe(true);
    const played = simulateStoryRun(run);
    expect(played.record.actions[1]).toMatchObject({ t: 'relic' });
    expect(played.session.run.maxComposure).toBe(3);
    const synced = (await sync(token, run.id, played.record.actions)).body;
    expect(synced.ok).toBe(true);
    // The run paid, and the tree and the spend on Thick Skin both survive it.
    expect(synced.progress.tree).toEqual(['thick-skin', 'bread-in-pocket', 'familiar-faces']);
    expect(synced.progress.prestige).toBe(60 - 35 - 15 + synced.granted.prestige);
  }, 120_000);

  it('named opponents bring their Quirk only on runs a client asked for (npcQuirks 1)', async () => {
    const token = await signUp('quirkviktor');
    const asked = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: false, offerRules: 2, npcQuirks: 1 } })).body.record as RunRecord;
    expect(asked.npcQuirks).toBe(1);
    const played = simulateStoryRun(asked);
    expect((await sync(token, asked.id, played.record.actions)).body.ok).toBe(true);
    const old = await startRun(token, false);
    expect(old.npcQuirks).toBeUndefined();
    // Today's client asks for 2 (Mortimer and Geraldine too) and gets 2; an unknown value gets none.
    const today = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: false, offerRules: 2, npcQuirks: 2 } })).body.record as RunRecord;
    expect(today.npcQuirks).toBe(2);
    const todayRun = simulateStoryRun(today);
    expect((await sync(token, today.id, todayRun.record.actions)).body.ok).toBe(true);
    for (const bad of [3, '2', true]) {
      const odd = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: false, offerRules: 2, npcQuirks: bad } })).body.record as RunRecord;
      expect(odd.npcQuirks, String(bad)).toBeUndefined();
    }
  }, 120_000);

  it('stalemates are played again only on runs a client asked for (stalemateRematch 1)', async () => {
    const token = await signUp('stalemateviktor');
    const asked = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: false, offerRules: 2, stalemateRematch: 1 } })).body.record as RunRecord;
    expect(asked.stalemateRematch).toBe(1);
    const played = simulateStoryRun(asked);
    expect((await sync(token, asked.id, played.record.actions)).body.ok).toBe(true);
    for (const bad of [2, '1', true]) {
      const odd = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: false, offerRules: 2, stalemateRematch: bad } })).body.record as RunRecord;
      expect(odd.stalemateRematch, String(bad)).toBeUndefined();
    }
  }, 120_000);

  it("Tower 1's teaching map gets paths that never cross only for a client that asks (teachingLinks 2, #1064)", async () => {
    const token = await signUp('linksviktor');
    const asked = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: true, offerRules: 2, teachingLinks: 2 } })).body.record as RunRecord;
    expect(asked.teachingLinks).toBe(2);
    const played = simulateStoryRun(asked);
    expect((await sync(token, asked.id, played.record.actions)).body.ok).toBe(true);
    // Not on a seeded map, and not for an old client that did not ask.
    const seeded = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: false, offerRules: 2, teachingLinks: 2 } })).body.record as RunRecord;
    expect(seeded.teachingLinks).toBeUndefined();
    for (const bad of [1, '2', true, undefined]) {
      const odd = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: true, offerRules: 2, ...(bad === undefined ? {} : { teachingLinks: bad }) } })).body.record as RunRecord;
      expect(odd.teachingLinks, String(bad)).toBeUndefined();
    }
  }, 120_000);

  it('named opponents bring the 8 Dec 2026 loadouts only on runs a client asked for (npcLoadouts 1)', async () => {
    const token = await signUp('loadoutviktor');
    const asked = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: false, offerRules: 2, npcLoadouts: 1 } })).body.record as RunRecord;
    expect(asked.npcLoadouts).toBe(1);
    const played = simulateStoryRun(asked);
    expect((await sync(token, asked.id, played.record.actions)).body.ok).toBe(true);
    // An old cached client does not ask, so its run keeps the old loadouts on both sides.
    const old = await startRun(token, false);
    expect(old.npcLoadouts).toBeUndefined();
  }, 120_000);

  it('freezes card Tiers into every new run: today\'s when the client asks (tiers), else the ones an old client knows', async () => {
    const token = await signUp('tierviktor');
    const userId = (accounts.db.prepare('SELECT id FROM user WHERE username = ?').get('tierviktor') as { id: string }).id;
    // Tower 5, where offers draw by Tier.
    accounts.db.prepare('INSERT INTO story_progress (userId, data, updatedAt) VALUES (?, ?, ?)').run(userId, JSON.stringify({ prestige: 0, runsFinished: 4, runsPlayed: 4, cleared: [1, 2, 3, 4], bestMadness: {} }), Date.now());
    const start = async (tiers: boolean) => (await call('/api/story/runs', { token, body: { tower: 5, teachingMap: false, offerRules: 2, ...(tiers ? { tiers: true } : {}) } })).body.record as RunRecord;
    // Set seeds, chosen so each run takes about a second and is the same every time: 18 reaches a
    // card reward in 14 steps (offers draw by Tier there), 6 turns the other Tiers into a choice its
    // own Tiers do not allow, and 22 plays through for the old client. Random seeds took 1 to 48 s.
    runSeeds = [18, 6, 22];
    const asked = await start(true);
    const played = simulateStoryRun(asked, 14);
    expect(asked.tower).toBe(5);
    expect(asked.tiers).toEqual(snapshotTiers(asked.implemented));
    expect(asked.tiers!['MOD-E013']).toBe('B');
    expect(played.record.actions.some(a => a.t === 'reward' && a.cardId)).toBe(true);
    expect((await sync(token, asked.id, played.record.actions)).body.ok).toBe(true);

    // A client that played the same run with other Tiers saw other offers: the server turns it down.
    const other = await start(true);
    const shuffled = Object.fromEntries(Object.entries(other.tiers!).map(([id, t]) => [id, t === 'B' ? 'A' : t === 'A' ? 'S' : 'B'])) as RunRecord['tiers'];
    const wrong = simulateStoryRun({ ...other, tiers: shuffled }, 14).record.actions;
    expect(replayRun({ ...other, actions: wrong }).error).not.toBeNull();
    expect((await sync(token, other.id, wrong)).body.ok).toBe(false);

    // An old cached client does not ask: its run gets the Tiers that client knows (Overseas Hire still A), and checks out.
    const old = await start(false);
    expect(old.tiers).toEqual(clientTiers(old.implemented, false, old.costs));
    expect(old.tiers!['MOD-E013']).toBe('A');
    const oldPlayed = simulateStoryRun(old, 14);
    expect((await sync(token, old.id, oldPlayed.record.actions)).body.ok).toBe(true);
  }, 60_000);

  it('a client that knows the Phase 2 loadouts gets them (npcLoadouts 2); an unknown version is not granted', async () => {
    const token = await signUp('loadouttwoviktor');
    const asked = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: false, offerRules: 2, npcLoadouts: 2 } })).body.record as RunRecord;
    expect(asked.npcLoadouts).toBe(2);
    const played = simulateStoryRun(asked);
    expect((await sync(token, asked.id, played.record.actions)).body.ok).toBe(true);
    const unknown = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: false, offerRules: 2, npcLoadouts: 4 } })).body.record as RunRecord;
    expect(unknown.npcLoadouts).toBeUndefined();
  }, 120_000);

  it('a client that knows the loadouts without Ctrl+Z gets them (npcLoadouts 3); 1 and 2 are still granted as asked', async () => {
    const token = await signUp('loadoutthreeviktor');
    const asked = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: false, offerRules: 2, npcLoadouts: 3 } })).body.record as RunRecord;
    expect(asked.npcLoadouts).toBe(3);
    const played = simulateStoryRun(asked);
    expect((await sync(token, asked.id, played.record.actions)).body.ok).toBe(true);
    for (const version of [1, 2] as const) {
      const older = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: false, offerRules: 2, npcLoadouts: version } })).body.record as RunRecord;
      expect(older.npcLoadouts).toBe(version);
    }
  }, 120_000);

  it("caps a run's choices at the checker's own limit, so long runs are never cut short", () => {
    expect(MAX_RUN_ACTIONS).toBe(RUN_LIMITS.actions);
    expect(MAX_RUN_ACTIONS).toBeGreaterThanOrEqual(380);
  });

  it('starts long-map runs for a client that knows them; and they check out', async () => {
    const token = await signUp('longviktor');
    const long = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: false, offerRules: 2, mapRules: 2 } })).body.record as RunRecord;
    expect(long.mapRules).toBe(2);
    const run = simulateStoryRun(long);
    expect(run.session.map.floors).toHaveLength(10);
    expect((await sync(token, long.id, run.record.actions)).body.ok).toBe(true);

    // A client that does not ask keeps the short map.
    const short = await startRun(token, false);
    expect(short.mapRules).toBeUndefined();
    expect(simulateStoryRun(short).session.map.floors).toHaveLength(8);
  }, 120_000);

  it('adds checked matches to the Stats screen, and a backfill rebuilds them', async () => {
    const token = await signUp('statsviktor');
    const issued = await startRun(token);
    const run = simulateStoryRun(issued);
    expect((await sync(token, issued.id, run.record.actions)).body.ok).toBe(true);
    const matches = run.record.actions.filter(a => a.t === 'match').length;
    const live = (await call('/api/stats/me', { token })).body.stats;
    expect(live.story.matches).toBe(matches);
    expect(live.byKind.story.games).toBe(matches);
    expect(JSON.stringify(live)).not.toContain('@');

    const db = accounts.db;
    db.exec('DELETE FROM player_game_stat; DELETE FROM player_stat_total');
    const summary = backfillStats(db, { get: () => null }, createPlayerStats(db), { dryRun: false });
    expect(summary).toMatchObject({ storyRuns: 1, storyRunsFailed: 0, storyMatches: matches, mismatches: [] });
    const rebuilt = (await call('/api/stats/me', { token })).body.stats;
    expect(rebuilt.story).toEqual(live.story);
    expect(rebuilt.all).toEqual(live.all);
  }, 120_000);

  it('issues the seed, pays an honest run once, and pays matches as it goes', async () => {
    expect((await call('/api/story/runs', { body: { tower: 1 } })).status).toBe(401);
    const token = await signUp('viktor');
    // Tower 2 opens only after a Tower 1 clear, Tower 3 after Tower 2, Tower 4 after Tower 3, Tower 5 after Tower 4.
    expect((await call('/api/story/runs', { token, body: { tower: 2 } })).status).toBe(403);
    expect((await call('/api/story/runs', { token, body: { tower: 3 } })).status).toBe(403);
    expect((await call('/api/story/runs', { token, body: { tower: 4 } })).status).toBe(403);
    expect((await call('/api/story/runs', { token, body: { tower: 5 } })).status).toBe(403);
    expect((await call('/api/story/runs', { token, body: { tower: 6 } })).status).toBe(400);
    const issued = await startRun(token);
    expect(issued.id).toMatch(/^srv-/);
    // The run keeps the card costs it started with, so a balance change never breaks it.
    expect(issued.costs).toEqual(snapshotCosts(issued.implemented));
    const run = simulateStoryRun(issued);
    expect(run.session.run.endReason).toBeDefined();
    const firstMatch = run.record.actions.findIndex(a => a.t === 'match');

    // Part way: the first match counts for Mastery, nothing for the run's end yet.
    const part = await sync(token, issued.id, run.record.actions.slice(0, firstMatch + 1));
    expect(part.body).toMatchObject({ ok: true, done: false, granted: { prestige: 0 } });
    const xpAfterOne = Object.values((await progression(token)).save.mastery.cards).reduce((sum: number, c) => sum + (c as { xp: number }).xp, 0);

    const full = await sync(token, issued.id, run.record.actions);
    expect(full.body.ok).toBe(true);
    expect(full.body.done).toBe(true);
    const verified = verifyStoryRun(run.record);
    if (!verified.ok) throw new Error(verified.reason);
    const rewards = storyRunRewards(run.record, verified, []);
    expect(full.body.granted.prestige).toBe(rewards.end!.prestige);
    // The browser knows the run seed, but drops roll on a seed it never sees.
    expect(JSON.stringify(issued)).not.toContain('dropSeed');
    expect(full.body.progress.runsFinished).toBe(1);
    const saved = await progression(token);
    for (const id of rewards.end!.items) expect(saved.save.found[id]).toBeDefined();
    if (run.session.run.endReason === 'bossWon') {
      expect(full.body.progress.cleared).toEqual([1]);
      for (const id of storyClearRewards(1)) expect(saved.save.found[id]).toBeDefined();
      // The Madness it was cleared at, from the server's replay.
      expect(full.body.progress.bestMadness).toEqual({ 1: clearMadness(verified.session.run, verified.matches) });
    } else {
      expect(full.body.progress.bestMadness).toEqual({});
    }
    const xpAfterAll = Object.values(saved.save.mastery.cards).reduce((sum: number, c) => sum + (c as { xp: number }).xp, 0);
    expect(xpAfterAll).toBeGreaterThanOrEqual(xpAfterOne);

    // Again: nothing more.
    const again = await sync(token, issued.id, run.record.actions);
    expect(again.body).toMatchObject({ ok: true, done: true, granted: { prestige: 0, items: [] } });
    expect((await call('/api/story/progress', { token })).body.prestige).toBe(rewards.end!.prestige);
    // Tower Walker counted the run's matches, from the server's replay.
    const progress = (await call('/api/achievements', { token })).body.progress;
    expect(JSON.stringify(progress)).toContain('ach_story_runner');
  }, 120_000);

  it('a run quit before any match does not count toward Rare Napkin unlocks; one with a match does', async () => {
    const token = await signUp('quitter');
    const quit = await startRun(token);
    const played = simulateStoryRun(quit);
    const firstMatch = played.record.actions.findIndex(a => a.t === 'match');
    const noMatch = [...played.record.actions.slice(0, firstMatch), { t: 'abandon' } as RunAction];
    const res = await sync(token, quit.id, noMatch);
    expect(res.body).toMatchObject({ ok: true, done: true });
    expect(res.body.progress.runsPlayed).toBe(0);
    expect(res.body.progress.runsFinished).toBe(1);

    const kept = await startRun(token);
    const run = simulateStoryRun(kept);
    const at = run.record.actions.findIndex(a => a.t === 'match');
    const oneMatch = [...run.record.actions.slice(0, at + 1), { t: 'abandon' } as RunAction];
    const after = await sync(token, kept.id, oneMatch);
    expect(after.body).toMatchObject({ ok: true, done: true });
    expect(after.body.progress.runsPlayed).toBe(1);
  }, 120_000);

  it('rejects a run played from another seed, with a friendly note', async () => {
    const token = await signUp('crumb');
    const issued = await startRun(token, false);
    const forged = simulateStoryRun({ ...issued, seed: (issued.seed + 1) % 0x7fffffff }, 12);
    const res = await sync(token, issued.id, forged.record.actions);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: false, note: STORY_NOTE.rejected });
    // Closed for good, even for an honest record afterwards.
    const honest = simulateStoryRun(issued, 6);
    expect((await sync(token, issued.id, honest.record.actions)).body.ok).toBe(false);
    expect((await call('/api/story/progress', { token })).body.prestige).toBe(0);
  }, 120_000);

  it('rejects a changed result and a rewritten history', async () => {
    const token = await signUp('margaret');
    const a = await startRun(token);
    const run = simulateStoryRun(a);
    const at = run.record.actions.findIndex(x => x.t === 'match');
    const flipped = run.record.actions.map((x, i) => (i === at && x.t === 'match' ? { ...x, result: x.result === 'win' ? 'loss' : 'win' } : x)) as RunAction[];
    expect((await sync(token, a.id, flipped)).body.ok).toBe(false);

    const b = await startRun(token);
    const runB = simulateStoryRun(b);
    expect((await sync(token, b.id, runB.record.actions.slice(0, 4))).body.ok).toBe(true);
    // A late sync (choices already checked) is fine and pays nothing new.
    expect((await sync(token, b.id, runB.record.actions.slice(0, 2))).body).toMatchObject({ ok: true, granted: { prestige: 0, items: [] } });
    const rewritten = [...runB.record.actions.slice(0, 3), { t: 'abandon' } as RunAction];
    expect((await sync(token, b.id, rewritten)).body).toEqual({ ok: false, note: STORY_NOTE.rejected });
  }, 120_000);

  it('a new run on the same Tower closes the old one', async () => {
    const token = await signUp('wren');
    const old = await startRun(token);
    await startRun(token);
    expect((await sync(token, old.id, [])).body).toEqual({ ok: false, note: STORY_NOTE.replaced });
    expect((await sync(token, 'srv-nope', [])).body).toEqual({ ok: false, note: STORY_NOTE.rejected });
    // Another player's run is not yours.
    const other = await signUp('gerald');
    const mine = await startRun(token);
    expect((await sync(other, mine.id, [])).body).toEqual({ ok: false, note: STORY_NOTE.rejected });
    // A bad body decides nothing: the run stays open.
    expect((await call(`/api/story/runs/${mine.id}/sync`, { token, body: { nope: 1 } })).body).toMatchObject({ ok: false, retry: true });
    expect((await sync(token, mine.id, simulateStoryRun(mine, 2).record.actions)).body.ok).toBe(true);
  });

  it('ignores Story games a browser reports itself', async () => {
    const token = await signUp('oliver');
    const facts = { gameId: 'g1', opponent: 'bot', matchMode: 'story', result: 'win', ending: 'checkmate', myMoves: 20, theirMoves: 20, drafted: ['MOD-A002'] };
    for (let i = 0; i < 6; i++) await call('/api/achievements/game', { token, body: { facts: { ...facts, gameId: `g${i}` } } });
    expect(JSON.stringify((await call('/api/achievements', { token })).body.progress.unlocked)).not.toContain('ach_story_runner');
    expect((await progression(token)).save.mastery.cards['MOD-A002']).toBeUndefined();
  });

  it('an account that cleared Tower 5 before Coo-rporate Gerald existed gets him on its next profile load', async () => {
    const token = await signUp('gerry');
    const userId = (await accounts.userIdFor({ authorization: `Bearer ${token}` }))!;
    const companion = storyClearRewards(5).find(id => id.startsWith('companion:'));
    expect(companion).toBeDefined();
    // A checked Tower 5 clear on the server, from before the companion was a clear item.
    accounts.db.prepare('INSERT INTO story_progress (userId, data, updatedAt) VALUES (?, ?, ?)').run(userId, JSON.stringify({ prestige: 9, runsFinished: 5, cleared: [1, 2, 3, 4, 5] }), Date.now());
    const store = createProgressionStore(accounts.db, createAchievementStore(accounts.db, { elo: () => 1200 }));
    expect(store.get(userId).found[companion!]).toBeUndefined();

    // Loading the profile gives every missing clear item, with no Story run synced.
    const loaded = await progression(token);
    expect(loaded.save.found[companion!]).toBeDefined();
    for (const tower of [1, 2, 3, 4, 5]) for (const id of storyClearRewards(tower)) expect(loaded.save.found[id]).toBeDefined();
    // A second load gives nothing twice: the same item, found at the same time.
    expect((await progression(token)).save.found[companion!]).toEqual(loaded.save.found[companion!]);

    // An account with no clears gets nothing.
    const fresh = await progression(await signUp('newbie'));
    expect(fresh.save.found[companion!]).toBeUndefined();
  });

  it('a Tower 5 clear known only by browser-sent items keeps them, but gets no title, Gerald skin or frame', async () => {
    const token = await signUp('olderclear');
    // The clear items from before checked runs (or a guest's), sent by the browser on sign-in. No story_progress row.
    const old = storyClearRewards(5).filter(id => !id.startsWith('title:') && !id.startsWith('companion:') && !id.startsWith('frame:'));
    expect(old.length).toBeGreaterThan(0);
    const save = { found: Object.fromEntries(old.map(id => [id, '2026-01-01T00:00:00.000Z'])) };
    const merged = (await call('/api/progression/merge', { token, body: { save } })).body;
    for (const id of old) expect(merged.save.found[id]).toBeDefined();
    // Those are server-checked only: from a checked run, or the top-up for a clear the server saw.
    for (const id of storyClearRewards(5).filter(id => !old.includes(id))) expect(merged.save.found[id]).toBeUndefined();
    const loaded = (await call('/api/progression', { token })).body;
    expect(loaded.save.found['companion:gerald_corporate']).toBeUndefined();
  });

  it("rejects a browser's claim to Bird-Approved, Coo-rporate Gerald, Goth Gerald or a Tower frame", async () => {
    const token = await signUp('claimer');
    const at = '2026-01-01T00:00:00.000Z';
    const claimed = ['title:bird_approved', 'companion:gerald_corporate', 'companion:gerald_goth', 'frame:tower1', 'title:world_champion'];
    const merged = (await call('/api/progression/merge', { token, body: { save: { found: Object.fromEntries(claimed.map(id => [id, at])) } } })).body;
    for (const id of claimed) expect(merged.save.found[id]).toBeUndefined();
  });

  it('a checked clear of a Tower known before only by browser items gives its title, frame and the rest', async () => {
    const token = await signUp('laterclear');
    const at = '2026-01-01T00:00:00.000Z';
    await call('/api/progression/merge', { token, body: { save: { found: { 'pieces:crayon': at, 'board:playroom': at } } } });
    // Runs are seeded, so play until one beats the boss.
    for (let tries = 0; tries < 10; tries++) {
      const issued = await startRun(token);
      const run = simulateStoryRun(issued);
      if (run.session.run.endReason !== 'bossWon') continue;
      const res = await sync(token, issued.id, run.record.actions);
      expect(res.body.ok).toBe(true);
      expect(res.body.granted.items).toEqual(expect.arrayContaining(['title:bird_approved', 'frame:tower1']));
      return;
    }
    throw new Error('No Tower 1 run beat the boss in 10 tries.');
  }, 300_000);

  it('an account keeps clear titles and Gerald skins it already holds, with no checked clear', async () => {
    const token = await signUp('keeper');
    const userId = (await accounts.userIdFor({ authorization: `Bearer ${token}` }))!;
    const store = createProgressionStore(accounts.db, createAchievementStore(accounts.db, { elo: () => 1200 }));
    store.save(userId, grantItems(store.get(userId), ['title:bird_approved', 'companion:gerald_corporate', 'frame:tower1']).save);
    expect((await call('/api/progression', { token })).body.save.found['title:bird_approved']).toBeDefined();
    const merged = (await call('/api/progression/merge', { token, body: { save: { found: {} } } })).body.save.found;
    for (const id of ['title:bird_approved', 'companion:gerald_corporate', 'frame:tower1']) expect(merged[id]).toBeDefined();
  });

  it('a Tower 1 clear the server saw gets Bird-Approved and its frame on the next profile load', async () => {
    const token = await signUp('checked1');
    const userId = (await accounts.userIdFor({ authorization: `Bearer ${token}` }))!;
    accounts.db.prepare('INSERT INTO story_progress (userId, data, updatedAt) VALUES (?, ?, ?)').run(userId, JSON.stringify({ prestige: 1, runsFinished: 1, cleared: [1] }), Date.now());
    const loaded = (await call('/api/progression', { token })).body;
    for (const id of storyClearRewards(1)) expect(loaded.save.found[id]).toBeDefined();
  });

  it('a checked clear never lowers a better clear Madness already stored, and a better one raises it', async () => {
    const token = await signUp('steadyhand');
    const userId = (await accounts.userIdFor({ authorization: `Bearer ${token}` }))!;
    const write = (best: number) => accounts.db.prepare('INSERT OR REPLACE INTO story_progress (userId, data, updatedAt) VALUES (?, ?, ?)').run(userId, JSON.stringify({ prestige: 0, runsFinished: 0, cleared: [], bestMadness: { 1: best } }), Date.now());
    for (let tries = 0; tries < 10; tries++) {
      const issued = await startRun(token);
      const run = simulateStoryRun(issued);
      const verified = verifyStoryRun(run.record);
      if (!verified.ok || run.session.run.endReason !== 'bossWon') continue;
      const madness = clearMadness(verified.session.run, verified.matches)!;
      // Madness tops out at 100, so a run cleared at 100 has nothing above it to test.
      if (madness >= 100) continue;
      // A stored value above this run's stays.
      write(100);
      const higher = await sync(token, issued.id, run.record.actions);
      expect(higher.body.progress.bestMadness[1]).toBe(100);
      // With none stored, the next clear sets it.
      const again = await startRun(token);
      const second = simulateStoryRun(again);
      const v2 = verifyStoryRun(second.record);
      if (!v2.ok || second.session.run.endReason !== 'bossWon') continue;
      accounts.db.prepare('UPDATE story_progress SET data = ? WHERE userId = ?').run(JSON.stringify({ prestige: 0, runsFinished: 0, cleared: [1], bestMadness: {} }), userId);
      const raised = await sync(token, again.id, second.record.actions);
      expect(raised.body.progress.bestMadness[1]).toBe(clearMadness(v2.session.run, v2.matches));
      return;
    }
    throw new Error('No Tower 1 run beat the boss in 10 tries.');
  }, 300_000);

  it('reads best clear Madness per Tower, and the all-five-Towers stat from it', async () => {
    const token = await signUp('madhatter');
    const userId = (await accounts.userIdFor({ authorization: `Bearer ${token}` }))!;
    const write = (data: unknown) => accounts.db.prepare('INSERT OR REPLACE INTO story_progress (userId, data, updatedAt) VALUES (?, ?, ?)').run(userId, JSON.stringify(data), Date.now());
    // Older rows have no bestMadness; junk values are dropped.
    write({ prestige: 1, runsFinished: 1, cleared: [1] });
    expect((await call('/api/story/progress', { token })).body.bestMadness).toEqual({});
    write({ prestige: 1, runsFinished: 5, cleared: [1, 2, 3, 4, 5], bestMadness: { 1: 80, 2: 100, 3: 'x', 4: 150, 5: 90 } });
    const progress = (await call('/api/story/progress', { token })).body;
    expect(progress.bestMadness).toEqual({ 1: 80, 2: 100, 5: 90 });
    expect(towersMadnessFloor(progress)).toBe(0);
    expect(towersMadnessFloor({ bestMadness: { 1: 80, 2: 100, 3: 70, 4: 100, 5: 90 } })).toBe(70);
    // The achievements stats feed carries it, server-only.
    write({ prestige: 1, runsFinished: 5, cleared: [1, 2, 3, 4, 5], bestMadness: { 1: 80, 2: 100, 3: 70, 4: 100, 5: 90 } });
    const counters = (await call('/api/achievements', { token })).body.progress.counters;
    expect(counters.towersMadnessFloor).toBe(70);
  });

  it('a duplicate Trinket drop turns into Mastery XP for an account', async () => {
    const token = await signUp('daisy');
    const userId = (await accounts.userIdFor({ authorization: `Bearer ${token}` }))!;
    // A second handle on the same tables: give the player every drop Trinket first.
    const store = createProgressionStore(accounts.db, createAchievementStore(accounts.db, { elo: () => 1200 }));
    store.save(userId, grantItems(store.get(userId), DROP_POOL).save);
    // Drops roll on a seed only the server knows (set ones here: 1, 2, 3...), so play runs until one pays a duplicate.
    for (let tries = 0; tries < 15; tries++) {
      const issued = await startRun(token, false);
      const run = simulateStoryRun(issued);
      const res = await sync(token, issued.id, run.record.actions);
      expect(res.body.ok).toBe(true);
      expect(res.body.granted.items.filter((id: string) => id.startsWith('trinket:'))).toEqual([]);
      if (Object.values(res.body.granted.duplicateXp as Record<string, number>).some(xp => xp > 0)) return;
    }
    throw new Error('No run dropped a Trinket in 15 tries.');
  }, 300_000);
});
