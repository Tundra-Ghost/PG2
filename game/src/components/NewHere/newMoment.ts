import { useEffect, useState, type RefObject } from 'react';
import { prefersCalm } from '../../settings';

/**
 * "New" moments on collection screens: an achievement unlocked since the last visit stamps in on the
 * Achievements screen, and a new Scrapbook find gets a short shine. Each plays once, as it comes into
 * view (an element carries data-new-moment="stamp" or "shine" and a data-new-id; NewHere.module.css
 * has the motion). Animation Speed scales it; with Reduce Motion nothing moves and the static "New"
 * tag says it.
 */

/** The achievements this player (owner) has already seen on the Achievements screen, on this device. */
export const ACHIEVEMENTS_SEEN_KEY = 'pg2-achievements-seen';

/**
 * The unlocked achievements not in `seen`. None on a first visit (`seen` null), so a long list never
 * floods. A seen list, not a time, so the phone's clock and server times never have to agree.
 */
export function newAchievements(unlocked: Iterable<string>, seen: readonly string[] | null): Set<string> {
  const out = new Set<string>();
  if (!seen) return out;
  const known = new Set(seen);
  for (const id of unlocked) if (!known.has(id)) out.add(id);
  return out;
}

function readSeen(owner: string): string[] | null {
  try {
    const raw = localStorage.getItem(`${ACHIEVEMENTS_SEEN_KEY}:${owner}`);
    const list: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : null;
  } catch {
    return null;
  }
}

/**
 * The achievements new for this visit: unlocked, but not seen before the screen opened. Everything
 * unlocked is written as seen as it shows, so each is new on one visit only, including one that
 * arrives (or syncs in) while the screen is open.
 */
export function useNewAchievements(owner: string, unlocked: Readonly<Record<string, string>>): Set<string> {
  const [visit, setVisit] = useState(() => ({ owner, seen: readSeen(owner) }));
  let seen = visit.seen;
  if (visit.owner !== owner) {
    // Another player signed in while the screen was open: their own list.
    seen = readSeen(owner);
    setVisit({ owner, seen });
  }
  const ids = Object.keys(unlocked).sort().join(',');
  useEffect(() => {
    const all = new Set([...(readSeen(owner) ?? []), ...(ids ? ids.split(',') : [])]);
    try {
      localStorage.setItem(`${ACHIEVEMENTS_SEEN_KEY}:${owner}`, JSON.stringify([...all]));
    } catch {
      // No storage: nothing is new next time either.
    }
  }, [owner, ids]);
  return newAchievements(Object.keys(unlocked), seen);
}

/** Moments already played this session, by data-new-id: turning a Scrapbook page back does not replay them. */
const played = new Set<string>();

type Observer = Pick<IntersectionObserver, 'observe' | 'unobserve' | 'disconnect'>;
type ObserverMaker = (onSeen: (el: Element) => void) => Observer;

const viewObserver: ObserverMaker = onSeen => {
  const observer = new IntersectionObserver(
    entries => {
      for (const entry of entries) if (entry.isIntersecting) onSeen(entry.target);
    },
    { threshold: 0.5 },
  );
  return observer;
};

/**
 * Watches each not-yet-played `[data-new-moment]` under `root`: it gets data-new-wait (a stamp stays
 * hidden only while watched, so nothing unwatched can be stuck invisible), then data-new-play once at
 * least half of it is in view, which starts its CSS motion. When the motion ends both go, so turning
 * Reduce Motion off later does not replay it. Returns the cleanup.
 */
export function watchNewMoments(root: ParentNode, makeObserver: ObserverMaker = viewObserver, done: Set<string> = played): () => void {
  const items = [...root.querySelectorAll<HTMLElement>('[data-new-moment]')].filter(
    el => !(el.dataset.newId && done.has(el.dataset.newId)) && el.dataset.newPlay === undefined,
  );
  const finish = (el: HTMLElement) => {
    delete el.dataset.newPlay;
    delete el.dataset.newWait;
  };
  const ends = new Map<HTMLElement, (event: Event) => void>();
  const observer = makeObserver(target => {
    const el = target as HTMLElement;
    observer.unobserve(el);
    if (el.dataset.newId) done.add(el.dataset.newId);
    const onEnd = (event: Event) => {
      const name = (event as AnimationEvent).animationName ?? '';
      if (!/newStamp|newShine/.test(name)) return;
      el.removeEventListener('animationend', onEnd);
      ends.delete(el);
      finish(el);
    };
    ends.set(el, onEnd);
    el.addEventListener('animationend', onEnd);
    el.dataset.newPlay = '';
  });
  for (const el of items) {
    el.dataset.newWait = '';
    observer.observe(el);
  }
  return () => {
    observer.disconnect();
    for (const el of items) if (el.dataset.newPlay === undefined) delete el.dataset.newWait;
    for (const [el, onEnd] of ends) el.removeEventListener('animationend', onEnd);
  };
}

/**
 * Plays each `[data-new-moment]` under `root` once, as it comes into view (watchNewMoments). `key`
 * changes when the new items change. Reduce Motion: nothing is watched, nothing hides or plays.
 */
export function useNewMoments(root: RefObject<HTMLElement | null>, key: string): void {
  useEffect(() => {
    const el = root.current;
    if (!el || !key || prefersCalm() || typeof IntersectionObserver === 'undefined') return;
    return watchNewMoments(el);
  }, [root, key]);
}
