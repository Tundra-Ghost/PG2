import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAccounts, placeholderEmail, type Accounts } from './accounts';
import { PROTECTED_TABLES, RESET_COOLDOWN_MS, createAccountReset } from './accountReset';
import { createGameServer, type GameServer } from './server';

const ORIGIN = 'http://localhost:5173';
let server: GameServer;
let accounts: Accounts;
let url: string;

beforeEach(async () => {
  accounts = await createAccounts({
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

function call(path: string, init: { method?: string; body?: unknown; token?: string } = {}) {
  return fetch(url + path, {
    method: init.method ?? (init.body ? 'POST' : 'GET'),
    headers: {
      Origin: ORIGIN,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
}

async function register(name: string) {
  const res = await call('/api/auth/sign-up/email', {
    body: { email: placeholderEmail(name), password: 'hunter2hunter2', name, username: name },
  });
  const body = (await res.json()) as { token: string; user: { id: string } };
  return { token: body.token, id: body.user.id, username: name };
}

const count = (table: string, userId: string) =>
  (accounts.db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE userId = ?`).get(userId) as { n: number }).n;

describe('reset my account', () => {
  it('wipes progress, keeps ELO and moderation records, and signs out other devices', async () => {
    const me = await register('resetter');
    const rival = await register('rival');
    // A ranked win moves ELO off the start.
    const room = server.rooms.create(rival);
    if (!room.ok) throw new Error('no room');
    server.rooms.join(room.roomId, undefined, me);
    server.rooms.resign(room.roomId, 'white');
    const elo = accounts.ratings.get(me.id);
    expect(elo).toBeGreaterThan(1200);

    await call('/api/profile', { method: 'PUT', token: me.token, body: { profile: { displayName: 'Me', matchHistory: [1] } } });
    await call('/api/favorites', { method: 'PUT', token: me.token, body: { ids: ['VENT_TILES'] } });
    await call('/api/achievements/game', { token: me.token, body: { facts: { gameId: 'g1', opponent: 'bot', bot: 'chick', result: 'win', piecesLost: 3, piecesLeft: 9 } } });
    accounts.db.prepare('INSERT INTO account_ban (userId, reason, bannedAt) VALUES (?, ?, ?)').run('someone-else', 'x', 1);
    expect(count('profile', me.id)).toBe(1);
    expect(count('favorite_modifiers', me.id)).toBe(1);
    expect(count('achievement_unlock', me.id)).toBeGreaterThan(0);

    const second = await call('/api/auth/sign-in/username', { body: { username: 'resetter', password: 'hunter2hunter2' } });
    const otherDevice = ((await second.json()) as { token: string }).token;

    expect((await call('/api/account/reset', { body: { confirm: 'RESET' } })).status).toBe(401);
    expect((await call('/api/account/reset', { token: me.token, body: { confirm: 'reset please' } })).status).toBe(400);
    expect(((await (await call('/api/account/reset', { token: me.token })).json()) as { lastResetAt: unknown }).lastResetAt).toBeNull();
    // A stray space after the token must not sign this device out too.
    const res = await call('/api/account/reset', { token: `${me.token} `, body: { confirm: 'reset' } });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { lastResetAt: number }).lastResetAt).toEqual(expect.any(Number));

    expect(count('profile', me.id)).toBe(0);
    expect(count('favorite_modifiers', me.id)).toBe(0);
    expect(count('achievement_unlock', me.id)).toBe(0);
    expect(count('achievement_progress', me.id)).toBe(0);
    // ELO and its row stay; the other player's data is untouched.
    expect(accounts.ratings.get(me.id)).toBe(elo);
    const profile = (await (await call('/api/profile', { token: me.token })).json()) as { elo: number };
    expect(profile.elo).toBe(elo);
    expect(accounts.ratings.get(rival.id)).toBeLessThan(1200);
    expect(count('account_ban', 'someone-else')).toBe(1);
    // This device stays signed in; the other one is signed out.
    expect((await call('/api/profile', { token: otherDevice })).status).toBe(401);

    // Once per 30 days.
    const again = await call('/api/account/reset', { token: me.token, body: { confirm: 'RESET' } });
    expect(again.status).toBe(429);
    const status = (await (await call('/api/account/reset', { token: me.token })).json()) as { nextAllowedAt: number };
    expect(status.nextAllowedAt).toBeGreaterThan(Date.now() + RESET_COOLDOWN_MS - 60_000);
  });

  it('lets new stores register and refuses protected tables', () => {
    const resets = server.accountResets!;
    expect(resets.names()).toEqual(expect.arrayContaining(['table:profile', 'table:progression_save', 'table:player_stat_counter']));
    for (const table of PROTECTED_TABLES) expect(() => resets.registerTable(table)).toThrow();
    // No registered table may be one that holds ELO or moderation records.
    for (const name of resets.names()) expect(PROTECTED_TABLES).not.toContain(name.replace('table:', ''));
  });

  it('runs custom hooks, allows a reset again after 30 days, and rolls back when a hook fails', () => {
    const resets = createAccountReset(accounts.db);
    const seen: string[] = [];
    resets.register('mastery', id => seen.push(id));
    expect(resets.reset('u1', 'RESET', 1_000)).toMatchObject({ ok: true });
    expect(seen).toEqual(['u1']);
    expect(resets.reset('u1', 'RESET', 1_000 + RESET_COOLDOWN_MS - 1)).toMatchObject({ ok: false, status: 429 });
    expect(resets.reset('u1', 'RESET', 1_000 + RESET_COOLDOWN_MS)).toMatchObject({ ok: true });

    resets.register('broken', () => {
      throw new Error('boom');
    });
    expect(() => resets.reset('u2', 'RESET', 5_000)).toThrow('boom');
    // A failed reset is not counted against the limit.
    expect(resets.nextAllowedAt('u2', 5_000)).toBe(0);
  });
});
