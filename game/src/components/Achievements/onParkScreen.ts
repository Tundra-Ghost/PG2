import { useLayoutEffect, useState } from 'react';

/** True when a park-skinned screen (a menu screen or the Park itself) is showing. */
export function parkScreenShowing(doc: Pick<Document, 'querySelector'> = document): boolean {
  return doc.querySelector('.park-screen, [data-park-time]') !== null;
}

/**
 * Whether a popup should wear the park look, so a popup over a menu screen is wood and parchment
 * and one over a match stays blue and white. Watched while the popup (`key`) is up, because a
 * popup can appear before its screen has finished loading, or the player can change screens.
 */
export function useOnParkScreen(key: string | null): boolean {
  const [park, setPark] = useState(false);
  useLayoutEffect(() => {
    if (!key) return;
    const check = () => setPark(parkScreenShowing());
    check();
    if (typeof MutationObserver === 'undefined') return;
    const watch = new MutationObserver(check);
    watch.observe(document.body, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [key]);
  return park;
}
