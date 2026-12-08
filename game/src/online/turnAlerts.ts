import { apiCall } from './account';

/**
 * Turn alerts: a notice when it is your turn in an online game and you are not in it.
 * Off by default. The service worker (public/sw.js) is registered on every built page for
 * offline play (offline.ts); alerts only subscribe to push when the player turns them on.
 */

/**
 * - `ok`: this browser can do it.
 * - `home-screen`: an iPhone or iPad browser tab. Web push only works from the Home Screen app there.
 * - `blocked`: the player said no to notifications for this site before; only the browser can undo that.
 * - `unsupported`: no web push in this browser.
 */
export type AlertSupport = 'ok' | 'home-screen' | 'blocked' | 'unsupported';

interface Env {
  hasServiceWorker: boolean;
  hasPush: boolean;
  permission: NotificationPermission | null;
  userAgent: string;
  maxTouchPoints: number;
  standalone: boolean;
}

function readEnv(): Env {
  const nav = typeof navigator === 'undefined' ? null : navigator;
  const win = typeof window === 'undefined' ? null : window;
  return {
    hasServiceWorker: Boolean(nav && 'serviceWorker' in nav),
    hasPush: Boolean(win && 'PushManager' in win),
    permission: win && 'Notification' in win ? Notification.permission : null,
    userAgent: nav?.userAgent ?? '',
    maxTouchPoints: nav?.maxTouchPoints ?? 0,
    standalone: Boolean(
      (win?.matchMedia?.('(display-mode: standalone)').matches ?? false) || (nav as { standalone?: boolean } | null)?.standalone,
    ),
  };
}

/** iPhone, iPad (which says "Macintosh" but has touch). */
export function isAppleMobile(env: Pick<Env, 'userAgent' | 'maxTouchPoints'>): boolean {
  return /iPhone|iPad|iPod/.test(env.userAgent) || (/Macintosh/.test(env.userAgent) && env.maxTouchPoints > 1);
}

export function alertSupport(env: Env = readEnv()): AlertSupport {
  // Safari on iOS has no push in a tab at all, so check this before the feature test.
  if (isAppleMobile(env) && !env.standalone) return 'home-screen';
  if (!env.hasServiceWorker || !env.hasPush || env.permission === null) return 'unsupported';
  if (env.permission === 'denied') return 'blocked';
  return 'ok';
}

/** What the Settings row says when the switch cannot be turned on here. */
export function supportNote(support: AlertSupport): string | null {
  switch (support) {
    case 'home-screen':
      return 'On iPhone and iPad, add the game to your Home Screen first (Share, then Add to Home Screen), and open it from there.';
    case 'blocked':
      return 'Notifications are blocked for this site. Allow them in your browser settings, then try again.';
    case 'unsupported':
      return 'This browser cannot show turn alerts.';
    default:
      return null;
  }
}

/** The VAPID public key (base64url) as the bytes PushManager wants. */
export function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** The server's public key, or null when turn alerts are off there (or it cannot be reached). */
export async function fetchTurnAlertKey(): Promise<string | null> {
  try {
    const res = await apiCall('/api/push/key');
    if (!res.ok) return null;
    const { key } = (await res.json()) as { key?: unknown };
    return typeof key === 'string' && key ? key : null;
  } catch {
    return null;
  }
}

async function registration(): Promise<ServiceWorkerRegistration> {
  // Relative to the page, so it works under /play/ and on the dev server alike.
  await navigator.serviceWorker.register('sw.js');
  return navigator.serviceWorker.ready;
}

export type EnableResult = { ok: true } | { ok: false; reason: string };

/**
 * Turns alerts on for this device: asks for permission, subscribes, and tells the server.
 * Call it straight from a tap, with the key fetched beforehand: the permission question
 * needs the tap, and Safari forgets the tap after an await.
 */
export async function enableTurnAlerts(key: string): Promise<EnableResult> {
  const support = alertSupport();
  if (support !== 'ok') return { ok: false, reason: supportNote(support)! };
  // First, while the tap still counts.
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, reason: 'Notifications were not allowed, so turn alerts stay off.' };
  return subscribe(key);
}

/** Said when the server has no keys yet. */
export const NOT_AVAILABLE = 'Turn alerts are not available yet. Try again later.';

async function subscribe(key: string): Promise<EnableResult> {
  try {
    const reg = await registration();
    let sub = await reg.pushManager.getSubscription();
    // A subscription made with another key cannot be used: start again.
    const current = sub?.options.applicationServerKey;
    if (sub && current && btoa(String.fromCharCode(...new Uint8Array(current))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') !== key.replace(/=+$/, '')) {
      await sub.unsubscribe();
      sub = null;
    }
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
    const res = await apiCall('/api/push/subscribe', { body: { subscription: sub.toJSON() } });
    if (!res.ok) return { ok: false, reason: res.status === 401 ? 'Sign in to get turn alerts.' : 'Could not reach the server. Try again later.' };
    return { ok: true };
  } catch {
    return { ok: false, reason: 'Could not turn on alerts in this browser.' };
  }
}

/** Re-sends this device's subscription (it can change). Quiet: never asks for permission. */
export async function refreshTurnAlerts(): Promise<void> {
  if (alertSupport() !== 'ok' || Notification.permission !== 'granted') return;
  const key = await fetchTurnAlertKey();
  if (key) await subscribe(key).catch(() => undefined);
}

/** Turns alerts off for this device. */
export async function disableTurnAlerts(): Promise<void> {
  try {
    if (!('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration('sw.js');
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await apiCall('/api/push/unsubscribe', { body: { endpoint: sub.endpoint } }).catch(() => undefined);
    await sub.unsubscribe();
  } catch {
    // Nothing to undo.
  }
}

/** The room code in an alert's address ("online?room=ABCDE"), or null. */
export function roomFromAlertUrl(url: string): string | null {
  const match = /^online\?(.*)$/.exec(url);
  if (!match) return null;
  const room = new URLSearchParams(match[1]).get('room');
  return room && /^[A-Z0-9]{4,8}$/.test(room) ? room : null;
}
