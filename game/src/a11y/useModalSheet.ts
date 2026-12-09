import { useEffect, useRef } from 'react';

/** Everything Tab can reach inside a sheet (not a radio a roving tabindex took out of the Tab order). */
const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

export function focusableIn(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.tabIndex >= 0 && !el.closest('[hidden], [inert]') && el.getClientRects().length > 0);
}

/**
 * Keeps Tab inside `container`: from the last item it wraps to the first, and Shift+Tab
 * from the first wraps to the last. Focus outside the sheet comes back to its first item.
 * Returns true when it handled the key.
 */
export function trapTab(event: KeyboardEvent, container: HTMLElement): boolean {
  if (event.key !== 'Tab') return false;
  // Another modal dialog on top holds focus: leave Tab to it.
  const top = document.activeElement?.closest('[aria-modal="true"]');
  if (top && !container.contains(top) && !top.contains(container)) return false;
  const items = focusableIn(container);
  if (items.length === 0) {
    event.preventDefault();
    return true;
  }
  const first = items[0]!;
  const last = items[items.length - 1]!;
  const active = document.activeElement;
  if (!container.contains(active)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  } else if (active && !items.includes(active as HTMLElement)) {
    // Focus is on something inside that Tab skips, such as a heading with tabindex -1.
    // Go to the next item after it (or the one before it with Shift), wrapping round.
    event.preventDefault();
    const after = (el: HTMLElement) => Boolean(active.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
    const target = event.shiftKey
      ? [...items].reverse().find(el => !after(el)) ?? last
      : items.find(after) ?? first;
    target.focus();
  } else if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
  return true;
}

/** Where focus lands when a sheet opens: a [data-autofocus] item, its heading, its first item, or the sheet. */
function initialTarget(sheet: HTMLElement): HTMLElement {
  const marked = sheet.querySelector<HTMLElement>('[data-autofocus]');
  if (marked) return marked;
  const labelledBy = sheet.getAttribute('aria-labelledby');
  const heading = labelledBy ? document.getElementById(labelledBy) : null;
  if (heading && sheet.contains(heading)) {
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    return heading;
  }
  return focusableIn(sheet)[0] ?? sheet;
}

export interface ModalSheetOptions {
  /** Escape closes the sheet (default true). A sheet that must be answered turns this off. */
  escape?: boolean;
  /** Focus moves into the sheet when it opens (default true). */
  focus?: boolean;
  /** Focus goes back to what opened the sheet when it closes (default true). */
  restore?: boolean;
}

/**
 * Keyboard and screen-reader behaviour for an aria-modal sheet (#893). Put the returned ref on
 * the element with role="dialog". While `open`:
 * - focus moves into the sheet (its heading, or its first button);
 * - Escape calls `onClose`;
 * - Tab stays inside the sheet;
 * and when it closes, focus returns to the element that had it before.
 * The backdrop click stays with each sheet, as before.
 */
export function useModalSheet<T extends HTMLElement = HTMLDivElement>(open: boolean, onClose: () => void, options: ModalSheetOptions = {}) {
  const ref = useRef<T>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const { escape = true, focus = true, restore = true } = options;
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const sheet = ref.current;
    if (sheet && focus) {
      if (sheet === initialTarget(sheet) && !sheet.hasAttribute('tabindex')) sheet.setAttribute('tabindex', '-1');
      initialTarget(sheet).focus({ preventScroll: true });
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !ref.current) return;
      if (event.key === 'Escape' && escape) {
        // Escape in a text box with words in it keeps the words; it does not close the sheet.
        const field = event.target;
        if ((field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && field.value !== '') return;
        event.preventDefault();
        closeRef.current();
        return;
      }
      trapTab(event, ref.current);
    };
    window.addEventListener('keydown', onKey);
    // The opener's parents, so focus has somewhere near to go if the opener itself is removed.
    const parents: HTMLElement[] = [];
    for (let el = opener?.parentElement ?? null; el && el !== document.body; el = el.parentElement) parents.push(el);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (!restore || !opener) return;
      // Back to the card or button that opened the sheet. If it is gone (a picked card removed
      // from the draft list), to the first item left in its nearest parent still on the page.
      if (opener.isConnected) {
        opener.focus({ preventScroll: true });
        return;
      }
      for (const parent of parents) {
        if (!parent.isConnected) continue;
        const next = focusableIn(parent)[0];
        if (next) {
          next.focus({ preventScroll: true });
          return;
        }
      }
    };
  }, [open, escape, focus, restore]);
  return ref;
}
