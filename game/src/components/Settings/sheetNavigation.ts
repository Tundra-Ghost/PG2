import { useLayoutEffect, useSyncExternalStore, type RefObject } from 'react';

const motionQuery = '(prefers-reduced-motion: reduce)';
function watchMotion(change: () => void) {
  const query = window.matchMedia?.(motionQuery);
  query?.addEventListener?.('change', change);
  return () => query?.removeEventListener?.('change', change);
}

/** The device can override the game for this visit without changing its saved choice. */
export function useDeviceMotion() {
  return useSyncExternalStore(
    watchMotion,
    () => !!window.matchMedia?.(motionQuery).matches,
    () => false,
  );
}

export function nextTab(key: string, index: number, count: number, columns: number) {
  const step = columns < count ? columns : 1;
  switch (key) {
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    case 'ArrowRight':
      return (index + 1) % count;
    case 'ArrowLeft':
      return (index + count - 1) % count;
    case 'ArrowDown':
      return (index + step) % count;
    case 'ArrowUp':
      return (index + count - step) % count;
    default:
      return null;
  }
}

/** Chrome on Android can shrink the visual viewport for the keyboard without
 * changing dvh. Fit just this dialog to the visible area. Leave pinch zoom alone. */
export function useSheetViewport(root: RefObject<HTMLDivElement>) {
  useLayoutEffect(() => {
    const box = root.current;
    const vp = window.visualViewport;
    if (!box || !vp) return;
    function fit() {
      if (!box || !vp) return;
      const cropped = Math.abs(vp.scale - 1) < 0.02 && window.innerHeight - vp.height > 90;
      box.toggleAttribute('data-keyboard', cropped);
      if (cropped) {
        box.style.setProperty('--keyboard-top', vp.offsetTop + 'px');
        box.style.setProperty('--visible-height', vp.height + 'px');
      }
      const tab = box.querySelector<HTMLElement>('[aria-selected="true"]');
      const bar = tab?.parentElement;
      if (bar && tab && bar.scrollWidth > bar.clientWidth) {
        bar.scrollLeft +=
          tab.getBoundingClientRect().left -
          bar.getBoundingClientRect().left -
          (bar.clientWidth - tab.clientWidth) / 2;
      }
      const input = document.activeElement;
      if (!cropped || !input?.matches('input, textarea') || !box.contains(input)) return;
      const panel = input.closest<HTMLElement>('[role="tabpanel"]');
      if (!panel) return;
      const field = input.getBoundingClientRect();
      const area = panel.getBoundingClientRect();
      if (field.bottom > area.bottom - 8 || field.top < area.top + 8) {
        panel.scrollTop += field.top - area.top - Math.max(4, (area.height - field.height) / 2);
      }
    }
    fit();
    vp.addEventListener('resize', fit);
    vp.addEventListener('scroll', fit);
    return () => {
      vp.removeEventListener('resize', fit);
      vp.removeEventListener('scroll', fit);
    };
  }, [root]);
}
