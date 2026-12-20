import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';

/**
 * The end-of-match moment: the win/lose splash and the result card's entrance. While either is on
 * screen, popups that pop in at the top (an achievement unlocked by the game's end, a new skin) wait,
 * so they never cover the splash, Menu or the opponent's banner. They show once the card has
 * finished entering, or as soon as a tap skips it.
 */
type Listener = () => void;

let holds = 0;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener();
}

/** Starts a hold. Returns its release, which is safe to call twice. */
export function holdResultMoment(): () => void {
  holds += 1;
  emit();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holds -= 1;
    emit();
  };
}

/** True while a splash or a result card's entrance is showing. */
export function resultMomentHeld(): boolean {
  return holds > 0;
}

export function subscribeResultMoment(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Holds the moment while `active` is true and the calling component is mounted. */
export function useHoldResultMoment(active = true): void {
  useLayoutEffect(() => (active ? holdResultMoment() : undefined), [active]);
}

/** Re-renders when the hold starts or ends. */
export function useResultMomentHeld(): boolean {
  return useSyncExternalStore(subscribeResultMoment, resultMomentHeld, resultMomentHeld);
}

/**
 * The popup to show now: none while the result moment is held, so it waits its turn. A popup that
 * was already on screen when the hold began (`shown`) stays, so it doesn't vanish and replay.
 * While a modal dialog is open (`blocked`), no popup shows at all, not even one already up: it
 * would cover the dialog's title (#1294). It comes back, with its full time, once the dialog closes.
 */
export function popupWhenFree<T>(next: T | null | undefined, held: boolean, shown: T | null = null, blocked = false): T | null {
  if (next == null || blocked) return null;
  return held && next !== shown ? null : next;
}

/** `popupWhenFree` that remembers what it showed last render. */
export function usePopupWhenFree<T>(next: T | null | undefined, held: boolean, blocked = false): T | null {
  const shown = useRef<T | null>(null);
  const out = popupWhenFree(next, held, shown.current, blocked);
  shown.current = out;
  return out;
}

/**
 * An open modal dialog or sheet, such as Leave match or Settings. The park's More sheet stays
 * mounted with `aria-modal` and is only `hidden` while closed, so a hidden one does not count.
 */
export const OPEN_MODAL_SELECTOR = '[aria-modal="true"]:not([hidden])';

/** The attributes that open or close a dialog without mounting it. */
export const MODAL_ATTRIBUTES = ['aria-modal', 'hidden'];

/** True when a modal dialog or sheet is open. */
export function modalOpen(doc: Pick<Document, 'querySelector'> = document): boolean {
  return doc.querySelector(OPEN_MODAL_SELECTOR) !== null;
}

/** `modalOpen`, kept current as dialogs open and close. */
export function useModalOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return;
    const check = () => setOpen(modalOpen());
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: MODAL_ATTRIBUTES });
    return () => observer.disconnect();
  }, []);
  return open;
}
