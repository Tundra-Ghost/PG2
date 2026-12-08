/**
 * One tab at a time plays the Story match. Two tabs playing it would overwrite
 * each other's save, so the second tab shows a notice instead (see App.tsx).
 *
 * Uses the Web Locks API: the browser frees the lock when the tab closes or
 * crashes, so it can never get stuck. Where the API is missing, every tab may play.
 */
const LOCK_NAME = 'pigeon-chess:story-match';

let release: (() => void) | null = null;
let claiming: Promise<boolean> | null = null;

interface LockManagerLike {
  request(name: string, options: { ifAvailable: boolean }, callback: (lock: unknown) => Promise<void> | void): Promise<unknown>;
  /** Lists held and waiting locks without taking any. */
  query?(): Promise<{ held?: { name?: string }[] }>;
}

function lockManager(): LockManagerLike | null {
  try {
    const locks = (globalThis.navigator as { locks?: LockManagerLike } | undefined)?.locks;
    return locks && typeof locks.request === 'function' ? locks : null;
  } catch {
    return null;
  }
}

/** Takes the Story match for this tab. Resolves false when another tab has it. */
export function claimStoryMatch(): Promise<boolean> {
  if (release) return Promise.resolve(true);
  if (claiming) return claiming;
  const locks = lockManager();
  if (!locks) return Promise.resolve(true);
  claiming = new Promise<boolean>(resolve => {
    locks
      .request(LOCK_NAME, { ifAvailable: true }, lock => {
        if (!lock) {
          resolve(false);
          return;
        }
        resolve(true);
        // Held until this tab leaves the match.
        return new Promise<void>(done => {
          release = () => {
            release = null;
            done();
          };
        });
      })
      // A browser that refuses locks: play on, as with no lock support.
      .catch(() => resolve(true));
  }).finally(() => {
    claiming = null;
  });
  return claiming;
}

/** Lets another tab play the Story match. */
export function releaseStoryMatch(): void {
  release?.();
}

/**
 * True when another tab is playing the Story match right now. Looks with
 * `locks.query()` (which takes nothing); a browser without it takes the lock for a
 * moment and lets go at once. False where the browser has no locks.
 * Used before "Abandon run", so a second tab cannot end the run under a match in play.
 */
export function storyMatchElsewhere(): Promise<boolean> {
  if (release) return Promise.resolve(false);
  // This tab is taking the match right now: elsewhere only if it is refused.
  if (claiming) return claiming.then(mine => !mine);
  const locks = lockManager();
  if (!locks) return Promise.resolve(false);
  // Prefer a query, which never takes the lock, so a tab starting its match is never refused by a look.
  if (typeof locks.query === 'function') {
    return locks
      .query()
      .then(state => (state.held ?? []).some(lock => lock.name === LOCK_NAME))
      .catch(() => false);
  }
  return new Promise<boolean>(resolve => {
    locks
      .request(LOCK_NAME, { ifAvailable: true }, lock => {
        resolve(!lock);
      })
      .catch(() => resolve(false));
  });
}
