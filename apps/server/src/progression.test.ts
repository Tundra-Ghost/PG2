import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { modifierOfTheWeek, WEEKLY_MASTERY_BONUS } from '@pigeon-chess/game-core';
import { createAccounts, placeholderEmail } from './accounts';
import { createGameServer, type GameServer } from './server';

describe('progression routes', () => {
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

  const call = async (path: string, init: { method?: string; body?: unknown; token?: string } = {}) => {
    const res = await fetch(url + path, {
      method: init.method ?? (init.body ? 'POST' : 'GET'),
      headers: {
        Origin: ORIGIN,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
    return { status: res.status, body: res.ok ? ((await res.json()) as { save: { found: Record<string, string>; mastery: { cards: Record<string, { xp: number }> } }; owned: Record<string, string> }) : null };
  };

  async function signUp(username: string): Promise<string> {
    const res = await fetch(url + '/api/auth/sign-up/email', {
      method: 'POST',
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: placeholderEmail(username), password: 'hunter2hunter2', name: username, username }),
    });
    return ((await res.json()) as { token: string }).token;
  }

  it('starts with the starter items, keeps found items and drops unknown ones', async () => {
    expect((await call('/api/progression')).status).toBe(401);
    const token = await signUp('gerald');
    const first = await call('/api/progression', { token });
    expect(first.body!.save.found).toEqual({});
    expect(first.body!.owned['pieces:classic']).toBeDefined();
    expect(first.body!.owned['title:knightmare']).toBeUndefined();

    const merged = await call('/api/progression/merge', {
      token,
      body: { save: { found: { 'board:playroom': '2026-12-01T00:00:00Z', 'board:gold': 'x', 'title:knightmare': 'x' } } },
    });
    expect(merged.body!.save.found).toEqual({ 'board:playroom': '2026-12-01T00:00:00.000Z' });
    expect(merged.body!.owned['title:knightmare']).toBeUndefined();
    expect((await call('/api/progression', { token })).body!.owned['board:playroom']).toBe('2026-12-01T00:00:00.000Z');
  });

  it('counts a sent bot game for Mastery', async () => {
    const token = await signUp('wren');
    const facts = {
      gameId: 'bot-1', opponent: 'bot', matchMode: 'quick', bot: 'pigeon', result: 'win', ending: 'checkmate',
      myMoves: 20, theirMoves: 20, piecesLeft: 10, modifiers: ['MOD-A002'], drafted: ['MOD-A002'], draftCost: 2,
      cardUse: { 'MOD-A002': { events: 2, abilityUses: 0, abilityCaptures: 0 } }, timeControl: 'untimed',
    };
    // 5 XP, or 25% more in a week Lava is the Modifier of the Week (the server's real clock decides).
    const xp = modifierOfTheWeek(Date.now()) === 'MOD-A002' ? Math.round(5 * WEEKLY_MASTERY_BONUS) : 5;
    expect((await call('/api/achievements/game', { token, body: { facts } })).status).toBe(200);
    expect((await call('/api/progression', { token })).body!.save.mastery.cards['MOD-A002'].xp).toBe(xp);
    const cheat = { mastery: { cards: { 'MOD-A002': { xp: 999999, day: '2026-12-01', dayXp: 0 } } } };
    expect((await call('/api/progression/merge', { token, body: { save: cheat } })).body!.save.mastery.cards['MOD-A002'].xp).toBe(xp);
    const forged = { ...facts, gameId: 'bot-2', drafted: ['MOD-A002', 'MOD-NOPE', 'MOD-A002'], cardUse: { 'MOD-NOPE': { events: 9 } } };
    await call('/api/achievements/game', { token, body: { facts: forged } });
    const cards = (await call('/api/progression', { token })).body!.save.mastery.cards;
    expect(Object.keys(cards)).toEqual(['MOD-A002']);
  });
  it('grants the Coach track rewards for a graduation match, never from a browser save', async () => {
    const token = await signUp('plover');
    // A browser cannot just say it has them.
    const sent = await call('/api/progression/merge', { token, body: { save: { found: { 'title:graduate': '2026-12-01T00:00:00Z' }, coach: { placement: 'yes', lessons: { M9: { state: 'done', at: '2026-12-01' } } } } } });
    expect(sent.body!.save.found['title:graduate']).toBeUndefined();
    expect((sent.body!.save as unknown as { coach: { lessons: Record<string, unknown> } }).coach.lessons.M9).toBeDefined();

    const facts = {
      gameId: 'coach-1', opponent: 'bot', matchMode: 'quick', bot: 'chick', result: 'loss', ending: 'checkmate',
      myMoves: 12, theirMoves: 12, piecesLeft: 4, modifiers: ['MOD-C013'], drafted: ['MOD-C013'], draftCost: 2, timeControl: 'untimed',
    };
    // Not marked as a graduation match: nothing.
    await call('/api/achievements/game', { token, body: { facts } });
    expect((await call('/api/progression', { token })).body!.save.found['title:graduate']).toBeUndefined();
    // A quick resign does not count.
    await call('/api/achievements/game', { token, body: { facts: { ...facts, gameId: 'coach-2', coachTrack: 'modifiers', myMoves: 2 } } });
    expect((await call('/api/progression', { token })).body!.save.found['title:graduate']).toBeUndefined();

    await call('/api/achievements/game', { token, body: { facts: { ...facts, gameId: 'coach-3', coachTrack: 'modifiers' } } });
    const found = (await call('/api/progression', { token })).body!.save.found;
    expect(found['title:graduate']).toBeDefined();
    expect(found['avatar:park_whistle']).toBeDefined();
    expect(found['avatar:tin_whistle']).toBeUndefined();
  });

  it('a guest who graduated keeps the track rewards on sign-in', async () => {
    const token = await signUp('margaret');
    const merged = await call('/api/progression/merge', { token, body: { save: { coach: { placement: 'no', lessons: { M10: { state: 'done', at: '2026-12-01' } } } } } });
    expect(merged.body!.save.found['title:graduate']).toBeDefined();
    expect(merged.body!.save.found['avatar:park_whistle']).toBeDefined();
    expect(merged.body!.save.found['avatar:tin_whistle']).toBeUndefined();
  });
  it('reports how many players hold each rare item', async () => {
    const token = await signUp('pip');
    await call('/api/progression/merge', { token, body: { save: { found: { 'board:playroom': '2026-12-01T00:00:00Z' } } } });
    const res = await fetch(url + '/api/collection/held', { headers: { Origin: ORIGIN } });
    const body = (await res.json()) as { players: number; held: Record<string, number> };
    expect(body.held['board:playroom']).toBeGreaterThan(0);
    expect(body.held['board:harbour']).toBeUndefined();
  });
});
