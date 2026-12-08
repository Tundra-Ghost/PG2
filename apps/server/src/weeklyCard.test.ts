import { afterEach, describe, expect, it, vi } from 'vitest';
import { modifierOfTheWeek, weekNumber } from '@pigeon-chess/game-core';
import { createGameServer, type GameServer } from './server';

let server: GameServer | null = null;
afterEach(async () => {
  vi.useRealTimers();
  if (!server) return;
  server.io.close();
  await server.app.close();
  server = null;
});

describe('Modifier of the Week route', () => {
  it("answers with the server clock's week and card, the same for every player", async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-09T15:00:00.000Z'));
    server = createGameServer();
    const res = await server.app.inject({ url: '/api/modifier-of-the-week' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      week: weekNumber('2026-12-09T15:00:00.000Z'),
      card: modifierOfTheWeek('2026-12-09T15:00:00.000Z'),
      ends: '2026-12-14T00:00:00.000Z',
      now: '2026-12-09T15:00:00.000Z',
    });
  });
});
