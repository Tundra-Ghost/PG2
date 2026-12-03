import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import {
  COLLECTION,
  applyMasteryGame,
  duplicateDrop,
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
  /** A Story drop of a Trinket the account already has: Mastery XP for its card. */
  duplicateDrop(userId: string, runSeed: number, match: number): ProgressionSave;
  /** Item id -> ISO date for everything the account owns. */
  owned(userId: string): Record<string, string>;
  /** Share of players (0 to 100, whole numbers) holding each Rare or rarer item. Cached for 10 minutes. */
  held(): { players: number; held: Record<string, number> };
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

  const allSaves = db.prepare('SELECT data FROM progression_save');
  let heldCache: { at: number; value: { players: number; held: Record<string, number> } } | null = null;
  const HELD_MS = 10 * 60 * 1000;

  return {
    get,
    save,
    held() {
      if (heldCache && Date.now() - heldCache.at < HELD_MS) return heldCache.value;
      const players = achievements.players();
      const unlocks = achievements.unlockCounts();
      const counts: Record<string, number> = {};
      for (const row of allSaves.all() as { data: string }[]) {
        try {
          for (const id of Object.keys(normalizeProgression(JSON.parse(row.data)).found)) counts[id] = (counts[id] ?? 0) + 1;
        } catch {
          // A broken row counts for nothing.
        }
      }
      const held: Record<string, number> = {};
      for (const item of COLLECTION) {
        if (item.rarity === 'common') continue;
        const n = item.source.type === 'achievement' ? unlocks[item.source.ref ?? ''] ?? 0 : item.source.type === 'default' ? players : counts[item.id] ?? 0;
        held[item.id] = players > 0 ? Math.round((Math.min(n, players) / players) * 100) : 0;
      }
      const value = { players, held };
      heldCache = { at: Date.now(), value };
      return value;
    },
    merge(userId, incoming) {
      const next = save(userId, mergeProgression(get(userId), normalizeProgression(incoming, { trusted: false })));
      // Sockets and finds feed the Collection achievements.
      achievements.refresh(userId);
      return next;
    },
    recordGame(userId, facts) {
      const current = get(userId);
      const update = applyMasteryGame(current.mastery, facts);
      if (update.save !== current.mastery) save(userId, { ...current, mastery: update.save });
    },
    duplicateDrop(userId, runSeed, match) {
      const current = get(userId);
      const update = duplicateDrop(current, runSeed, match);
      if (!update || update.save === current.mastery) return current;
      const next = save(userId, { ...current, mastery: update.save });
      achievements.refresh(userId);
      return next;
    },
    owned(userId) {
      return ownedItems(get(userId), achievements.get(userId).unlocked);
    },
  };
}

export function registerProgressionRoutes(app: FastifyInstance, accounts: Accounts, store: ProgressionStore): void {
  const reply = (userId: string, save: ProgressionSave) => ({ save, owned: store.owned(userId) });

  // Public: how rare each Rare-or-better item is ("Held by X% of players").
  app.get('/api/collection/held', async () => store.held());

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

  // A Story win dropped a Trinket the account already has. The server works out the drop
  // from the run seed and match number itself, and counts each drop once (section 1.3).
  app.post('/api/progression/drop', async (request, res) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return res.status(401).send({ error: 'Sign in first.' });
    const body = (request.body ?? {}) as { seed?: unknown; match?: unknown };
    const whole = (n: unknown, max: number) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max;
    if (!whole(body.seed, 0xffffffff) || !whole(body.match, 1000)) return res.status(400).send({ error: 'Bad drop.' });
    return reply(userId, store.duplicateDrop(userId, body.seed as number, body.match as number));
  });
}
