import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { createFarmGuard, deviceHash, FARM_MIN_RATED_GAMES, FARM_WINS_PER_DAY, validDeviceId } from './farmGuard';
import { RoomManager } from './rooms';
import type { GameFacts } from '@pigeon-chess/game-core';

const DAY = 24 * 60 * 60 * 1000;

function guard(games: Record<string, number> = { bob: 20, cat: 20 }) {
  let time = Date.UTC(2026, 11, 8, 12);
  const farm = createFarmGuard(new DatabaseSync(':memory:'), id => games[id] ?? 0, () => time);
  const win = (otherId: string | null, devices: [string?, string?] = []) =>
    farm.counts({ userId: 'ann', otherId, myDevice: devices[0], otherDevice: devices[1], win: true });
  return { farm, win, nextDay: () => void (time += DAY) };
}

describe('farm guard: Unstoppable and Tag Team skip wins a second account could farm', () => {
  it('counts a win over an established player', () => {
    expect(guard().win('bob')).toBe(true);
  });

  it('skips a win over a guest, the same account, or a new account', () => {
    const { win } = guard({ bob: FARM_MIN_RATED_GAMES - 1, cat: FARM_MIN_RATED_GAMES });
    expect(win(null)).toBe(false);
    expect(win('ann')).toBe(false);
    expect(win('bob')).toBe(false);
    expect(win('cat')).toBe(true);
  });

  it('skips a win from the same device; an unknown device is not checked', () => {
    const { win } = guard();
    expect(win('bob', ['d1', 'd1'])).toBe(false);
    expect(win('cat', ['d1', 'd2'])).toBe(true);
    expect(win('cat', [undefined, 'd2'])).toBe(true);
  });

  it('counts at most 2 wins against the same opponent a day, and again the next day', () => {
    const { win, nextDay } = guard();
    for (let i = 0; i < FARM_WINS_PER_DAY; i++) expect(win('bob')).toBe(true);
    expect(win('bob')).toBe(false);
    expect(win('cat')).toBe(true);
    nextDay();
    expect(win('bob')).toBe(true);
  });

  it('a loss or draw always counts, so it still ends a streak', () => {
    const { farm } = guard({});
    expect(farm.counts({ userId: 'ann', otherId: null, win: false })).toBe(true);
  });

  it('a ranked count that already includes this game needs one more', () => {
    const farm = createFarmGuard(new DatabaseSync(':memory:'), () => FARM_MIN_RATED_GAMES);
    const check = { userId: 'ann', otherId: 'bob', win: true };
    expect(farm.counts({ ...check, rated: true })).toBe(false);
    expect(farm.counts({ ...check, rated: false })).toBe(true);
  });

  it('device ids: only a plain id is taken, and the hash is one way', () => {
    expect(validDeviceId('2b1f0c9e-1234-4abc-8def-0123456789ab')).toBeTruthy();
    expect(validDeviceId('x')).toBeUndefined();
    expect(validDeviceId('<script>')).toBeUndefined();
    expect(validDeviceId(42)).toBeUndefined();
    expect(deviceHash('device-one')).toBe(deviceHash('device-one'));
    expect(deviceHash('device-one')).not.toBe(deviceHash('device-two'));
    expect(deviceHash('device-one')).not.toContain('device');
  });
});

describe('farm guard in ranked rooms (Unstoppable)', () => {
  function rankedGame(devices: [string?, string?]) {
    const rooms = new RoomManager();
    const recorded: { id: string; facts: GameFacts }[] = [];
    rooms.achievements = { recordGame: (id, facts) => void recorded.push({ id, facts }) };
    rooms.ratings = { get: () => 1200, record: () => ({ white: 0, black: 0 }) } as unknown as RoomManager['ratings'];
    rooms.farmGuard = createFarmGuard(new DatabaseSync(':memory:'), () => 20);
    const created = rooms.create({ id: 'ann', username: 'ann' }, { casual: false });
    if (!created.ok) throw new Error(created.reason);
    rooms.join(created.roomId, undefined, { id: 'bob', username: 'bob' });
    rooms.setSeatDevice(created.roomId, 'white', devices[0] && deviceHash(devices[0]));
    rooms.setSeatDevice(created.roomId, 'black', devices[1] && deviceHash(devices[1]));
    expect(rooms.snapshot(created.roomId)!.kind).toBe('ranked');
    rooms.resign(created.roomId, 'black');
    return { recorded, rooms, roomId: created.roomId };
  }

  it('a win over someone on another device is vetted', () => {
    expect(rankedGame(['phone-ann-1', 'phone-bob-1']).recorded.find(r => r.id === 'ann')!.facts).toMatchObject({ result: 'win', vetted: true });
  });

  it('a win over an account on the same device is not, and the loser still counts', () => {
    const { recorded } = rankedGame(['same-device-1', 'same-device-1']);
    expect(recorded.find(r => r.id === 'ann')!.facts).toMatchObject({ result: 'win', vetted: false });
    expect(recorded.find(r => r.id === 'bob')!.facts).toMatchObject({ result: 'loss', vetted: true });
  });

  it('never saves a device hash with the room or sends it in a snapshot', async () => {
    const { mkdtempSync, readFileSync, readdirSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const { FileStore } = await import('./store');
    const dir = mkdtempSync(join(tmpdir(), 'farm-'));
    const rooms = new RoomManager(new FileStore(dir));
    const created = rooms.create({ id: 'ann', username: 'ann' }, { casual: true });
    if (!created.ok) throw new Error(created.reason);
    rooms.join(created.roomId, undefined, { id: 'bob', username: 'bob' });
    rooms.setSeatDevice(created.roomId, 'white', deviceHash('phone-ann-1'));
    rooms.move(created.roomId, 'white', { from: 'e2', to: 'e4' });
    const saved = readdirSync(dir).map(file => readFileSync(join(dir, file), 'utf8')).join('');
    expect(saved).toContain(created.roomId);
    expect(saved).not.toContain(deviceHash('phone-ann-1'));
    expect(saved).not.toContain('deviceHash');
    expect(JSON.stringify(rooms.snapshot(created.roomId, 'white'))).not.toContain(deviceHash('phone-ann-1'));
    rmSync(dir, { recursive: true, force: true });
  });
});

describe('farm guard in 2v1 rooms (Tag Team)', () => {
  async function teamWin(partnerGames: number, wins = 1) {
    const { TeamRoomManager } = await import('./teamRooms');
    const farm = createFarmGuard(new DatabaseSync(':memory:'), id => (id === 'bob' ? partnerGames : 20));
    const all: GameFacts[] = [];
    for (let i = 0; i < wins; i++) {
      const manager = new TeamRoomManager();
      manager.botTimeMs = 20;
      manager.achievements = { recordGame: (id, facts) => void (id === 'ann' && all.push(facts)) };
      manager.farmGuard = farm;
      const a = manager.create({ id: 'ann', username: 'ann' });
      if (!a.ok) throw new Error('create');
      manager.join(a.roomId, undefined, { id: 'bob', username: 'bob' });
      await manager.botIdle(a.roomId);
      const room = manager.get(a.roomId)!;
      room.state = { ...room.state!, status: 'checkmate', turn: 'black' };
      manager.chat(a.roomId, 'A', 'gg');
      manager.dispose();
    }
    return all;
  }

  it('a win with an established partner counts, even from the same house (no device check)', async () => {
    expect((await teamWin(20))[0]).toMatchObject({ result: 'win', twoVsOne: true, vetted: true });
  });

  it('a win with a new account does not, and only 2 a day with the same partner count', async () => {
    expect((await teamWin(0))[0].vetted).toBe(false);
    expect((await teamWin(20, 3)).map(f => f.vetted)).toEqual([true, true, false]);
  });
});
