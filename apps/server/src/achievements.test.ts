import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Square } from '@pigeon-chess/game-core';
import { createAccounts, placeholderEmail } from './accounts';
import { createAchievementStore, parseClientFacts } from './achievements';
import { createRatings } from './ratings';
import { RoomManager, type Player } from './rooms';
import { createGameServer, type GameServer } from './server';

function db() {
  const db = new DatabaseSync(':memory:');
  db.exec("CREATE TABLE user (id TEXT PRIMARY KEY); INSERT INTO user VALUES ('a'), ('b')");
  return db;
}

const alice: Player = { id: 'a', username: 'alice' };
const bob: Player = { id: 'b', username: 'bob' };
const FOOLS_MATE = ['f2f3', 'e7e5', 'g2g4', 'd8h4'];

function setup() {
  const database = db();
  const ratings = createRatings(database);
  const store = createAchievementStore(database, { elo: id => ratings.get(id) });
  const rooms = new RoomManager();
  rooms.ratings = ratings;
  rooms.achievements = store;
  return { rooms, store, database };
}

function playFoolsMate(rooms: RoomManager, white: Player, black: Player, opts: { casual?: boolean; challenge?: boolean } = {}) {
  const created = rooms.create(white, opts);
  if (!created.ok) throw new Error(created.reason);
  expect(rooms.join(created.roomId, undefined, black).ok).toBe(true);
  FOOLS_MATE.forEach((move, i) => {
    rooms.move(created.roomId, i % 2 === 0 ? 'white' : 'black', { from: move.slice(0, 2) as Square, to: move.slice(2, 4) as Square });
  });
  return created.roomId;
}

describe('online achievements', () => {
  it('judges a finished online game for both accounts, once', () => {
    const { rooms, store } = setup();
    const roomId = playFoolsMate(rooms, alice, bob);
    const winner = store.get('b');
    expect(winner.unlocked).toHaveProperty('ach_first_contact');
    expect(winner.unlocked).toHaveProperty('ach_first_win');
    expect(winner.unlocked).toHaveProperty('ach_quick_peck');
    expect(winner.counters).toMatchObject({ ach_first_contact: 1, ach_ranked_debut: 1, ach_hot_streak: 1 });
    expect(store.get('a').counters.ach_first_contact).toBe(1);
    expect(store.get('a').counters.ach_hot_streak ?? 0).toBe(0);
    // A move after the end changes nothing; the room is counted once.
    rooms.resign(roomId, 'white');
    expect(store.get('b').counters.ach_first_contact).toBe(1);
    // A new room under the same code is a new game.
    expect(store.get('b').recentGames[0]).toMatch(/^room:[A-Z0-9]+:/);
    expect(store.unlockCounts()).toMatchObject({ ach_first_contact: 2, ach_first_win: 1, ach_city_master: 0 });
  });

  it('counts a friend challenge', () => {
    const { rooms, store } = setup();
    playFoolsMate(rooms, alice, bob, { casual: true, challenge: true });
    expect(store.get('a').unlocked).toHaveProperty('ach_challenge_accepted');
    expect(store.get('a').counters.ach_ranked_debut).toBeUndefined();
  });

  it('reads ELO and friends from the server, not the browser', () => {
    const { store, database } = setup();
    database.exec(`CREATE TABLE friendship (userA TEXT, userB TEXT, requestedBy TEXT, accepted INTEGER, createdAt INTEGER);
      INSERT INTO friendship VALUES ('a','x','a',1,0), ('a','y','a',1,0), ('z','a','z',1,0), ('a','w','a',0,0)`);
    expect(store.refresh('a').unlocked).toEqual(['ach_flock_together']);
    const merged = store.merge('a', { unlocked: { ach_city_master: '2026-01-01' }, counters: { elo: 2000, ach_three_wins: 3, ach_hot_streak: 9 }, sets: {}, recentGames: [] });
    expect(merged.progress.unlocked.ach_city_master).toBeUndefined();
    expect(merged.unlocked).toEqual(['ach_three_wins']);
    expect(merged.progress.counters.elo).toBe(1200);
    expect(merged.progress.counters.ach_hot_streak).toBeUndefined();
  });
});

describe('parseClientFacts', () => {
  it('keeps the Trinket flag, so such games never count as Pigeon+', () => {
    expect(parseClientFacts({ gameId: 'g1', opponent: 'bot', upgraded: true })?.upgraded).toBe(true);
    expect(parseClientFacts({ gameId: 'g1', opponent: 'bot' })?.upgraded).toBe(false);
  });

  it('refuses online games and cleans the rest', () => {
    expect(parseClientFacts({ gameId: 'g1', opponent: 'online' })).toBeNull();
    expect(parseClientFacts({ opponent: 'bot' })).toBeNull();
    const facts = parseClientFacts({ gameId: 'g1', opponent: 'bot', result: 'win', ranked: true, friendChallenge: true, promotions: ['knight', 'king'], piecesLost: -3 })!;
    expect(facts).toMatchObject({ ranked: false, friendChallenge: false, promotions: ['knight'], piecesLost: 0, result: 'win' });
  });

  it('keeps only known piece sets, once each', () => {
    const facts = parseClientFacts({ gameId: 'g1', opponent: 'bot', pieceSets: ['pigeon', 'pigeon', 'gold_plated', 7] })!;
    expect(facts.pieceSets).toEqual(['pigeon']);
  });
});

describe('achievement routes', () => {
  const ORIGIN = 'http://localhost:5173';
  let server: GameServer;
  let url: string;

  beforeEach(async () => {
    const accounts = await createAccounts({
      dbPath: ':memory:',
      secret: 'test-secret-that-is-at-least-32-characters-long',
      baseURL: 'http://127.0.0.1',
      trustedOrigins: [ORIGIN],
    });
    server = createGameServer({ corsOrigin: [ORIGIN], accounts });
    server.app.addHook('onClose', async () => accounts.close());
    await server.app.listen({ port: 0, host: '127.0.0.1' });
    const address = server.app.server.address();
    if (!address || typeof address === 'string') throw new Error('no port');
    url = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    server.io.close();
    await server.app.close();
  });

  const call = (path: string, init: { body?: unknown; token?: string } = {}) =>
    fetch(url + path, {
      method: init.body ? 'POST' : 'GET',
      headers: {
        Origin: ORIGIN,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });

  it('keeps progress per account and merges a guest in', async () => {
    expect((await call('/api/achievements')).status).toBe(401);
    const signUp = await call('/api/auth/sign-up/email', {
      body: { email: placeholderEmail('gerald'), password: 'hunter2hunter2', name: 'gerald', username: 'gerald' },
    });
    const { token } = (await signUp.json()) as { token: string };

    const merged = await call('/api/achievements/merge', {
      token,
      body: { progress: { unlocked: { ach_knightmare: '2026-01-01', ach_city_master: '2026-01-01' }, counters: { ach_ten_games: 1, ach_first_flight: 1, ach_hot_streak: 7 }, sets: {}, recentGames: ['g0'] } },
    });
    expect(((await merged.json()) as { unlocked: string[] }).unlocked).toEqual(['ach_first_flight', 'ach_knightmare', 'ach_first_find']);

    const game = await call('/api/achievements/game', { token, body: { facts: { gameId: 'g1', opponent: 'bot', bot: 'pigeon', result: 'win', piecesLost: 5, piecesLeft: 9, myMoves: 40 } } });
    const body = (await game.json()) as { unlocked: string[] };
    expect(body.unlocked).toEqual(['ach_first_win', 'ach_pigeon_plucker']);
    expect((await call('/api/achievements/game', { token, body: { facts: { gameId: 'g2', opponent: 'online' } } })).status).toBe(400);

    const saved = (await (await call('/api/achievements', { token })).json()) as { progress: { counters: Record<string, number> } };
    expect(saved.progress.counters).toMatchObject({ ach_ten_games: 2, ach_first_win: 1 });
    expect(saved.progress.counters.ach_hot_streak).toBeUndefined();
    expect((saved.progress as unknown as { unlocked: Record<string, string> }).unlocked.ach_city_master).toBeUndefined();
  });
});
