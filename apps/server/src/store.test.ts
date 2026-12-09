import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOM_EXPIRY_MS, RoomManager } from './rooms';
import { TeamRoomManager } from './teamRooms';
import { restoredGain } from './masteryGains';
import { FileStore, FileTeamStore, QUARANTINE_DIR } from './store';

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'pg2-rooms-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function startedRoom(rooms: RoomManager) {
  const created = rooms.create();
  if (!created.ok) throw new Error(created.reason);
  const joined = rooms.join(created.roomId);
  if (!joined.ok) throw new Error(joined.reason);
  return { roomId: created.roomId, whiteToken: created.token, blackToken: joined.token };
}

describe('saved rooms', () => {
  it('a game survives a server restart and both players can reclaim their seats', () => {
    const before = new RoomManager(new FileStore(dir));
    const { roomId, whiteToken, blackToken } = startedRoom(before);
    expect(before.move(roomId, 'white', { from: 'e2', to: 'e4' })).toEqual({ ok: true });

    const after = new RoomManager(new FileStore(dir));
    const snapshot = after.snapshot(roomId);
    expect(snapshot?.seats).toEqual({ white: 'disconnected', black: 'disconnected' });
    expect(snapshot?.state.turn).toBe('black');

    expect(after.join(roomId, blackToken)).toMatchObject({ ok: true, color: 'black' });
    expect(after.join(roomId, whiteToken)).toMatchObject({ ok: true, color: 'white' });
    expect(after.move(roomId, 'black', { from: 'e7', to: 'e5' })).toEqual({ ok: true });
  });

  it('keeps each seat\'s Card Mastery gain through a restart, and drops a malformed one (#990)', () => {
    const gain = (id: string) => ({ gained: { [`card-${id}`]: 4 }, xp: { [`card-${id}`]: 20 } });
    const before = new RoomManager(new FileStore(dir));
    before.achievements = { recordGame: () => undefined };
    before.masteryGain = id => gain(id);
    const created = before.create({ id: 'ann', username: 'ann' });
    if (!created.ok) throw new Error(created.reason);
    before.join(created.roomId, undefined, { id: 'bob', username: 'bob' });
    before.resign(created.roomId, 'black');
    const after = new RoomManager(new FileStore(dir));
    expect(after.snapshot(created.roomId, 'white')?.masteryGain).toEqual(gain('ann'));
    expect(after.snapshot(created.roomId, 'black')?.masteryGain).toEqual(gain('bob'));

    const teamDir = join(dir, 'team');
    const team = new TeamRoomManager(new FileTeamStore(teamDir));
    team.achievements = { recordGame: () => undefined };
    team.masteryGain = id => gain(id);
    const a = team.create({ id: 'u1', username: 'one' });
    if (!a.ok) throw new Error('create');
    team.join(a.roomId);
    team.resign(a.roomId, 'A');
    team.resign(a.roomId, 'B');
    const teamAfter = new TeamRoomManager(new FileTeamStore(teamDir));
    expect(teamAfter.snapshot(a.roomId, 'A')?.masteryGain).toEqual(gain('u1'));
    expect(teamAfter.snapshot(a.roomId, 'B')?.masteryGain).toBeUndefined();

    expect(restoredGain({ gained: { x: 4 }, xp: { x: 20 } })).toEqual({ gained: { x: 4 }, xp: { x: 20 } });
    for (const junk of [null, 'x', { gained: { x: 4 } }, { gained: { x: -1 }, xp: { x: 2 } }, { gained: { x: 4 }, xp: { y: 2 } }, { gained: [], xp: [] }]) {
      expect(restoredGain(junk)).toBeUndefined();
    }
  });

  it('keeps Upgraded Cards through a restart', () => {
    const before = new RoomManager(new FileStore(dir));
    before.trinketsFor = () => [];
    const created = before.create({ id: 'u1', username: 'alice' }, { draft: true, casual: true });
    if (!created.ok) throw new Error(created.reason);
    before.join(created.roomId, undefined, { id: 'u2', username: 'bob' });
    expect(before.setUpgraded(created.roomId, 'white', true)).toBe(true);
    const after = new RoomManager(new FileStore(dir));
    expect(after.snapshot(created.roomId)?.upgraded).toEqual({ white: true, black: false });
  });

  it('a draft in progress survives a server restart', () => {
    const before = new RoomManager(new FileStore(dir));
    const created = before.create(undefined, { draft: true });
    if (!created.ok) throw new Error(created.reason);
    before.join(created.roomId);
    expect(before.draftPick(created.roomId, 'white', 'MOD-B002')).toEqual({ ok: true });

    const after = new RoomManager(new FileStore(dir));
    expect(after.snapshot(created.roomId)?.draft).toMatchObject({ picks: { white: ['MOD-B002'], black: [] }, turn: 'black' });
    expect(after.move(created.roomId, 'white', { from: 'e2', to: 'e4' })).toMatchObject({ ok: false });
  });

  it('a started game is kept when both players leave', () => {
    const rooms = new RoomManager(new FileStore(dir));
    const { roomId } = startedRoom(rooms);
    rooms.setConnected(roomId, 'white', false);
    rooms.setConnected(roomId, 'black', false);
    rooms.closeIfEmpty(roomId);
    expect(rooms.snapshot(roomId)).not.toBeNull();
  });

  it('a room nobody joined is dropped when its creator leaves', () => {
    const rooms = new RoomManager(new FileStore(dir));
    const created = rooms.create();
    if (!created.ok) throw new Error(created.reason);
    rooms.setConnected(created.roomId, 'white', false);
    rooms.closeIfEmpty(created.roomId);
    expect(rooms.snapshot(created.roomId)).toBeNull();
    expect(readdirSync(dir)).toEqual([]);
  });

  it('rooms idle past the expiry are deleted on start', () => {
    let now = 1_000_000;
    const rooms = new RoomManager(new FileStore(dir), () => now);
    const { roomId } = startedRoom(rooms);

    now += ROOM_EXPIRY_MS + 1;
    const later = new RoomManager(new FileStore(dir), () => now);
    expect(later.snapshot(roomId)).toBeNull();
    expect(readdirSync(dir)).toEqual([]);
  });

  it('a damaged save file is skipped, not fatal', () => {
    writeFileSync(join(dir, 'BROKE.json'), '{not json');
    const rooms = new RoomManager(new FileStore(dir));
    const { roomId } = startedRoom(rooms);
    expect(new RoomManager(new FileStore(dir)).snapshot(roomId)).not.toBeNull();
  });

  describe('a room that fails to load', () => {
    function savedRoomFile() {
      const rooms = new RoomManager(new FileStore(dir));
      const { roomId } = startedRoom(rooms);
      rooms.move(roomId, 'white', { from: 'e2', to: 'e4' });
      const file = join(dir, `${roomId}.json`);
      return { roomId, file, saved: JSON.parse(readFileSync(file, 'utf8')) };
    }

    it('is moved to the quarantine folder with its error, never deleted, and listed', () => {
      const { roomId, file, saved } = savedRoomFile();
      writeFileSync(file, JSON.stringify({ ...saved, state: { ...saved.state, pieces: 'oops' } }));
      const store = new FileStore(dir);
      const after = new RoomManager(store);
      expect(after.snapshot(roomId)).toBeNull();
      expect(existsSync(file)).toBe(false);
      const kept = join(dir, QUARANTINE_DIR, `${roomId}.json`);
      expect(JSON.parse(readFileSync(kept, 'utf8')).id).toBe(roomId);
      expect(after.quarantined()).toEqual([
        expect.objectContaining({ roomId, path: kept, restoreTo: file, error: expect.stringContaining('state.pieces') }),
      ]);
    });

    it('a room that loads but breaks the games list is kept aside too, and the rest still list', () => {
      const { roomId, file, saved } = savedRoomFile();
      const rooms = new RoomManager(new FileStore(dir));
      const good = rooms.create({ id: 'u1', username: 'alice' });
      if (!good.ok) throw new Error(good.reason);
      rooms.join(good.roomId);
      writeFileSync(file, JSON.stringify({ ...saved, state: { ...saved.state, moveHistory: null } }));
      const after = new RoomManager(new FileStore(dir));
      expect(after.snapshot(roomId)).toBeNull();
      expect(after.quarantined().map(room => room.roomId)).toEqual([roomId]);
      expect(after.summaries([], { id: 'u1', username: 'alice' }).map(game => game.roomId)).toEqual([good.roomId]);
    });

    it('can be restored by moving the file back', () => {
      const { roomId, file, saved } = savedRoomFile();
      writeFileSync(file, JSON.stringify({ ...saved, seats: null }));
      const store = new FileStore(dir);
      new RoomManager(store);
      const [entry] = store.quarantined();
      // The fix: put a good copy back where the note says.
      writeFileSync(entry!.restoreTo, JSON.stringify(saved));
      rmSync(entry!.path);
      expect(new RoomManager(new FileStore(dir)).snapshot(roomId)?.state.moveHistory).toHaveLength(1);
    });

    it('its code is never given to a new room, so restoring it cannot overwrite a live game', () => {
      const { roomId, file } = savedRoomFile();
      writeFileSync(file, '{bad');
      const rooms = new RoomManager(new FileStore(dir));
      expect((rooms as unknown as { reservedIds: Set<string> }).reservedIds.has(roomId)).toBe(true);
    });

    it('a second bad copy of the same room does not overwrite the first', () => {
      const { roomId, file, saved } = savedRoomFile();
      writeFileSync(file, '{bad');
      new RoomManager(new FileStore(dir));
      writeFileSync(file, JSON.stringify({ ...saved, seats: null }));
      const store = new FileStore(dir);
      new RoomManager(store);
      expect(store.quarantined().map(room => room.roomId)).toEqual([roomId, roomId]);
    });

    it('a 2v1 room that fails to load is kept aside too', () => {
      const team = join(dir, 'team');
      new FileTeamStore(team);
      writeFileSync(join(team, 'TEAM1.json'), '{bad');
      const store = new FileTeamStore(team);
      expect(store.loadAll()).toEqual([]);
      expect(store.quarantined().map(room => room.roomId)).toEqual(['TEAM1']);
    });
  });

  it('a save that cannot be written does not break the move', () => {
    const rooms = new RoomManager(new FileStore(dir));
    const { roomId } = startedRoom(rooms);
    rmSync(dir, { recursive: true, force: true });
    expect(rooms.move(roomId, 'white', { from: 'e2', to: 'e4' })).toEqual({ ok: true });
  });

  it('lists each side its own and its opponent\'s modifiers, and whether the draft runs', () => {
    const rooms = new RoomManager(new FileStore(dir));
    const created = rooms.create(undefined, { draft: true });
    if (!created.ok) throw new Error(created.reason);
    const joined = rooms.join(created.roomId);
    if (!joined.ok) throw new Error(joined.reason);
    expect(rooms.draftPick(created.roomId, 'white', 'MOD-B002')).toEqual({ ok: true });
    expect(rooms.summaries([{ roomId: created.roomId, token: joined.token }])).toMatchObject([
      { color: 'black', drafting: true, modifiers: { yours: [], theirs: ['MOD-B002'] } },
    ]);
    const plain = startedRoom(rooms);
    expect(rooms.summaries([{ roomId: plain.roomId, token: plain.whiteToken }])).toMatchObject([
      { drafting: false, modifiers: { yours: [], theirs: [] } },
    ]);
  });

  it('lists saved games only for seats with the right token', () => {
    const rooms = new RoomManager(new FileStore(dir));
    const { roomId, whiteToken } = startedRoom(rooms);
    expect(rooms.summaries([{ roomId, token: whiteToken }])).toMatchObject([
      { roomId, color: 'white', turn: 'white', status: 'active', opponentJoined: true, moveCount: 0 },
    ]);
    expect(rooms.summaries([{ roomId, token: 'wrong' }])).toEqual([]);
    expect(rooms.summaries([{ roomId: 'NOPE1', token: whiteToken }])).toEqual([]);
  });

  it('a seat stays tied to its account after a restart', () => {
    const before = new RoomManager(new FileStore(dir));
    const alice = { id: 'user-a', username: 'alice' };
    const created = before.create(alice);
    if (!created.ok) throw new Error(created.reason);
    before.join(created.roomId);

    const after = new RoomManager(new FileStore(dir));
    expect(after.summaries([], alice)).toMatchObject([{ roomId: created.roomId, color: 'white' }]);
    expect(after.join(created.roomId, undefined, alice)).toMatchObject({ ok: true, color: 'white' });
    expect(after.snapshot(created.roomId)?.names).toEqual({ white: 'alice', black: null });
  });

  it('chat survives a restart', () => {
    const before = new RoomManager(new FileStore(dir));
    const { roomId } = startedRoom(before);
    expect(before.chat(roomId, 'white', 'see you tomorrow').ok).toBe(true);

    const after = new RoomManager(new FileStore(dir));
    expect(after.chatHistory(roomId).map(m => m.text)).toEqual(['see you tomorrow']);
  });
});
