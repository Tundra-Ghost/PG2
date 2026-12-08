import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fromWire, replayFrames, toWire, type GameState, type MatchRecord } from '@pigeon-chess/game-core';
import { ROOM_EXPIRY_MS, RoomManager } from './rooms';
import { FileReplays, FileStore, MEMORY_REPLAYS, MemoryReplays, MemoryStore } from './store';

afterEach(() => vi.useRealTimers());

function room(opts: { draft?: boolean; timeControl?: 'bullet' | 'untimed' } = {}, rooms = new RoomManager()) {
  rooms.replays ??= new MemoryReplays();
  const created = rooms.create(undefined, { casual: true, ...opts });
  if (!created.ok) throw new Error(created.reason);
  rooms.join(created.roomId);
  return { rooms, id: created.roomId };
}

function recordOf(rooms: RoomManager, id: string): MatchRecord {
  const replayId = rooms.snapshot(id)!.replayId;
  expect(replayId).toBeTruthy();
  return rooms.replay(replayId)!;
}

/** Piece and event ids are fresh uuids each game; nothing in the rules reads them. */
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
const plain = (state: GameState) => JSON.stringify(toWire(state)).replace(UUID, 'id');

/** The replay ends on exactly the position the server ended on. */
function expectSameEnd(record: MatchRecord, end: GameState) {
  const frames = replayFrames(record.id, record.prngSeed, record.modifiers, record.actions, record.relics, record.streak)!;
  expect(frames).not.toBeNull();
  expect(plain({ ...frames[frames.length - 1], id: end.id })).toBe(plain(end));
}

describe('online replays (#274)', () => {
  it('keeps no replay while the game runs, then one once it ends', () => {
    const { rooms, id } = room();
    expect(rooms.move(id, 'white', { from: 'f2', to: 'f3' })).toEqual({ ok: true });
    expect(rooms.snapshot(id)!.replayId).toBeNull();
    rooms.move(id, 'black', { from: 'e7', to: 'e5' });
    rooms.move(id, 'white', { from: 'g2', to: 'g4' });
    rooms.move(id, 'black', { from: 'd8', to: 'h4' });
    const record = recordOf(rooms, id);
    expect(record).toMatchObject({ kind: 'online', status: 'checkmate', winner: 'black', seat: null });
    expect(record.players).toEqual({ white: 'Guest', black: 'Guest' });
    expect(record.actions).toHaveLength(4);
    expectSameEnd(record, fromWire(rooms.snapshot(id)!.state));
  });

  it('replays a drafted game with Ctrl+Z, a touch and a resign to the same end', () => {
    const { rooms, id } = room({ draft: true });
    rooms.draftPick(id, 'white', 'MOD-C015');
    rooms.draftFinish(id, 'black');
    rooms.draftFinish(id, 'white');
    expect(rooms.move(id, 'white', { from: 'e2', to: 'e4' })).toEqual({ ok: true });
    expect(rooms.move(id, 'black', { from: 'e7', to: 'e5' })).toEqual({ ok: true });
    expect(rooms.undo(id, 'white')).toEqual({ ok: true });
    expect(rooms.move(id, 'white', { from: 'd2', to: 'd4' })).toEqual({ ok: true });
    expect(rooms.resign(id, 'black')).toEqual({ ok: true });
    const record = recordOf(rooms, id);
    expect(record.modifiers.white).toEqual(['MOD-C015']);
    expect(record.actions.map(a => a.t)).toEqual(['move', 'move', 'undo', 'move', 'resign']);
    expectSameEnd(record, fromWire(rooms.snapshot(id)!.state));
  });

  it('logs a draw by agreement', () => {
    const { rooms, id } = room();
    rooms.move(id, 'white', { from: 'e2', to: 'e4' });
    rooms.drawOffer(id, 'black', {});
    rooms.drawOffer(id, 'white', { accept: true });
    const record = recordOf(rooms, id);
    expect(record.actions.at(-1)).toEqual({ t: 'draw' });
    expectSameEnd(record, fromWire(rooms.snapshot(id)!.state));
  });

  it('keeps each side\'s clock after every action of a timed game', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const { rooms, id } = room({ timeControl: 'bullet' }, new RoomManager(new MemoryStore(), () => Date.now()));
    rooms.move(id, 'white', { from: 'e2', to: 'e4' });
    vi.setSystemTime(5_000);
    rooms.move(id, 'black', { from: 'e7', to: 'e5' });
    vi.setSystemTime(8_000);
    rooms.move(id, 'white', { from: 'g1', to: 'f3' });
    rooms.resign(id, 'black');
    const record = recordOf(rooms, id);
    expect(record.clocks).toHaveLength(record.actions.length);
    // Black thought 5 s and White 3 s; each entry is the time left right after that action.
    const [, afterBlack, afterWhite] = record.clocks!;
    expect(afterBlack!.black).toBe(60_000 - 5_000);
    expect(afterWhite!.white).toBe(afterBlack!.white - 3_000);
    expect(afterWhite!.black).toBe(afterBlack!.black);
  });

  it('adds the increment after a move, and a flag entry shows the flagged side at 0', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const blitz = new RoomManager(new MemoryStore(), () => Date.now());
    blitz.replays = new MemoryReplays();
    const created = blitz.create(undefined, { casual: true, timeControl: 'blitz' });
    if (!created.ok) throw new Error(created.reason);
    blitz.join(created.roomId);
    const id = created.roomId;
    blitz.move(id, 'white', { from: 'e2', to: 'e4' });
    vi.setSystemTime(10_000);
    blitz.move(id, 'black', { from: 'e7', to: 'e5' });
    // Black used 10 s and got 2 s back (3+2).
    vi.setSystemTime(10_000 + 200_000);
    expect(blitz.move(id, 'white', { from: 'g1', to: 'f3' })).toMatchObject({ ok: false });
    const record = recordOf(blitz, id);
    expect(record.clocks![1]!.black).toBe(180_000 - 10_000 + 2_000);
    expect(record.actions.at(-1)).toEqual({ t: 'flag', color: 'white' });
    expect(record.clocks!.at(-1)!.white).toBe(0);
  });

  it('a drafted timed game keeps one clock entry per action', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const { rooms, id } = room({ timeControl: 'bullet', draft: true }, new RoomManager(new MemoryStore(), () => Date.now()));
    rooms.draftRandom(id, 'white');
    rooms.draftRandom(id, 'black');
    rooms.draftFinish(id, 'white');
    rooms.draftFinish(id, 'black');
    rooms.move(id, 'white', { from: 'e2', to: 'e4' });
    rooms.resign(id, 'black');
    const record = recordOf(rooms, id);
    expect(record.clocks).toHaveLength(record.actions.length);
  });

  it('keeps no clocks for an untimed game', () => {
    const { rooms, id } = room();
    rooms.move(id, 'white', { from: 'e2', to: 'e4' });
    rooms.resign(id, 'black');
    expect(recordOf(rooms, id).clocks).toBeUndefined();
  });

  it('logs a fallen flag in place of the late move', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const { rooms, id } = room({ timeControl: 'bullet' }, new RoomManager(new MemoryStore(), () => Date.now()));
    rooms.move(id, 'white', { from: 'e2', to: 'e4' });
    vi.setSystemTime(61_000);
    expect(rooms.move(id, 'black', { from: 'e7', to: 'e5' })).toMatchObject({ ok: false });
    const record = recordOf(rooms, id);
    expect(record.actions.at(-1)).toEqual({ t: 'flag', color: 'black' });
    expect(record.timeControl).toBe('bullet');
    expectSameEnd(record, fromWire(rooms.snapshot(id)!.state));
  });

  it('keeps an abandoned game as a replay up to its last move, and both players can still get it', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const replays = new MemoryReplays();
    const rooms = new RoomManager(new MemoryStore(), () => Date.now());
    rooms.replays = replays;
    const told: string[] = [];
    rooms.onTimeout = roomId => told.push(roomId);
    const created = rooms.create(undefined, { casual: true, timeControl: 'bullet' });
    if (!created.ok) throw new Error(created.reason);
    const joined = rooms.join(created.roomId);
    if (!joined.ok) throw new Error(joined.reason);
    const id = created.roomId;
    const white = created.token;
    const black = joined.token;
    rooms.move(id, 'white', { from: 'e2', to: 'e4' });
    rooms.move(id, 'black', { from: 'e7', to: 'e5' });
    vi.setSystemTime(ROOM_EXPIRY_MS + 1);
    rooms.expireOld();
    // Connected players are told, and the clock is stopped with the game.
    expect(told).toEqual([id]);
    expect(rooms.snapshot(id)!.clock?.running ?? null).toBeNull();
    // The room stays, finished, so each player's game list hands them the replay.
    const [mine] = rooms.summaries([{ roomId: id, token: black }]);
    expect(mine.status).toBe('abandoned');
    const record = rooms.replay(mine.replayId)!;
    expect(record.status).toBe('abandoned');
    expect(record.winner).toBe('black');
    expect(record.actions.filter(a => a.t === 'move')).toHaveLength(2);
    expect(rooms.summaries([{ roomId: id, token: white }])[0].replayId).toBe(mine.replayId);
    // No moves after it was abandoned.
    expect(rooms.move(id, 'white', { from: 'g1', to: 'f3' }).ok).toBe(false);
    // One more expiry period later the room goes, and the replay stays.
    vi.setSystemTime(2 * ROOM_EXPIRY_MS + 2);
    rooms.expireOld();
    expect(rooms.summaries([{ roomId: id, token: black }])).toEqual([]);
    expect(rooms.replay(mine.replayId)).not.toBeNull();
  });

  it('keeps no replay for an expired room where no move was made by both sides', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const replays = new MemoryReplays();
    const rooms = new RoomManager(new MemoryStore(), () => Date.now());
    rooms.replays = replays;
    const { id } = room({}, rooms);
    rooms.move(id, 'white', { from: 'e2', to: 'e4' });
    const save = vi.spyOn(replays, 'save');
    vi.setSystemTime(ROOM_EXPIRY_MS + 1);
    rooms.expireOld();
    expect(save).not.toHaveBeenCalled();
  });

  it('keeps only the newest replays in memory', () => {
    const replays = new MemoryReplays();
    for (let i = 0; i <= MEMORY_REPLAYS; i += 1) replays.save({ id: `replay-${i}` } as MatchRecord);
    expect(replays.get('replay-0')).toBeNull();
    expect(replays.get(`replay-${MEMORY_REPLAYS}`)).not.toBeNull();
  });

  it('refuses bad replay ids', () => {
    const { rooms } = room();
    expect(rooms.replay('../../etc/passwd')).toBeNull();
    expect(rooms.replay(42)).toBeNull();
    expect(rooms.replay('abcdefghijkl')).toBeNull();
  });
});

describe('replay storage', () => {
  let dir = '';
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it('keeps the action log across a restart and saves replays to disk', () => {
    dir = mkdtempSync(join(tmpdir(), 'pg2-replays-'));
    const replays = new FileReplays(join(dir, 'replays'));
    const before = new RoomManager(new FileStore(dir));
    before.replays = replays;
    const { id } = room({}, before);
    before.move(id, 'white', { from: 'f2', to: 'f3' });
    before.move(id, 'black', { from: 'e7', to: 'e5' });

    const after = new RoomManager(new FileStore(dir));
    after.replays = replays;
    after.move(id, 'white', { from: 'g2', to: 'g4' });
    after.move(id, 'black', { from: 'd8', to: 'h4' });
    const record = recordOf(after, id);
    expect(record.actions).toHaveLength(4);
    expect(new FileReplays(join(dir, 'replays')).get(record.id)).toEqual(record);
    expectSameEnd(record, fromWire(after.snapshot(id)!.state));
  });

  it('prunes replays past their keep time', () => {
    dir = mkdtempSync(join(tmpdir(), 'pg2-replays-'));
    const store = new FileReplays(dir, () => Date.now() + 200 * 24 * 60 * 60 * 1000);
    store.save({ id: 'abcdefgh12' } as MatchRecord);
    store.prune();
    expect(store.get('abcdefgh12')).toBeNull();
  });
});
