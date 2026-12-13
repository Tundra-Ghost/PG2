import { useLayoutEffect, useState } from 'react';

/** True when a park-skinned screen (a menu screen or the Park itself) is showing. */
export function parkScreenShowing(doc: Pick<Document, 'querySelector'> = document): boolean {
  return doc.querySelector('.park-screen, [data-park-time]') !== null;
}

/** Phones and small tablets: here a popup at the top would sit over the screen's Back and gear. */
const NARROW = 760;

/**
 * On a narrow park screen, how far down a top popup must start to leave the screen's top row
 * (Back and the gear, or the Park's top buttons) free to tap: the lowest bottom edge of those buttons near the top, plus a
 * small gap. Null when nothing is in the way.
 */
export function topRowClearance(doc: Document = document, width = window.innerWidth): number | null {
  if (width >= NARROW) return null;
  let bottom = 0;
  doc.querySelectorAll('.park-topbar, .park-back, [data-settings-gear], [data-park-top] button').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.top < 160) bottom = Math.max(bottom, r.bottom);
  });
  return bottom > 0 ? Math.round(bottom + 8) : null;
}

/**
 * Whether a popup should wear the park look, so a popup over a menu screen is wood and parchment
 * and one over a match stays blue and white. Watched while the popup (`key`) is up, because a
 * popup can appear before its screen has finished loading, or the player can change screens.
 * `top` is where a top popup should start so it leaves Back and the gear free (phones only).
 */
export function useOnParkScreen(key: string | null): { park: boolean; top: number | null } {
  const [park, setPark] = useState(false);
  const [top, setTop] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!key) return;
    const check = () => {
      const onPark = parkScreenShowing();
      setPark(onPark);
      setTop(onPark ? topRowClearance() : null);
    };
    check();
    if (typeof MutationObserver === 'undefined') return;
    const watch = new MutationObserver(check);
    watch.observe(document.body, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [key]);
  return { park, top };
}
