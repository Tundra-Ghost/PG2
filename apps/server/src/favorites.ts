import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { mergeFavorites, normalizeFavorites } from '@pigeon-chess/game-core';
import type { Accounts } from './accounts';

/** Each account's starred modifiers, so they follow the player between devices. */
export interface FavoriteStore {
  get(userId: string): string[];
  set(userId: string, ids: unknown): string[];
  /** Joins a browser's list (a guest's, on sign-in) into the account's. */
  merge(userId: string, ids: unknown): string[];
}

export function createFavoriteStore(db: DatabaseSync): FavoriteStore {
  db.exec(`CREATE TABLE IF NOT EXISTS favorite_modifiers (
    userId TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    updatedAt INTEGER NOT NULL
  )`);
  const read = db.prepare('SELECT data FROM favorite_modifiers WHERE userId = ?');
  const write = db.prepare(`INSERT INTO favorite_modifiers (userId, data, updatedAt) VALUES (?, ?, ?)
    ON CONFLICT(userId) DO UPDATE SET data = excluded.data, updatedAt = excluded.updatedAt`);

  const get = (userId: string): string[] => {
    const row = read.get(userId) as { data: string } | undefined;
    if (!row) return [];
    try {
      return normalizeFavorites(JSON.parse(row.data));
    } catch {
      return [];
    }
  };
  const save = (userId: string, ids: string[]): string[] => {
    write.run(userId, JSON.stringify(ids), Date.now());
    return ids;
  };

  return {
    get,
    set: (userId, ids) => save(userId, normalizeFavorites(ids)),
    merge: (userId, ids) => save(userId, mergeFavorites(get(userId), ids)),
  };
}

export function registerFavoriteRoutes(app: FastifyInstance, accounts: Accounts, store: FavoriteStore): void {
  const ids = (body: unknown) => (body as { ids?: unknown } | undefined)?.ids;

  app.get('/api/favorites', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    return { ids: store.get(userId) };
  });

  app.put('/api/favorites', { bodyLimit: 16 * 1024 }, async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    return { ids: store.set(userId, ids(request.body)) };
  });

  app.post('/api/favorites/merge', { bodyLimit: 16 * 1024 }, async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    return { ids: store.merge(userId, ids(request.body)) };
  });
}
