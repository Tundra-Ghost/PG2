import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import type { Accounts } from './accounts';
import { clientIp } from './clientIp';

/**
 * Crash and error reports from the game (docs/admin.md, Errors tab). No third-party
 * service: reports go into the server's own database, capped and pruned, and are
 * grouped by message plus top stack frame. The only personal detail kept is the
 * account id of a signed-in player.
 */
export const ERROR_KINDS = ['error', 'rejection', 'render', 'worker'] as const;
export type ErrorKind = (typeof ERROR_KINDS)[number];

export interface ErrorReportInput {
  kind: ErrorKind;
  message: string;
  stack: string;
  version: string;
  screen: string;
  device: string;
  viewport: string;
  mode: string;
  modifiers: string[];
}

export interface ErrorReport extends ErrorReportInput {
  id: number;
  createdAt: number;
  groupKey: string;
  userId: string | null;
}

export interface ErrorGroup {
  key: string;
  kind: ErrorKind;
  message: string;
  topFrame: string;
  count: number;
  firstSeen: number;
  lastSeen: number;
  versions: string[];
  devices: string[];
  screens: string[];
  /** Distinct signed-in accounts hit. Guests are not counted. */
  accounts: number;
  sampleStack: string;
  /** When it was marked resolved. A report after that reopens the group. */
  resolvedAt: number | null;
  resolved: boolean;
}

export const MAX_REPORTS = 5000;
export const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
export const REPORTS_PER_WINDOW = 20;
export const REPORT_WINDOW_MS = 10 * 60 * 1000;
/** For everyone together, so many addresses can't flush real reports out of the cap. */
export const REPORTS_PER_HOUR_TOTAL = 500;
const MAX_MESSAGE = 500;
const MAX_STACK = 4000;
const MAX_SHORT = 60;
const MAX_MODIFIERS = 30;

/** Sliding-window limiter keyed by client IP. */
export function createRateLimiter(limit: number, windowMs: number) {
  const recent = new Map<string, number[]>();
  return {
    allow(key: string, now = Date.now()): boolean {
      const hits = (recent.get(key) ?? []).filter(at => now - at < windowMs);
      if (hits.length >= limit) {
        recent.set(key, hits);
        return false;
      }
      hits.push(now);
      recent.set(key, hits);
      // Keep the map small: drop keys whose hits have all expired.
      if (recent.size > 10_000) {
        for (const [k, v] of recent) if (v.every(at => now - at >= windowMs)) recent.delete(k);
      }
      return true;
    },
  };
}

/**
 * The first stack line that names code, with line and column numbers and build hashes
 * removed, so one bug in two builds still lands in one group.
 */
export function topFrame(stack: string): string {
  const line = stack
    .split('\n')
    .map(l => l.trim())
    .find(l => /^at\s/.test(l) || /@\S/.test(l));
  if (!line) return '';
  return line
    .replace(/^at\s+/, '')
    .replace(/https?:\/\/[^/\s)]+/g, '')
    .replace(/\?[^\s):]*/g, '')
    .replace(/-[A-Za-z0-9_-]{8}(\.m?js)/g, '$1')
    .replace(/(:\d+)+\)?$/, m => (m.endsWith(')') ? ')' : ''))
    .slice(0, 200);
}

/** Numbers and quoted values vary between occurrences of one bug; mask them. */
export function normalizeMessage(message: string): string {
  return message
    .replace(/(["'`]).*?\1/g, '$1…$1')
    .replace(/\b0x[0-9a-f]+\b/gi, 'N')
    .replace(/\d+/g, 'N')
    .slice(0, 200);
}

export function groupKeyFor(report: Pick<ErrorReportInput, 'message' | 'stack'>): string {
  return `${normalizeMessage(report.message)}\n${topFrame(report.stack)}`;
}

function text(raw: unknown, max: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

/** A cleaned report, or null when it has no message. */
export function cleanReport(raw: unknown): ErrorReportInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;
  const message = text(body.message, MAX_MESSAGE).replace(/\s+/g, ' ');
  if (!message) return null;
  const kind = ERROR_KINDS.find(k => k === body.kind) ?? 'error';
  const modifiers = Array.isArray(body.modifiers)
    ? [...new Set(body.modifiers.filter((m): m is string => typeof m === 'string' && m.length > 0 && m.length <= MAX_SHORT))].slice(0, MAX_MODIFIERS)
    : [];
  return {
    kind,
    message,
    stack: text(body.stack, MAX_STACK),
    version: text(body.version, MAX_SHORT) || 'unknown',
    screen: text(body.screen, MAX_SHORT) || 'unknown',
    device: text(body.device, MAX_SHORT) || 'unknown',
    viewport: /^\d{1,5}x\d{1,5}$/.test(String(body.viewport)) ? String(body.viewport) : '',
    mode: text(body.mode, MAX_SHORT),
    modifiers,
  };
}

export interface ErrorStore {
  add(report: ErrorReportInput, userId: string | null, now?: number): number;
  /** Drops reports past retention, then the oldest past the cap. */
  prune(now?: number): void;
  count(): number;
  groups(now?: number): ErrorGroup[];
  resolve(key: string, now?: number): boolean;
}

export function createErrorStore(db: DatabaseSync, limits = { max: MAX_REPORTS, retentionMs: RETENTION_MS }): ErrorStore {
  db.exec(`CREATE TABLE IF NOT EXISTS error_report (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    createdAt INTEGER NOT NULL,
    groupKey TEXT NOT NULL,
    kind TEXT NOT NULL,
    message TEXT NOT NULL,
    stack TEXT NOT NULL,
    version TEXT NOT NULL,
    screen TEXT NOT NULL,
    device TEXT NOT NULL,
    viewport TEXT NOT NULL,
    mode TEXT NOT NULL,
    modifiers TEXT NOT NULL,
    userId TEXT
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS error_report_created ON error_report (createdAt)');
  db.exec(`CREATE TABLE IF NOT EXISTS error_group_state (
    groupKey TEXT PRIMARY KEY,
    resolvedAt INTEGER NOT NULL
  )`);

  const insert = db.prepare(
    `INSERT INTO error_report (createdAt, groupKey, kind, message, stack, version, screen, device, viewport, mode, modifiers, userId)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const pruneOld = db.prepare('DELETE FROM error_report WHERE createdAt < ?');
  const pruneOver = db.prepare('DELETE FROM error_report WHERE id NOT IN (SELECT id FROM error_report ORDER BY id DESC LIMIT ?)');
  const pruneStates = db.prepare('DELETE FROM error_group_state WHERE groupKey NOT IN (SELECT DISTINCT groupKey FROM error_report)');
  const countAll = db.prepare('SELECT COUNT(*) AS n FROM error_report');
  const all = db.prepare('SELECT * FROM error_report ORDER BY id');
  const states = db.prepare('SELECT groupKey, resolvedAt FROM error_group_state');
  const exists = db.prepare('SELECT 1 FROM error_report WHERE groupKey = ? LIMIT 1');
  const upsertState = db.prepare(
    'INSERT INTO error_group_state (groupKey, resolvedAt) VALUES (?, ?) ON CONFLICT(groupKey) DO UPDATE SET resolvedAt = excluded.resolvedAt',
  );

  const store: ErrorStore = {
    add(report, userId, now = Date.now()) {
      const result = insert.run(
        now,
        groupKeyFor(report),
        report.kind,
        report.message,
        report.stack,
        report.version,
        report.screen,
        report.device,
        report.viewport,
        report.mode,
        JSON.stringify(report.modifiers),
        userId,
      );
      store.prune(now);
      return Number(result.lastInsertRowid);
    },
    prune(now = Date.now()) {
      pruneOld.run(now - limits.retentionMs);
      pruneOver.run(limits.max);
      pruneStates.run();
    },
    count() {
      return Number((countAll.get() as { n: number }).n);
    },
    groups(now = Date.now()) {
      store.prune(now);
      const cutoff = now - limits.retentionMs;
      const resolvedAt = new Map((states.all() as { groupKey: string; resolvedAt: number }[]).map(s => [s.groupKey, s.resolvedAt]));
      const byKey = new Map<string, ErrorGroup & { versionSet: Set<string>; deviceSet: Set<string>; screenSet: Set<string>; accountSet: Set<string> }>();
      for (const row of all.all() as unknown as (Omit<ErrorReport, 'modifiers'> & { modifiers: string })[]) {
        if (row.createdAt < cutoff) continue;
        let group = byKey.get(row.groupKey);
        if (!group) {
          group = {
            key: row.groupKey,
            kind: row.kind,
            message: row.message,
            topFrame: topFrame(row.stack),
            count: 0,
            firstSeen: row.createdAt,
            lastSeen: row.createdAt,
            versions: [],
            devices: [],
            screens: [],
            accounts: 0,
            sampleStack: row.stack,
            resolvedAt: resolvedAt.get(row.groupKey) ?? null,
            resolved: false,
            versionSet: new Set(),
            deviceSet: new Set(),
            screenSet: new Set(),
            accountSet: new Set(),
          };
          byKey.set(row.groupKey, group);
        }
        group.count += 1;
        group.lastSeen = Math.max(group.lastSeen, row.createdAt);
        group.firstSeen = Math.min(group.firstSeen, row.createdAt);
        // The newest report is the sample: its stack matches the latest build.
        group.message = row.message;
        if (row.stack) group.sampleStack = row.stack;
        group.versionSet.add(row.version);
        group.deviceSet.add(row.device);
        group.screenSet.add(row.screen);
        if (row.userId) group.accountSet.add(row.userId);
      }
      return [...byKey.values()]
        .map(({ versionSet, deviceSet, screenSet, accountSet, ...group }) => ({
          ...group,
          versions: [...versionSet].sort().reverse(),
          devices: [...deviceSet].sort(),
          screens: [...screenSet].sort(),
          accounts: accountSet.size,
          resolved: group.resolvedAt !== null && group.lastSeen <= group.resolvedAt,
        }))
        .sort((a, b) => Number(a.resolved) - Number(b.resolved) || b.lastSeen - a.lastSeen);
    },
    resolve(key, now = Date.now()) {
      if (!exists.get(key)) return false;
      upsertState.run(key, now);
      return true;
    },
  };
  // Rows past retention go even when no new report arrives.
  store.prune();
  return store;
}

export function registerErrorRoutes(app: FastifyInstance, store: ErrorStore, accounts?: Accounts): void {
  const limiter = createRateLimiter(REPORTS_PER_WINDOW, REPORT_WINDOW_MS);
  const total = createRateLimiter(REPORTS_PER_HOUR_TOTAL, 60 * 60 * 1000);
  app.post('/api/errors', { bodyLimit: 16 * 1024 }, async (request, reply) => {
    if (!limiter.allow(clientIp(request)) || !total.allow('all')) return reply.status(429).send({ error: 'Too many reports.' });
    const report = cleanReport(request.body);
    if (!report) return reply.status(400).send({ error: 'No message.' });
    const player = accounts ? await accounts.playerFromHeaders(request.headers).catch(() => null) : null;
    store.add(report, player?.id ?? null);
    return { ok: true };
  });
}
