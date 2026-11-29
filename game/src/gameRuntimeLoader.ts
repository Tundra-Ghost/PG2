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

/**
 * Runs taps that need the game code. Once it has loaded this is immediate. Before that, a tap
 * waits for the load and is dropped if the player has moved to another screen, or tapped
 * again, meanwhile: only the latest waiting tap runs, so a double tap starts one game.
 * `onDrop` runs when a waiting tap is dropped or the load fails.
 */
export function createRuntimeRunner(currentScreen: () => string) {
  let latest = 0;
  return (fn: (runtime: GameRuntime) => void, onDrop?: () => void): void => {
    const ticket = ++latest;
    const ready = loadedGameRuntime();
    if (ready) {
      fn(ready);
      return;
    }
    const from = currentScreen();
    loadGameRuntime().then(
      runtime => {
        if (ticket === latest && currentScreen() === from) fn(runtime);
        else onDrop?.();
      },
      // A failed load reloads the page (see main.tsx) or can be tapped again.
      () => onDrop?.(),
    );
  };
}
