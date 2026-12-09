import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import {
  COLLECTION,
  applyMasteryGame,
  COACH_REWARDS,
  COACH_TRACKS,
  GRADUATION,
  coachGraduationRewards,
  emptyProgression,
  type GameFacts,
  type MasteryGainView,
  type MasterySave,
  grantItems,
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
  /**
   * Counts a finished game for Mastery, and grants the Coach's track rewards for a graduation match.
   * Returns the Mastery it gave, for the result card (#990), or null when no card gained XP.
   */
  recordGame(userId: string, facts: GameFacts): MasteryGainView | null;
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
      const clean = normalizeProgression(incoming, { trusted: false });
      let merged = mergeProgression(get(userId), clean);
      // A guest who graduated (or played the old tour to the end) brings it along on sign-in:
      // the track rewards follow from the graduation lesson, never from items the browser lists.
      // This trusts the browser as much as a sent bot game does (coach/rewards.ts).
      for (const track of COACH_TRACKS) {
        if (merged.coach.lessons[GRADUATION[track]]?.state === 'done') merged = grantItems(merged, COACH_REWARDS[track]).save;
      }
      const next = save(userId, merged);
      // Sockets and finds feed the Collection achievements.
      achievements.refresh(userId);
      return next;
    },
    recordGame(userId, facts) {
      const current = get(userId);
      const update = applyMasteryGame(current.mastery, facts);
      let next = update.save !== current.mastery ? { ...current, mastery: update.save } : current;
      const rewards = coachGraduationRewards(facts);
      if (rewards.length > 0) next = grantItems(next, rewards).save;
      if (next !== current) save(userId, next);
      return masteryGainView(update.gained, update.save);
    },
    owned(userId) {
      return ownedItems(get(userId), achievements.get(userId).unlocked);
    },
  };
}

/**
 * `onLoad` runs before the account's save is read, and after a merge (sign-in and profile load),
 * e.g. to give Story clear items added after the Tower was cleared.
 */
export function registerProgressionRoutes(app: FastifyInstance, accounts: Accounts, store: ProgressionStore, onLoad: (userId: string) => void = () => undefined): void {
  const reply = (userId: string, save: ProgressionSave) => ({ save, owned: store.owned(userId) });
  const load = (userId: string) => {
    try {
      onLoad(userId);
    } catch (error) {
      // A failed top-up never blocks the save from loading.
      console.error('progression load hook failed', error);
    }
  };

  // Public: how rare each Rare-or-better item is ("Held by X% of players").
  app.get('/api/collection/held', async () => store.held());

  app.get('/api/progression', async (request, res) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return res.status(401).send({ error: 'Sign in first.' });
    load(userId);
    return reply(userId, store.get(userId));
  });

  app.post('/api/progression/merge', { bodyLimit: 64 * 1024 }, async (request, res) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return res.status(401).send({ error: 'Sign in first.' });
    const incoming = normalizeProgression((request.body as { save?: unknown } | undefined)?.save, { trusted: false });
    store.merge(userId, incoming);
    // After the merge, so clears the browser brought along are topped up too.
    load(userId);
    return reply(userId, store.get(userId));
  });
}

/** The result card's view of a Mastery update: only the cards that gained XP, and their totals after it. */
export function masteryGainView(gained: Record<string, number>, mastery: MasterySave): MasteryGainView | null {
  const ids = Object.keys(gained).filter(id => gained[id] > 0);
  if (ids.length === 0) return null;
  return {
    gained: Object.fromEntries(ids.map(id => [id, gained[id]])),
    xp: Object.fromEntries(ids.map(id => [id, mastery.cards[id]?.xp ?? gained[id]])),
  };
}
