import type * as Runtime from './gameRuntime';

/** The game part of the app, once loaded. See `gameRuntime.ts`. */
export type GameRuntime = typeof Runtime;

let loaded: GameRuntime | null = null;
let pending: Promise<GameRuntime> | null = null;
const listeners = new Set<(runtime: GameRuntime) => void>();

/** The game code if it has loaded, else null. */
export function loadedGameRuntime(): GameRuntime | null {
  return loaded;
}

/** Loads the game code once. A failed load can be tried again. */
export function loadGameRuntime(): Promise<GameRuntime> {
  if (loaded) return Promise.resolve(loaded);
  pending ??= import('./gameRuntime').then(
    runtime => {
      loaded = runtime;
      listeners.forEach(listener => listener(runtime));
      return runtime;
    },
    error => {
      pending = null;
      throw error;
    },
  );
  return pending;
}

/** Calls `listener` when the game code loads, however it was started. Returns an unsubscribe. */
export function onGameRuntime(listener: (runtime: GameRuntime) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
