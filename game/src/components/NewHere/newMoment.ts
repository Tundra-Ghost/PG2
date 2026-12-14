import { useEffect, useState, type RefObject } from 'react';
import { prefersCalm } from '../../settings';

/**
 * "New" moments on collection screens: an achievement unlocked since the last visit stamps in on the
 * Achievements screen, and a new Scrapbook find gets a short shine. Each plays once, as it comes into
 * view (an element carries data-new-moment="stamp" or "shine"; NewHere.module.css has the motion).
 * Animation Speed scales it; with Reduce Motion nothing moves and the static "New" tag says it.
 */

/** When the Achievements screen was last opened on this device (an ISO time). */
export const ACHIEVEMENTS_VISIT_KEY = 'pg2-achievements-visit';

/** The achievements unlocked after `since`. None on a first visit (no `since`), so a long list never floods. */
export function newSince(unlocked: Readonly<Record<string, string>>, since: string | null): Set<string> {
  const out = new Set<string>();
  const from = since ? Date.parse(since) : NaN;
  if (Number.isNaN(from)) return out;
  for (const [id, at] of Object.entries(unlocked)) {
    const when = Date.parse(at);
    if (!Number.isNaN(when) && when > from) out.add(id);
  }
  return out;
}

function readVisit(): string | null {
  try {
    return localStorage.getItem(ACHIEVEMENTS_VISIT_KEY);
  } catch {
    return null;
  }
}

/**
 * The achievements new since the last visit, for this visit. The visit is stamped when the screen
 * opens, so each new one stamps in once; ones that arrive later in the same visit wait for the next.
 */
export function useNewAchievements(unlocked: Readonly<Record<string, string>>): Set<string> {
  const [since] = useState(readVisit);
  useEffect(() => {
    try {
      localStorage.setItem(ACHIEVEMENTS_VISIT_KEY, new Date().toISOString());
    } catch {
      // No storage: nothing is new next time either.
    }
  }, []);
  return newSince(unlocked, since);
}

/**
 * Plays each `[data-new-moment]` under `root` once, as at least half of it comes into view: it gets
 * data-new-play, which starts its CSS motion. `key` changes when the new items change. Reduce Motion:
 * nothing plays (the CSS shows them still).
 */
export function useNewMoments(root: RefObject<HTMLElement | null>, key: string): void {
  useEffect(() => {
    const el = root.current;
    if (!el || !key || prefersCalm() || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.newPlay = '';
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.5 },
    );
    el.querySelectorAll<HTMLElement>('[data-new-moment]:not([data-new-play])').forEach(item => observer.observe(item));
    return () => observer.disconnect();
  }, [root, key]);
}
