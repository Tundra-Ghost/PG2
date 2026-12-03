import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Accounts } from './accounts';
import { cleanText } from './admin';
import type { Conduct, SanctionKind } from './conduct';
import { MAX_REASON, type Moderation } from './moderation';
import type { Player, RoomManager } from './rooms';

/**
 * Moderators (#fair-play). Admins (ADMIN_ACCOUNT_IDS) grant and revoke the
 * role; moderators reach only /api/mod. Everyone else gets the same bare 403
 * as the admin area. Every action names a reason and lands in the audit log.
 */
export interface Moderators {
  has(userId: string): boolean;
  list(): { id: string; username: string; grantedAt: number; grantedBy: string }[];
  grant(userId: string, by: string): boolean;
  revoke(userId: string): boolean;
}

export function createModerators(db: DatabaseSync): Moderators {
  db.exec(`CREATE TABLE IF NOT EXISTS moderator (
    userId TEXT PRIMARY KEY,
    grantedAt INTEGER NOT NULL,
    grantedBy TEXT NOT NULL
  )`);
  const has = db.prepare('SELECT 1 FROM moderator WHERE userId = ?');
  const list = db.prepare(`SELECT m.userId AS id, COALESCE(u.username, '?') AS username, m.grantedAt, m.grantedBy
    FROM moderator m LEFT JOIN user u ON u.id = m.userId ORDER BY m.grantedAt`);
  const exists = db.prepare('SELECT 1 FROM user WHERE id = ?');
  const insert = db.prepare('INSERT OR IGNORE INTO moderator (userId, grantedAt, grantedBy) VALUES (?, ?, ?)');
  const remove = db.prepare('DELETE FROM moderator WHERE userId = ?');
  return {
    has: id => has.get(id) !== undefined,
    list: () => list.all() as { id: string; username: string; grantedAt: number; grantedBy: string }[],
    grant(id, by) {
      if (exists.get(id) === undefined) return false;
      insert.run(id, Date.now(), by);
      return true;
    },
    revoke: id => Number(remove.run(id).changes) > 0,
  };
}

const FAIR_PLAY_ACTIONS = new Set(['dismiss', 'warn', 'mute chat', 'unmute chat', 'ranked ban', 'lift ranked ban', 'ban', 'unban', 'rollback']);

export interface ModOptions {
  adminIds: Set<string>;
  moderators: Moderators;
  moderation: Moderation;
  conduct: Conduct;
  rooms: RoomManager;
  kick(userId: string): void;
}

type Guarded = FastifyRequest & { mod?: Player };
function modOf(request: FastifyRequest): Player {
  const mod = (request as Guarded).mod;
  if (!mod) throw new Error('mod route without the mod check');
  return mod;
}

/** Days for a timed sanction: 1 to 365, or null for no end. */
function parseDays(raw: unknown): number | null | undefined {
  if (raw === undefined || raw === null) return null;
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= 365 ? raw : undefined;
}

export function registerModRoutes(app: FastifyInstance, accounts: Accounts, options: ModOptions): void {
  const { adminIds, moderators, moderation, conduct } = options;
  const isMod = (id: string) => adminIds.has(id) || moderators.has(id);

  // ── Player side: reports and their own notices. ──
  app.post('/api/conduct/report', async (request, reply) => {
    const player = await accounts.playerFromHeaders(request.headers).catch(() => null);
    if (!player) return reply.status(401).send({ error: 'Sign in to report a player.' });
    const body = (request.body ?? {}) as { roomId?: unknown; reason?: unknown; note?: unknown };
    const roomId = typeof body.roomId === 'string' ? body.roomId.trim().toUpperCase() : '';
    const result = conduct.report(player.id, roomId, body.reason, body.note, options.rooms.seatAccounts(roomId));
    if (!result.ok) return reply.status(result.status).send({ error: result.error });
    return { ok: true };
  });

  app.get('/api/conduct/status', async (request, reply) => {
    const player = await accounts.playerFromHeaders(request.headers).catch(() => null);
    if (!player) return reply.status(401).send({ error: 'Sign in first.' });
    return conduct.status(player.id);
  });

  app.post<{ Params: { id: string } }>('/api/conduct/notices/:id/seen', async (request, reply) => {
    const player = await accounts.playerFromHeaders(request.headers).catch(() => null);
    if (!player) return reply.status(401).send({ error: 'Sign in first.' });
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || !conduct.markSeen(player.id, id)) return reply.status(404).send({ error: 'No such notice.' });
    return { ok: true };
  });

  // ── Admin only: who is a moderator. ──
  void app.register(
    async scope => {
      scope.addHook('onRequest', async (request, reply) => {
        const player = adminIds.size > 0 ? await accounts.playerFromHeaders(request.headers).catch(() => null) : null;
        if (!player || !adminIds.has(player.id)) return reply.status(403).send({ error: 'Forbidden' });
        (request as Guarded).mod = player;
      });
      scope.get('/', async () => ({ moderators: moderators.list() }));
      scope.post<{ Params: { id: string } }>('/:id/grant', async (request, reply) => {
        const target = moderation.account(request.params.id);
        if (!target || !moderators.grant(target.id, modOf(request).username)) return reply.status(404).send({ error: 'No such account.' });
        moderation.log(modOf(request), 'grant moderator', target.username, '');
        return { ok: true };
      });
      scope.post<{ Params: { id: string } }>('/:id/revoke', async (request, reply) => {
        const target = moderation.account(request.params.id);
        if (!target || !moderators.revoke(target.id)) return reply.status(404).send({ error: 'Not a moderator.' });
        moderation.log(modOf(request), 'revoke moderator', target.username, '');
        return { ok: true };
      });
    },
    { prefix: '/api/admin/moderators' },
  );

  // ── Moderators and admins: the fair-play queue and actions. ──
  void app.register(
    async scope => {
      scope.addHook('onRequest', async (request, reply) => {
        const player = await accounts.playerFromHeaders(request.headers).catch(() => null);
        if (!player || !isMod(player.id)) return reply.status(403).send({ error: 'Forbidden' });
        (request as Guarded).mod = player;
      });
      scope.setNotFoundHandler((_request, reply) => reply.status(403).send({ error: 'Forbidden' }));

      type IdParams = { Params: { id: string } };

      scope.get('/queue', async () => ({ players: conduct.queue() }));

      scope.get('/accounts', async request => {
        const q = (request.query as { q?: unknown }).q;
        return { accounts: typeof q === 'string' && q.trim() && q.length <= 40 ? moderation.find(q) : [] };
      });

      scope.get<IdParams>('/players/:id', async (request, reply) => {
        const account = moderation.account(request.params.id);
        if (!account) return reply.status(404).send({ error: 'No such account.' });
        const games = conduct.gamesOf(account.id, 50).map(({ thinkMs, ...game }) => ({
          ...game,
          moves: thinkMs.length,
          medianThinkMs: thinkMs.length ? [...thinkMs].sort((a, b) => a - b)[thinkMs.length >> 1] : null,
        }));
        return {
          account,
          role: adminIds.has(account.id) ? 'admin' : moderators.has(account.id) ? 'moderator' : 'player',
          elo: accounts.ratings.get(account.id),
          flags: conduct.flags(account.id),
          reports: conduct.reportsAgainst(account.id),
          sanctions: conduct.sanctions(account.id),
          games,
          ratingHistory: conduct.ratingHistory(account.id).slice(0, 200),
        };
      });

      /**
       * Checks the target and the reason for an action. Nobody acts on an
       * admin or on themselves, and only admins act on moderators.
       */
      const target = (request: FastifyRequest<IdParams>, reply: { status(code: number): { send(body: unknown): unknown } }) => {
        const mod = modOf(request);
        const account = moderation.account(request.params.id);
        const reason = cleanText((request.body as { reason?: unknown } | undefined)?.reason, MAX_REASON);
        const fail = (status: number, error: string) => {
          reply.status(status).send({ error });
          return null;
        };
        if (!account) return fail(404, 'No such account.');
        if (!reason) return fail(400, 'Give a reason.');
        if (account.id === mod.id) return fail(400, 'You cannot act on your own account.');
        if (adminIds.has(account.id)) return fail(400, 'Admins cannot be moderated here.');
        if (moderators.has(account.id) && !adminIds.has(mod.id)) return fail(403, 'Only an admin can act on a moderator.');
        return { mod, account, reason };
      };

      scope.post<IdParams>('/players/:id/dismiss', async (request, reply) => {
        const t = target(request, reply);
        if (!t) return reply;
        conduct.dismiss(t.account.id);
        moderation.log(t.mod, 'dismiss', t.account.username, t.reason);
        return { ok: true };
      });

      const sanctionRoute = (path: string, kind: SanctionKind, label: string) =>
        scope.post<IdParams>(`/players/:id/${path}`, async (request, reply) => {
          const t = target(request, reply);
          if (!t) return reply;
          const days = kind === 'warn' ? null : parseDays((request.body as { days?: unknown }).days);
          if (days === undefined) return reply.status(400).send({ error: 'Days must be a whole number from 1 to 365, or empty for no end.' });
          conduct.sanction(t.account.id, kind, t.reason, t.mod.username, days);
          moderation.log(t.mod, label, t.account.username, days ? `${t.reason} (${days} days)` : t.reason);
          return { ok: true };
        });
      sanctionRoute('warn', 'warn', 'warn');
      sanctionRoute('mute', 'mute', 'mute chat');
      sanctionRoute('ranked-ban', 'ranked_ban', 'ranked ban');

      const liftRoute = (path: string, kind: 'mute' | 'ranked_ban', label: string) =>
        scope.post<IdParams>(`/players/:id/${path}`, async (request, reply) => {
          const t = target(request, reply);
          if (!t) return reply;
          if (!conduct.lift(t.account.id, kind)) return reply.status(409).send({ error: 'Nothing to lift.' });
          moderation.log(t.mod, label, t.account.username, t.reason);
          return { ok: true };
        });
      liftRoute('unmute', 'mute', 'unmute chat');
      liftRoute('ranked-unban', 'ranked_ban', 'lift ranked ban');

      scope.post<IdParams>('/players/:id/ban', async (request, reply) => {
        const t = target(request, reply);
        if (!t) return reply;
        await moderation.ban(t.mod, t.account.id, t.reason);
        options.kick(t.account.id);
        return { ok: true };
      });

      scope.post<IdParams>('/players/:id/unban', async (request, reply) => {
        const t = target(request, reply);
        if (!t) return reply;
        if (moderation.unban(t.mod, t.account.id, t.reason) === 'not banned') return reply.status(409).send({ error: 'That account is not banned.' });
        return { ok: true };
      });

      scope.post<IdParams>('/players/:id/rollback', async (request, reply) => {
        const t = target(request, reply);
        if (!t) return reply;
        const raw = (request.body as { gameIds?: unknown }).gameIds;
        if (!Array.isArray(raw) || raw.length === 0 || raw.length > 100 || !raw.every(id => Number.isInteger(id) && id > 0)) {
          return reply.status(400).send({ error: 'Pick the games to roll back.' });
        }
        const result = conduct.rollback(t.account.id, raw as number[], t.mod.username, t.reason);
        if (result.rolledBack.length === 0) return reply.status(409).send({ error: 'None of those games gained rating points.' });
        moderation.log(t.mod, 'rollback', t.account.username, `-${result.points} from ${result.rolledBack.join(', ')}: ${t.reason}`);
        return { ok: true, ...result };
      });

      // Moderators see fair-play actions only; renames, room ends and role changes stay in the admin log.
      scope.get('/audit', async () => ({ entries: moderation.audit(500).filter(e => FAIR_PLAY_ACTIONS.has(e.action)).slice(0, 200) }));
    },
    { prefix: '/api/mod' },
  );
}
