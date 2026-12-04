import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAccountMailer, isPlaceholderEmail, normalizeEmail, RESET_TTL_MS, VERIFY_TTL_MS } from './accountEmail';
import { createAccounts, placeholderEmail } from './accounts';
import { createGameServer, type GameServer } from './server';
import type { SendMail } from './surveyMail';

const ORIGIN = 'http://localhost:5173';
const GAME = `${ORIGIN}/settings`;

let server: GameServer | null = null;
let url: string;
let outbox: { to: string; subject: string; text: string }[];

async function start(withMail: boolean) {
  outbox = [];
  const sendMail: SendMail = async message => {
    outbox.push(message);
  };
  const accounts = await createAccounts({
    dbPath: ':memory:',
    secret: 'test-secret-that-is-at-least-32-characters-long',
    baseURL: 'http://127.0.0.1',
    trustedOrigins: [ORIGIN],
  });
  server = createGameServer({
    corsOrigin: [ORIGIN],
    accounts,
    accountMailer: withMail ? createAccountMailer('game@pigeon.test', sendMail) : null,
  });
  server.app.addHook('onClose', async () => accounts.close());
  await server.app.listen({ port: 0, host: '127.0.0.1' });
  const address = server.app.server.address();
  if (!address || typeof address === 'string') throw new Error('no port');
  url = `http://127.0.0.1:${address.port}`;
}

afterEach(async () => {
  vi.restoreAllMocks();
  if (!server) return;
  server.io.close();
  await server.app.close();
  server = null;
});

function call(path: string, init: { body?: unknown; token?: string } = {}) {
  return fetch(url + path, {
    method: init.body ? 'POST' : 'GET',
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

async function emailOf(token: string) {
  return ((await (await call('/api/account/email', { token })).json()) as { email: unknown }).email;
}

/** The verify link from the last email, as a path on this server. */
function lastLink() {
  const match = outbox.at(-1)!.text.match(/https?:\/\/\S+/);
  const link = new URL(match![0]);
  return { path: link.pathname + link.search, link };
}

async function open(path: string) {
  const res = await fetch(url + path, { redirect: 'manual' });
  const location = res.headers.get('location');
  return { status: res.status, fragment: location ? Object.fromEntries(new URLSearchParams(location.split('#')[1])) : null, location };
}

async function addEmail(token: string, email: string) {
  return call('/api/account/email', { body: { email, returnTo: GAME }, token });
}

describe('email helpers', () => {
  it('spots placeholder addresses and checks real ones', () => {
    expect(isPlaceholderEmail(placeholderEmail('bob'))).toBe(true);
    expect(isPlaceholderEmail('discord-1@players.pigeon-chess.invalid')).toBe(true);
    expect(isPlaceholderEmail('bob@example.com')).toBe(false);
    expect(normalizeEmail('  Bob@Example.COM ')).toBe('bob@example.com');
    expect(normalizeEmail('bob@players.pigeon-chess.invalid')).toBeNull();
    expect(normalizeEmail('not an email')).toBeNull();
    expect(normalizeEmail(7)).toBeNull();
  });

  it('never mails a placeholder address', async () => {
    const sent: string[] = [];
    const mailer = createAccountMailer('game@pigeon.test', async message => {
      sent.push(message.to);
    })!;
    await mailer.send(placeholderEmail('bob'), 'hi', 'hi');
    await mailer.send('Bob@Players.Pigeon-Chess.INVALID', 'hi', 'hi');
    await mailer.send('bob@example.com', 'hi', 'hi');
    expect(sent).toEqual(['bob@example.com']);
  });

  it('is off without a mailbox, and a failing mailbox never throws', async () => {
    expect(createAccountMailer(null, async () => undefined)).toBeNull();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const mailer = createAccountMailer('game@pigeon.test', async () => {
      throw new Error('smtp down');
    })!;
    await expect(mailer.send('bob@example.com', 'hi', 'hi')).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
  });
});

describe('email linking off', () => {
  beforeEach(() => start(false));

  it('says email is not available and sends nothing', async () => {
    expect(await (await call('/api/account/features')).json()).toEqual({ discord: false, email: false });
    const token = await register('nomail');
    const res = await addEmail(token, 'nomail@example.com');
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: string }).error).toBe('Email linking is not available yet.');
    expect(await emailOf(token)).toBeNull();
    expect((await call('/api/account/email/reset-request', { body: { username: 'nomail', returnTo: GAME } })).status).toBe(404);
    // Signing up and signing in never send mail, with or without SMTP.
    expect(outbox).toEqual([]);
  });
});

describe('email linking on', () => {
  beforeEach(() => start(true));

  it('never mails on sign-up or sign-in, only to an address the player adds', async () => {
    expect(await (await call('/api/account/features')).json()).toEqual({ discord: false, email: true });
    await register('quiet');
    await call('/api/auth/sign-in/username', { body: { username: 'quiet', password: 'hunter2hunter2' } });
    expect(outbox).toEqual([]);
  });

  it('adds an email that does nothing until its link is opened', async () => {
    const token = await register('verify');
    expect((await addEmail(token, 'Verify@Example.com')).status).toBe(200);
    expect(outbox).toHaveLength(1);
    expect(outbox[0].to).toBe('verify@example.com');
    expect(outbox[0].text).not.toMatch(/github/i);
    expect(await emailOf(token)).toEqual({ address: 'verify@example.com', verified: false, surveys: false });

    // Unverified: no surveys, no reset.
    expect((await call('/api/account/email/surveys', { body: { surveys: true }, token })).status).toBe(400);
    await call('/api/account/email/reset-request', { body: { username: 'verify', returnTo: GAME } });
    expect(outbox).toHaveLength(1);

    const back = await open(lastLink().path);
    expect(back.status).toBe(302);
    expect(back.location!.startsWith(GAME + '#')).toBe(true);
    expect(back.fragment).toEqual({ 'email-verified': '1' });
    expect(await emailOf(token)).toEqual({ address: 'verify@example.com', verified: true, surveys: false });

    expect((await call('/api/account/email/surveys', { body: { surveys: true }, token })).status).toBe(200);
    expect(await emailOf(token)).toEqual({ address: 'verify@example.com', verified: true, surveys: true });

    // A used link is dead.
    expect((await open(lastLink().path)).status).toBe(400);
  });

  it('shows the address only to its own player', async () => {
    const token = await register('owner');
    await addEmail(token, 'owner@example.com');
    expect((await call('/api/account/email')).status).toBe(401);
    const other = await register('other');
    expect(await emailOf(other)).toBeNull();
    const session = await (await call('/api/auth/get-session', { token })).text();
    expect(session).not.toContain('owner@example.com');
  });

  it('expires verify links after 24 hours', async () => {
    const token = await register('late');
    await addEmail(token, 'late@example.com');
    const realNow = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(realNow + VERIFY_TTL_MS + 1000);
    const back = await open(lastLink().path);
    expect(back.fragment?.['email-error']).toBe('expired');
    vi.restoreAllMocks();
    expect(await emailOf(token)).toEqual({ address: 'late@example.com', verified: false, surveys: false });
  });

  it('only honours the newest address and link', async () => {
    const token = await register('changer');
    await addEmail(token, 'first@example.com');
    const firstLink = lastLink().path;
    await addEmail(token, 'second@example.com');
    expect((await open(firstLink)).status).toBe(400);
    expect((await open(lastLink().path)).fragment).toEqual({ 'email-verified': '1' });
    expect(await emailOf(token)).toEqual({ address: 'second@example.com', verified: true, surveys: false });
  });

  it('keeps a verified address on one account', async () => {
    const a = await register('alice');
    await addEmail(a, 'shared@example.com');
    await open(lastLink().path);
    const b = await register('bob');
    const res = await addEmail(b, 'shared@example.com');
    expect(res.status).toBe(400);
  });

  it('turns away bad input and other-site return pages', async () => {
    const token = await register('picky');
    expect((await addEmail(token, 'nope')).status).toBe(400);
    expect((await addEmail(token, 'x@players.pigeon-chess.invalid')).status).toBe(400);
    expect((await call('/api/account/email', { body: { email: 'a@example.com', returnTo: 'https://evil.example/' }, token })).status).toBe(400);
    expect((await call('/api/account/email', { body: { email: 'a@example.com', returnTo: GAME } })).status).toBe(401);
    expect(outbox).toEqual([]);
  });

  it('limits how many emails one account can send', async () => {
    const token = await register('spammy');
    for (let i = 0; i < 5; i++) expect((await addEmail(token, `s${i}@example.com`)).status).toBe(200);
    expect((await addEmail(token, 's9@example.com')).status).toBe(429);
    expect(outbox).toHaveLength(5);
  });

  it('removes the address', async () => {
    const token = await register('remover');
    await addEmail(token, 'gone@example.com');
    const link = lastLink().path;
    expect((await call('/api/account/email/remove', { body: {}, token })).status).toBe(200);
    expect(await emailOf(token)).toBeNull();
    expect((await open(link)).status).toBe(400);
  });

  describe('password reset by email', () => {
    async function verified(name: string, email: string) {
      const token = await register(name);
      await addEmail(token, email);
      await open(lastLink().path);
      return token;
    }

    function resetToken() {
      const { link } = lastLink();
      expect(link.origin + link.pathname).toBe(GAME);
      return new URLSearchParams(link.hash.slice(1)).get('email-reset')!;
    }

    it('resets the password with the emailed link, once', async () => {
      const old = await verified('forgetful', 'forget@example.com');
      const asked = await call('/api/account/email/reset-request', { body: { username: 'Forgetful', returnTo: GAME } });
      expect(asked.status).toBe(200);
      expect(outbox.at(-1)!.to).toBe('forget@example.com');
      const token = resetToken();

      expect((await call('/api/account/email/reset', { body: { token, password: 'short' } })).status).toBe(400);
      const res = await call('/api/account/email/reset', { body: { token, password: 'brand-new-password' } });
      expect(res.status).toBe(200);
      const body = (await res.json()) as { username: string; recoveryCode: string };
      expect(body.username).toBe('forgetful');
      expect(body.recoveryCode).toMatch(/^\w{4}-\w{4}-\w{4}$/);

      // Old sessions are signed out; the new password works; the link is spent.
      expect((await call('/api/account/email', { token: old })).status).toBe(401);
      expect((await call('/api/auth/sign-in/username', { body: { username: 'forgetful', password: 'brand-new-password' } })).status).toBe(200);
      expect((await call('/api/account/email/reset', { body: { token, password: 'another-password' } })).status).toBe(400);
    });

    it('answers the same for unknown accounts and accounts without a confirmed email', async () => {
      await register('noemail');
      const unknown = await (await call('/api/account/email/reset-request', { body: { username: 'ghost', returnTo: GAME } })).json();
      const none = await (await call('/api/account/email/reset-request', { body: { username: 'noemail', returnTo: GAME } })).json();
      expect(none).toEqual(unknown);
      expect(outbox).toEqual([]);
    });

    it('expires reset links after an hour', async () => {
      await verified('slow', 'slow@example.com');
      await call('/api/account/email/reset-request', { body: { username: 'slow', returnTo: GAME } });
      const token = resetToken();
      const realNow = Date.now();
      vi.spyOn(Date, 'now').mockReturnValue(realNow + RESET_TTL_MS + 1000);
      const res = await call('/api/account/email/reset', { body: { token, password: 'brand-new-password' } });
      expect(res.status).toBe(400);
      expect(((await res.json()) as { error: string }).error).toMatch(/expired/);
    });

    it('stops working once the email is removed', async () => {
      const session = await verified('fickle', 'fickle@example.com');
      await call('/api/account/email/reset-request', { body: { username: 'fickle', returnTo: GAME } });
      const token = resetToken();
      await call('/api/account/email/remove', { body: {}, token: session });
      expect((await call('/api/account/email/reset', { body: { token, password: 'brand-new-password' } })).status).toBe(400);
    });
  });
});
