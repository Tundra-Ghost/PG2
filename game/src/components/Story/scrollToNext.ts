import { useEffect, type RefObject } from 'react';
import { prefersCalm } from '../../settings';

/** The parts of a map node button that decide where the map scrolls. */
export interface NodeButtonLike {
  disabled: boolean;
  current: boolean;
}

/**
 * Which node the map should bring on screen: the first one you can go to,
 * or where you stand when nothing is open (the run is over). Null for an empty map.
 */
export function scrollTargetIndex(nodes: readonly NodeButtonLike[]): number | null {
  const open = nodes.findIndex(n => !n.disabled);
  if (open >= 0) return open;
  const here = nodes.findIndex(n => n.current);
  return here >= 0 ? here : null;
}

/**
 * The map lists the top floor first, so on a phone the floor you play next
 * starts far below the fold. Bring it into view on open and after every step.
 */
export function useScrollToNext(root: RefObject<HTMLElement | null>, step: string | null) {
  useEffect(() => {
    // Wait a frame: parent effects in the same commit (App's scroll-to-top on a
    // screen change, StoryScreen focusing its heading) run after this one and
    // would undo the scroll.
    const frame = requestAnimationFrame(() => {
      const el = root.current;
      if (!el) return;
      const buttons = Array.from(el.querySelectorAll<HTMLButtonElement>('button'));
      const index = scrollTargetIndex(buttons.map(b => ({ disabled: b.disabled, current: b.getAttribute('aria-current') === 'step' })));
      if (index === null) return;
      // 'nearest' leaves the page alone when the node is already on screen.
      buttons[index].scrollIntoView?.({ block: 'nearest', behavior: prefersCalm() ? 'auto' : 'smooth' });
    });
    return () => cancelAnimationFrame(frame);
  }, [root, step]);
}
