import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAccounts, placeholderEmail } from './accounts';
import {
  FAST_MIN_MOVES,
  REPORTS_PER_DAY,
  flagsFor,
  rollbackPlan,
  spread,
  type PlayerGame,
} from './conduct';
import { createGameServer, type GameServer } from './server';

const ORIGIN = 'http://localhost:5173';
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 1);

function game(over: Partial<PlayerGame> = {}): PlayerGame {
  return {
    gameId: 1, roomId: 'ROOM01', finishedAt: NOW - DAY, kind: 'ranked', status: 'checkmate', result: 'win', color: 'white',
    plies: 40, timeControl: 'untimed', replayId: null, opponentId: 'opp', opponent: 'opp',
    before: 1200, delta: 16, opponentBefore: 1200, opponentDelta: -16, thinkMs: [], rolledBack: false,
    ...over,
  };
}
const baseInput = { reports: [], accountCreatedAt: NOW - 365 * DAY, now: NOW, accountAge: () => 365 * DAY, nameOf: (id: string) => id };

describe('flag rules', () => {
  it('flags many wins against much higher-rated players, not a few', () => {
    const upset = (result: 'win' | 'loss') => game({ result, before: 1000, opponentBefore: 1300 });
    expect(flagsFor({ ...baseInput, games: Array.from({ length: 4 }, () => upset('win')) })).toEqual([]);
    const flags = flagsFor({ ...baseInput, games: [...Array.from({ length: 5 }, () => upset('win')), upset('loss')] });
    expect(flags.map(f => f.code)).toEqual(['upsets']);
    expect(flags[0].why).toBe('Won 5 of 6 ranked games against players rated 200+ higher.');
    // Five upsets out of ten is luck, not a pattern.
    expect(flagsFor({ ...baseInput, games: [...Array.from({ length: 5 }, () => upset('win')), ...Array.from({ length: 5 }, () => upset('loss'))] })).toEqual([]);
  });

  it('flags fast, even move times in long games only', () => {
    const even = Array.from({ length: FAST_MIN_MOVES }, (_, i) => 1000 + (i % 2) * 100);
    const human = Array.from({ length: FAST_MIN_MOVES }, (_, i) => [300, 4000, 900, 12000, 1500][i % 5]);
    expect(spread(even)).toBeLessThan(0.3);
    expect(spread(human)).toBeGreaterThan(0.3);
    expect(flagsFor({ ...baseInput, games: [game({ thinkMs: even }), game({ thinkMs: even })] })).toEqual([]);
    expect(flagsFor({ ...baseInput, games: [1, 2, 3].map(() => game({ thinkMs: human })) })).toEqual([]);
    expect(flagsFor({ ...baseInput, games: [1, 2, 3].map(() => game({ thinkMs: even.slice(0, 10) })) })).toEqual([]);
    const flags = flagsFor({ ...baseInput, games: [1, 2, 3].map(() => game({ thinkMs: even })) });
    expect(flags.map(f => f.code)).toEqual(['fast_moves']);
  });

  it('flags a big rating jump in a week, ignoring rolled-back games', () => {
    const wins = Array.from({ length: 10 }, () => game({ delta: 20 }));
    expect(flagsFor({ ...baseInput, games: wins }).map(f => f.why)).toEqual(['Gained 200 rating points in the last 7 days over 10 ranked games.']);
    expect(flagsFor({ ...baseInput, games: wins.map(g => ({ ...g, rolledBack: true })) })).toEqual([]);
    expect(flagsFor({ ...baseInput, games: wins.map(g => ({ ...g, finishedAt: NOW - 8 * DAY })) })).toEqual([]);
  });

  it('flags abandons and reports from several players', () => {
    const left = Array.from({ length: 3 }, () => game({ status: 'abandoned', result: 'loss', kind: 'casual' }));
    expect(flagsFor({ ...baseInput, games: left }).map(f => f.code)).toEqual(['abandons']);
    expect(flagsFor({ ...baseInput, games: [], reports: [{ reporterId: 'a' }, { reporterId: 'a' }, { reporterId: 'b' }] })).toEqual([]);
    expect(flagsFor({ ...baseInput, games: [], reports: [{ reporterId: 'a' }, { reporterId: 'b' }, { reporterId: 'c' }] }).map(f => f.code)).toEqual(['reports']);
  });

  it('flags a new account farming wins from one opponent, and that opponent', () => {
    const fed = Array.from({ length: 4 }, () => game({ opponentId: 'feeder' }));
    expect(flagsFor({ ...baseInput, games: fed })).toEqual([]); // An old account: no farming flag.
    const young = flagsFor({ ...baseInput, games: fed, accountCreatedAt: NOW - 3 * DAY });
    expect(young.map(f => f.why)).toEqual(['New account: 4 of its 4 ranked wins came from feeder.']);
    const feeder = flagsFor({ ...baseInput, games: fed.map(g => ({ ...g, result: 'loss' as const, opponentId: 'farm' })), accountAge: () => 2 * DAY });
    expect(feeder.map(f => f.code)).toEqual(['fed_wins']);
  });
});

describe('rollback math', () => {
  it('takes back only gains, once, and gives the opponents their losses back', () => {
    const plan = rollbackPlan([
      game({ gameId: 1, roomId: 'A', delta: 20, opponentDelta: -20 }),
      game({ gameId: 2, roomId: 'B', delta: -15, result: 'loss' }),
      game({ gameId: 3, roomId: 'C', delta: 12, opponentDelta: -11, rolledBack: true }),
      game({ gameId: 4, roomId: 'D', delta: 9, kind: 'casual' }),
      game({ gameId: 5, roomId: 'E', delta: 5, opponentId: null, opponentDelta: null }),
    ]);
    expect(plan).toEqual([
      { gameId: 1, roomId: 'A', player: -20, opponentId: 'opp', opponent: 20 },
      { gameId: 5, roomId: 'E', player: -5, opponentId: null, opponent: 0 },
    ]);
  });
});

let server: GameServer;
let url: string;
const adminIds = new Set<string>();

beforeEach(async () => {
  adminIds.clear();
  const accounts = await createAccounts({
    dbPath: ':memory:',
    secret: 'test-secret-that-is-at-least-32-characters-long',
    baseURL: 'http://127.0.0.1',
    trustedOrigins: [ORIGIN],
  });
  server = createGameServer({ corsOrigin: [ORIGIN], accounts, adminIds });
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

/** Plays a ranked game that `loser` resigns. Returns the room id. */
function playRanked(winner: { id: string; username: string }, loser: { id: string; username: string }): string {
  const room = server.rooms.create(loser);
  if (!room.ok) throw new Error('no room');
  if (!server.rooms.join(room.roomId, undefined, winner).ok) throw new Error('no join');
  expect(server.rooms.resign(room.roomId, 'white').ok).toBe(true);
  return room.roomId;
}

const MOD_ENDPOINTS: { method: 'GET' | 'POST'; path: string; body?: unknown }[] = [
  { method: 'GET', path: '/api/mod/queue' },
  { method: 'GET', path: '/api/mod/accounts?q=a' },
  { method: 'GET', path: '/api/mod/players/someid' },
  { method: 'GET', path: '/api/mod/audit' },
  { method: 'GET', path: '/api/mod/nothing-here' },
  ...['dismiss', 'warn', 'mute', 'unmute', 'ranked-ban', 'ranked-unban', 'ban', 'unban', 'rollback'].map(action => ({
    method: 'POST' as const,
    path: `/api/mod/players/someid/${action}`,
    body: { reason: 'x', gameIds: [1] },
  })),
];

describe('moderators', () => {
  it('turns away guests and players with a bare 403 on every moderator endpoint', async () => {
    const player = await register('plainplayer');
    for (const endpoint of MOD_ENDPOINTS) {
      for (const token of [undefined, player.token, 'not-a-real-token']) {
        const res = await call(endpoint.path, { method: endpoint.method, body: endpoint.body, token });
        expect(res.status, `${endpoint.method} ${endpoint.path}`).toBe(403);
        expect(await res.json()).toEqual({ error: 'Forbidden' });
      }
    }
  });

  it('lets an admin grant moderator; a moderator sees moderation but not the admin area', async () => {
    const owner = await register('theowner');
    const mod = await register('helper');
    adminIds.add(owner.id);
    // A moderator can't grant the role, and nobody else can either.
    expect((await call(`/api/admin/moderators/${mod.id}/grant`, { token: mod.token, method: 'POST' })).status).toBe(403);
    expect((await call(`/api/admin/moderators/${mod.id}/grant`, { token: owner.token, method: 'POST' })).status).toBe(200);
    expect(await (await call('/api/admin/check', { token: mod.token })).json()).toEqual({ admin: false, moderator: true });
    expect((await call('/api/mod/queue', { token: mod.token })).status).toBe(200);
    expect((await call('/api/admin/overview', { token: mod.token })).status).toBe(403);
    expect((await call('/api/admin/moderators', { token: mod.token })).status).toBe(403);
    // Moderators can't act on admins, themselves or each other.
    expect((await call(`/api/mod/players/${owner.id}/warn`, { token: mod.token, body: { reason: 'x' } })).status).toBe(400);
    expect((await call(`/api/mod/players/${mod.id}/warn`, { token: mod.token, body: { reason: 'x' } })).status).toBe(400);
    const other = await register('helper2');
    await call(`/api/admin/moderators/${other.id}/grant`, { token: owner.token, method: 'POST' });
    expect((await call(`/api/mod/players/${other.id}/warn`, { token: mod.token, body: { reason: 'x' } })).status).toBe(403);

    expect((await call(`/api/admin/moderators/${mod.id}/revoke`, { token: owner.token, method: 'POST' })).status).toBe(200);
    expect((await call('/api/mod/queue', { token: mod.token })).status).toBe(403);
    const audit = (await (await call('/api/admin/audit', { token: owner.token })).json()) as { entries: { action: string; target: string }[] };
    expect(audit.entries.map(e => `${e.action} ${e.target}`)).toEqual(['revoke moderator helper', 'grant moderator helper2', 'grant moderator helper']);
  });
});

describe('reports', () => {
  it('lets a player report their opponent once per game, never themselves or strangers', async () => {
    const a = await register('alice');
    const b = await register('bobby');
    const c = await register('carol');
    const roomId = playRanked(a, b);
    const report = (token: string, body: unknown) => call('/api/conduct/report', { token, body });
    expect((await call('/api/conduct/report', { body: { roomId, reason: 'cheating' } })).status).toBe(401);
    expect((await report(c.token, { roomId, reason: 'cheating' })).status).toBe(403);
    expect((await report(b.token, { roomId, reason: 'nope' })).status).toBe(400);
    expect((await report(b.token, { roomId, reason: 'cheating', note: 'x'.repeat(301) })).status).toBe(400);
    expect((await report(b.token, { roomId, reason: 'cheating', note: 'too strong' })).status).toBe(200);
    expect((await report(b.token, { roomId, reason: 'abuse' })).status).toBe(409);

    // A game against yourself is never ranked or saved, so there's nobody to report.
    const self = server.rooms.create(a);
    if (!self.ok) throw new Error('no room');
    server.rooms.join(self.roomId, undefined, a);
    expect((await report(a.token, { roomId: self.roomId, reason: 'other' })).status).toBe(400);
  });

  it(`caps reports at ${REPORTS_PER_DAY} a day`, async () => {
    const reporter = await register('reporter');
    const target = await register('target');
    for (let i = 0; i < REPORTS_PER_DAY; i += 1) {
      const roomId = playRanked(target, reporter);
      expect((await call('/api/conduct/report', { token: reporter.token, body: { roomId, reason: 'other' } })).status).toBe(200);
    }
    const roomId = playRanked(target, reporter);
    expect((await call('/api/conduct/report', { token: reporter.token, body: { roomId, reason: 'other' } })).status).toBe(429);
  });
});

describe('moderator actions', () => {
  it('queues a reported player, warns, mutes, ranked-bans, rolls back and logs it all', async () => {
    const owner = await register('theowner');
    const cheat = await register('cheater');
    const victim = await register('victim');
    adminIds.add(owner.id);
    const mod = (path: string, body?: unknown) => call(`/api/mod${path}`, { token: owner.token, body });

    const games = [playRanked(cheat, victim), playRanked(cheat, victim)];
    const eloAfter = server.rooms.ratings!.get(cheat.id);
    expect(eloAfter).toBeGreaterThan(1200);
    await call('/api/conduct/report', { token: victim.token, body: { roomId: games[0], reason: 'cheating', note: 'engine' } });

    const queue = (await (await mod('/queue')).json()) as { players: { userId: string; reports: number }[] };
    expect(queue.players).toEqual([expect.objectContaining({ userId: cheat.id, reports: 1 })]);

    const detail = (await (await mod(`/players/${cheat.id}`)).json()) as {
      games: { gameId: number; roomId: string; delta: number; opponent: string }[];
      reports: { reporter: string; note: string; open: boolean }[];
      ratingHistory: { elo: number }[];
    };
    expect(detail.games).toHaveLength(2);
    expect(detail.games[0]).toMatchObject({ opponent: 'victim' });
    expect(detail.reports).toEqual([expect.objectContaining({ reporter: 'victim', note: 'engine', open: true })]);
    expect(detail.ratingHistory[0].elo).toBe(eloAfter);

    // Warn: the player sees it once.
    expect((await mod(`/players/${cheat.id}/warn`, {})).status).toBe(400);
    expect((await mod(`/players/${cheat.id}/warn`, { reason: 'Play fair' })).status).toBe(200);
    const status = (await (await call('/api/conduct/status', { token: cheat.token })).json()) as { warnings: { id: number; reason: string }[] };
    expect(status.warnings.map(w => w.reason)).toEqual(['Play fair']);
    expect((await call(`/api/conduct/notices/${status.warnings[0].id}/seen`, { token: victim.token, method: 'POST' })).status).toBe(404);
    expect((await call(`/api/conduct/notices/${status.warnings[0].id}/seen`, { token: cheat.token, method: 'POST' })).status).toBe(200);
    expect(((await (await call('/api/conduct/status', { token: cheat.token })).json()) as { warnings: unknown[] }).warnings).toEqual([]);

    // Mute blocks room chat.
    expect((await mod(`/players/${cheat.id}/mute`, { reason: 'rude', days: 3 })).status).toBe(200);
    expect((await mod(`/players/${cheat.id}/mute`, { reason: 'rude', days: 1000 })).status).toBe(400);
    expect((await mod(`/players/${cheat.id}/mute`, { reason: 'rude', days: 0 })).status).toBe(400);
    const muted = (await (await call('/api/conduct/status', { token: cheat.token })).json()) as { mutedUntil: number };
    expect(muted.mutedUntil).toBeGreaterThan(Date.now());

    // Ranked ban: new rooms with this player are casual and unrated.
    expect((await mod(`/players/${cheat.id}/ranked-ban`, { reason: 'engine use' })).status).toBe(200);
    const casual = server.rooms.create(cheat);
    if (!casual.ok) throw new Error('no room');
    server.rooms.join(casual.roomId, undefined, victim);
    expect(server.rooms.snapshot(casual.roomId)!.kind).toBe('casual');
    const before = server.rooms.ratings!.get(cheat.id);
    server.rooms.resign(casual.roomId, 'black');
    expect(server.rooms.ratings!.get(cheat.id)).toBe(before);
    expect((await mod(`/players/${cheat.id}/ranked-unban`, { reason: 'appeal' })).status).toBe(200);
    expect((await mod(`/players/${cheat.id}/ranked-unban`, { reason: 'appeal' })).status).toBe(409);

    // Rollback: the cheater loses exactly what they gained; the victim gets their points back.
    const victimBefore = server.rooms.ratings!.get(victim.id);
    const gained = detail.games.reduce((sum, g) => sum + g.delta, 0);
    const gameIds = detail.games.map(g => g.gameId);
    expect((await mod(`/players/${cheat.id}/rollback`, { reason: 'engine', gameIds: ['bad id'] })).status).toBe(400);
    const rolled = (await (await mod(`/players/${cheat.id}/rollback`, { reason: 'engine', gameIds })).json()) as { points: number };
    expect(rolled.points).toBe(gained);
    expect(server.rooms.ratings!.get(cheat.id)).toBe(eloAfter - gained);
    expect(server.rooms.ratings!.get(victim.id)).toBeGreaterThan(victimBefore);
    // Never twice.
    expect((await mod(`/players/${cheat.id}/rollback`, { reason: 'engine', gameIds })).status).toBe(409);

    // Dismiss empties the queue until something new happens.
    expect((await mod(`/players/${cheat.id}/dismiss`, { reason: 'handled' })).status).toBe(200);
    expect(((await (await mod('/queue')).json()) as { players: unknown[] }).players).toEqual([]);

    const audit = (await (await mod('/audit')).json()) as { entries: { action: string }[] };
    expect(audit.entries.map(e => e.action)).toEqual(['dismiss', 'rollback', 'lift ranked ban', 'ranked ban', 'mute chat', 'warn']);
  });

  it('stops a game being rated when a ranked ban lands mid-game, and hides admin actions from moderators', async () => {
    const owner = await register('theowner');
    const helper = await register('helper');
    const cheat = await register('cheater');
    const other = await register('other');
    adminIds.add(owner.id);
    await call(`/api/admin/moderators/${helper.id}/grant`, { token: owner.token, method: 'POST' });
    const room = server.rooms.create(other);
    if (!room.ok) throw new Error('no room');
    server.rooms.join(room.roomId, undefined, cheat);
    expect(server.rooms.snapshot(room.roomId)!.kind).toBe('ranked');
    await call(`/api/mod/players/${cheat.id}/ranked-ban`, { token: helper.token, body: { reason: 'engine' } });
    server.rooms.resign(room.roomId, 'white');
    expect(server.rooms.ratings!.get(cheat.id)).toBe(1200);
    expect(server.rooms.snapshot(room.roomId)!.kind).toBe('casual');
    await call(`/api/admin/accounts/${other.id}/rename`, { token: owner.token, body: { username: 'renamed' } });
    const audit = (await (await call('/api/mod/audit', { token: helper.token })).json()) as { entries: { action: string }[] };
    expect(audit.entries.map(e => e.action)).toEqual(['ranked ban']);
  });

  it('keeps every game under a reused room code, and reports the latest one', async () => {
    const a = await register('alice');
    const b = await register('bobby');
    const c = await register('carol');
    const roomId = playRanked(a, b);
    // Simulate the code being handed out again to a new pair after the first room expired.
    server.rooms.endRoom(roomId);
    const conductGame = { roomId, finishedAt: Date.now() + 1, kind: 'casual' as const, status: 'resigned', winner: 'white' as const, plies: 0, timeControl: 'untimed' as const, replayId: null };
    (server.rooms.results as { recordGame(g: unknown): void }).recordGame({
      ...conductGame,
      seats: { white: { id: c.id, before: null, delta: null, thinkMs: [] }, black: { id: b.id, before: null, delta: null, thinkMs: [] } },
    });
    const owner = await register('theowner');
    adminIds.add(owner.id);
    const games = (await (await call(`/api/mod/players/${b.id}`, { token: owner.token })).json()) as { games: { opponent: string }[] };
    expect(games.games.map(g => g.opponent)).toEqual(['carol', 'alice']);
    expect((await call('/api/conduct/report', { token: b.token, body: { roomId, reason: 'abuse' } })).status).toBe(200);
    const reports = (await (await call(`/api/mod/players/${c.id}`, { token: owner.token })).json()) as { reports: unknown[] };
    expect(reports.reports).toHaveLength(1);
  });

  it('counts think times per side for the fast-move flag', async () => {
    const a = await register('alice');
    const b = await register('bobby');
    const room = server.rooms.create(a);
    if (!room.ok) throw new Error('no room');
    server.rooms.join(room.roomId, undefined, b);
    for (const [color, from, to] of [['white', 'e2', 'e4'], ['black', 'e7', 'e5'], ['white', 'g1', 'f3'], ['black', 'b8', 'c6']] as const) {
      expect(server.rooms.move(room.roomId, color, { from, to }).ok).toBe(true);
    }
    server.rooms.resign(room.roomId, 'white');
    const owner = await register('theowner');
    adminIds.add(owner.id);
    const detail = (await (await call(`/api/mod/players/${b.id}`, { token: owner.token })).json()) as { games: { moves: number; replayId: string | null }[] };
    // Black's first move is timed from White's; White's first move has nothing before it.
    expect(detail.games[0].moves).toBe(2);
    expect(detail.games[0].replayId).toEqual(expect.any(String));
  });
});
