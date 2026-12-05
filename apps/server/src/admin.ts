import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Accounts } from './accounts';
import { MAX_REASON, USERNAME_RE, type Moderation } from './moderation';
import type { Player, RoomManager } from './rooms';
import type { QuarantinedRoom } from './store';
import type { DiskWatch } from './disk';
import { parseSurveyFilter, surveyLog, type SurveyStore } from './survey';
import type { UsageStore } from './usage';
import type { ErrorStore } from './errors';
import { FEEDBACK_KINDS, type FeedbackStore } from './feedback';
import type { ModifierStats } from './modStats';
import type { AchievementStore } from './achievements';
import type { BuildInfo } from './version';

/**
 * The owner's admin area. Admin rights come only from the ADMIN_ACCOUNT_IDS
 * setting (a Fly secret), never from code. Every route below /api/admin sits
 * behind one hook that checks the signed-in account on the server; guests and
 * other players get the same bare 403, so nothing hints at what is there.
 */
export function parseAdminIds(raw: string | undefined): Set<string> {
  return new Set((raw ?? '').split(',').map(id => id.trim()).filter(Boolean));
}

export interface AdminOptions {
  adminIds: Set<string>;
  /** Moderators see only the Moderation tab (modRoutes.ts). */
  isModerator(userId: string): boolean;
  build: BuildInfo;
  usage: UsageStore;
  surveys: SurveyStore;
  errors: ErrorStore;
  /** Player feedback and Roadmap suggestions. */
  feedback?: FeedbackStore;
  modifierStats: ModifierStats;
  /** Players per achievement (#275). */
  achievements: Pick<AchievementStore, 'unlockCounts' | 'players'>;
  moderation: Moderation;
  rooms: RoomManager;
  /** Disconnects a player's open sockets, e.g. right after a ban. */
  kick(userId: string): void;
  /** Ends a room and disconnects whoever is in it. */
  endRoom(roomId: string): boolean;
  /** How full the data volume is. Left out without a data folder. */
  disk?: DiskWatch;
  /** Saved 2v1 rooms that failed to load. */
  teamQuarantined?: () => QuarantinedRoom[];
}

/** Trimmed text with control characters removed, or null when empty or too long. */
export function cleanText(raw: unknown, max: number): string | null {
  if (typeof raw !== 'string') return null;
  const text = raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return text && text.length <= max ? text : null;
}

/** The admin a guarded request belongs to. Set by the hook, so always present in admin routes. */
export function adminOf(request: FastifyRequest): Player {
  const admin = (request as FastifyRequest & { admin?: Player }).admin;
  if (!admin) throw new Error('admin route without the admin check');
  return admin;
}

export function registerAdminRoutes(app: FastifyInstance, accounts: Accounts, options: AdminOptions): void {
  // The client asks this on every load, so it answers 200 for everyone and only says
  // whether the caller is an admin (#234). Every route below still returns 403.
  app.get('/api/admin/check', async request => {
    const player = await accounts.playerFromHeaders(request.headers).catch(() => null);
    const admin = !!player && options.adminIds.has(player.id);
    return { admin, moderator: admin || (!!player && options.isModerator(player.id)) };
  });

  void app.register(
    async scope => {
      scope.addHook('onRequest', async (request, reply) => {
        const player = options.adminIds.size > 0 ? await accounts.playerFromHeaders(request.headers).catch(() => null) : null;
        if (!player || !options.adminIds.has(player.id)) return reply.status(403).send({ error: 'Forbidden' });
        (request as FastifyRequest & { admin?: Player }).admin = player;
      });

      // Made-up admin paths answer like real ones, so nobody can map the routes.
      scope.setNotFoundHandler((_request, reply) => reply.status(403).send({ error: 'Forbidden' }));

      scope.get('/overview', async () => ({ server: options.build }));

      scope.get('/disk', async () => {
        try {
          return { disk: options.disk?.report() ?? null };
        } catch {
          return { disk: null };
        }
      });

      scope.get('/modifier-stats', async () => options.modifierStats.summary());

      // Players who unlocked each achievement, and how many players have any progress at all.
      scope.get('/achievements', async () => ({
        counts: options.achievements.unlockCounts(),
        players: options.achievements.players(),
      }));

      scope.get('/surveys', async request => surveyLog(options.surveys.list(), parseSurveyFilter(request.query)));

      scope.get('/errors', async () => ({ groups: options.errors.groups(), reports: options.errors.count() }));

      // Player feedback, newest first. ?kind=suggestion for the Roadmap suggestion box, ?status=all for handled ones too.
      scope.get('/feedback', async request => {
        const query = (request.query ?? {}) as { kind?: string; status?: string };
        const kind = FEEDBACK_KINDS.find(k => k === query.kind);
        const entries = options.feedback?.list(query.status === 'all' ? undefined : 'open') ?? [];
        const shown = entries.filter(e => !kind || e.kind === kind);
        return {
          entries: shown.slice(-200).reverse().map(({ id, createdAt, kind: k, message, username, status }) => ({ id, createdAt, kind: k, message, username, status })),
          total: shown.length,
        };
      });

      scope.post('/feedback/done', async (request, reply) => {
        const ids = (request.body as { ids?: unknown } | undefined)?.ids;
        if (!Array.isArray(ids) || ids.length === 0 || ids.length > 200 || !ids.every(id => Number.isInteger(id))) {
          return reply.status(400).send({ error: 'Send the ids to mark done.' });
        }
        const done = options.feedback?.markDone(ids as number[]) ?? 0;
        if (done === 0) return reply.status(404).send({ error: 'Nothing to mark done. Refresh the list.' });
        return { ok: true, done };
      });

      scope.post('/errors/resolve', async (request, reply) => {
        const key = (request.body as { key?: unknown } | undefined)?.key;
        if (typeof key !== 'string' || !options.errors.resolve(key)) return reply.status(404).send({ error: 'No such error group.' });
        return { ok: true };
      });

      // ── Moderator tools. Every change is written to the audit log. ──
      const { moderation } = options;
      type IdParams = { Params: { id: string } };

      scope.get('/accounts', async request => {
        const q = (request.query as { q?: unknown }).q;
        return { accounts: typeof q === 'string' && q.trim() && q.length <= 40 ? moderation.find(q) : [] };
      });

      scope.get<IdParams>('/accounts/:id', async (request, reply) => {
        const account = moderation.account(request.params.id);
        if (!account) return reply.status(404).send({ error: 'No such account.' });
        const games = options.rooms.adminList().filter(room => room.whiteId === account.id || room.blackId === account.id);
        return { account, games, feedback: moderation.feedbackFrom(account.id) };
      });

      scope.post<IdParams>('/accounts/:id/ban', async (request, reply) => {
        const reason = cleanText((request.body as { reason?: unknown } | undefined)?.reason, MAX_REASON);
        if (!reason) return reply.status(400).send({ error: 'Give a reason.' });
        if (options.adminIds.has(request.params.id)) return reply.status(400).send({ error: 'Admins cannot be banned here.' });
        if (!(await moderation.ban(adminOf(request), request.params.id, reason))) return reply.status(404).send({ error: 'No such account.' });
        options.kick(request.params.id);
        return { ok: true };
      });

      scope.post<IdParams>('/accounts/:id/unban', async (request, reply) => {
        const reason = cleanText((request.body as { reason?: unknown } | undefined)?.reason, MAX_REASON) ?? 'no reason given';
        const result = moderation.unban(adminOf(request), request.params.id, reason);
        if (result === 'missing') return reply.status(404).send({ error: 'No such account.' });
        if (result === 'not banned') return reply.status(409).send({ error: 'That account is not banned.' });
        return { ok: true };
      });

      scope.post<IdParams>('/accounts/:id/rename', async (request, reply) => {
        const name = (request.body as { username?: unknown } | undefined)?.username;
        if (typeof name !== 'string' || !USERNAME_RE.test(name)) {
          return reply.status(400).send({ error: 'Usernames need 3 to 30 letters, numbers, _ or .' });
        }
        const result = await moderation.rename(adminOf(request), request.params.id, name);
        if (result === 'missing') return reply.status(404).send({ error: 'No such account.' });
        if (result === 'taken') return reply.status(409).send({ error: 'That username is taken.' });
        options.kick(request.params.id);
        return { ok: true };
      });

      scope.get('/rooms', async () => ({ rooms: options.rooms.adminList().map(({ whiteId, blackId, ...room }) => room) }));

      // Saved games that failed to load on start. Kept on disk, never deleted, so they can be restored.
      scope.get('/rooms/quarantined', async () => ({
        rooms: [
          ...options.rooms.quarantined().map(room => ({ ...room, mode: '1v1' })),
          ...(options.teamQuarantined?.() ?? []).map(room => ({ ...room, mode: '2v1' })),
        ],
      }));

      scope.post<IdParams>('/rooms/:id/end', async (request, reply) => {
        const reason = cleanText((request.body as { reason?: unknown } | undefined)?.reason, MAX_REASON) ?? 'stuck room';
        if (!options.endRoom(request.params.id)) return reply.status(404).send({ error: 'No such room.' });
        moderation.log(adminOf(request), 'end room', request.params.id, reason);
        return { ok: true };
      });

      scope.get('/audit', async () => ({ entries: moderation.audit() }));

      scope.get('/stats', async () => ({ accounts: options.usage.accounts(), daily: options.usage.daily() }));
    },
    { prefix: '/api/admin' },
  );
}
