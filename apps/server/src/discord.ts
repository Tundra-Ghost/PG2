import { randomBytes, randomInt } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { getOAuthState } from 'better-auth/api';
import type { DiscordOptions, DiscordProfile } from 'better-auth/social-providers';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { toHeaders, type Accounts } from './accounts';
import { clientIp } from './clientIp';

/**
 * "Sign in with Discord" and linking Discord to an account (docs/admin.md).
 *
 * Better Auth's Discord provider runs the OAuth flow. The game site and this server are different sites, and
 * sessions travel as bearer tokens, so the flow is wrapped:
 *  1. The browser opens /api/account/discord/start on this server (a top-level page, so the state cookie sticks).
 *  2. Discord sends the player back to Better Auth's callback, which signs in or links.
 *  3. Better Auth redirects to /api/account/discord/finish, which sends the browser back to the game with a
 *     one-time code in the URL fragment. The game swaps the code for a session token.
 *
 * Scope is identify only: Discord tells us an id and a username, never an email. The Discord username is kept
 * in its own table and shown only to the player who linked it. It never becomes the account's public name.
 */
export interface DiscordSettings {
  clientId: string;
  clientSecret: string;
}

/** The Discord app's settings, or null when either secret is missing (Discord sign-in off). */
export function discordSettingsFrom(env: Record<string, string | undefined>): DiscordSettings | null {
  const clientId = env.DISCORD_CLIENT_ID?.trim();
  const clientSecret = env.DISCORD_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export function ensureDiscordTables(db: DatabaseSync): void {
  db.exec(`CREATE TABLE IF NOT EXISTS discord_profile (
    discordId TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    updatedAt INTEGER NOT NULL
  )`);
}

interface DiscordUser {
  id: string;
  username?: string;
  global_name?: string | null;
}

/** The address a Discord account gets in Better Auth's user table. Never mailed: .invalid has no mail servers. */
function discordPlaceholderEmail(discordId: string): string {
  return `discord-${discordId}@players.pigeon-chess.invalid`;
}

/** Better Auth's Discord provider, limited to the identify scope. */
export function discordProvider(db: DatabaseSync, settings: DiscordSettings): DiscordOptions {
  const remember = db.prepare(`INSERT INTO discord_profile (discordId, username, updatedAt) VALUES (?, ?, ?)
    ON CONFLICT(discordId) DO UPDATE SET username = excluded.username, updatedAt = excluded.updatedAt`);
  return {
    clientId: settings.clientId,
    clientSecret: settings.clientSecret,
    disableDefaultScope: true,
    scope: ['identify'],
    // Always show Discord's own screen, so nobody links or signs in without seeing it.
    prompt: 'consent',
    async getUserInfo(token) {
      if (!token.accessToken) return null;
      const res = await fetch('https://discord.com/api/users/@me', {
        headers: { authorization: `Bearer ${token.accessToken}` },
        signal: AbortSignal.timeout(10_000),
      }).catch(() => null);
      if (!res?.ok) return null;
      const profile = (await res.json().catch(() => null)) as DiscordUser | null;
      if (!profile || typeof profile.id !== 'string' || !/^\d{1,25}$/.test(profile.id)) return null;
      const handle = (profile.username || profile.global_name || 'Discord user').slice(0, 64);
      remember.run(profile.id, handle, Date.now());
      return {
        // Nothing from Discord goes into the user row: a new account's name comes from usernameForNewUser.
        user: { name: '', email: discordPlaceholderEmail(profile.id), emailVerified: false },
        data: { id: profile.id } as DiscordProfile,
      };
    },
  };
}

const USERNAME_PATTERN = /^[a-z0-9_.]{3,30}$/;

/**
 * The username for an account made with Discord: the name the player wanted (their guest name) when it is
 * valid and free, else "pigeon" and six digits. Never the Discord name, which stays private.
 */
export function usernameForNewUser(db: DatabaseSync, wanted: string): string {
  // A renamed account keeps its old placeholder address, so a free name can still have a taken address.
  const taken = db.prepare('SELECT 1 FROM user WHERE username = ? OR email = ?');
  const free = (name: string) =>
    USERNAME_PATTERN.test(name) && taken.get(name, `${name}@players.pigeon-chess.invalid`) === undefined;
  const asked = wanted.trim().toLowerCase();
  if (free(asked)) return asked;
  for (let i = 0; i < 50; i++) {
    const name = `pigeon${randomInt(100000, 1000000)}`;
    if (free(name)) return name;
  }
  return `pigeon${randomBytes(6).toString('hex')}`;
}

/** The name a signed-out player asked for when starting "Sign in with Discord", read inside the callback. */
export async function wantedUsername(): Promise<string> {
  try {
    const state = (await getOAuthState()) as { wantedUsername?: unknown } | null;
    return typeof state?.wantedUsername === 'string' ? state.wantedUsername : '';
  } catch {
    return '';
  }
}

const ONE_TIME_MS = 2 * 60 * 1000;

interface Pending<T> {
  value: T;
  expiresAt: number;
}

/** Short-lived, single-use values held in memory. One server machine, so memory is enough. */
class OneTime<T> {
  private readonly items = new Map<string, Pending<T>>();
  constructor(private readonly now: () => number) {}

  put(value: T): string {
    const key = randomBytes(24).toString('base64url');
    this.sweep();
    this.items.set(key, { value, expiresAt: this.now() + ONE_TIME_MS });
    return key;
  }

  take(key: string): T | null {
    const item = this.items.get(key);
    if (!item) return null;
    this.items.delete(key);
    return item.expiresAt > this.now() ? item.value : null;
  }

  private sweep() {
    const now = this.now();
    for (const [key, item] of this.items) if (item.expiresAt <= now) this.items.delete(key);
  }
}

/** Where to send the browser back to: a page on one of the game's own sites, or null. */
export function safeReturnURL(raw: unknown, trustedOrigins: string[]): string | null {
  if (typeof raw !== 'string' || raw.length > 500) return null;
  try {
    const url = new URL(raw);
    if (!trustedOrigins.includes(url.origin)) return null;
    return `${url.origin}${url.pathname}`;
  } catch {
    return null;
  }
}

/** Better Auth's callback error codes, cut down to the few the game explains. The game holds the words. */
function discordErrorCode(code: string): string {
  switch (code) {
    case 'account_already_linked_to_different_user':
      return 'taken';
    case 'access_denied':
      return 'cancelled';
    case 'account_not_linked':
      return 'not-linked';
    case 'unable_to_create_session':
      return 'blocked';
    case 'expired':
      return 'expired';
    default:
      return 'failed';
  }
}

/** A nonce from the browser that started the flow. Only the browser holding it can finish. */
function readNonce(raw: unknown): string | null {
  return typeof raw === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(raw) ? raw : null;
}

/** Calls per client address in a window, so nobody can fill the database with OAuth state rows. */
function rateLimiter(limit: number, windowMs: number, now: () => number) {
  const hits = new Map<string, number[]>();
  return (key: string) => {
    const t = now();
    if (hits.size > 10_000) {
      // Drop only stale entries, so many addresses can't reset everyone's counts.
      for (const [k, times] of hits) if (times.every(at => t - at >= windowMs)) hits.delete(k);
    }
    const recent = (hits.get(key) ?? []).filter(at => t - at < windowMs);
    if (recent.length >= limit) return false;
    recent.push(t);
    hits.set(key, recent);
    return true;
  };
}

function backToGame(reply: FastifyReply, returnTo: string, fragment: Record<string, string>) {
  reply.header('Cache-Control', 'no-store');
  reply.header('Referrer-Policy', 'no-referrer');
  return reply.redirect(`${returnTo}#${new URLSearchParams(fragment).toString()}`, 302);
}

/** Copies Better Auth's Set-Cookie headers (the OAuth state cookie) onto our reply. */
function forwardCookies(from: Response, reply: FastifyReply) {
  for (const cookie of from.headers.getSetCookie()) reply.header('set-cookie', cookie);
}

export function registerDiscordRoutes(app: FastifyInstance, accounts: Accounts, now: () => number = () => Date.now()): void {
  const { auth, db } = accounts;
  const linkTickets = new OneTime<{ token: string; returnTo: string; nonce: string }>(now);
  const signInCodes = new OneTime<{ token: string; userId: string; username: string; nonce: string }>(now);
  const perAddress = rateLimiter(20, 10 * 60 * 1000, now);
  // And a cap for everyone together, so rotating addresses can't fill the database with OAuth state rows.
  const overall = rateLimiter(600, 10 * 60 * 1000, now);
  const allowStart = (ip: string) => perAddress(ip) && overall('all');
  const finishURL = (mode: 'signin' | 'link', returnTo: string, nonce: string) =>
    `${accounts.baseURL}/api/account/discord/finish?${new URLSearchParams({ mode, to: returnTo, n: nonce })}`;

  const readLinks = db.prepare(`SELECT account.accountId AS discordId, discord_profile.username AS username
    FROM account LEFT JOIN discord_profile ON discord_profile.discordId = account.accountId
    WHERE account.userId = ? AND account.providerId = 'discord'`);
  const hasPassword = db.prepare(
    "SELECT 1 FROM account WHERE userId = ? AND providerId = 'credential' AND password IS NOT NULL",
  );
  const dropDiscord = db.prepare("DELETE FROM account WHERE userId = ? AND providerId = 'discord'");
  // Discord names are kept only while linked to an account.
  const pruneNames = db.prepare(
    "DELETE FROM discord_profile WHERE discordId NOT IN (SELECT accountId FROM account WHERE providerId = 'discord')",
  );
  // Names saved by trips that never linked are swept at start-up and on unlink.
  pruneNames.run();

  /** What the account screen offers. Works signed out too. */
  app.get('/api/account/features', async () => ({ discord: accounts.discordEnabled }));

  /** The signed-in player's own links. Only ever answered for that player. */
  app.get('/api/account/links', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    reply.header('Cache-Control', 'no-store');
    const discord = readLinks.get(userId) as { discordId: string; username: string | null } | undefined;
    return {
      discord: discord ? { username: discord.username ?? 'Discord account' } : null,
      hasPassword: hasPassword.get(userId) !== undefined,
    };
  });

  /** Step 1 for linking: a signed-in player gets a one-time link to open. Keeps the token out of the URL. */
  app.post('/api/account/discord/link', async (request, reply) => {
    if (!accounts.discordEnabled) return reply.status(404).send({ error: 'Discord sign-in is not set up.' });
    const auth = request.headers.authorization;
    const token = typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
    const userId = token ? (await accounts.playerFor(token))?.id : null;
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    const body = (request.body ?? {}) as { returnTo?: unknown; nonce?: unknown };
    const returnTo = safeReturnURL(body.returnTo, accounts.trustedOrigins);
    const nonce = readNonce(body.nonce);
    if (!returnTo || !nonce) return reply.status(400).send({ error: 'Unknown return page.' });
    if (!allowStart(clientIp(request))) return reply.status(429).send({ error: 'Too many tries. Wait a few minutes.' });
    const ticket = linkTickets.put({ token, returnTo, nonce });
    return { url: `${accounts.baseURL}/api/account/discord/start?${new URLSearchParams({ ticket })}` };
  });

  /** Step 1: the browser opens this page. It sets Better Auth's state cookie and goes on to Discord. */
  app.get('/api/account/discord/start', async (request, reply) => {
    const query = request.query as { ticket?: unknown; returnTo?: unknown; name?: unknown; nonce?: unknown };
    if (!accounts.discordEnabled) return reply.status(404).send({ error: 'Discord sign-in is not set up.' });
    if (!allowStart(clientIp(request))) return reply.status(429).type('text/plain').send('Too many tries. Wait a few minutes.');
    let res: Response;
    let returnTo: string | null;
    if (typeof query.ticket === 'string') {
      const ticket = linkTickets.take(query.ticket);
      if (!ticket) return reply.status(400).type('text/plain').send('This link has expired. Go back to the game and try again.');
      returnTo = ticket.returnTo;
      res = await auth.api.linkSocialAccount({
        headers: new Headers({ authorization: `Bearer ${ticket.token}` }),
        body: {
          provider: 'discord',
          callbackURL: finishURL('link', returnTo, ticket.nonce),
          errorCallbackURL: finishURL('link', returnTo, ticket.nonce),
          disableRedirect: true,
        },
        asResponse: true,
      });
    } else {
      returnTo = safeReturnURL(query.returnTo, accounts.trustedOrigins);
      const nonce = readNonce(query.nonce);
      if (!returnTo || !nonce) return reply.status(400).type('text/plain').send('Unknown return page.');
      const wanted = typeof query.name === 'string' ? query.name.slice(0, 30) : '';
      res = await auth.api.signInSocial({
        body: {
          provider: 'discord',
          callbackURL: finishURL('signin', returnTo, nonce),
          errorCallbackURL: finishURL('signin', returnTo, nonce),
          disableRedirect: true,
          additionalData: { wantedUsername: wanted },
        },
        asResponse: true,
      });
    }
    const body = (await res.json().catch(() => null)) as { url?: unknown } | null;
    if (!res.ok || typeof body?.url !== 'string' || !body.url.startsWith('https://discord.com/')) {
      return backToGame(reply, returnTo, { 'discord-error': 'failed' });
    }
    forwardCookies(res, reply);
    reply.header('Cache-Control', 'no-store');
    return reply.redirect(body.url, 302);
  });

  /** Step 3: Better Auth sends the browser here after Discord. Hand the game a one-time code. */
  app.get('/api/account/discord/finish', async (request, reply) => {
    const query = request.query as { mode?: unknown; to?: unknown; error?: unknown; n?: unknown };
    // Better Auth's own error page (lost state cookie, e.g. a phone app's browser) comes here without `to`.
    const returnTo = safeReturnURL(query.to ?? accounts.gameSettingsURL, accounts.trustedOrigins);
    if (!returnTo) return reply.status(400).type('text/plain').send('Unknown return page.');
    const ctx = await auth.$context;
    // The game uses bearer tokens; the cookie this server just set is not needed after this page.
    for (const name of [ctx.authCookies.sessionToken.name, ctx.authCookies.sessionData.name]) {
      const secure = ctx.authCookies.sessionToken.attributes.secure ? '; Secure' : '';
      reply.header('set-cookie', `${name}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`);
    }
    const nonce = readNonce(query.n);
    if (typeof query.error === 'string' || !nonce) {
      return backToGame(reply, returnTo, { 'discord-error': discordErrorCode(typeof query.error === 'string' ? query.error : '') });
    }
    // The nonce goes back so the game can tell its own link apart from a link someone sent it.
    if (query.mode === 'link') return backToGame(reply, returnTo, { 'discord-linked': nonce });
    const session = await auth.api.getSession({ headers: toHeaders(request.headers) });
    if (!session) return backToGame(reply, returnTo, { 'discord-error': 'failed' });
    const code = signInCodes.put({
      nonce,
      token: session.session.token,
      userId: session.user.id,
      username: (session.user as { username?: string | null }).username ?? session.user.name,
    });
    return backToGame(reply, returnTo, { 'discord-code': code });
  });

  /** The game swaps the one-time code for its session token. */
  app.post('/api/account/discord/exchange', async (request, reply) => {
    const body = (request.body ?? {}) as { code?: unknown; nonce?: unknown };
    const found = typeof body.code === 'string' ? signInCodes.take(body.code) : null;
    // Only the browser that started this sign-in holds the nonce. A code sent to someone else does nothing.
    if (!found || found.nonce !== readNonce(body.nonce)) {
      return reply.status(400).send({ error: 'That sign-in link expired. Try again.' });
    }
    return { token: found.token, user: { id: found.userId, username: found.username } };
  });

  /** Removes Discord from the account. Only when the player can still sign in with a password. */
  app.post('/api/account/discord/unlink', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    if (hasPassword.get(userId) === undefined) {
      return reply.status(400).send({ error: 'Set a password first, so you can still sign in.' });
    }
    dropDiscord.run(userId);
    pruneNames.run();
    return { ok: true };
  });

  /** A Discord-only account adds a password (and gets a recovery code), so it can sign in without Discord. */
  app.post('/api/account/set-password', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    const password = (request.body as { password?: unknown } | undefined)?.password;
    if (typeof password !== 'string') return reply.status(400).send({ error: 'Expected a password.' });
    if (hasPassword.get(userId) !== undefined) return reply.status(400).send({ error: 'This account already has a password.' });
    const ctx = await auth.$context;
    const { minPasswordLength, maxPasswordLength } = ctx.password.config;
    if (password.length < minPasswordLength) {
      return reply.status(400).send({ error: `Passwords need at least ${minPasswordLength} characters.` });
    }
    if (password.length > maxPasswordLength) return reply.status(400).send({ error: 'That password is too long.' });
    const hash = await ctx.password.hash(password);
    const existing = await ctx.internalAdapter.findCredentialAccount(userId);
    if (existing) await ctx.internalAdapter.updateAccount(existing.id, { password: hash });
    else await ctx.internalAdapter.linkAccount({ userId, providerId: 'credential', accountId: userId, password: hash });
    return { recoveryCode: accounts.issueRecoveryCode(userId) };
  });
}
