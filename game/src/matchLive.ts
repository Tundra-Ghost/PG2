import type { Screen } from './routes';

/**
 * Whether the local match plays on: on the board, or under Settings when it is timed.
 * A timed match keeps running under Settings, like an online one (owner request).
 * An untimed match waits, so it comes back exactly as it was.
 */
export function matchIsLive(screen: Screen, prevScreen: Screen, timed: boolean): boolean {
  return screen === 'game' || (screen === 'settings' && prevScreen === 'game' && timed);
}
