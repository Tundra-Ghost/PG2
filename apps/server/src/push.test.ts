import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import webpush from 'web-push';
import { io as connect, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, RoomAck, ServerToClientEvents } from '@pigeon-chess/game-core';
import { createAccounts, placeholderEmail } from './accounts';
import { createGameServer, type GameServer } from './server';
import {
  cleanSub,
  createPushStore,
  MAX_SUBS_PER_ACCOUNT,
  PUSH_GAP_MS,
  TurnNotifier,
  turnAlert,
  vapidFrom,
  type PushSub,
  type TurnAlert,
} from './push';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;
const ORIGIN = 'http://localhost:5173';

const sub = (n: number, host = 'fcm.googleapis.com'): PushSub => ({
  endpoint: `https://${host}/fcm/send/device-${n}`,
  keys: { p256dh: `BKey${n}abc_-`, auth: `auth${n}` },
});

function userDb(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE user (id TEXT PRIMARY KEY)');
  db.exec("INSERT INTO user (id) VALUES ('u1'), ('u2')");
  return db;
}

describe('cleanSub', () => {
  it('takes the push services browsers use', () => {
    for (const host of ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com', 'api.push.apple.com', 'wns2-by3p.notify.windows.com']) {
      expect(cleanSub(sub(1, host)), host).not.toBeNull();
    }
  });

  it('refuses anything the server should not post to', () => {
    for (const endpoint of [
      'http://fcm.googleapis.com/x',
      'https://localhost/x',
      'https://169.254.169.254/latest',
      'https://fcm.googleapis.com.evil.example/x',
      'https://evil.example/fcm.googleapis.com',
      'https://fcm.googleapis.com:8443/x',
      'https://user:pass@fcm.googleapis.com/x',
      'not a url',
    ]) {
      expect(cleanSub({ ...sub(1), endpoint }), endpoint).toBeNull();
    }
    expect(cleanSub({ endpoint: sub(1).endpoint })).toBeNull();
    expect(cleanSub({ ...sub(1), keys: { p256dh: 'has spaces', auth: 'a' } })).toBeNull();
    expect(cleanSub(null)).toBeNull();
    expect(cleanSub('x')).toBeNull();
  });
});

describe('push store', () => {
  it('keeps subscriptions per account and moves a browser to the account that signs in there', () => {
    const store = createPushStore(userDb());
    store.add('u1', sub(1));
    store.add('u1', sub(2));
    store.add('u2', sub(3));
    expect(store.list('u1').map(s => s.endpoint).sort()).toEqual([sub(1).endpoint, sub(2).endpoint]);
    store.add('u2', sub(1));
    expect(store.list('u1').map(s => s.endpoint)).toEqual([sub(2).endpoint]);
    store.remove('u1', sub(3).endpoint); // Not u1's: nothing happens.
    expect(store.list('u2')).toHaveLength(2);
    store.drop(sub(3).endpoint);
    expect(store.list('u2').map(s => s.endpoint)).toEqual([sub(1).endpoint]);
  });

  it(`keeps at most ${MAX_SUBS_PER_ACCOUNT} devices per account, newest first`, () => {
    const store = createPushStore(userDb());
    for (let n = 0; n < MAX_SUBS_PER_ACCOUNT + 3; n++) store.add('u1', sub(n));
    const kept = store.list('u1');
    expect(kept).toHaveLength(MAX_SUBS_PER_ACCOUNT);
    expect(kept[0].endpoint).toBe(sub(MAX_SUBS_PER_ACCOUNT + 2).endpoint);
  });
});

describe('TurnNotifier', () => {
  it('sends one short alert per game, at most once per gap, and drops dead devices', async () => {
    const store = createPushStore(userDb());
    store.add('u1', sub(1));
    store.add('u1', sub(2));
    let now = 1_000_000;
    const sent: [string, TurnAlert][] = [];
    const notifier = new TurnNotifier(store, async (s, alert) => {
      sent.push([s.endpoint, alert]);
      return { gone: s.endpoint === sub(2).endpoint };
    }, () => now);

    expect(await notifier.notify('u1', 'ABCDE')).toBe(true);
    expect(sent).toHaveLength(2);
    expect(sent[0][1]).toEqual({ title: 'Pigeon Chess', body: 'Opponent moved. Your turn.', url: 'online?room=ABCDE', tag: 'turn-ABCDE' });
    // The dead device is gone.
    expect(store.list('u1').map(s => s.endpoint)).toEqual([sub(1).endpoint]);

    now += PUSH_GAP_MS - 1;
    expect(await notifier.notify('u1', 'ABCDE')).toBe(false);
    // Another game is its own limit.
    expect(await notifier.notify('u1', 'FGHJK')).toBe(true);
    now += 1;
    expect(await notifier.notify('u1', 'ABCDE')).toBe(true);
    // Nobody to tell.
    expect(await notifier.notify('u2', 'ABCDE')).toBe(false);
  });

  it('never names the opponent', () => {
    expect(JSON.stringify(turnAlert('ABCDE'))).not.toMatch(/—/);
    expect(turnAlert('ABCDE').body).toBe('Opponent moved. Your turn.');
  });

  it('a failing send does not throw', async () => {
    const store = createPushStore(userDb());
    store.add('u1', sub(1));
    const notifier = new TurnNotifier(store, async () => { throw new Error('network'); });
    await expect(notifier.notify('u1', 'ABCDE')).resolves.toBe(true);
    expect(store.list('u1')).toHaveLength(1);
  });
});

describe('vapidFrom', () => {
  it('needs all three settings', () => {
    expect(vapidFrom({})).toBeNull();
    expect(vapidFrom({ VAPID_PUBLIC_KEY: 'a', VAPID_PRIVATE_KEY: 'b' })).toBeNull();
    expect(vapidFrom({ VAPID_PUBLIC_KEY: 'a', VAPID_PRIVATE_KEY: 'b', VAPID_SUBJECT: 'mailto:x@example.com' })).toEqual({ publicKey: 'a', privateKey: 'b', subject: 'mailto:x@example.com' });
  });
});

describe('turn alerts on the server', () => {
  // A key pair made here, for tests only. Never a real one.
  const keys = webpush.generateVAPIDKeys();
  let server: GameServer;
  let url: string;
  const clients: Client[] = [];
  const sent: [string, TurnAlert][] = [];
  const RECHECK = 150;

  async function start(withKeys = true) {
    const accounts = await createAccounts({ dbPath: ':memory:', secret: 'test-secret-that-is-at-least-32-characters-long', baseURL: 'http://127.0.0.1', trustedOrigins: [ORIGIN] });
    server = createGameServer({
      corsOrigin: [ORIGIN],
      accounts,
      pushRecheckMs: RECHECK,
      vapid: withKeys ? { ...keys, subject: 'mailto:test@example.com' } : null,
      pushSender: async (s, alert) => {
        sent.push([s.endpoint, alert]);
        return { gone: false };
      },
    });
    server.app.addHook('onClose', async () => accounts.close());
    await server.app.listen({ port: 0, host: '127.0.0.1' });
    const address = server.app.server.address();
    if (!address || typeof address === 'string') throw new Error('no port');
    url = `http://127.0.0.1:${address.port}`;
  }

  beforeEach(() => {
    sent.length = 0;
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

  const post = (path: string, body: unknown, token?: string) =>
    fetch(url + path, {
      method: 'POST',
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });

  async function device(token?: string): Promise<Client> {
    const socket: Client = connect(url, { transports: ['websocket'], forceNew: true, ...(token ? { auth: { token } } : {}) });
    clients.push(socket);
    await new Promise<void>(resolve => socket.once('connect', () => resolve()));
    return socket;
  }
  const create = (c: Client) => new Promise<RoomAck>(resolve => c.emit('room:create', resolve));
  const join = (c: Client, roomId: string) => new Promise<RoomAck>(resolve => c.emit('room:join', { roomId }, resolve));
  const move = (c: Client, from: string, to: string) =>
    new Promise<{ ok: boolean }>(resolve => c.emit('game:move', { from, to } as never, resolve));
  const until = async (check: () => boolean) => {
    for (let i = 0; i < 100 && !check(); i++) await new Promise(resolve => setTimeout(resolve, 20));
  };

  it('hands out the public key, and only signed-in players can subscribe', async () => {
    await start();
    expect(await (await fetch(`${url}/api/push/key`)).json()).toEqual({ key: keys.publicKey });
    expect((await post('/api/push/subscribe', { subscription: sub(1) })).status).toBe(401);
    const token = await register('alice');
    expect((await post('/api/push/subscribe', { subscription: { endpoint: 'https://evil.example/x', keys: sub(1).keys } }, token)).status).toBe(400);
    expect((await post('/api/push/subscribe', { subscription: sub(1) }, token)).status).toBe(200);
    expect((await post('/api/push/unsubscribe', { endpoint: sub(1).endpoint }, token)).status).toBe(200);
  });

  it('is off without keys: no key, no subscribe route', async () => {
    await start(false);
    expect(await (await fetch(`${url}/api/push/key`)).json()).toEqual({ key: null });
    const token = await register('alice');
    expect((await post('/api/push/subscribe', { subscription: sub(1) }, token)).status).toBe(404);
  });

  it('alerts a player who left the game when the opponent moves, not one who is still in it', async () => {
    await start();
    const aliceToken = await register('alice');
    const bobToken = await register('bob');
    expect((await post('/api/push/subscribe', { subscription: sub(1) }, aliceToken)).status).toBe(200);
    expect((await post('/api/push/subscribe', { subscription: sub(2) }, bobToken)).status).toBe(200);

    const alice = await device(aliceToken);
    const bob = await device(bobToken);
    const created = await create(alice);
    if (!created.ok) throw new Error(created.reason);
    expect((await join(bob, created.roomId)).ok).toBe(true);

    // Both are in the game: White moves, Black is connected, so no alert yet.
    expect((await move(alice, 'e2', 'e4')).ok).toBe(true);
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(sent).toEqual([]);

    // Alice leaves. Bob moves: it is Alice's turn and she is away.
    alice.disconnect();
    await until(() => server.rooms.turnSeat(created.roomId) !== null);
    await new Promise(resolve => setTimeout(resolve, 100));
    expect((await move(bob, 'e7', 'e5')).ok).toBe(true);
    await until(() => sent.length > 0);
    expect(sent).toEqual([[sub(1).endpoint, turnAlert(created.roomId)]]);
  });

  it('checks again a little later on a player who was still connected', async () => {
    await start();
    const aliceToken = await register('alice');
    const bobToken = await register('bob');
    await post('/api/push/subscribe', { subscription: sub(1) }, aliceToken);
    await post('/api/push/subscribe', { subscription: sub(2) }, bobToken);
    const alice = await device(aliceToken);
    const bob = await device(bobToken);
    const created = await create(alice);
    if (!created.ok) throw new Error(created.reason);
    await join(bob, created.roomId);
    await move(alice, 'e2', 'e4');
    // Bob moves while Alice is still connected; then her phone drops the connection.
    await move(bob, 'e7', 'e5');
    alice.disconnect();
    await until(() => sent.length > 0);
    expect(sent).toEqual([[sub(1).endpoint, turnAlert(created.roomId)]]);
  });

  it('keeps checking for a while: a phone that drops its connection later still gets the alert', async () => {
    await start();
    const aliceToken = await register('alice');
    const bobToken = await register('bob');
    await post('/api/push/subscribe', { subscription: sub(1) }, aliceToken);
    const alice = await device(aliceToken);
    const bob = await device(bobToken);
    const created = await create(alice);
    if (!created.ok) throw new Error(created.reason);
    await join(bob, created.roomId);
    await move(alice, 'e2', 'e4');
    await move(bob, 'e7', 'e5');
    // Past the first check, still connected: nothing yet.
    await new Promise(resolve => setTimeout(resolve, RECHECK * 1.5));
    expect(sent).toEqual([]);
    alice.disconnect();
    await until(() => sent.length > 0);
    expect(sent).toEqual([[sub(1).endpoint, turnAlert(created.roomId)]]);
  });

  it('stays quiet when the player moved before the recheck', async () => {
    await start();
    const aliceToken = await register('alice');
    const bobToken = await register('bob');
    await post('/api/push/subscribe', { subscription: sub(1) }, aliceToken);
    const alice = await device(aliceToken);
    const bob = await device(bobToken);
    const created = await create(alice);
    if (!created.ok) throw new Error(created.reason);
    await join(bob, created.roomId);
    await move(alice, 'e2', 'e4');
    await move(bob, 'e7', 'e5');
    await move(alice, 'g1', 'f3');
    alice.disconnect();
    await new Promise(resolve => setTimeout(resolve, RECHECK * 3));
    expect(sent).toEqual([]);
  });
});
