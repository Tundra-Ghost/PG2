import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import webpush from 'web-push';
import type { Accounts } from './accounts';

/**
 * Turn alerts: a web push when it becomes your turn in an online game and you are
 * not in it. Off unless the player turns it on in Settings. Subscriptions are
 * kept per account, so every device the player turned it on for gets the alert.
 */

/** A browser's push subscription, as `PushSubscription.toJSON()` gives it. */
export interface PushSub {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** The VAPID key pair and contact. Fly secrets VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT. */
export interface VapidKeys {
  publicKey: string;
  privateKey: string;
  subject: string;
}

/** Most devices one account keeps. The oldest drops off. */
export const MAX_SUBS_PER_ACCOUNT = 10;
/** Shortest gap between two alerts for the same game and player. */
export const PUSH_GAP_MS = 3 * 60 * 1000;
/** A player still connected when their turn comes is checked again after this long. */
export const PUSH_RECHECK_MS = 45 * 1000;

/**
 * Only real browser push services. The server posts to the endpoint, so an
 * endpoint must never point anywhere else (an internal address, say).
 */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];

const B64URL = /^[A-Za-z0-9_-]+=*$/;

/** A clean subscription, or null when it is not one a browser would send. */
export function cleanSub(raw: unknown): PushSub | null {
  if (!raw || typeof raw !== 'object') return null;
  const { endpoint, keys } = raw as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof endpoint !== 'string' || endpoint.length > 1000) return null;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.port !== '' || url.username || url.password) return null;
  if (!PUSH_HOSTS.some(host => host.test(url.hostname))) return null;
  const p256dh = keys?.p256dh;
  const auth = keys?.auth;
  if (typeof p256dh !== 'string' || typeof auth !== 'string') return null;
  if (p256dh.length > 200 || auth.length > 100 || !B64URL.test(p256dh) || !B64URL.test(auth)) return null;
  return { endpoint, keys: { p256dh, auth } };
}

export interface PushStore {
  add(userId: string, sub: PushSub): void;
  remove(userId: string, endpoint: string): void;
  /** Drops a dead endpoint, whoever it belongs to (the push service said it is gone). */
  drop(endpoint: string): void;
  list(userId: string): PushSub[];
}

export function createPushStore(db: DatabaseSync): PushStore {
  db.exec(`CREATE TABLE IF NOT EXISTS push_subscription (
    endpoint TEXT PRIMARY KEY,
    userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    createdAt INTEGER NOT NULL
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS push_subscription_user ON push_subscription(userId)');
  // One endpoint is one browser: signing in to another account there moves it.
  const upsert = db.prepare(`INSERT INTO push_subscription (endpoint, userId, p256dh, auth, createdAt) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET userId = excluded.userId, p256dh = excluded.p256dh, auth = excluded.auth, createdAt = excluded.createdAt`);
  const byUser = db.prepare('SELECT endpoint, p256dh, auth FROM push_subscription WHERE userId = ? ORDER BY createdAt DESC, rowid DESC');
  const removeOne = db.prepare('DELETE FROM push_subscription WHERE userId = ? AND endpoint = ?');
  const dropOne = db.prepare('DELETE FROM push_subscription WHERE endpoint = ?');
  const list = (userId: string): PushSub[] =>
    (byUser.all(userId) as { endpoint: string; p256dh: string; auth: string }[]).map(row => ({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }));
  return {
    add(userId, sub) {
      upsert.run(sub.endpoint, userId, sub.keys.p256dh, sub.keys.auth, Date.now());
      for (const old of list(userId).slice(MAX_SUBS_PER_ACCOUNT)) dropOne.run(old.endpoint);
    },
    remove: (userId, endpoint) => void removeOne.run(userId, endpoint),
    drop: endpoint => void dropOne.run(endpoint),
    list,
  };
}

/** What a turn alert says, and where a tap goes. */
export interface TurnAlert {
  title: string;
  body: string;
  /** Relative to the game's folder, e.g. "online?room=ABCDE". */
  url: string;
  /** One alert per game on screen: a newer one replaces it. */
  tag: string;
}

/** Sends one push. `gone`: the subscription is dead and should be dropped. */
export type PushSender = (sub: PushSub, alert: TurnAlert) => Promise<{ gone: boolean }>;

export function webPushSender(vapid: VapidKeys): PushSender {
  return async (sub, alert) => {
    try {
      await webpush.sendNotification(sub, JSON.stringify(alert), {
        vapidDetails: vapid,
        // A turn alert is stale after a day; the game list shows the turn anyway.
        TTL: 24 * 60 * 60,
        urgency: 'normal',
        topic: alert.tag.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32),
      });
      return { gone: false };
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      return { gone: status === 404 || status === 410 };
    }
  };
}

/** The alert for "it is your turn in this room". Never names the opponent: a lock screen is public. */
export function turnAlert(roomId: string): TurnAlert {
  return { title: 'Pigeon Chess', body: 'Opponent moved. Your turn.', url: `online?room=${encodeURIComponent(roomId)}`, tag: `turn-${roomId}` };
}

/** Sends turn alerts, at most one per game and player every PUSH_GAP_MS. */
export class TurnNotifier {
  private last = new Map<string, number>();

  constructor(
    private readonly store: PushStore,
    private readonly send: PushSender,
    private readonly now: () => number = Date.now,
  ) {}

  /** True when an alert went out (to at least one device). */
  async notify(userId: string, roomId: string): Promise<boolean> {
    const key = `${roomId}:${userId}`;
    const now = this.now();
    const last = this.last.get(key);
    if (last !== undefined && now - last < PUSH_GAP_MS) return false;
    const subs = this.store.list(userId);
    if (subs.length === 0) return false;
    this.last.set(key, now);
    this.prune(now);
    const alert = turnAlert(roomId);
    const results = await Promise.all(subs.map(sub => this.send(sub, alert).catch(() => ({ gone: false }))));
    results.forEach((result, i) => {
      if (result.gone) this.store.drop(subs[i].endpoint);
    });
    return true;
  }

  private prune(now: number): void {
    if (this.last.size < 5000) return;
    for (const [key, at] of this.last) if (now - at >= PUSH_GAP_MS) this.last.delete(key);
  }
}

/** VAPID keys from the environment, or null (turn alerts off) when any is missing. */
export function vapidFrom(env: Record<string, string | undefined>): VapidKeys | null {
  const publicKey = env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = env.VAPID_PRIVATE_KEY?.trim();
  const subject = env.VAPID_SUBJECT?.trim();
  if (!publicKey || !privateKey || !subject) return null;
  return { publicKey, privateKey, subject };
}

export function registerPushRoutes(app: FastifyInstance, accounts: Accounts | null, store: PushStore | null, publicKey: string | null): void {
  // The client asks first, so it can hide the switch on a server without keys.
  app.get('/api/push/key', async () => ({ key: accounts && store ? publicKey : null }));
  if (!accounts || !store || !publicKey) return;

  app.post('/api/push/subscribe', { bodyLimit: 4 * 1024 }, async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    const sub = cleanSub((request.body as { subscription?: unknown } | undefined)?.subscription);
    if (!sub) return reply.status(400).send({ error: 'That is not a push subscription.' });
    store.add(userId, sub);
    return { ok: true };
  });

  app.post('/api/push/unsubscribe', { bodyLimit: 4 * 1024 }, async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    const endpoint = (request.body as { endpoint?: unknown } | undefined)?.endpoint;
    if (typeof endpoint !== 'string' || endpoint.length > 1000) return reply.status(400).send({ error: 'Missing endpoint.' });
    store.remove(userId, endpoint);
    return { ok: true };
  });
}
