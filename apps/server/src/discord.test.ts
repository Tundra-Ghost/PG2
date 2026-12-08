import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAccounts, placeholderEmail, type Accounts } from './accounts';
import { discordSettingsFrom, safeReturnURL, usernameForNewUser } from './discord';
import { createGameServer, type GameServer } from './server';

const ORIGIN = 'http://localhost:5173';
const GAME = `${ORIGIN}/`;

let server: GameServer | null = null;
let accounts: Accounts;
let url: string;

/** Fake Discord users by OAuth code. The code the test "approves" decides who comes back. */
const discordUsers = new Map<string, { id: string; username: string }>();
const realFetch = globalThis.fetch;

async function start(discord: boolean, extra: Partial<Parameters<typeof createGameServer>[0]> = {}) {
  accounts = await createAccounts({
    dbPath: ':memory:',
    secret: 'test-secret-that-is-at-least-32-characters-long',
    baseURL: 'http://127.0.0.1',
    trustedOrigins: [ORIGIN],
    discord: discord ? { clientId: 'client-id', clientSecret: 'client-secret' } : null,
  });
  server = createGameServer({ corsOrigin: [ORIGIN], accounts, ...extra });
  server.app.addHook('onClose', async () => accounts.close());
  await server.app.listen({ port: 0, host: '127.0.0.1' });
  const address = server.app.server.address();
  if (!address || typeof address === 'string') throw new Error('no port');
  url = `http://127.0.0.1:${address.port}`;
}

beforeEach(() => {
  discordUsers.clear();
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const target = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (target.startsWith('https://discord.com/api/oauth2/token')) {
      const body = new URLSearchParams(String(init?.body ?? ''));
      const code = body.get('code') ?? '';
      if (!discordUsers.has(code)) return new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 });
      return Response.json({ access_token: `token-${code}`, token_type: 'Bearer', expires_in: 3600, scope: 'identify' });
    }
    if (target.startsWith('https://discord.com/api/users/@me')) {
      const auth = new Headers(init?.headers).get('authorization') ?? '';
      const user = discordUsers.get(auth.replace('Bearer token-', ''));
      return user ? Response.json({ ...user, global_name: `${user.username} Global`, avatar: null, discriminator: '0' }) : new Response('', { status: 401 });
    }
    if (target.startsWith('https://')) throw new Error(`unexpected outside call: ${target}`);
    return realFetch(input, init);
  });
});

afterEach(async () => {
  vi.restoreAllMocks();
  if (!server) return;
  server.io.close();
  await server.app.close();
  server = null;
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

async function register(name: string, password = 'hunter2hunter2') {
  const res = await call('/api/auth/sign-up/email', { body: { email: placeholderEmail(name), password, name, username: name } });
  return ((await res.json()) as { token: string }).token;
}

/** A tiny cookie jar: what a browser would keep for the server's own site. */
class Jar {
  private readonly cookies = new Map<string, string>();
  take(res: Response) {
    for (const line of res.headers.getSetCookie()) {
      const [pair, ...attrs] = line.split(';');
      const [name, ...rest] = pair.split('=');
      const value = rest.join('=');
      if (attrs.some(a => /max-age=0/i.test(a.trim())) || value === '') this.cookies.delete(name.trim());
      else this.cookies.set(name.trim(), value);
    }
  }
  header() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  }
}

async function get(path: string, jar: Jar) {
  const res = await fetch(url + path, { redirect: 'manual', headers: { cookie: jar.header() } });
  jar.take(res);
  return res;
}

/** The path and query of a redirect to this server (Better Auth writes absolute URLs on its baseURL). */
function local(location: string) {
  const parsed = new URL(location);
  return parsed.pathname + parsed.search;
}

/**
 * Runs the browser side of the Discord flow: open start, "approve" on Discord as `discordCode`, follow the
 * callback and finish pages. Returns the fragment the game is sent back with.
 */
async function discordFlow(startPath: string, discordCode: string | null) {
  const jar = new Jar();
  const started = await get(startPath, jar);
  expect(started.status).toBe(302);
  const toDiscord = new URL(started.headers.get('location')!);
  expect(toDiscord.origin).toBe('https://discord.com');
  expect(toDiscord.searchParams.get('scope')).toBe('identify');
  const state = toDiscord.searchParams.get('state')!;
  const callback =
    discordCode === null
      ? `/api/auth/callback/discord?error=access_denied&state=${state}`
      : `/api/auth/callback/discord?code=${discordCode}&state=${state}`;
  const back = await get(callback, jar);
  expect(back.status).toBe(302);
  const finished = await get(local(back.headers.get('location')!), jar);
  expect(finished.status).toBe(302);
  const location = finished.headers.get('location')!;
  expect(location.startsWith(GAME + '#')).toBe(true);
  return Object.fromEntries(new URLSearchParams(location.slice(GAME.length + 1)));
}

/** The tab's secret for one trip. Tests use one fixed value unless they check a mismatch. */
const NONCE = 'test-nonce-0123456789';
const signInPath = (name = '', nonce = NONCE) =>
  `/api/account/discord/start?${new URLSearchParams({ returnTo: GAME, name, nonce })}`;

async function linkPath(token: string) {
  const res = await call('/api/account/discord/link', { body: { returnTo: GAME, nonce: NONCE }, token });
  expect(res.status).toBe(200);
  return local(((await res.json()) as { url: string }).url);
}

async function exchange(code: string, nonce = NONCE) {
  const res = await call('/api/account/discord/exchange', { body: { code, nonce } });
  return { status: res.status, body: (await res.json()) as { token?: string; user?: { username: string; id: string } } };
}

async function links(token: string) {
  return (await (await call('/api/account/links', { token })).json()) as {
    discord: { username: string } | null;
    hasPassword: boolean;
  };
}

describe('Discord settings', () => {
  it('is off unless both secrets are set', () => {
    expect(discordSettingsFrom({})).toBeNull();
    expect(discordSettingsFrom({ DISCORD_CLIENT_ID: '1' })).toBeNull();
    expect(discordSettingsFrom({ DISCORD_CLIENT_ID: ' 1 ', DISCORD_CLIENT_SECRET: 's' })).toEqual({ clientId: '1', clientSecret: 's' });
  });

  it('only sends players back to the game sites', () => {
    expect(safeReturnURL('http://localhost:5173/PG2/?x=1#y', [ORIGIN])).toBe('http://localhost:5173/PG2/');
    expect(safeReturnURL('https://evil.example/', [ORIGIN])).toBeNull();
    expect(safeReturnURL('javascript:alert(1)', [ORIGIN])).toBeNull();
    expect(safeReturnURL(42, [ORIGIN])).toBeNull();
  });
});

describe('Discord off', () => {
  beforeEach(() => start(false));

  it('hides Discord and refuses its routes without crashing', async () => {
    expect(await (await call('/api/account/features')).json()).toEqual({ discord: false, email: false, discordRole: false });
    expect((await call(signInPath())).status).toBe(404);
    const token = await register('plain');
    expect((await call('/api/account/discord/link', { body: { returnTo: GAME, nonce: NONCE }, token })).status).toBe(404);
    expect(await links(token)).toEqual({ discord: null, hasPassword: true });
  });
});

describe('Discord on', () => {
  beforeEach(() => start(true));

  it('says Discord is available', async () => {
    expect(await (await call('/api/account/features')).json()).toEqual({ discord: true, email: false, discordRole: false });
  });

  it('says the linked role is on only with its settings, and the job gives it after a link', async () => {
    server!.io.close();
    await server!.app.close();
    const calls: string[] = [];
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval'] });
    try {
      await start(true, {
        discordRole: { botToken: 'bot', guildId: '111111111111111111', roleId: '222222222222222222' },
        discordFetch: async (target, init) => {
          calls.push(`${init.method} ${target}`);
          return new Response(null, { status: 204 });
        },
      });
      expect(await (await call('/api/account/features')).json()).toEqual({ discord: true, email: false, discordRole: true });
      accounts.db.prepare("INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('u-x', 'x', 'x@players.pigeon-chess.invalid', 0, 0, 0)").run();
      accounts.db.prepare("INSERT INTO account (id, accountId, providerId, userId, createdAt, updatedAt) VALUES ('x', '999999999999999999', 'discord', 'u-x', 0, 0)").run();
      await vi.advanceTimersByTimeAsync(31_000);
      expect(calls).toEqual(['PUT https://discord.com/api/v10/guilds/111111111111111111/members/999999999999999999/roles/222222222222222222']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('signs a guest up with Discord under their guest name, never the Discord name', async () => {
    discordUsers.set('c1', { id: '1001', username: 'secretdiscordname' });
    const back = await discordFlow(signInPath('BraveFalcon1234'), 'c1');
    expect(back['discord-code']).toBeTruthy();
    const { status, body } = await exchange(back['discord-code']);
    expect(status).toBe(200);
    expect(body.user?.username).toBe('bravefalcon1234');

    // The token works as a normal session.
    const session = (await (await call('/api/auth/get-session', { token: body.token })).json()) as {
      user: { username: string; name: string; email: string; image: unknown };
    };
    expect(session.user.username).toBe('bravefalcon1234');
    expect(JSON.stringify(session)).not.toContain('secretdiscordname');
    expect(session.user.email).toBe(placeholderEmail('bravefalcon1234'));

    // Only the player sees their Discord name.
    expect(await links(body.token!)).toEqual({ discord: { username: 'secretdiscordname' }, hasPassword: false });
    expect((await call('/api/account/links')).status).toBe(401);

    // The code works once.
    expect((await exchange(back['discord-code'])).status).toBe(400);
  });

  it('signs the same Discord account back into the same account', async () => {
    discordUsers.set('c1', { id: '1001', username: 'alpha' });
    const first = await exchange((await discordFlow(signInPath('alpha_guest'), 'c1'))['discord-code']);
    const second = await exchange((await discordFlow(signInPath('other_name'), 'c1'))['discord-code']);
    expect(second.body.user).toEqual(first.body.user);
  });

  it('gives a taken or invalid guest name a fresh pigeon name', async () => {
    await register('taken');
    discordUsers.set('c1', { id: '1001', username: 'a' });
    discordUsers.set('c2', { id: '1002', username: 'b' });
    const taken = await exchange((await discordFlow(signInPath('taken'), 'c1'))['discord-code']);
    expect(taken.body.user?.username).toMatch(/^pigeon\d{6}$/);
    const invalid = await exchange((await discordFlow(signInPath('no spaces!'), 'c2'))['discord-code']);
    expect(invalid.body.user?.username).toMatch(/^pigeon\d{6}$/);
  });

  it('links Discord to a signed-in player, then signs in with it', async () => {
    const token = await register('linker');
    discordUsers.set('c1', { id: '2002', username: 'linkerdiscord' });
    const back = await discordFlow(await linkPath(token), 'c1');
    expect(back).toEqual({ 'discord-linked': NONCE });
    expect(await links(token)).toEqual({ discord: { username: 'linkerdiscord' }, hasPassword: true });

    const signedIn = await exchange((await discordFlow(signInPath('whatever'), 'c1'))['discord-code']);
    expect(signedIn.body.user?.username).toBe('linker');
  });

  it('will not link a Discord account that belongs to someone else', async () => {
    discordUsers.set('c1', { id: '3003', username: 'shared' });
    await exchange((await discordFlow(signInPath('first'), 'c1'))['discord-code']);
    const token = await register('second');
    const back = await discordFlow(await linkPath(token), 'c1');
    expect(back['discord-error']).toBe('taken');
    expect((await links(token)).discord).toBeNull();
  });

  it('refuses link tickets that are reused, expired or made without a session', async () => {
    expect((await call('/api/account/discord/link', { body: { returnTo: GAME, nonce: NONCE } })).status).toBe(401);
    const token = await register('ticket');
    expect((await call('/api/account/discord/link', { body: { returnTo: 'https://evil.example/', nonce: NONCE }, token })).status).toBe(400);
    expect((await call('/api/account/discord/link', { body: { returnTo: GAME }, token })).status).toBe(400);
    const path = await linkPath(token);
    discordUsers.set('c1', { id: '4004', username: 'x' });
    await discordFlow(path, 'c1');
    expect((await fetch(url + path, { redirect: 'manual' })).status).toBe(400);
  });

  it('expires one-time codes after two minutes', async () => {
    discordUsers.set('c1', { id: '5005', username: 'slow' });
    const back = await discordFlow(signInPath('slowpoke'), 'c1');
    const realNow = Date.now;
    vi.spyOn(Date, 'now').mockReturnValue(realNow() + 3 * 60 * 1000);
    expect((await exchange(back['discord-code'])).status).toBe(400);
  });

  it('sends a cancelled sign-in back to the game with a message', async () => {
    const back = await discordFlow(signInPath(), null);
    // Only a short code comes back; the game holds the words, so a link can't put text on screen.
    expect(back['discord-error']).toBe('cancelled');
  });

  it('only finishes a sign-in in the browser that started it', async () => {
    discordUsers.set('c1', { id: '8008', username: 'attacker' });
    // Someone runs the flow and sends the code on: without their nonce it does nothing.
    const back = await discordFlow(signInPath('attacker'), 'c1');
    expect((await exchange(back['discord-code'], 'some-other-nonce-123')).status).toBe(400);
    expect((await exchange(back['discord-code'])).status).toBe(400);
    expect((await call(`/api/account/discord/start?${new URLSearchParams({ returnTo: GAME })}`)).status).toBe(400);
  });

  it('sends a lost OAuth state back to the game instead of a bare error page', async () => {
    const jar = new Jar();
    const lost = await get('/api/auth/callback/discord?code=c1&state=nope', jar);
    expect(lost.status).toBe(302);
    const finished = await get(local(lost.headers.get('location')!), jar);
    expect(finished.headers.get('location')).toBe(`${ORIGIN}/settings#discord-error=failed`);
  });

  it('keeps Discord addresses for Discord accounts', async () => {
    const res = await call('/api/auth/sign-up/email', {
      body: { email: 'discord-9999@players.pigeon-chess.invalid', password: 'hunter2hunter2', name: 'squatter', username: 'squatter' },
    });
    expect(res.ok).toBe(false);
  });

  it('forgets the Discord name after unlinking', async () => {
    const token = await register('forgets');
    discordUsers.set('c1', { id: '9009', username: 'forgetme' });
    await discordFlow(await linkPath(token), 'c1');
    await call('/api/account/discord/unlink', { body: {}, token });
    expect(accounts.db.prepare('SELECT 1 FROM discord_profile WHERE discordId = ?').get('9009')).toBeUndefined();
  });

  it('limits how often one address can start Discord sign-in', async () => {
    const codes: number[] = [];
    for (let i = 0; i < 21; i++) codes.push((await fetch(url + signInPath(), { redirect: 'manual' })).status);
    expect(codes.slice(0, 20).every(c => c === 302)).toBe(true);
    expect(codes[20]).toBe(429);
  });

  it('turns away a return page on another site', async () => {
    expect((await call(`/api/account/discord/start?returnTo=${encodeURIComponent('https://evil.example/')}`)).status).toBe(400);
    expect((await call(`/api/account/discord/finish?mode=signin&to=${encodeURIComponent('https://evil.example/')}`)).status).toBe(400);
  });

  it('unlinks only while the player still has a password', async () => {
    discordUsers.set('c1', { id: '6006', username: 'onlydiscord' });
    const { body } = await exchange((await discordFlow(signInPath('onlyd'), 'c1'))['discord-code']);
    const token = body.token!;
    const refused = await call('/api/account/discord/unlink', { body: {}, token });
    expect(refused.status).toBe(400);
    expect((await links(token)).discord).not.toBeNull();

    // Adding a password gives a recovery code and makes unlinking possible.
    expect((await call('/api/account/set-password', { body: { password: 'short' }, token })).status).toBe(400);
    const set = await call('/api/account/set-password', { body: { password: 'a-long-password' }, token });
    expect(set.status).toBe(200);
    expect(((await set.json()) as { recoveryCode: string }).recoveryCode).toMatch(/^\w{4}-\w{4}-\w{4}$/);
    expect((await call('/api/account/set-password', { body: { password: 'another-password' }, token })).status).toBe(400);
    const signIn = await call('/api/auth/sign-in/username', { body: { username: 'onlyd', password: 'a-long-password' } });
    expect(signIn.status).toBe(200);

    expect((await call('/api/account/discord/unlink', { body: {}, token })).status).toBe(200);
    expect(await links(token)).toEqual({ discord: null, hasPassword: true });

    // That Discord account now makes no new account and does not reach the old one by its address.
    const again = await discordFlow(signInPath('onlyd2'), 'c1');
    const fresh = await exchange(again['discord-code']);
    expect(fresh.body.user?.username).toBe('onlyd2');
  });

  it('keeps a banned account out', async () => {
    const token = await register('banme');
    discordUsers.set('c1', { id: '7007', username: 'banned' });
    await discordFlow(await linkPath(token), 'c1');
    const userId = ((await (await call('/api/auth/get-session', { token })).json()) as { user: { id: string } }).user.id;
    accounts.db.prepare('INSERT INTO account_ban (userId, reason, bannedAt) VALUES (?, ?, ?)').run(userId, 'test', Date.now());
    const back = await discordFlow(signInPath(), 'c1');
    expect(back['discord-code']).toBeUndefined();
    expect(back['discord-error']).toBeTruthy();
  });
});

describe('usernameForNewUser', () => {
  beforeEach(() => start(false));
  it('skips a name whose placeholder address a renamed account still holds', () => {
    accounts.db
      .prepare("INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt, username) VALUES ('u1', 'x', ?, 0, 0, 0, 'renamed')")
      .run(placeholderEmail('oldname'));
    expect(usernameForNewUser(accounts.db, 'oldname')).toMatch(/^pigeon\d{6}$/);
  });

  it('lowercases a valid wanted name', () => {
    expect(usernameForNewUser(accounts.db, 'Mr.Pigeon_1')).toBe('mr.pigeon_1');
    expect(usernameForNewUser(accounts.db, 'ab')).toMatch(/^pigeon\d{6}$/);
  });
});
