import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import {
  ACHIEVEMENTS,
  ALL_MODIFIERS,
  MAX_COUNT,
  PIECE_SET_IDS,
  PROMOTION_TYPES,
  TIME_CONTROL_IDS,
  applyGame,
  applyStats,
  emptyProgress,
  mergeProgress,
  normalizeProgress,
  type AchievementProgress,
  type GameFacts,
  type ProgressUpdate,
  type StatKey,
} from '@pigeon-chess/game-core';
import type { Accounts } from './accounts';

/**
 * Achievements for accounts (#275). The server keeps each player's progress, so
 * it syncs between devices and online results can't be faked: online games are
 * judged here from the room, and ELO and friends are read from the server's own
 * tables. Bot and local games are judged in the browser and sent in.
 */
export interface AchievementStore {
  get(userId: string): AchievementProgress;
  /** Reads ELO and friend count and unlocks what they earn. */
  refresh(userId: string): ProgressUpdate;
  recordGame(userId: string, facts: GameFacts): ProgressUpdate;
  /** Joins a browser's progress (a guest's, on sign-in) into the account. */
  merge(userId: string, incoming: AchievementProgress): ProgressUpdate;
  /** Players who unlocked each achievement, for the admin area. */
  unlockCounts(): Record<string, number>;
  /** Accounts with any saved progress. */
  players(): number;
}

export interface AchievementDeps {
  elo(userId: string): number;
  /** Extra stats the server judges, e.g. Mastery and Collection (collection/stats.ts). */
  stats?(userId: string, unlocked: Record<string, string>): Partial<Record<StatKey, number>>;
  /** Also told about every counted game, e.g. for Mastery. Errors are logged, never thrown. */
  onGame?(userId: string, facts: GameFacts): void;
  /** Told about every new unlock once it is saved, e.g. for the Discord feed. Errors are logged, never thrown. */
  onUnlock?(userId: string, unlocked: readonly string[]): void;
}

export function createAchievementStore(db: DatabaseSync, deps: AchievementDeps): AchievementStore {
  db.exec(`CREATE TABLE IF NOT EXISTS achievement_progress (
    userId TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    updatedAt INTEGER NOT NULL
  )`);
  // One row per unlock, so the admin counts are a single query.
  db.exec(`CREATE TABLE IF NOT EXISTS achievement_unlock (
    userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    achievementId TEXT NOT NULL,
    unlockedAt TEXT NOT NULL,
    PRIMARY KEY (userId, achievementId)
  )`);
  const read = db.prepare('SELECT data FROM achievement_progress WHERE userId = ?');
  const write = db.prepare(`INSERT INTO achievement_progress (userId, data, updatedAt) VALUES (?, ?, ?)
    ON CONFLICT(userId) DO UPDATE SET data = excluded.data, updatedAt = excluded.updatedAt`);
  const writeUnlock = db.prepare(`INSERT INTO achievement_unlock (userId, achievementId, unlockedAt) VALUES (?, ?, ?)
    ON CONFLICT(userId, achievementId) DO NOTHING`);
  const counts = db.prepare('SELECT achievementId, COUNT(*) AS players FROM achievement_unlock GROUP BY achievementId');
  const playerCount = db.prepare('SELECT COUNT(*) AS n FROM achievement_progress');

  /** Friends, read straight from the social table. Zero before that table exists. */
  const friendCount = (userId: string): number => {
    try {
      const row = db
        .prepare('SELECT COUNT(*) AS n FROM friendship WHERE accepted = 1 AND (userA = ? OR userB = ?)')
        .get(userId, userId) as { n: number } | undefined;
      return row?.n ?? 0;
    } catch {
      return 0;
    }
  };

  const get = (userId: string): AchievementProgress => {
    const row = read.get(userId) as { data: string } | undefined;
    if (!row) return emptyProgress();
    try {
      return normalizeProgress(JSON.parse(row.data));
    } catch {
      return emptyProgress();
    }
  };

  const save = (userId: string, update: ProgressUpdate): ProgressUpdate => {
    db.exec('BEGIN');
    try {
      write.run(userId, JSON.stringify(update.progress), Date.now());
      for (const [id, at] of Object.entries(update.progress.unlocked)) writeUnlock.run(userId, id, at);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    if (update.unlocked.length > 0) {
      try {
        deps.onUnlock?.(userId, update.unlocked);
      } catch (error) {
        console.error('unlock hook failed', error);
      }
    }
    return update;
  };

  const withStats = (userId: string, update: ProgressUpdate): ProgressUpdate => {
    let result = update;
    // A reward can feed another goal (Hall of Frames' Prism Feathers counts for Fully Feathered),
    // so a pass that unlocked something runs once more. Two passes at most.
    for (let pass = 0; pass < 2; pass++) {
      const stats = applyStats(result.progress, { ...deps.stats?.(userId, result.progress.unlocked), elo: deps.elo(userId), friends: friendCount(userId) });
      result = { progress: stats.progress, unlocked: [...result.unlocked, ...stats.unlocked] };
      if (stats.unlocked.length === 0) break;
    }
    return result;
  };

  return {
    get,
    refresh(userId) {
      const update = withStats(userId, { progress: get(userId), unlocked: [] });
      return update.unlocked.length > 0 ? save(userId, update) : update;
    },
    recordGame(userId, facts) {
      try {
        deps.onGame?.(userId, facts);
      } catch (error) {
        console.error('game hook failed', error);
      }
      return save(userId, withStats(userId, applyGame(get(userId), facts)));
    },
    merge(userId, incoming) {
      return save(userId, withStats(userId, mergeProgress(get(userId), incoming, { trusted: false })));
    },
    players() {
      return (playerCount.get() as { n: number }).n;
    },
    unlockCounts() {
      const result: Record<string, number> = Object.fromEntries(ACHIEVEMENTS.map(def => [def.id, 0]));
      for (const row of counts.all() as { achievementId: string; players: number }[]) {
        if (row.achievementId in result) result[row.achievementId] = row.players;
      }
      return result;
    },
  };
}

const str = (value: unknown, max = 80): string | null => (typeof value === 'string' && value.length <= max ? value : null);
const count = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0);
const ids = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string' && id.length <= 40).slice(0, 200) : [];
const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  (options as readonly unknown[]).includes(value) ? (value as T) : fallback;

const CARD_IDS = new Set(ALL_MODIFIERS.map(card => card.id));

function parseCardUse(raw: unknown, drafted: string[]): GameFacts['cardUse'] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: NonNullable<GameFacts['cardUse']> = {};
  for (const [id, use] of Object.entries(raw as Record<string, unknown>)) {
    if (!drafted.includes(id) || !use || typeof use !== 'object') continue;
    const u = use as Record<string, unknown>;
    out[id] = { events: count(u.events), abilityUses: count(u.abilityUses), abilityCaptures: count(u.abilityCaptures) };
  }
  return out;
}

const DRAW_REASONS = ['stalemate', '50-move', 'threefold', 'insufficient', 'agreement', 'timeout-insufficient'] as const;

/**
 * A bot or local game a browser sends in. Anything online is refused: the server
 * judges those itself from the room.
 */
export function parseClientFacts(raw: unknown): GameFacts | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;
  const gameId = str(body.gameId);
  if (!gameId) return null;
  if (body.opponent !== 'bot' && body.opponent !== 'local') return null;
  const result = oneOf(body.result, ['win', 'loss', 'draw'] as const, 'loss');
  // Only real cards, no repeats, and no more than a draft can hold.
  const drafted = Array.isArray(body.drafted) ? [...new Set(ids(body.drafted).filter(id => CARD_IDS.has(id)))].slice(0, MAX_COUNT) : null;
  return {
    gameId,
    opponent: body.opponent,
    matchMode: oneOf(body.matchMode, ['story', 'quick'] as const, 'quick'),
    ranked: false,
    bot: str(body.bot, 20),
    friendChallenge: false,
    result,
    ending: oneOf(body.ending, ['checkmate', 'draw', 'resigned', 'abandoned', 'timeout'] as const, 'abandoned'),
    drawReason: (DRAW_REASONS as readonly unknown[]).includes(body.drawReason) ? (body.drawReason as GameFacts['drawReason']) : null,
    myMoves: count(body.myMoves),
    piecesLost: count(body.piecesLost),
    maxDeficit: count(body.maxDeficit),
    enPassant: count(body.enPassant),
    promotions: ids(body.promotions).filter((type): type is GameFacts['promotions'][number] => (PROMOTION_TYPES as readonly string[]).includes(type)),
    piecesLeft: count(body.piecesLeft),
    modifiers: ids(body.modifiers),
    drafted,
    draftCost: typeof body.draftCost === 'number' && Number.isFinite(body.draftCost) ? Math.round(body.draftCost) : 0,
    usedRandom: body.usedRandom === true,
    fog: body.fog === true,
    cursed: body.cursed === true,
    timeControl: oneOf(body.timeControl, TIME_CONTROL_IDS, 'untimed'),
    maxTrinketsOnCard: Math.min(2, count(body.maxTrinketsOnCard)),
    setsUsed: Math.min(6, Math.max(1, count(body.setsUsed))),
    fullCrayon: body.fullCrayon === true,
    // Known sets only (Birds of a Feather, Costume Party).
    pieceSets: [...new Set(ids(body.pieceSets).filter(id => (PIECE_SET_IDS as readonly string[]).includes(id)))].slice(0, 6),
    clockLeftMs: typeof body.clockLeftMs === 'number' && Number.isFinite(body.clockLeftMs) ? Math.max(0, body.clockLeftMs) : null,
    theirMoves: count(body.theirMoves),
    // The capture streak (Pigeon+ bot games). The payoff itself is never taken from a browser.
    ...(body.bestStreak !== undefined ? { bestStreak: Math.min(99, count(body.bestStreak)) } : {}),
    // Trinkets were on: never counts as ranked or Pigeon+ (docs/progression.md 1.4).
    upgraded: body.upgraded === true,
    cardUse: parseCardUse(body.cardUse, drafted ?? []),
    // The Coach's graduation match. Its rewards are still judged from the other facts (coach/rewards.ts).
    ...(body.coachTrack === 'modifiers' || body.coachTrack === 'basics' ? { coachTrack: body.coachTrack } : {}),
  };
}

export function registerAchievementRoutes(app: FastifyInstance, accounts: Accounts, store: AchievementStore): void {
  app.get('/api/achievements', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    return store.refresh(userId);
  });

  app.post('/api/achievements/merge', { bodyLimit: 64 * 1024 }, async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    const progress = (request.body as { progress?: unknown } | undefined)?.progress;
    return store.merge(userId, normalizeProgress(progress));
  });

  app.post('/api/achievements/game', { bodyLimit: 16 * 1024 }, async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    const facts = parseClientFacts((request.body as { facts?: unknown } | undefined)?.facts);
    if (!facts) return reply.status(400).send({ error: 'Expected a finished bot or local game.' });
    // Story matches count only from server-checked runs (storyRuns.ts), never from a browser's word.
    if (facts.matchMode === 'story') return store.refresh(userId);
    return store.recordGame(userId, facts);
  });
}
