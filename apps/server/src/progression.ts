import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import {
  applyMasteryGame,
  emptyProgression,
  type GameFacts,
  mergeProgression,
  normalizeProgression,
  ownedItems,
  type ProgressionSave,
} from '@pigeon-chess/game-core';
import type { Accounts } from './accounts';
import type { AchievementStore } from './achievements';

/**
 * Each account's progression save (docs/progression.md): items found, and later
 * Mastery, Trinkets and the avatar. The server's copy is the one that counts.
 * Achievement rewards are not stored; they follow from the server's own unlocks.
 */
export interface ProgressionStore {
  get(userId: string): ProgressionSave;
  /** Joins a browser's save (a guest's, on sign-in, or one played offline) into the account. */
  merge(userId: string, incoming: ProgressionSave): ProgressionSave;
  save(userId: string, next: ProgressionSave): ProgressionSave;
  /** Counts a finished game for Mastery. */
  recordGame(userId: string, facts: GameFacts): void;
  /** Item id -> ISO date for everything the account owns. */
  owned(userId: string): Record<string, string>;
}

export function createProgressionStore(db: DatabaseSync, achievements: AchievementStore): ProgressionStore {
  db.exec(`CREATE TABLE IF NOT EXISTS progression_save (
    userId TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    updatedAt INTEGER NOT NULL
  )`);
  const read = db.prepare('SELECT data FROM progression_save WHERE userId = ?');
  const write = db.prepare(`INSERT INTO progression_save (userId, data, updatedAt) VALUES (?, ?, ?)
    ON CONFLICT(userId) DO UPDATE SET data = excluded.data, updatedAt = excluded.updatedAt`);

  const get = (userId: string): ProgressionSave => {
    const row = read.get(userId) as { data: string } | undefined;
    if (!row) return emptyProgression();
    try {
      return normalizeProgression(JSON.parse(row.data));
    } catch {
      return emptyProgression();
    }
  };
  const save = (userId: string, next: ProgressionSave): ProgressionSave => {
    write.run(userId, JSON.stringify(next), Date.now());
    return next;
  };

  return {
    get,
    save,
    merge(userId, incoming) {
      return save(userId, mergeProgression(get(userId), normalizeProgression(incoming, { trusted: false })));
    },
    recordGame(userId, facts) {
      const current = get(userId);
      const update = applyMasteryGame(current.mastery, facts);
      if (update.save !== current.mastery) save(userId, { ...current, mastery: update.save });
    },
    owned(userId) {
      return ownedItems(get(userId), achievements.get(userId).unlocked);
    },
  };
}

export function registerProgressionRoutes(app: FastifyInstance, accounts: Accounts, store: ProgressionStore): void {
  const reply = (userId: string, save: ProgressionSave) => ({ save, owned: store.owned(userId) });

  app.get('/api/progression', async (request, res) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return res.status(401).send({ error: 'Sign in first.' });
    return reply(userId, store.get(userId));
  });

  app.post('/api/progression/merge', { bodyLimit: 64 * 1024 }, async (request, res) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return res.status(401).send({ error: 'Sign in first.' });
    const incoming = normalizeProgression((request.body as { save?: unknown } | undefined)?.save, { trusted: false });
    return reply(userId, store.merge(userId, incoming));
  });
}
