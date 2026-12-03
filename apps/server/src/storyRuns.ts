import { randomInt, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import {
  TOWER_IDS,
  draftMasteryOf,
  duplicateDrop,
  fitsSlot,
  gameFacts,
  getItem,
  grantItems,
  masteryLevel,
  modifierRegistry,
  slotsFor,
  storyRunRewards,
  verifyStoryRun,
  type MasterySave,
  type RunAction,
  type RunRecord,
  type TowerId,
} from '@pigeon-chess/game-core';
import type { Accounts } from './accounts';
import type { AchievementStore } from './achievements';
import type { ProgressionStore } from './progression';

/**
 * Server-checked Story runs (docs/story/README.md section 11, docs/progression.md
 * section 10). A signed-in player's run starts here: the server picks the seed
 * and keeps the run. The browser sends the run's choices as it goes. The server
 * plays the whole run again (`verifyStoryRun`) and only then pays: Mastery XP and
 * achievements for each match, Trinket drops (or duplicate XP), and at the end
 * Prestige, the Tower clear items and Viktor's Monocle. Each is paid once.
 *
 * A run that does not check out pays nothing more and is closed. The browser
 * shows a friendly note; the run itself carries on locally.
 */

export const STORY_NOTE = {
  rejected: "This run couldn't be checked, so it gives no account rewards. You can keep playing it.",
  replaced: 'A newer run started on your account, so this one gives no account rewards.',
} as const;

/** Most runs one account may start in a day. */
export const MAX_RUNS_PER_DAY = 40;
/** Most choices a run may hold. Tower 1 needs about 40. */
export const MAX_RUN_ACTIONS = 300;

export interface StoryProgress {
  prestige: number;
  runsFinished: number;
  cleared: TowerId[];
}

export interface StoryGrant {
  items: string[];
  /** Mastery XP from duplicate Trinkets, per card. */
  duplicateXp: Record<string, number>;
  prestige: number;
}

export type SyncResult =
  | { ok: true; done: boolean; granted: StoryGrant; progress: StoryProgress }
  | { ok: false; note: string };

type RunStatus = 'open' | 'done' | 'rejected' | 'replaced';

interface RunRow {
  id: string;
  userId: string;
  tower: number;
  seed: number;
  teachingMap: number;
  implemented: string;
  actions: string;
  grantedMatches: number;
  status: RunStatus;
}

export interface StoryRunStore {
  start(userId: string, tower: TowerId, teachingMap: boolean): RunRecord | 'limit';
  sync(userId: string, runId: string, actions: unknown): SyncResult | 'missing';
  progress(userId: string): StoryProgress;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function createStoryRunStore(db: DatabaseSync, achievements: AchievementStore, progression: ProgressionStore): StoryRunStore {
  db.exec(`CREATE TABLE IF NOT EXISTS story_run (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    tower INTEGER NOT NULL,
    seed INTEGER NOT NULL,
    teachingMap INTEGER NOT NULL,
    implemented TEXT NOT NULL,
    actions TEXT NOT NULL,
    grantedMatches INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    createdAt INTEGER NOT NULL,
    updatedAt INTEGER NOT NULL
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS story_run_user ON story_run (userId, createdAt)');
  db.exec(`CREATE TABLE IF NOT EXISTS story_progress (
    userId TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    updatedAt INTEGER NOT NULL
  )`);

  const insertRun = db.prepare(`INSERT INTO story_run (id, userId, tower, seed, teachingMap, implemented, actions, grantedMatches, status, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, '[]', 0, 'open', ?, ?)`);
  const replaceOpen = db.prepare(`UPDATE story_run SET status = 'replaced', updatedAt = ? WHERE userId = ? AND tower = ? AND status = 'open'`);
  const runsSince = db.prepare('SELECT COUNT(*) AS n FROM story_run WHERE userId = ? AND createdAt > ?');
  const readRun = db.prepare('SELECT * FROM story_run WHERE id = ? AND userId = ?');
  const writeRun = db.prepare('UPDATE story_run SET actions = ?, grantedMatches = ?, status = ?, updatedAt = ? WHERE id = ?');
  const readProgress = db.prepare('SELECT data FROM story_progress WHERE userId = ?');
  const writeProgress = db.prepare(`INSERT INTO story_progress (userId, data, updatedAt) VALUES (?, ?, ?)
    ON CONFLICT(userId) DO UPDATE SET data = excluded.data, updatedAt = excluded.updatedAt`);

  const progress = (userId: string): StoryProgress => {
    const row = readProgress.get(userId) as { data: string } | undefined;
    const empty: StoryProgress = { prestige: 0, runsFinished: 0, cleared: [] };
    if (!row) return empty;
    try {
      const raw = JSON.parse(row.data) as Partial<StoryProgress>;
      return {
        prestige: Number.isInteger(raw.prestige) ? raw.prestige! : 0,
        runsFinished: Number.isInteger(raw.runsFinished) ? raw.runsFinished! : 0,
        cleared: Array.isArray(raw.cleared) ? raw.cleared.filter((t): t is TowerId => (TOWER_IDS as readonly unknown[]).includes(t)) : [],
      };
    } catch {
      return empty;
    }
  };

  const recordOf = (row: RunRow, actions: RunAction[]): RunRecord => ({
    version: 2,
    id: row.id,
    tower: row.tower as TowerId,
    seed: row.seed,
    teachingMap: row.teachingMap === 1,
    bonuses: {},
    implemented: JSON.parse(row.implemented) as string[],
    actions,
  });

  /** A Trinket Viktor brought must be owned and fit an open slot of a card he brought. */
  const trinketsAllowed = (owned: Record<string, string>, mastery: MasterySave) => (cards: readonly string[], trinkets: readonly string[]) =>
    new Set(trinkets).size === trinkets.length &&
    trinkets.every(id => {
      const item = getItem(id);
      if (!item || item.kind !== 'trinket' || !(id in owned)) return false;
      return cards.some(card => {
        const level = masteryLevel(mastery.cards[card]?.xp ?? 0);
        return slotsFor(card).some(slot => slot.level <= level && fitsSlot(item, slot.colour, card));
      });
    });

  const close = (row: RunRow, status: RunStatus) => writeRun.run(row.actions, row.grantedMatches, status, Date.now(), row.id);

  return {
    progress,
    start(userId, tower, teachingMap) {
      const now = Date.now();
      if ((runsSince.get(userId, now - DAY_MS) as { n: number }).n >= MAX_RUNS_PER_DAY) return 'limit';
      // One run per Tower: a new one closes the old.
      replaceOpen.run(now, userId, tower);
      const row = {
        id: `srv-${randomUUID()}`,
        seed: randomInt(0, 0x7fffffff),
        teachingMap: tower === 1 && teachingMap,
        implemented: modifierRegistry.getAll().map(def => def.id),
      };
      insertRun.run(row.id, userId, tower, row.seed, row.teachingMap ? 1 : 0, JSON.stringify(row.implemented), now, now);
      return { version: 2, id: row.id, tower, seed: row.seed, teachingMap: row.teachingMap, bonuses: {}, implemented: row.implemented, actions: [] };
    },
    sync(userId, runId, raw) {
      const row = readRun.get(runId, userId) as RunRow | undefined;
      if (!row) return 'missing';
      const current = progress(userId);
      const nothing: StoryGrant = { items: [], duplicateXp: {}, prestige: 0 };
      if (row.status === 'done') return { ok: true, done: true, granted: nothing, progress: current };
      if (row.status === 'replaced') return { ok: false, note: STORY_NOTE.replaced };
      if (row.status === 'rejected') return { ok: false, note: STORY_NOTE.rejected };

      const reject = (): SyncResult => {
        close(row, 'rejected');
        return { ok: false, note: STORY_NOTE.rejected };
      };
      if (!Array.isArray(raw) || raw.length > MAX_RUN_ACTIONS) return reject();
      // The choices already checked may not change: a run only grows.
      const before = JSON.parse(row.actions) as unknown[];
      if (raw.length < before.length || before.some((a, i) => JSON.stringify(a) !== JSON.stringify(raw[i]))) return reject();
      const actions = raw as RunAction[];

      const saved = progression.get(userId);
      const owned = progression.owned(userId);
      const record = recordOf(row, actions);
      const { actions: _actions, ...issued } = record;
      const verified = verifyStoryRun(record, { issued, trinketsAllowed: trinketsAllowed(owned, saved.mastery) });
      if (!verified.ok) return reject();

      const rewards = storyRunRewards(record, verified, current.cleared);
      const granted: StoryGrant = { items: [], duplicateXp: {}, prestige: 0 };
      const fresh = verified.matches.filter(m => m.index >= row.grantedMatches);

      // Matches: Mastery XP and achievements, judged from the replayed board.
      for (const match of fresh) {
        const facts = gameFacts(match.state, 'white', {
          gameId: `story:${row.id}:${match.index}`,
          opponent: 'bot',
          matchMode: 'story',
          bot: match.bot,
          result: match.result,
          drafted: match.cards,
          draftMastery: draftMasteryOf(progression.get(userId), match.cards),
        });
        if (facts) achievements.recordGame(userId, facts);
      }

      // Trinket drops from those matches: a new Trinket is kept, a duplicate turns into XP.
      let save = progression.get(userId);
      const dropItems: string[] = [];
      for (const drop of rewards.drops.filter(d => d.match >= row.grantedMatches)) {
        if (save.found[drop.trinket] || dropItems.includes(drop.trinket)) {
          const update = duplicateDrop({ ...save, found: { ...save.found, ...Object.fromEntries(dropItems.map(id => [id, 'now'])) } }, record.seed, drop.match);
          if (update) {
            save = { ...save, mastery: update.save };
            for (const [card, xp] of Object.entries(update.gained)) if (xp > 0) granted.duplicateXp[card] = (granted.duplicateXp[card] ?? 0) + xp;
          }
        } else {
          dropItems.push(drop.trinket);
        }
      }

      // The run's end: Prestige, the Tower clear items and Viktor's Monocle.
      let next = current;
      if (rewards.end) {
        const end = rewards.end;
        granted.prestige = end.prestige;
        next = {
          prestige: current.prestige + end.prestige,
          runsFinished: current.runsFinished + 1,
          cleared: end.firstClear ? [...current.cleared, end.tower] : current.cleared,
        };
      }
      const items = grantItems(save, [...dropItems, ...(rewards.end?.items ?? [])]);
      granted.items = items.added;
      save = items.save;

      db.exec('BEGIN');
      try {
        progression.save(userId, save);
        if (rewards.end) writeProgress.run(userId, JSON.stringify(next), Date.now());
        writeRun.run(JSON.stringify(actions), verified.matches.length, rewards.end ? 'done' : 'open', Date.now(), row.id);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      // New items and Mastery feed the Collection achievements.
      if (granted.items.length || Object.keys(granted.duplicateXp).length) achievements.refresh(userId);
      return { ok: true, done: Boolean(rewards.end), granted, progress: next };
    },
  };
}

export function registerStoryRunRoutes(app: FastifyInstance, accounts: Accounts, store: StoryRunStore): void {
  app.get('/api/story/progress', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    return store.progress(userId);
  });

  app.post('/api/story/runs', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    const body = (request.body ?? {}) as { tower?: unknown; teachingMap?: unknown };
    if (body.tower !== 1) return reply.status(400).send({ error: 'Only Tower 1 is open.' });
    const record = store.start(userId, 1, body.teachingMap === true);
    if (record === 'limit') return reply.status(429).send({ error: 'That is a lot of runs for one day. Try again tomorrow.' });
    return { record };
  });

  // A whole run with every match's moves: allow room for long matches.
  app.post('/api/story/runs/:id/sync', { bodyLimit: 2 * 1024 * 1024 }, async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    const { id } = request.params as { id: string };
    const actions = (request.body as { actions?: unknown } | undefined)?.actions;
    let result: ReturnType<StoryRunStore['sync']>;
    try {
      result = store.sync(userId, id, actions);
    } catch (error) {
      // Fail safe: a run the server cannot check pays nothing, and the player sees a note, not an error.
      console.error('story run check failed', error);
      return { ok: false, note: STORY_NOTE.rejected };
    }
    if (result === 'missing') return reply.status(404).send({ ok: false, note: STORY_NOTE.rejected });
    return result;
  });
}
