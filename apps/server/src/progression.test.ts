import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getItem, storyDrop } from '@pigeon-chess/game-core';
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
    expect((await call('/api/achievements/game', { token, body: { facts } })).status).toBe(200);
    expect((await call('/api/progression', { token })).body!.save.mastery.cards['MOD-A002'].xp).toBe(5);
    const cheat = { mastery: { cards: { 'MOD-A002': { xp: 999999, day: '2026-12-01', dayXp: 0 } } } };
    expect((await call('/api/progression/merge', { token, body: { save: cheat } })).body!.save.mastery.cards['MOD-A002'].xp).toBe(5);
    const forged = { ...facts, gameId: 'bot-2', drafted: ['MOD-A002', 'MOD-NOPE', 'MOD-A002'], cardUse: { 'MOD-NOPE': { events: 9 } } };
    await call('/api/achievements/game', { token, body: { facts: forged } });
    const cards = (await call('/api/progression', { token })).body!.save.mastery.cards;
    expect(Object.keys(cards)).toEqual(['MOD-A002']);
  });
  it('turns a duplicate Story drop into Mastery XP once', async () => {
    const token = await signUp('robin');
    const seed = 1234;
    const match = Array.from({ length: 40 }, (_, m) => m).find(m => storyDrop(seed, m) !== null)!;
    const trinket = storyDrop(seed, match)!;
    const card = getItem(trinket)!.card!;
    expect((await call('/api/progression/drop', { token, body: { seed, match: 'x' } })).status).toBe(400);
    // Not owned yet: nothing to convert.
    expect((await call('/api/progression/drop', { token, body: { seed, match } })).body!.save.mastery.cards[card]).toBeUndefined();
    await call('/api/progression/merge', { token, body: { save: { found: { [trinket]: '2026-12-01T00:00:00Z' } } } });
    expect((await call('/api/progression/drop', { token, body: { seed, match } })).body!.save.mastery.cards[card].xp).toBe(5);
    expect((await call('/api/progression/drop', { token, body: { seed, match } })).body!.save.mastery.cards[card].xp).toBe(5);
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
