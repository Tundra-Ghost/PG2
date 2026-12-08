import { createHash, randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import type { Accounts } from './accounts';
import { clientIp } from './clientIp';
import type { SendMail } from './surveyMail';

/**
 * A real email address a player adds in Settings > Account (docs/admin.md).
 *
 * It does nothing until the player opens the link we email them and presses Confirm in the game. The link
 * goes straight to the game with the token in the fragment, so it never reaches a server log, and opening it
 * changes nothing by itself: mail scanners that follow links can't confirm an address. Once verified it can reset the password
 * (next to the recovery code) and, if the player says yes, receive survey emails. It lives in its own table,
 * never in Better Auth's user.email (which keeps the .invalid placeholder), so it can't affect sign-in or
 * Discord linking. Only the player sees it. Admin views never show it.
 */
export interface AccountMailer {
  /** Sends one plain-text email. Refuses placeholder (.invalid) addresses. */
  send(to: string, subject: string, text: string): Promise<void>;
}

/** Placeholder addresses Better Auth needs. They must never get mail. */
export function isPlaceholderEmail(address: string): boolean {
  return /\.invalid$/i.test(address.trim());
}

/** A mailer for account emails, or null when SMTP is not set up. A failure is logged, never thrown. */
export function createAccountMailer(from: string | null, sendMail: SendMail | null): AccountMailer | null {
  if (!from || !sendMail) return null;
  return {
    async send(to, subject, text) {
      if (isPlaceholderEmail(to)) return;
      try {
        await sendMail({ from, to, subject: subject.replace(/[\r\n]+/g, ' '), text });
      } catch (error) {
        console.error('account email failed:', error instanceof Error ? error.message : error);
      }
    },
  };
}

/** A plain check: one @, no spaces, a dot in the domain. The emailed link is the real test. */
export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const address = raw.trim().toLowerCase();
  if (address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return null;
  if (isPlaceholderEmail(address)) return null;
  return address;
}

export const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
export const RESET_TTL_MS = 60 * 60 * 1000;
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Calls allowed per key in a sliding window. Empty keys are dropped so the map can't grow for ever. */
export function slidingLimit(limit: number, windowMs: number, now: () => number) {
  const hits = new Map<string, number[]>();
  return (key: string) => {
    const t = now();
    if (hits.size > 5_000) for (const [k, times] of hits) if (times.every(at => t - at >= windowMs)) hits.delete(k);
    const recent = (hits.get(key) ?? []).filter(at => t - at < windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return false;
    }
    recent.push(t);
    hits.set(key, recent);
    return true;
  };
}

export function ensureAccountEmailTables(db: DatabaseSync): void {
  db.exec(`CREATE TABLE IF NOT EXISTS account_email (
    userId TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    verifiedAt INTEGER,
    surveys INTEGER NOT NULL DEFAULT 0,
    updatedAt INTEGER NOT NULL
  )`);
  // One account per verified address, so a reset link can only ever mean one account.
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS account_email_verified ON account_email (email) WHERE verifiedAt IS NOT NULL');
  db.exec(`CREATE TABLE IF NOT EXISTS account_email_token (
    tokenHash TEXT PRIMARY KEY,
    userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    email TEXT NOT NULL,
    expiresAt INTEGER NOT NULL
  )`);
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

type TokenKind = 'verify' | 'reset';

export function registerAccountEmailRoutes(
  app: FastifyInstance,
  accounts: Accounts,
  mailer: AccountMailer | null,
  now: () => number = () => Date.now(),
  /** The Discord role for linked players is set up (discordRole.ts). */
  discordRole = false,
): void {
  const { db, auth } = accounts;
  ensureAccountEmailTables(db);
  const read = db.prepare('SELECT email, verifiedAt, surveys FROM account_email WHERE userId = ?');
  const write = db.prepare(`INSERT INTO account_email (userId, email, verifiedAt, surveys, updatedAt) VALUES (?, ?, NULL, 0, ?)
    ON CONFLICT(userId) DO UPDATE SET email = excluded.email, verifiedAt = NULL, surveys = 0, updatedAt = excluded.updatedAt`);
  const remove = db.prepare('DELETE FROM account_email WHERE userId = ?');
  const verifiedOwner = db.prepare('SELECT userId FROM account_email WHERE email = ? AND verifiedAt IS NOT NULL');
  const markVerified = db.prepare('UPDATE account_email SET verifiedAt = ?, updatedAt = ? WHERE userId = ? AND email = ?');
  const setSurveys = db.prepare('UPDATE account_email SET surveys = ?, updatedAt = ? WHERE userId = ? AND verifiedAt IS NOT NULL');
  const userByName = db.prepare('SELECT id FROM user WHERE username = ?');
  const usernameOf = db.prepare('SELECT username FROM user WHERE id = ?');
  const insertToken = db.prepare('INSERT INTO account_email_token (tokenHash, userId, kind, email, expiresAt) VALUES (?, ?, ?, ?, ?)');
  const findToken = db.prepare('SELECT userId, kind, email, expiresAt FROM account_email_token WHERE tokenHash = ?');
  const dropToken = db.prepare('DELETE FROM account_email_token WHERE tokenHash = ?');
  const dropTokens = db.prepare('DELETE FROM account_email_token WHERE userId = ? AND kind = ?');
  const dropExpired = db.prepare('DELETE FROM account_email_token WHERE expiresAt <= ?');

  // Confirm emails: 5 an hour per account. Reset emails have their own, stricter allowance, so strangers
  // asking for resets can't block a player from confirming, and can send at most 3 a day.
  const verifyHourly = slidingLimit(5, HOUR, now);
  const resetSpacing = slidingLimit(1, 15 * MINUTE, now);
  const resetDaily = slidingLimit(3, DAY, now);
  const resetPerIp = slidingLimit(10, HOUR, now);

  /** Links in emails always open the game's own Settings page, never a page the requester picked. */
  const gameLink = (fragment: Record<string, string>) => `${accounts.gameSettingsURL}#${new URLSearchParams(fragment)}`;

  const newToken = (userId: string, kind: TokenKind, email: string) => {
    dropExpired.run(now());
    dropTokens.run(userId, kind);
    const token = randomBytes(32).toString('base64url');
    insertToken.run(hashToken(token), userId, kind, email, now() + (kind === 'verify' ? VERIFY_TTL_MS : RESET_TTL_MS));
    return token;
  };

  /** The token if it exists, matches the kind and has not expired. It is used up either way. */
  const takeToken = (token: unknown, kind: TokenKind) => {
    if (typeof token !== 'string' || token.length > 100) return { status: 'missing' as const };
    const row = findToken.get(hashToken(token)) as { userId: string; kind: string; email: string; expiresAt: number } | undefined;
    if (!row || row.kind !== kind) return { status: 'missing' as const };
    dropToken.run(hashToken(token));
    if (row.expiresAt <= now()) return { status: 'expired' as const };
    return { status: 'ok' as const, ...row };
  };

  app.get('/api/account/features', async () => ({
    discord: accounts.discordEnabled,
    email: mailer !== null,
    // Only with Discord sign-in on too: the role needs a linked account.
    discordRole: discordRole && accounts.discordEnabled,
  }));

  /** The player's own address. Never answered for anyone else. */
  app.get('/api/account/email', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    reply.header('Cache-Control', 'no-store');
    const row = read.get(userId) as { email: string; verifiedAt: number | null; surveys: number } | undefined;
    return { email: row ? { address: row.email, verified: row.verifiedAt !== null, surveys: row.surveys === 1 } : null };
  });

  /** Adds or replaces the player's address and emails a link to confirm it. */
  app.post('/api/account/email', async (request, reply) => {
    if (!mailer) return reply.status(404).send({ error: 'Email linking is not available yet.' });
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    const email = normalizeEmail((request.body as { email?: unknown } | undefined)?.email);
    if (!email) return reply.status(400).send({ error: 'That does not look like an email address.' });
    if (!verifyHourly(userId)) return reply.status(429).send({ error: 'Too many emails. Wait an hour and try again.' });
    write.run(userId, email, now());
    const owner = verifiedOwner.get(email) as { userId: string } | undefined;
    // An address another account confirmed gets no mail, and the answer is the same, so nobody learns
    // which addresses are in use. It just stays unconfirmed.
    if (owner && owner.userId !== userId) return { ok: true };
    const token = newToken(userId, 'verify', email);
    void mailer.send(
      email,
      'Confirm your email for Pigeon Chess',
      [
        'Hi,',
        '',
        'Someone added this email to a Pigeon Chess account. If it was you, open this link and press Confirm:',
        '',
        gameLink({ 'email-verify': token }),
        '',
        'The link works for 24 hours. If it was not you, ignore this email and nothing happens.',
      ].join('\n'),
    );
    return { ok: true };
  });

  /** The player pressed Confirm on the page the emailed link opened. Works signed in or out. */
  app.post('/api/account/email/verify', async (request, reply) => {
    const found = takeToken((request.body as { token?: unknown } | undefined)?.token, 'verify');
    if (found.status === 'expired') return reply.status(400).send({ code: 'expired' });
    if (found.status !== 'ok') return reply.status(400).send({ code: 'used' });
    const owner = verifiedOwner.get(found.email) as { userId: string } | undefined;
    if (owner && owner.userId !== found.userId) return reply.status(400).send({ code: 'taken' });
    try {
      if (markVerified.run(now(), now(), found.userId, found.email).changes === 0) {
        return reply.status(400).send({ code: 'changed' });
      }
    } catch {
      // The unique index: someone else confirmed this address a moment ago.
      return reply.status(400).send({ code: 'taken' });
    }
    return { ok: true };
  });

  app.post('/api/account/email/remove', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    remove.run(userId);
    dropTokens.run(userId, 'verify');
    dropTokens.run(userId, 'reset');
    return { ok: true };
  });

  /** Survey emails: only with a verified address, and only when the player says yes. */
  app.post('/api/account/email/surveys', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    const optIn = (request.body as { surveys?: unknown } | undefined)?.surveys;
    if (typeof optIn !== 'boolean') return reply.status(400).send({ error: 'Expected yes or no.' });
    if (setSurveys.run(optIn ? 1 : 0, now(), userId).changes === 0) {
      return reply.status(400).send({ error: 'Confirm your email first.' });
    }
    return { ok: true };
  });

  /**
   * Forgot password, email path. Always gives the same answer, so nobody can learn which accounts have an
   * email. Mails a reset link only to a verified address, at most once per 15 minutes and 3 times a day.
   */
  app.post('/api/account/email/reset-request', async (request, reply) => {
    if (!mailer) return reply.status(404).send({ error: 'Email linking is not available yet.' });
    const username = (request.body as { username?: unknown } | undefined)?.username;
    if (typeof username !== 'string') return reply.status(400).send({ error: 'Expected a username.' });
    if (!resetPerIp(clientIp(request))) return reply.status(429).send({ error: 'Too many tries. Wait an hour and try again.' });
    const answer = { ok: true, message: 'If that account has a confirmed email, a reset link is on its way. It works for 1 hour.' };
    const user = userByName.get(username.trim().toLowerCase()) as { id: string } | undefined;
    const row = user ? (read.get(user.id) as { email: string; verifiedAt: number | null } | undefined) : undefined;
    if (!user || !row || row.verifiedAt === null || !resetSpacing(user.id) || !resetDaily(user.id)) return answer;
    const token = newToken(user.id, 'reset', row.email);
    void mailer.send(
      row.email,
      'Reset your Pigeon Chess password',
      [
        'Hi,',
        '',
        'Someone asked to reset the password of your Pigeon Chess account. If it was you, open this link:',
        '',
        gameLink({ 'email-reset': token }),
        '',
        'The link works for 1 hour. If it was not you, ignore this email. Your password stays the same.',
      ].join('\n'),
    );
    return answer;
  });

  /** Sets the new password from a reset link. Signs out every device and issues a new recovery code. */
  app.post('/api/account/email/reset', async (request, reply) => {
    const body = (request.body ?? {}) as { token?: unknown; password?: unknown };
    if (typeof body.password !== 'string') return reply.status(400).send({ error: 'Expected a new password.' });
    const ctx = await auth.$context;
    const { minPasswordLength, maxPasswordLength } = ctx.password.config;
    if (body.password.length < minPasswordLength) {
      return reply.status(400).send({ error: `Passwords need at least ${minPasswordLength} characters.` });
    }
    if (body.password.length > maxPasswordLength) return reply.status(400).send({ error: 'That password is too long.' });
    const found = takeToken(body.token, 'reset');
    if (found.status === 'expired') return reply.status(400).send({ error: 'That reset link has expired. Ask for a new one.' });
    if (found.status !== 'ok') return reply.status(400).send({ error: 'That reset link has already been used or is not valid.' });
    // The address must still be the account's confirmed one.
    const row = read.get(found.userId) as { email: string; verifiedAt: number | null } | undefined;
    if (!row || row.verifiedAt === null || row.email !== found.email) {
      return reply.status(400).send({ error: 'That reset link is no longer valid.' });
    }
    const hash = await ctx.password.hash(body.password);
    const credential = await ctx.internalAdapter.findCredentialAccount(found.userId);
    if (credential) await ctx.internalAdapter.updatePassword(found.userId, hash);
    else await ctx.internalAdapter.linkAccount({ userId: found.userId, providerId: 'credential', accountId: found.userId, password: hash });
    await ctx.internalAdapter.deleteUserSessions(found.userId);
    const user = usernameOf.get(found.userId) as { username: string };
    return { username: user.username, recoveryCode: accounts.issueRecoveryCode(found.userId) };
  });
}
