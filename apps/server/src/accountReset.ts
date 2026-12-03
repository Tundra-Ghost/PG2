import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import type { Accounts } from './accounts';

/**
 * "Reset my account" (Settings > Account). Wipes a player's progress and keeps
 * who they are: ELO, rating history, moderation records (bans, warnings, flags,
 * reports), friends and messages are never touched.
 *
 * Each feature that keeps per-account progress registers a hook here, so a new
 * store (Mastery, Trinkets, ...) adds itself without editing this file.
 */
export type ResetHook = (userId: string) => void;

export interface ResetRegistry {
  /** Adds a hook. Names are for logs and tests; a second hook with the same name replaces the first. */
  register(name: string, hook: ResetHook): void;
  names(): string[];
}

/** The word the player types to confirm. */
export const RESET_CONFIRM_WORD = 'RESET';
/** One reset per account per this long. */
export const RESET_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Tables that must never be cleared by a reset. A hook that tries is a bug;
 * the test suite checks every registered table against this list.
 */
export const PROTECTED_TABLES = [
  'rating', 'game_result', 'rating_adjustment', 'account_ban', 'account_sanction', 'player_report',
  'conduct_dismissal', 'moderator', 'admin_audit', 'account_reset', 'user', 'session', 'account',
] as const;

export interface AccountReset extends ResetRegistry {
  /** Deletes this account's rows in `table` (keyed by `column`). Skips a table that doesn't exist yet. */
  registerTable(table: string, column?: string): void;
  /** Runs every hook in one transaction. Returns when the next reset is allowed, or why not. */
  reset(userId: string, confirm: unknown, now?: number):
    | { ok: true; nextAllowedAt: number }
    | { ok: false; status: number; error: string; nextAllowedAt?: number };
  /** When this account may reset next (0 for now). */
  nextAllowedAt(userId: string, now?: number): number;
  /** When this account last reset, or null. Devices holding older local data wipe it on sign-in. */
  lastResetAt(userId: string): number | null;
}

export function createAccountReset(db: DatabaseSync): AccountReset {
  db.exec(`CREATE TABLE IF NOT EXISTS account_reset (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId TEXT NOT NULL,
    at INTEGER NOT NULL,
    hooks TEXT NOT NULL
  )`);
  const last = db.prepare('SELECT MAX(at) AS at FROM account_reset WHERE userId = ?');
  const log = db.prepare('INSERT INTO account_reset (userId, at, hooks) VALUES (?, ?, ?)');
  const hooks = new Map<string, ResetHook>();
  const tableExists = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?");

  const nextAllowedAt = (userId: string, now = Date.now()) => {
    const at = (last.get(userId) as { at: number | null }).at;
    return at !== null && now - at < RESET_COOLDOWN_MS ? at + RESET_COOLDOWN_MS : 0;
  };

  const register = (name: string, hook: ResetHook) => {
    hooks.set(name, hook);
  };

  return {
    register,
    names: () => [...hooks.keys()],
    registerTable(table, column = 'userId') {
      if (!/^[a-z_]+$/.test(table) || !/^[a-zA-Z_]+$/.test(column)) throw new Error(`bad table name ${table}`);
      if ((PROTECTED_TABLES as readonly string[]).includes(table)) throw new Error(`${table} must never be reset`);
      register(`table:${table}`, userId => {
        if (tableExists.get(table) === undefined) return;
        db.prepare(`DELETE FROM ${table} WHERE ${column} = ?`).run(userId);
      });
    },
    nextAllowedAt,
    lastResetAt: userId => (last.get(userId) as { at: number | null }).at,
    reset(userId, confirm, now = Date.now()) {
      if (typeof confirm !== 'string' || confirm.trim().toUpperCase() !== RESET_CONFIRM_WORD) {
        return { ok: false, status: 400, error: `Type ${RESET_CONFIRM_WORD} to confirm.` };
      }
      const next = nextAllowedAt(userId, now);
      if (next > now) {
        return { ok: false, status: 429, error: 'You can reset your account once every 30 days.', nextAllowedAt: next };
      }
      db.exec('BEGIN');
      try {
        for (const hook of hooks.values()) hook(userId);
        log.run(userId, now, JSON.stringify([...hooks.keys()]));
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      return { ok: true, nextAllowedAt: now + RESET_COOLDOWN_MS };
    },
  };
}

/** POST /api/account/reset and GET /api/account/reset. Signed-in players only. */
export function registerAccountResetRoutes(
  app: FastifyInstance,
  accounts: Accounts,
  resets: AccountReset,
  onReset: (player: { id: string; username: string }, bearer: string) => void | Promise<void>,
): void {
  app.get('/api/account/reset', async (request, reply) => {
    const player = await accounts.playerFromHeaders(request.headers).catch(() => null);
    if (!player) return reply.status(401).send({ error: 'Sign in first.' });
    return { nextAllowedAt: resets.nextAllowedAt(player.id), lastResetAt: resets.lastResetAt(player.id), confirmWord: RESET_CONFIRM_WORD };
  });

  app.post('/api/account/reset', async (request, reply) => {
    const player = await accounts.playerFromHeaders(request.headers).catch(() => null);
    if (!player) return reply.status(401).send({ error: 'Sign in first.' });
    const result = resets.reset(player.id, (request.body as { confirm?: unknown } | undefined)?.confirm);
    if (!result.ok) return reply.status(result.status).send({ error: result.error, nextAllowedAt: result.nextAllowedAt });
    const bearer = (request.headers.authorization ?? '').trim().replace(/^Bearer\s+/i, '').trim();
    await onReset(player, bearer);
    return { ok: true, nextAllowedAt: result.nextAllowedAt, lastResetAt: resets.lastResetAt(player.id) };
  });
}
