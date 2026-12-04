import { afterEach, describe, expect, it } from 'vitest';
import { createGameServer, type GameServer } from './server';
import { MIN_CLIENT_PROTOCOL, PROTOCOL_VERSION } from './version';

let server: GameServer | null = null;

afterEach(async () => {
  server?.io.close();
  await server?.app.close();
  server = null;
});

describe('GET /api/version', () => {
  it('gives the server version, protocol and oldest client protocol', async () => {
    server = createGameServer({ build: { version: '1.2.3', commit: 'abc', builtAt: '2026-12-01T00:00:00.000Z' } });
    const res = await server.app.inject({ url: '/api/version' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ server: '1.2.3', protocol: PROTOCOL_VERSION, minClient: MIN_CLIENT_PROTOCOL });
  });

  it('works with no build info given, and never asks a client for a newer protocol than the server speaks', async () => {
    server = createGameServer();
    const body = (await server.app.inject({ url: '/api/version' })).json() as { server: string; protocol: number; minClient: number };
    expect(typeof body.server).toBe('string');
    expect(body.protocol).toBe(1);
    expect(body.minClient).toBeLessThanOrEqual(body.protocol);
  });
});
