import { prefersCalm } from './settings';
import { isMatchScreen, type Screen } from './routes';

/**
 * Screen changes between menus (manager spec, 2026-12-09): the new screen's panels lift in (fade
 * and an 8 px rise) and Back sinks the old ones out, about 180 ms at Normal speed. The park behind
 * never moves: only a screen's panels (the children of .park-screen, and a dialog .park-sheet)
 * take part, through the browser's View Transitions. Without them, or under Reduce Motion, the
 * screen just changes. Timings are in styles/screen-transition.css.
 */
export type NavDirection = 'forward' | 'back';

/** Screens with their own entrances (the match's fade, the board), never a menu transition. */
const OWN_MOTION: ReadonlySet<Screen> = new Set<Screen>(['game', 'replay', 'coach']);

/**
 * Which way a screen change goes, or null for none: the same screen, a match screen, or Settings
 * opening (its sheet has its own entrance). Going to the park menu, or closing Settings, is Back.
 */
export function navDirection(from: Screen, to: Screen): NavDirection | null {
  if (from === to || to === 'settings') return null;
  if (OWN_MOTION.has(from) || OWN_MOTION.has(to) || isMatchScreen(from) && isMatchScreen(to)) return null;
  if (isMatchScreen(to) && to !== 'draft') return null;
  return to === 'menu' || from === 'settings' ? 'back' : 'forward';
}

/** Most panels one screen tags; more than this many just change with the page. */
export const MAX_PANELS = 8;

/** The panels of the screen on show: each child of .park-screen, and a dialog sheet. */
function panels(): HTMLElement[] {
  const found = Array.from(document.querySelectorAll<HTMLElement>('.park-screen > *, .park-sheet[role="dialog"]'));
  return found.filter(el => el.getClientRects().length > 0).slice(0, MAX_PANELS);
}

function tag(kind: 'out' | 'in'): HTMLElement[] {
  return panels().map((el, i) => {
    el.style.setProperty('view-transition-name', el.matches('.park-sheet') ? `park-sheet-${kind}` : `park-${kind}-${i}`);
    return el;
  });
}

function untag(els: HTMLElement[]) {
  for (const el of els) el.style.removeProperty('view-transition-name');
}

/** Longest a screen change waits for the new screen's code before it plays anyway. */
export const LOAD_WAIT_MS = 400;

/** Resolves once no loading screen is up, or after `ms`. */
function screenLoaded(ms: number): Promise<void> {
  const start = performance.now();
  return new Promise(resolve => {
    const check = () => {
      if (!document.querySelector('[data-loading-screen]') || performance.now() - start >= ms) resolve();
      else window.setTimeout(check, 16);
    };
    check();
  });
}

interface ViewTransitionLike {
  finished: Promise<void>;
  skipTransition(): void;
}

let running: ViewTransitionLike | null = null;

/**
 * Runs `update` (it must change the screen synchronously, e.g. inside flushSync) as a screen
 * change going `direction`. With no direction, no View Transitions or Reduce Motion it just runs.
 */
type TransitionDoc = Document & { startViewTransition?: (cb: () => void) => ViewTransitionLike };

/** True when a screen change can play: the browser has View Transitions and motion is on. */
export function screenTransitionsOn(): boolean {
  return typeof document !== 'undefined' && typeof (document as TransitionDoc).startViewTransition === 'function' && !prefersCalm();
}

export function changeScreen(direction: NavDirection | null, update: () => void): void {
  if (!direction || !screenTransitionsOn()) {
    running?.skipTransition();
    update();
    return;
  }
  const doc = document as TransitionDoc & { startViewTransition: (cb: () => void) => ViewTransitionLike };
  // A second change while one plays: the first one ends at once.
  running?.skipTransition();
  const root = doc.documentElement;
  root.dataset.nav = direction;
  const old = tag('out');
  let fresh: HTMLElement[] = [];
  const transition = doc.startViewTransition(async () => {
    untag(old);
    update();
    // A screen whose code is still loading shows a loading screen first: hold the old picture
    // (the browser keeps it up while this waits, and runs no frames) until the real screen is there.
    await screenLoaded(LOAD_WAIT_MS);
    fresh = tag('in');
  });
  running = transition;
  const done = () => {
    untag(old);
    untag(fresh);
    if (running === transition) {
      running = null;
      delete root.dataset.nav;
    }
  };
  transition.finished.then(done, done);
}

/** Ends a screen change still playing (a plain change, such as into a match, comes next). */
export function endScreenTransition(): void {
  running?.skipTransition();
}
