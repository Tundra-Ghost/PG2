import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAccounts, placeholderEmail } from './accounts';
import { createGameServer, type GameServer } from './server';

describe('favorite modifier routes', () => {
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
    return { status: res.status, ids: res.ok ? ((await res.json()) as { ids: string[] }).ids : null };
  };

  async function signUp(username: string): Promise<string> {
    const res = await fetch(url + '/api/auth/sign-up/email', {
      method: 'POST',
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: placeholderEmail(username), password: 'hunter2hunter2', name: username, username }),
    });
    return ((await res.json()) as { token: string }).token;
  }

  it('saves per account, merges a guest list, and drops unknown ids', async () => {
    expect((await call('/api/favorites')).status).toBe(401);
    const token = await signUp('gerald');
    expect((await call('/api/favorites', { token })).ids).toEqual([]);

    const set = await call('/api/favorites', { token, method: 'PUT', body: { ids: ['MOD-A001', 'bogus', 'MOD-A001'] } });
    expect(set.ids).toEqual(['MOD-A001']);

    const merged = await call('/api/favorites/merge', { token, body: { ids: ['MOD-A002', 'MOD-A001'] } });
    expect(merged.ids).toEqual(['MOD-A001', 'MOD-A002']);

    const other = await signUp('maude');
    expect((await call('/api/favorites', { token: other })).ids).toEqual([]);
    expect((await call('/api/favorites', { token })).ids).toEqual(['MOD-A001', 'MOD-A002']);

    expect((await call('/api/favorites', { token, method: 'PUT', body: { ids: [] } })).ids).toEqual([]);
  });
});
