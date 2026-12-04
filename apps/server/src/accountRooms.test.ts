import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { io as connect, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  GameSummary,
  RoomAck,
  RoomSnapshot,
  SeatRef,
  ServerToClientEvents,
} from '@pigeon-chess/game-core';
import { createAccounts, placeholderEmail } from './accounts';
import { ABORT_WINDOW_MS, createGameServer, type GameServer } from './server';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const ORIGIN = 'http://localhost:5173';

let server: GameServer;
let url: string;
const clients: Client[] = [];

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
  for (const client of clients.splice(0)) client.disconnect();
  server.io.close();
  await server.app.close();
});

async function register(name: string): Promise<string> {
  const res = await fetch(`${url}/api/auth/sign-up/email`, {
    method: 'POST',
    headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: placeholderEmail(name), password: 'hunter2hunter2', name, username: name }),
  });
  return ((await res.json()) as { token: string }).token;
}

/** A browser tab. With a token it is signed in; without, a guest. */
async function device(token?: string): Promise<Client> {
  const socket: Client = connect(url, {
    transports: ['websocket'],
    forceNew: true,
    ...(token ? { auth: { token } } : {}),
  });
  clients.push(socket);
  await new Promise<void>(resolve => socket.once('connect', () => resolve()));
  return socket;
}

const create = (c: Client) => new Promise<RoomAck>(resolve => c.emit('room:create', resolve));
const join = (c: Client, roomId: string, token?: string) =>
  new Promise<RoomAck>(resolve => c.emit('room:join', { roomId, token }, resolve));
const list = (c: Client, seats: SeatRef[] = []) =>
  new Promise<GameSummary[]>(resolve => c.emit('room:list', seats, resolve));
const stateWhere = (c: Client, check: (snapshot: RoomSnapshot) => boolean) =>
  new Promise<RoomSnapshot>(resolve => {
    const onState = (snapshot: RoomSnapshot) => {
      if (check(snapshot)) {
        c.off('game:state', onState);
        resolve(snapshot);
      }
    };
    c.on('game:state', onState);
  });

describe('online games on accounts', () => {
  it('follow the player to another device, no seat token needed', async () => {
    const alice = await register('alice');
    const laptop = await device(alice);
    const guest = await device();

    const created = await create(laptop);
    if (!created.ok) throw new Error(created.reason);
    const named = stateWhere(laptop, snapshot => snapshot.seats.black !== 'empty');
    expect((await join(guest, created.roomId)).ok).toBe(true);
    expect((await named).names).toEqual({ white: 'alice', black: null });

    const phone = await device(alice);
    const games = await list(phone);
    expect(games).toMatchObject([{ roomId: created.roomId, color: 'white', opponentJoined: true, opponentName: null }]);

    const rejoined = await join(phone, created.roomId);
    expect(rejoined).toMatchObject({ ok: true, color: 'white' });
  });

  it('show the opponent by username', async () => {
    const alice = await device(await register('alice'));
    const bob = await device(await register('bob'));
    const created = await create(alice);
    if (!created.ok) throw new Error(created.reason);
    await join(bob, created.roomId);

    expect(await list(alice)).toMatchObject([{ opponentName: 'bob' }]);
    expect(await list(bob)).toMatchObject([{ color: 'black', opponentName: 'alice' }]);
  });

  it('link seats a browser already holds once the player signs in', async () => {
    const asGuest = await device();
    const created = await create(asGuest);
    if (!created.ok) throw new Error(created.reason);
    const seat = { roomId: created.roomId, token: created.token };

    const charlie = await register('charlie');
    const signedIn = await device(charlie);
    expect(await list(signedIn, [seat])).toMatchObject([{ roomId: created.roomId }]);

    const otherDevice = await device(charlie);
    expect(await list(otherDevice)).toMatchObject([{ roomId: created.roomId, color: 'white' }]);
  });

  it("keep other players' games private and treat a bad token as a guest", async () => {
    const alice = await device(await register('alice'));
    expect((await create(alice)).ok).toBe(true);

    const mallory = await device(await register('mallory'));
    expect(await list(mallory)).toEqual([]);

    const forged = await device('not-a-real-session');
    expect(await list(forged)).toEqual([]);
    expect((await create(forged)).ok).toBe(true);
  });

  it('do not let one account take both seats', async () => {
    const alice = await register('alice');
    const laptop = await device(alice);
    const created = await create(laptop);
    if (!created.ok) throw new Error(created.reason);

    const phone = await device(alice);
    expect(await join(phone, created.roomId)).toMatchObject({ ok: true, color: 'white' });
    expect(server.rooms.snapshot(created.roomId)?.seats.black).toBe('empty');
  });
});

describe('ranked matchmaking by time control (#255)', () => {
  const find = (c: Client, timeControl: 'bullet' | 'blitz' | 'rapid' | 'untimed') =>
    new Promise<{ ok: boolean; reason?: string }>(resolve => c.emit('match:find', { timeControl }, resolve));
  const found = (c: Client) => new Promise<RoomAck>(resolve => c.once('match:found', resolve));

  it('pairs two accounts that picked the same time control into a ranked timed room', async () => {
    const ann = await device(await register('annie'));
    const bob = await device(await register('bobby'));
    const cy = await device(await register('cyrus'));
    expect(await find(ann, 'blitz')).toEqual({ ok: true });
    // A different time control waits in its own line.
    expect(await find(cy, 'bullet')).toEqual({ ok: true });
    const annSeat = found(ann);
    const bobSeat = found(bob);
    const bobState = stateWhere(bob, s => s.seats.white !== 'empty' && s.seats.black !== 'empty');
    expect(await find(bob, 'blitz')).toEqual({ ok: true });
    const [a, b] = await Promise.all([annSeat, bobSeat]);
    expect(a).toMatchObject({ ok: true, color: 'white' });
    expect(b).toMatchObject({ ok: true, color: 'black' });
    if (!a.ok || !b.ok) throw new Error('no seat');
    expect(a.roomId).toBe(b.roomId);
    const snap = await bobState;
    expect(snap).toMatchObject({ kind: 'ranked', timeControl: 'blitz', clock: { running: 'white' } });
  });

  it('lets one account search in only one tab', async () => {
    const token = await register('annie');
    const tabA = await device(token);
    const tabB = await device(token);
    expect(await find(tabA, 'blitz')).toEqual({ ok: true });
    expect(await find(tabB, 'rapid')).toMatchObject({ ok: false });
  });

  it('drops a waiting player who disconnects', async () => {
    const ann = await device(await register('annie'));
    const bob = await device(await register('bobby'));
    await find(ann, 'bullet');
    ann.disconnect();
    await new Promise(resolve => setTimeout(resolve, 50));
    let paired = false;
    bob.once('match:found', () => { paired = true; });
    expect(await find(bob, 'bullet')).toEqual({ ok: true });
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(paired).toBe(false);
  });

  it('refuses a new search while the account is in a running timed game', async () => {
    const token = await register('annie');
    const ann = await device(token);
    const bob = await device(await register('bobby'));
    const seated = found(ann);
    await find(ann, 'blitz');
    await find(bob, 'blitz');
    await seated;
    const otherTab = await device(token);
    expect(await find(otherTab, 'blitz')).toMatchObject({ ok: false, reason: 'Finish your timed game first.' });
  });

  it('calls off a just-found ranked match, unrated, when a player backs out before anyone moves', async () => {
    const ann = await device(await register('annie'));
    const bob = await device(await register('bobby'));
    const annSeat = found(ann);
    const bobSeat = found(bob);
    await find(ann, 'blitz');
    await find(bob, 'blitz');
    const [a] = await Promise.all([annSeat, bobSeat]);
    if (!a.ok) throw new Error('no seat');
    const annClosed = new Promise<string>(resolve => ann.once('room:closed', resolve));
    // Bob presses Back at the moment the match is found.
    const cancel = await new Promise<{ ok: boolean }>(resolve => bob.emit('match:cancel', resolve));
    expect(cancel).toEqual({ ok: true });
    expect(await annClosed).toMatch(/not rated/);
    // The room is gone: no clock left running, nothing to rate.
    expect(server.rooms.summaries([{ roomId: a.roomId, token: a.token }])).toEqual([]);
    // Both can look for a new game.
    expect(await find(bob, 'blitz')).toEqual({ ok: true });
    // The server closed Ann's socket; the app reconnects, as here.
    await new Promise<void>(resolve => (ann.connected ? ann.once('disconnect', () => resolve()) : resolve()));
    const back = new Promise<void>(resolve => ann.once('connect', () => resolve()));
    ann.connect();
    await back;
    const again = found(ann);
    expect(await find(ann, 'blitz')).toEqual({ ok: true });
    expect(await again).toMatchObject({ ok: true });
  });

  it('keeps a timed ranked game going once the moment of pairing has passed', async () => {
    const ann = await device(await register('annie'));
    const bob = await device(await register('bobby'));
    const annSeat = found(ann);
    const bobSeat = found(bob);
    await find(ann, 'blitz');
    await find(bob, 'blitz');
    const [a] = await Promise.all([annSeat, bobSeat]);
    if (!a.ok) throw new Error('no seat');
    // White sat on the running clock without moving, then pressed Back.
    const realNow = Date.now.bind(Date);
    const later = vi.spyOn(Date, 'now').mockImplementation(() => realNow() + ABORT_WINDOW_MS + 1000);
    try {
      const cancel = await new Promise<{ ok: boolean; reason?: string }>(resolve => ann.emit('match:cancel', resolve));
      expect(cancel).toEqual({ ok: false, reason: 'Already matched.' });
    } finally {
      later.mockRestore();
    }
    expect(server.rooms.summaries([{ roomId: a.roomId, token: a.token }])).toHaveLength(1);
  });

  it('keeps a ranked game going once a move is made', async () => {
    const ann = await device(await register('annie'));
    const bob = await device(await register('bobby'));
    const annSeat = found(ann);
    const bobSeat = found(bob);
    await find(ann, 'untimed');
    await find(bob, 'untimed');
    const [a] = await Promise.all([annSeat, bobSeat]);
    if (!a.ok) throw new Error('no seat');
    const moved = await new Promise<{ ok: boolean }>(resolve => ann.emit('game:move', { from: 'e2', to: 'e4' }, resolve));
    expect(moved).toMatchObject({ ok: true });
    const cancel = await new Promise<{ ok: boolean; reason?: string }>(resolve => bob.emit('match:cancel', resolve));
    expect(cancel).toEqual({ ok: false, reason: 'Already matched.' });
    const summaries = server.rooms.summaries([{ roomId: a.roomId, token: a.token }]);
    expect(summaries).toHaveLength(1);
    // One ply by White is one full move in the games list.
    expect(summaries[0]).toMatchObject({ moveCount: 1, fullMoves: 1 });
  });

  it('refuses guests and lets a player cancel', async () => {
    const guest = await device();
    expect(await find(guest, 'blitz')).toMatchObject({ ok: false, reason: 'Sign in to play Ranked.' });
    const ann = await device(await register('annie'));
    const bob = await device(await register('bobby'));
    await find(ann, 'rapid');
    await new Promise<void>(resolve => ann.emit('match:cancel', () => resolve()));
    let paired = false;
    ann.once('match:found', () => { paired = true; });
    await find(bob, 'rapid');
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(paired).toBe(false);
  });
});
