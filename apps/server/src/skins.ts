import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { normalizeSkins, ownedSkins, type SkinChoice } from '@pigeon-chess/game-core';
import type { Accounts } from './accounts';

/** Each account's skin packs (#245), so they follow the player between devices. Cosmetic only. */
export interface SkinStore {
  /** Null until the player picks something. */
  get(userId: string): SkinChoice | null;
  set(userId: string, raw: unknown): SkinChoice;
}

/** `owned` limits a choice to the account's items (docs/progression.md 3.2). Without it, every id is allowed. */
export function createSkinStore(db: DatabaseSync, owned?: (userId: string) => Record<string, string>): SkinStore {
  const allowed = (userId: string, skins: SkinChoice) => (owned ? ownedSkins(skins, owned(userId)) : skins);
  db.exec(`CREATE TABLE IF NOT EXISTS skin_choices (
    userId TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    updatedAt INTEGER NOT NULL
  )`);
  const read = db.prepare('SELECT data FROM skin_choices WHERE userId = ?');
  const write = db.prepare(`INSERT INTO skin_choices (userId, data, updatedAt) VALUES (?, ?, ?)
    ON CONFLICT(userId) DO UPDATE SET data = excluded.data, updatedAt = excluded.updatedAt`);
  return {
    get(userId) {
      const row = read.get(userId) as { data: string } | undefined;
      if (!row) return null;
      try {
        return allowed(userId, normalizeSkins(JSON.parse(row.data)));
      } catch {
        return null;
      }
    },
    set(userId, raw) {
      const skins = allowed(userId, normalizeSkins(raw));
      write.run(userId, JSON.stringify(skins), Date.now());
      return skins;
    },
  };
}

export function registerSkinRoutes(app: FastifyInstance, accounts: Accounts, store: SkinStore): void {
  app.get('/api/skins', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    return { skins: store.get(userId) };
  });

  app.put('/api/skins', { bodyLimit: 4 * 1024 }, async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    return { skins: store.set(userId, (request.body as { skins?: unknown } | undefined)?.skins) };
  });
}
