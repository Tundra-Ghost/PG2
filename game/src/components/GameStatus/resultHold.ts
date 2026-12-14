import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';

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
 */
export function popupWhenFree<T>(next: T | null | undefined, held: boolean, shown: T | null = null): T | null {
  if (next == null) return null;
  return held && next !== shown ? null : next;
}

/** `popupWhenFree` that remembers what it showed last render. */
export function usePopupWhenFree<T>(next: T | null | undefined, held: boolean): T | null {
  const shown = useRef<T | null>(null);
  const out = popupWhenFree(next, held, shown.current);
  shown.current = out;
  return out;
}
