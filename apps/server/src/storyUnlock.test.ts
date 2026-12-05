import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { simulateStoryRun, type RunAction, type RunRecord } from '@pigeon-chess/game-core';
import { createAccounts, placeholderEmail, type Accounts } from './accounts';
import { createGameServer, type GameServer } from './server';

// Run seeds come from randomInt(0, 0x7fffffff). Seed 1 is a Tower 1 teaching-map run the simulator clears,
// so this test can play a real Tower 1 clear. Every other randomInt call is left alone.
vi.mock('node:crypto', async importOriginal => {
  const real = await importOriginal<typeof import('node:crypto')>();
  return { ...real, randomInt: ((min: number, max?: number) => (max === 0x7fffffff ? 1 : (real.randomInt as (a: number, b?: number) => number)(min, max))) as typeof real.randomInt };
});

// Each case replays a whole Story run: seconds on a slow CI machine.
describe('Story Tower unlocks on the server', { timeout: 120_000 }, () => {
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

  it('Tower 2 opens only after a real Tower 1 clear, checked by replaying the run', async () => {
    const token = await signUp('wren');
    expect((await call('/api/story/runs', { token, body: { tower: 2 } })).status).toBe(403);
    const issued: RunRecord = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: true } })).body.record;
    expect(issued.seed).toBe(1);
    const run = simulateStoryRun(issued);
    expect(run.session.run.endReason).toBe('bossWon');
    const synced = await call(`/api/story/runs/${issued.id}/sync`, { token, body: { actions: run.record.actions as RunAction[] } });
    expect(synced.body.ok).toBe(true);
    expect(synced.body.progress.cleared).toEqual([1]);
    const tower2 = await call('/api/story/runs', { token, body: { tower: 2, teachingMap: true } });
    expect(tower2.status).toBe(200);
    expect(tower2.body.record).toMatchObject({ tower: 2, teachingMap: true });
    // Tower 3 still waits for a Tower 2 clear.
    expect((await call('/api/story/runs', { token, body: { tower: 3 } })).status).not.toBe(200);
  }, 120_000);

  it('an old Tower 1 clear (its pieces and board, from before Bird-Approved) still opens Tower 2', async () => {
    const token = await signUp('margaret');
    const at = '2026-11-01T00:00:00.000Z';
    const merged = await call('/api/progression/merge', { token, body: { save: { version: 1, found: { 'pieces:crayon': at, 'board:playroom': at } } } });
    expect(merged.status).toBe(200);
    expect((await call('/api/story/runs', { token, body: { tower: 2 } })).status).toBe(200);
  });

  it('an older Tower 5 clear known only by browser-sent items gets no Coo-rporate Gerald, on sign-in or a run sync', async () => {
    const token = await signUp('sid');
    const at = '2026-12-01T00:00:00.000Z';
    // Tower 5 cleared before the companion existed: its pieces and board only.
    const merged = await call('/api/progression/merge', { token, body: { save: { version: 1, found: { 'pieces:ink_murmuration': at, 'board:sanctum': at } } } });
    expect(merged.status).toBe(200);
    // The Gerald skin is server-checked only (a checked Tower 5 run, or the top-up for a clear the server saw).
    expect(merged.body.save.found['companion:gerald_corporate']).toBeUndefined();
    expect(merged.body.save.found['pieces:ink_murmuration']).toBeDefined();
    const issued: RunRecord = (await call('/api/story/runs', { token, body: { tower: 1, teachingMap: true } })).body.record;
    const run = simulateStoryRun(issued);
    const firstMatch = run.record.actions.findIndex(a => a.t === 'match');
    const sync = (n: number) => call(`/api/story/runs/${issued.id}/sync`, { token, body: { actions: run.record.actions.slice(0, n) as RunAction[] } });
    const first = await sync(firstMatch + 1);
    expect(first.body.ok).toBe(true);
    expect(first.body.granted.items).not.toContain('companion:gerald_corporate');
    const again = await sync(run.record.actions.length);
    expect(again.body.granted.items).not.toContain('companion:gerald_corporate');
  }, 120_000);
});

