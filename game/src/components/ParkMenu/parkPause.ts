import { useEffect, useState } from 'react';

/**
 * A panel that covers the park, so its scenery can rest: Settings and the More sheet carry
 * `data-park-covers`. A light popup over a park still in view (the Coach's questions) does not.
 * A closed sheet carries `hidden`.
 */
export const COVER_SELECTOR = '[data-park-covers]:not([hidden])';

/** Whether the park's scenery should hold still: the tab is hidden, or a panel covers the park. */
export function parkCovered(doc: Pick<Document, 'hidden' | 'querySelector'>): boolean {
  return doc.hidden || doc.querySelector(COVER_SELECTOR) !== null;
}

/**
 * The park's ambience (lamps, fountain, pigeons, clouds, stars) pauses while nobody can see it, so a
 * phone spends nothing on it. Checks again on a tab change and when panels come and go, at most once
 * a frame.
 */
export function useParkCovered(): boolean {
  const [covered, setCovered] = useState(() => typeof document !== 'undefined' && parkCovered(document));
  useEffect(() => {
    let frame = 0;
    const check = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setCovered(parkCovered(document));
      });
    };
    // A hidden tab runs no frames: answer that one at once.
    const onVisibility = () => setCovered(parkCovered(document));
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'data-park-covers'] });
    document.addEventListener('visibilitychange', onVisibility);
    onVisibility();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
  return covered;
}
