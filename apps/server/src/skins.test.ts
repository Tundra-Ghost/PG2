import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAccounts, placeholderEmail } from './accounts';
import { createGameServer, type GameServer } from './server';

describe('skin pack routes', () => {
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
    return { status: res.status, body: res.ok ? ((await res.json()) as { skins: unknown }).skins : null };
  };

  async function signUp(username: string): Promise<string> {
    const res = await fetch(url + '/api/auth/sign-up/email', {
      method: 'POST',
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: placeholderEmail(username), password: 'hunter2hunter2', name: username, username }),
    });
    return ((await res.json()) as { token: string }).token;
  }

  it('saves per account, starts empty, and drops unknown packs', async () => {
    expect((await call('/api/skins')).status).toBe(401);
    const token = await signUp('gerald');
    expect((await call('/api/skins', { token })).body).toBeNull();

    const saved = await call('/api/skins', { token, method: 'PUT', body: { skins: { pieces: 'pigeon', board: 'gold', move: 'ripple' } } });
    expect(saved.body).toEqual({ pieces: 'pigeon', board: 'harbour', move: 'ripple' });
    expect((await call('/api/skins', { token })).body).toEqual({ pieces: 'pigeon', board: 'harbour', move: 'ripple' });

    const other = await signUp('margaret');
    expect((await call('/api/skins', { token: other })).body).toBeNull();
  });
  it('keeps a per-type mix of owned sets', async () => {
    const token = await signUp('wren');
    const saved = await call('/api/skins', { token, method: 'PUT', body: { skins: { pieces: 'classic', board: 'park', move: 'glide', mix: { knight: 'pigeon', pawn: 'crayon' } } } });
    expect(saved.body).toEqual({ pieces: 'classic', board: 'park', move: 'glide', mix: { knight: 'pigeon' } });
  });
});
