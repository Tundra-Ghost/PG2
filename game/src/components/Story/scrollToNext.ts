import { useEffect, type RefObject } from 'react';
import { prefersCalm } from '../../settings';

/** The parts of a map node button that decide where the map scrolls. */
export interface NodeButtonLike {
  disabled: boolean;
  current: boolean;
}

/**
 * Which node the map should bring on screen: where you stand, so the floor you
 * play next shows just above it and the "You are here" hop is seen (mapMotion.ts);
 * before floor 1 (nothing to stand on), the first node you can go to. Null for an empty map.
 */
export function scrollTargetIndex(nodes: readonly NodeButtonLike[]): number | null {
  const here = nodes.findIndex(n => n.current);
  if (here >= 0) return here;
  const open = nodes.findIndex(n => !n.disabled);
  return open >= 0 ? open : null;
}

/** Whether the first open node (above) and where you stand both fit on one screen. */
export function opensFit(open: Pick<DOMRect, 'top'>, here: Pick<DOMRect, 'bottom'>, viewport: number): boolean {
  return here.bottom - open.top <= viewport;
}

/**
 * The map lists the top floor first, so on a phone the floor you play next
 * starts far below the fold. Bring it into view on open and after every step.
 * `instant` skips the smooth scroll (a "You are here" hop is about to play).
 */
export function useScrollToNext(root: RefObject<HTMLElement | null>, step: string | null, instant = false) {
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
      const target = buttons[index];
      // A skip ahead (the Hedge Maze Shortcut) can open nodes too far up to show with where you stand
      // on a short phone: then the open nodes come first, from the top one down.
      const open = buttons.find(b => !b.disabled);
      if (open && open !== target && !opensFit(open.getBoundingClientRect(), target.getBoundingClientRect(), window.innerHeight)) {
        open.scrollIntoView?.({ block: 'start', behavior: prefersCalm() || instant ? 'auto' : 'smooth' });
        return;
      }
      if (instant) {
        // A hop to show: jump there at once, so the marker is not moving while the page still scrolls.
        // Off screen (a phone), centre it, so the floor it hops from (below) and the next one (above)
        // both show; already on screen (most desktops), leave the page alone.
        const box = target.getBoundingClientRect();
        if (box.top < 0 || box.bottom > window.innerHeight) target.scrollIntoView?.({ block: 'center', behavior: 'auto' });
        return;
      }
      target.scrollIntoView?.({ block: 'nearest', behavior: prefersCalm() ? 'auto' : 'smooth' });
    });
    return () => cancelAnimationFrame(frame);
    // Only a new step scrolls; the hop ending must not scroll again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, step]);
}
