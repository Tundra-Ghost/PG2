import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { motionScale, prefersCalm } from '../../settings';
import styles from './floorMotion.module.css';

/**
 * Story run screens between floors (the starting, reward and relic picks, the floor intro before a match):
 * - the offered cards deal in, one after another (DEAL_MS each, DEAL_STAGGER_MS apart);
 * - the floor intro's heading and lines rise in the same way;
 * - a pick confirms: the picked card pops while the rest step back (CONFIRM_MS), then the pick counts.
 * Animation Speed scales it all. A tap or key skips: the deal ends at once, and a second tap on a
 * pick counts it at once. Reduce Motion: everything is still and a pick counts at once.
 * The Story shop has its own motion (shopMotion) and is not part of this.
 */
export const DEAL_MS = 240;
export const DEAL_STAGGER_MS = 60;
export const CONFIRM_MS = 220;

/** The inline style for the i-th dealt item: its place in the deal. */
export function dealStyle(i: number): CSSProperties {
  return { '--deal-i': i } as CSSProperties;
}

/** The class for a dealt item (a card in the offer, a line of the floor intro). */
export const dealClass = styles.deal;

/**
 * Wraps a screen whose items deal in: a tap or key anywhere in it ends the deal at once
 * (the tap still does what it does, e.g. picks a card). No box of its own (display: contents).
 */
export function DealIn({ children }: { children: ReactNode }) {
  const [done, setDone] = useState(false);
  const end = () => setDone(true);
  return (
    <div className={`${styles.group} ${done ? styles.done : ''}`} onClickCapture={end} onKeyDownCapture={end}>
      {children}
    </div>
  );
}

export interface PickConfirm {
  /** The id being confirmed, while its confirm plays. */
  picked: string | null;
  /** Classes for an offered item: the picked one pops, the rest step back. */
  classFor: (id: string) => string;
  /** Plays the confirm for `id`, then runs `commit`. Again while it plays (or Reduce Motion): commits at once. */
  pick: (id: string, commit: () => void) => void;
  /** A confirm is playing: another control on the screen should flush it, not act on its own. */
  busy: boolean;
  /** Counts the pick being confirmed at once. */
  flush: () => void;
}

/** The pick confirm for one offer; `offer` names it, so a new offer starts clean. */
export function usePickConfirm(offer: string): PickConfirm {
  const [picked, setPicked] = useState<{ offer: string; id: string } | null>(null);
  const pending = useRef<{ timer: number; commit: () => void } | null>(null);

  const flush = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    window.clearTimeout(p.timer);
    setPicked(null);
    p.commit();
  }, []);

  // Leaving the screen (or a new offer) never drops a pick: it counts at once.
  useEffect(() => flush, [offer, flush]);

  const pick = useCallback((id: string, commit: () => void) => {
    if (pending.current) {
      flush();
      return;
    }
    if (prefersCalm()) {
      commit();
      return;
    }
    setPicked({ offer, id });
    const timer = window.setTimeout(() => {
      pending.current = null;
      setPicked(null);
      commit();
    }, Math.round(CONFIRM_MS * motionScale()));
    pending.current = { timer, commit };
  }, [offer, flush]);

  const current = picked?.offer === offer ? picked.id : null;
  return {
    picked: current,
    classFor: id => (current === null ? '' : id === current ? styles.pickOn : styles.pickOff),
    pick,
    busy: current !== null && pending.current !== null,
    flush,
  };
}
