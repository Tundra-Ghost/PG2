import { useLayoutEffect, useRef, useState } from 'react';

/** True when a park-skinned screen (a menu screen or the Park itself) is showing. */
export function parkScreenShowing(doc: Pick<Document, 'querySelector'> = document): boolean {
  return doc.querySelector('.park-screen, [data-park-time]') !== null;
}

/** Phones and small tablets: here a popup at the top spans the width and sits below the top row. */
const NARROW = 760;

/** Wider: the popup sits in the top-right corner, this wide (Achievements.module.css, .toastCorner). */
export const CORNER_WIDTH = 360;

/** How long a popup waits at most for its screen to finish loading before it shows anyway. */
export const SETTLE_CAP_MS = 800;

interface Rectish {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

/**
 * How far down a top popup must start to leave a park screen's top row free (#1051): the lowest
 * bottom edge of the buttons and signs near the top that it would cover, plus a small gap. On a
 * phone the popup spans the width, so that is the whole top row (Back and the gear, or the Park's
 * top buttons). Wider, the popup sits in the top-right corner, so only what is in that corner
 * counts (the Discord button, the gear), never the Park's scenery. Null when nothing is in the way.
 * With `heading`, a phone popup also clears the screen's h1 when it is near the top, so it never
 * covers the screen's name.
 */
export function topRowClearance(doc: Document = document, width = window.innerWidth, heading = false): number | null {
  const corner = width >= NARROW;
  const from = width - CORNER_WIDTH - 32;
  const selector = corner
    ? 'button, a[href], .park-topbar, .park-back, [data-settings-gear]'
    : `.park-topbar, .park-back, [data-settings-gear], [data-park-top] button${heading ? ', .park-screen h1' : ''}`;
  let bottom = 0;
  // A title counts only under a top row: a centred panel's title (Tailor's Choice) is not at the top.
  let titleBottom = 0;
  doc.querySelectorAll(selector).forEach(el => {
    // Not the popup itself, nor a dialog floating over the screen (it is not the top row).
    if (el.closest?.('[role="status"], [role="dialog"], [role="alertdialog"], [aria-modal="true"]')) return;
    if (corner && el.closest?.('[data-park-object]')) return;
    const r = el.getBoundingClientRect() as Rectish;
    if (r.width <= 0 || r.height <= 0 || r.top >= 160) return;
    // In the corner, only small things in the top band count: never the Park's scenery (the clock
    // tower is a tall button that reaches up into the top on short wide screens).
    if (corner && (r.right <= from || r.bottom > 200 || r.height > 120)) return;
    if (el.tagName === 'H1') titleBottom = Math.max(titleBottom, r.bottom);
    else bottom = Math.max(bottom, r.bottom);
  });
  if (bottom > 0) bottom = Math.max(bottom, titleBottom);
  return bottom > 0 ? Math.round(bottom + 8) : null;
}

/**
 * True while a screen is still loading: the first-paint placeholder, a loading screen or the Park's
 * placeholder shows, or no screen is up yet at all (a screen's code still loading behind an empty
 * placeholder). A screen is a <main> or a park screen.
 */
export function screenLoading(doc: Pick<Document, 'querySelector'> = document): boolean {
  return (
    doc.querySelector('#app-loading, [data-loading-screen], [aria-busy="true"]') !== null ||
    doc.querySelector('main, .park-screen, [data-park-time]') === null
  );
}

export interface ParkPlacement {
  /** A park screen is showing: the popup wears the park look. */
  park: boolean;
  /** Where a top popup starts (px from the top), or null for its usual place. */
  top: number | null;
  /** Wider screens on the park: the popup sits in the top-right corner. */
  corner: boolean;
  /** The screen under the popup has settled, so it can show in its final place. */
  ready: boolean;
}

const START: ParkPlacement = { park: false, top: null, corner: false, ready: false };

/**
 * Where a popup (`key`) goes: the park look or not, and its place. It waits, unseen, until the
 * screen under it has finished loading and its place has held for two frames in a row (at most
 * SETTLE_CAP_MS), so it first appears where it stays and never jumps (#1051). After that it still
 * follows a screen change while it is up.
 */
/** Whether a popup sits under the top row: always on park screens, and on a phone when asked (#1129). */
export function clearsTopRow(park: boolean, phoneTop: boolean, width: number): boolean {
  return park || (phoneTop && width < NARROW);
}

export function useOnParkScreen(key: string | null, opts: { phoneTop?: boolean } = {}): ParkPlacement {
  // A popup normally at the bottom (puzzle screens) moves up under the top row on a phone, so it
  // never sits on the board's first rank (#1129).
  // Read through a ref, so a screen change while a popup is up re-measures (the observer below)
  // instead of restarting the popup.
  const phoneTop = useRef(opts.phoneTop ?? false);
  phoneTop.current = opts.phoneTop ?? false;
  const [place, setPlace] = useState<ParkPlacement>(START);
  useLayoutEffect(() => {
    if (!key) {
      setPlace(START);
      return;
    }
    const measure = (): Omit<ParkPlacement, 'ready'> => {
      const park = parkScreenShowing();
      const width = window.innerWidth;
      // On a park screen the screen's name stays readable too (the Scrapbook heading sits right under the top row).
      const top = clearsTopRow(park, phoneTop.current, width) ? topRowClearance(document, width, park) : null;
      return { park, top, corner: park && width >= NARROW };
    };
    const start = performance.now();
    let ready = false;
    let last = '';
    let frame = 0;
    const settle = () => {
      const now = measure();
      const sig = JSON.stringify(now);
      const steady = sig === last && !screenLoading();
      last = sig;
      if (steady || performance.now() - start >= SETTLE_CAP_MS) {
        ready = true;
        setPlace({ ...now, ready: true });
        return;
      }
      frame = requestAnimationFrame(settle);
    };
    setPlace(START);
    settle();
    if (typeof MutationObserver === 'undefined') return () => cancelAnimationFrame(frame);
    const watch = new MutationObserver(() => {
      if (ready) setPlace({ ...measure(), ready: true });
    });
    watch.observe(document.body, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, [key]);
  return place;
}
