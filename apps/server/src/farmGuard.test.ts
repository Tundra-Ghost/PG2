import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { createFarmGuard, FARM_MIN_RATED_GAMES, FARM_WINS_PER_DAY, ipHash } from './farmGuard';
import { RoomManager } from './rooms';
import type { GameFacts } from '@pigeon-chess/game-core';

const DAY = 24 * 60 * 60 * 1000;

function guard(games: Record<string, number> = { bob: 20, cat: 20 }) {
  let time = Date.UTC(2026, 11, 8, 12);
  const farm = createFarmGuard(new DatabaseSync(':memory:'), id => games[id] ?? 0, () => time);
  const win = (otherId: string | null, hashes: [string | undefined, string | undefined] = ['h1', 'h2']) =>
    farm.counts({ userId: 'ann', otherId, myHash: hashes[0], otherHash: hashes[1], win: true });
  return { farm, win, nextDay: () => void (time += DAY) };
}

describe('farm guard: Unstoppable and Tag Team skip wins a second account could farm', () => {
  it('counts a win over an established player on another connection', () => {
    expect(guard().win('bob')).toBe(true);
  });

  it('skips a win over a guest, the same account, or a new account', () => {
    const { win } = guard({ bob: FARM_MIN_RATED_GAMES - 1, cat: FARM_MIN_RATED_GAMES });
    expect(win(null)).toBe(false);
    expect(win('ann')).toBe(false);
    expect(win('bob')).toBe(false);
    expect(win('cat')).toBe(true);
  });

  it('skips a win from the same connection, or when a connection is unknown', () => {
    const { win } = guard();
    expect(win('bob', ['same', 'same'])).toBe(false);
    expect(win('bob', [undefined, 'h2'])).toBe(false);
    expect(win('bob', ['h1', undefined])).toBe(false);
  });

  it('counts at most 2 wins against the same opponent a day, and again the next day', () => {
    const { win, nextDay } = guard();
    for (let i = 0; i < FARM_WINS_PER_DAY; i++) expect(win('bob')).toBe(true);
    expect(win('bob')).toBe(false);
    // Another opponent has their own count.
    expect(win('cat')).toBe(true);
    nextDay();
    expect(win('bob')).toBe(true);
  });

  it('a loss or draw always counts, so it still ends a streak', () => {
    const { farm } = guard({});
    expect(farm.counts({ userId: 'ann', otherId: null, win: false })).toBe(true);
  });

  it('hashes a connection one way: same input, same hash; no address in it', () => {
    expect(ipHash('203.0.113.7')).toBe(ipHash('203.0.113.7'));
    expect(ipHash('203.0.113.7')).not.toBe(ipHash('203.0.113.8'));
    expect(ipHash('203.0.113.7')).not.toContain('203');
  });
});

describe('farm guard in ranked rooms', () => {
  function rankedGame(hashes: [string, string]) {
    const rooms = new RoomManager();
    const recorded: { id: string; facts: GameFacts }[] = [];
    rooms.achievements = { recordGame: (id, facts) => void recorded.push({ id, facts }) };
    rooms.ratings = { get: () => 1200, games: () => 0, record: () => ({ white: 0, black: 0 }) } as unknown as RoomManager['ratings'];
    rooms.farmGuard = createFarmGuard(new DatabaseSync(':memory:'), () => 20);
    const created = rooms.create({ id: 'ann', username: 'ann' }, { casual: false });
    if (!created.ok) throw new Error(created.reason);
    rooms.join(created.roomId, undefined, { id: 'bob', username: 'bob' });
    rooms.setSeatConnection(created.roomId, 'white', hashes[0]);
    rooms.setSeatConnection(created.roomId, 'black', hashes[1]);
    expect(rooms.snapshot(created.roomId)!.kind).toBe('ranked');
    rooms.resign(created.roomId, 'black');
    return recorded;
  }

  it('marks the winner\'s facts vetted when the loser is someone else', () => {
    const recorded = rankedGame(['h1', 'h2']);
    expect(recorded.find(r => r.id === 'ann')!.facts).toMatchObject({ result: 'win', vetted: true });
  });

  it('marks a win from the same connection as not vetted, so Unstoppable skips it', () => {
    const recorded = rankedGame(['same', 'same']);
    expect(recorded.find(r => r.id === 'ann')!.facts).toMatchObject({ result: 'win', vetted: false });
    // The loser's game still counts (a loss ends a streak).
    expect(recorded.find(r => r.id === 'bob')!.facts).toMatchObject({ result: 'loss', vetted: true });
  });
});

describe('farm guard in 2v1 rooms (Tag Team)', () => {
  async function teamWin(hashes: [string, string], partnerGames: number) {
    const { TeamRoomManager } = await import('./teamRooms');
    const manager = new TeamRoomManager();
    manager.botTimeMs = 20;
    const recorded: { id: string; facts: GameFacts }[] = [];
    manager.achievements = { recordGame: (id, facts) => void recorded.push({ id, facts }) };
    manager.farmGuard = createFarmGuard(new DatabaseSync(':memory:'), id => (id === 'bob' ? partnerGames : 20));
    const a = manager.create({ id: 'ann', username: 'ann' });
    if (!a.ok) throw new Error('create');
    manager.join(a.roomId, undefined, { id: 'bob', username: 'bob' });
    manager.setSeatConnection(a.roomId, 'A', hashes[0]);
    manager.setSeatConnection(a.roomId, 'B', hashes[1]);
    await manager.botIdle(a.roomId);
    // The friends mate the bot.
    const room = manager.get(a.roomId)!;
    room.state = { ...room.state!, status: 'checkmate', turn: 'black' };
    manager.chat(a.roomId, 'A', 'gg');
    manager.dispose();
    return recorded;
  }

  it('a win with an established partner on another connection counts', async () => {
    const recorded = await teamWin(['h1', 'h2'], 20);
    expect(recorded.find(r => r.id === 'ann')!.facts).toMatchObject({ result: 'win', twoVsOne: true, vetted: true });
  });

  it('a win with a new account, or from the same connection, does not', async () => {
    expect((await teamWin(['h1', 'h2'], 0)).find(r => r.id === 'ann')!.facts.vetted).toBe(false);
    expect((await teamWin(['same', 'same'], 20)).find(r => r.id === 'ann')!.facts.vetted).toBe(false);
  });
});

describe('farm guard: review fixes', () => {
  it('a ranked count that already includes this game needs one more', () => {
    const farm = createFarmGuard(new DatabaseSync(':memory:'), () => FARM_MIN_RATED_GAMES);
    const check = { userId: 'ann', otherId: 'bob', myHash: 'h1', otherHash: 'h2', win: true };
    // 5 games including this one: only 4 before it.
    expect(farm.counts({ ...check, rated: true })).toBe(false);
    expect(farm.counts({ ...check, rated: false })).toBe(true);
  });

  it('reads Fly-Client-IP only behind a trusted proxy peer', async () => {
    const { socketIp } = await import('./clientIp');
    const headers = { 'fly-client-ip': '198.51.100.9' };
    expect(socketIp({ address: 'fdaa:0:1::3', headers }, true)).toBe('198.51.100.9');
    expect(socketIp({ address: '::ffff:127.0.0.1', headers }, true)).toBe('198.51.100.9');
    // A public peer sending the header itself, or trustProxy off: the peer's own address.
    expect(socketIp({ address: '203.0.113.5', headers }, true)).toBe('203.0.113.5');
    expect(socketIp({ address: 'fdaa:0:1::3', headers }, false)).toBe('fdaa:0:1::3');
  });

  it('never saves a connection hash with the room', async () => {
    const { mkdtempSync, readFileSync, readdirSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const { FileStore } = await import('./store');
    const dir = mkdtempSync(join(tmpdir(), 'farm-'));
    const rooms = new RoomManager(new FileStore(dir));
    const created = rooms.create({ id: 'ann', username: 'ann' }, { casual: true });
    if (!created.ok) throw new Error(created.reason);
    rooms.join(created.roomId, undefined, { id: 'bob', username: 'bob' });
    rooms.setSeatConnection(created.roomId, 'white', ipHash('203.0.113.7'));
    rooms.move(created.roomId, 'white', { from: 'e2', to: 'e4' });
    const saved = readdirSync(dir).map(file => readFileSync(join(dir, file), 'utf8')).join('');
    expect(saved).toContain(created.roomId);
    expect(saved).not.toContain(ipHash('203.0.113.7'));
    expect(saved).not.toContain('connHash');
    expect(JSON.stringify(rooms.snapshot(created.roomId, 'white'))).not.toContain(ipHash('203.0.113.7'));
    rmSync(dir, { recursive: true, force: true });
  });
});
