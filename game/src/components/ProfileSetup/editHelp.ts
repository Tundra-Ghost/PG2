import { useEffect, type RefObject } from 'react';

/** Android can shrink just the visual viewport while the profile's fixed
 * scroll area stays full height. Respond to the keyboard and rotation, not
 * every scroll, so the player can still pan away from an active input. */
export function useFieldVisibility(scroll: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const box = scroll.current;
    if (!box) return;
    const view = window.visualViewport;
    let frame = 0;
    function measure() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!box) return;
        const active = document.activeElement;
        if (
          !(active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) ||
          !box.contains(active)
        ) {
          box.style.removeProperty('--keyboard');
          return;
        }
        const rect = box.getBoundingClientRect();
        const top = view?.offsetTop ?? 0;
        const bottom = (view?.height ?? window.innerHeight) + top;
        box.style.setProperty('--keyboard', Math.max(0, rect.bottom - bottom) + 'px');
        const field = active.getBoundingClientRect();
        if (field.top < top + 12 || field.bottom > bottom - 14) {
          box.scrollTop += field.top - top - Math.max(12, (bottom - top - field.height) / 2);
        }
      });
    }
    box.addEventListener('focusin', measure);
    box.addEventListener('focusout', measure);
    window.addEventListener('resize', measure);
    view?.addEventListener('resize', measure);
    return () => {
      box.removeEventListener('focusin', measure);
      box.removeEventListener('focusout', measure);
      window.removeEventListener('resize', measure);
      view?.removeEventListener('resize', measure);
      cancelAnimationFrame(frame);
    };
  }, [scroll]);
}
