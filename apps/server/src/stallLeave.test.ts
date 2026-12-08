import { describe, expect, it } from 'vitest';
import { RoomManager, STALL_LEAVE_MS } from './rooms';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FileStore } from './store';

const ALICE = { id: 'u-alice', username: 'alice' };
const BOB = { id: 'u-bob', username: 'bob' };
const CLOAK = 'MOD-D009';
const TAILOR = 'quirk:cloak_tailors_choice';

/** A ranked drafted room on a hand-moved clock, with hooks that would record any rating or result. */
function stalledRoom(opts: { casual?: boolean; tailor?: boolean } = {}) {
  let time = 1_000_000;
  const rooms = new RoomManager(undefined, () => time);
  const recorded: string[] = [];
  rooms.ratings = {
    get: () => 1200,
    record: () => {
      recorded.push('rating');
      return { white: 0, black: 0 };
    },
  } as unknown as RoomManager['ratings'];
  rooms.results = { recordGame: () => void recorded.push('result') };
  rooms.trinketsFor = () => [];
  if (opts.tailor) rooms.quirksFor = (_id, drafted) => (drafted.includes(CLOAK) ? [TAILOR] : []);
  const created = rooms.create(ALICE, { draft: true, casual: opts.casual ?? false });
  if (!created.ok) throw new Error(created.reason);
  rooms.join(created.roomId, undefined, BOB);
  return { rooms, id: created.roomId, recorded, wait: (ms: number) => void (time += ms) };
}

describe('leave unrated when the other player stalls before the first move', () => {
  it('draft: after 90 seconds on the other side\'s pick, the waiting side may leave; the room ends unrated', () => {
    const { rooms, id, recorded, wait } = stalledRoom();
    const turn = rooms.snapshot(id, 'white')!.draft!.turn!;
    const waiting = turn === 'white' ? 'black' : 'white';
    expect(rooms.snapshot(id, waiting)!.stall).toEqual({ stalling: [turn], waitedMs: 0 });

    wait(STALL_LEAVE_MS - 1);
    expect(rooms.leaveUnrated(id, waiting)).toEqual({ ok: false, reason: 'Wait a little longer.' });
    wait(1);
    // The stalling side can never use it on the waiting side.
    expect(rooms.leaveUnrated(id, turn)).toEqual({ ok: false, reason: 'It is your pick.' });
    expect(rooms.snapshot(id, waiting)!.stall).toEqual({ stalling: [turn], waitedMs: STALL_LEAVE_MS });
    expect(rooms.leaveUnrated(id, waiting)).toEqual({ ok: true });
    expect(rooms.snapshot(id)).toBeNull();
    // No rating change, no result: nobody lost.
    expect(recorded).toEqual([]);
  });

  it('draft: a pick restarts the wait', () => {
    const { rooms, id, wait } = stalledRoom();
    const turn = rooms.snapshot(id, 'white')!.draft!.turn!;
    const other = turn === 'white' ? 'black' : 'white';
    wait(STALL_LEAVE_MS - 1000);
    expect(rooms.draftPick(id, turn, 'MOD-C009').ok).toBe(true);
    // Now the other side picks, and the side that just picked waits from zero.
    expect(rooms.snapshot(id, turn)!.stall).toEqual({ stalling: [other], waitedMs: 0 });
    wait(STALL_LEAVE_MS - 1);
    expect(rooms.leaveUnrated(id, turn).ok).toBe(false);
  });

  it('Tailor\'s Choice: after 90 seconds on the owner\'s choice, the other side may leave unrated', () => {
    const { rooms, id, recorded, wait } = stalledRoom({ casual: true, tailor: true });
    rooms.setUpgraded(id, 'white', true);
    rooms.setUpgraded(id, 'black', true);
    const owner = rooms.snapshot(id, 'white')!.draft!.turn!;
    const other = owner === 'white' ? 'black' : 'white';
    expect(rooms.draftPick(id, owner, CLOAK).ok).toBe(true);
    for (let i = 0; i < 6; i += 1) {
      rooms.draftFinish(id, 'white');
      rooms.draftFinish(id, 'black');
    }
    const snap = rooms.snapshot(id, other)!;
    expect(snap.choosing).toEqual({ [owner]: [TAILOR], [other]: [] });
    expect(snap.stall).toEqual({ stalling: [owner], waitedMs: 0 });

    wait(STALL_LEAVE_MS - 1);
    expect(rooms.leaveUnrated(id, other).ok).toBe(false);
    wait(1);
    expect(rooms.leaveUnrated(id, owner)).toEqual({ ok: false, reason: 'It is your pick.' });
    expect(rooms.leaveUnrated(id, other)).toEqual({ ok: true });
    expect(rooms.snapshot(id)).toBeNull();
    expect(recorded).toEqual([]);
  });

  it('server downtime is nobody\'s fault: after a restart the wait starts again', () => {
    let time = 1_000_000;
    const dir = mkdtempSync(join(tmpdir(), 'stall-'));
    const store = new FileStore(dir);
    const before = new RoomManager(store, () => time);
    const created = before.create(ALICE, { draft: true, casual: true });
    if (!created.ok) throw new Error(created.reason);
    before.join(created.roomId, undefined, BOB);
    const turn = before.snapshot(created.roomId, 'white')!.draft!.turn!;
    const waiting = turn === 'white' ? 'black' : 'white';
    // The server is down for five minutes.
    time += STALL_LEAVE_MS * 3;
    const after = new RoomManager(new FileStore(dir), () => time);
    expect(after.snapshot(created.roomId, waiting)!.stall).toEqual({ stalling: [turn], waitedMs: 0 });
    expect(after.leaveUnrated(created.roomId, waiting)).toEqual({ ok: false, reason: 'Wait a little longer.' });
    time += STALL_LEAVE_MS;
    expect(after.leaveUnrated(created.roomId, waiting).ok).toBe(true);
    rmSync(dir, { recursive: true, force: true });
  });

  it('never once the board is up, or in a game with no draft', () => {
    const { rooms, id, wait } = stalledRoom();
    for (let i = 0; i < 8; i += 1) {
      rooms.draftFinish(id, 'white');
      rooms.draftFinish(id, 'black');
    }
    expect(rooms.snapshot(id, 'white')!.stall).toBeNull();
    wait(STALL_LEAVE_MS * 2);
    expect(rooms.leaveUnrated(id, 'white')).toEqual({ ok: false, reason: 'Nothing to wait for.' });

    const plain = new RoomManager();
    const created = plain.create(ALICE, { casual: true });
    if (!created.ok) throw new Error(created.reason);
    plain.join(created.roomId, undefined, BOB);
    expect(plain.snapshot(created.roomId, 'white')!.stall).toBeNull();
    expect(plain.leaveUnrated(created.roomId, 'white').ok).toBe(false);
  });
});

describe('leave unrated over the socket', () => {
  it('the stalling player is told the game was ended, and the leaver is let go', async () => {
    const { io: connect } = await import('socket.io-client');
    const { createGameServer } = await import('./server');
    const server = createGameServer({ corsOrigin: ['http://localhost:5173'] });
    await server.app.listen({ port: 0, host: '127.0.0.1' });
    const address = server.app.server.address();
    if (!address || typeof address === 'string') throw new Error('no port');
    const url = `http://127.0.0.1:${address.port}`;
    const tab = async () => {
      const socket = connect(url, { transports: ['websocket'], forceNew: true });
      await new Promise<void>(resolve => socket.once('connect', () => resolve()));
      return socket;
    };
    const a = await tab();
    const b = await tab();
    const sockets = [a, b];
    try {
      const created = await new Promise<{ ok: boolean; roomId?: string; token?: string }>(resolve => a.emit('room:create', { draft: true }, resolve as never));
      const roomId = created.roomId!;
      const joined = await new Promise<{ token?: string }>(resolve => b.emit('room:join', { roomId }, resolve as never));
      const turn = server.rooms.snapshot(roomId)!.draft!.turn!;
      const [waiting, staller] = turn === 'white' ? [b, a] : [a, b];
      // The waiting player has a second tab on the same seat.
      const second = await tab();
      sockets.push(second);
      const seatToken = waiting === a ? created.token : joined.token;
      await new Promise(resolve => second.emit('room:join', { roomId, token: seatToken }, resolve as never));
      const secondTold = new Promise<string>(resolve => second.once('room:closed', resolve));
      // Too early: refused, and the room stays.
      expect(await new Promise(resolve => waiting.emit('room:leave_unrated', resolve))).toEqual({ ok: false, reason: 'Wait a little longer.' });
      // Ninety seconds pass on the server's own timer.
      (server.rooms as unknown as { rooms: Map<string, { pickAt?: number }> }).rooms.get(roomId)!.pickAt! -= STALL_LEAVE_MS;
      const told = new Promise<string>(resolve => staller.once('room:closed', resolve));
      expect(await new Promise(resolve => waiting.emit('room:leave_unrated', resolve))).toEqual({ ok: true });
      expect(await told).toBe('Your opponent left after waiting 90 seconds for you. The game was ended and not rated.');
      expect(await secondTold).toBe('You left while waiting. The game was ended and not rated.');
      expect(server.rooms.snapshot(roomId)).toBeNull();
    } finally {
      for (const socket of sockets) socket.disconnect();
      server.io.close();
      await server.app.close();
    }
  });
});
