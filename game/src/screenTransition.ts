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
 * opening (its sheet has its own entrance). Going to the park menu is Back, and so is closing
 * Settings back to the screen under it (`under`); a screen opened from Settings goes forward.
 */
export function navDirection(from: Screen, to: Screen, under?: Screen): NavDirection | null {
  if (from === to || to === 'settings') return null;
  if (OWN_MOTION.has(from) || OWN_MOTION.has(to) || isMatchScreen(from) && isMatchScreen(to)) return null;
  if (isMatchScreen(to) && to !== 'draft') return null;
  if (from === 'settings') return to === under || to === 'menu' ? 'back' : 'forward';
  return to === 'menu' ? 'back' : 'forward';
}

/** Most panels one screen tags; more than this many just change with the page. */
export const MAX_PANELS = 8;

/** The panels of the screen on show: each child of .park-screen, and a dialog sheet (only the sheet when `sheetOnly`). */
function panels(sheetOnly: boolean): HTMLElement[] {
  const found = Array.from(document.querySelectorAll<HTMLElement>(sheetOnly ? '.park-sheet[role="dialog"]' : '.park-screen > *, .park-sheet[role="dialog"]'));
  return found.filter(el => el.getClientRects().length > 0).slice(0, MAX_PANELS);
}

/** Every panel named right now, so one change can clear what an earlier one named. */
const tagged = new Set<HTMLElement>();

function tag(kind: 'out' | 'in', sheetOnly: boolean): void {
  panels(sheetOnly).forEach((el, i) => {
    el.style.setProperty('view-transition-name', el.matches('.park-sheet') ? `park-sheet-${kind}` : `park-${kind}-${i}`);
    tagged.add(el);
  });
}

function untagAll(): void {
  for (const el of tagged) el.style.removeProperty('view-transition-name');
  tagged.clear();
}

/** An aborted or skipped transition's promise: nothing to do. */
function ignoreAbort(): void {}

/** The browser gave up on the transition (Chrome names it either way); the screen still changed. */
export function isAbort(error: unknown): boolean {
  return typeof DOMException !== 'undefined' && error instanceof DOMException && (error.name === 'AbortError' || error.name === 'InvalidStateError');
}

/** Longest a screen change waits for the new screen's code before it plays anyway. */
export const LOAD_WAIT_MS = 300;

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
  ready?: Promise<void>;
  updateCallbackDone?: Promise<void>;
  skipTransition(): void;
}

let running: ViewTransitionLike | null = null;
/** Counts screen changes, so a change still waiting for its transition never undoes a later one. */
let latest = 0;

type TransitionDoc = Document & { startViewTransition?: (cb: () => void | Promise<void>) => ViewTransitionLike };

/**
 * Whether a screen change is playing now. Motion on the new screen (the Story map's hop)
 * waits for screenSettled, so the cross-fade never hides its start.
 */
export function screenChanging(): boolean {
  return running !== null;
}

/** See screenChanging: resolves once no screen change is playing. */
export function screenSettled(): Promise<void> {
  if (!running) return Promise.resolve();
  return running.finished.then(
    () => undefined,
    () => undefined,
  );
}

/** True when a screen change can play: the browser has View Transitions and motion is on. */
export function screenTransitionsOn(): boolean {
  return typeof document !== 'undefined' && typeof (document as TransitionDoc).startViewTransition === 'function' && !prefersCalm();
}

/**
 * Runs `update` (it must change the screen synchronously, e.g. inside flushSync) as a screen
 * change going `direction`. With no direction, no View Transitions or Reduce Motion it just runs.
 * `sheetOnly`: only the dialog sheet moves (closing Settings over the screen it was opened on,
 * which stays put). A later change wins: an earlier one still waiting skips its update.
 */
export function changeScreen(direction: NavDirection | null, update: () => void, sheetOnly = false): void {
  const id = ++latest;
  // Names left by an earlier change (still waiting, or skipped) go first, on either path.
  if (tagged.size > 0) untagAll();
  if (!direction || !screenTransitionsOn()) {
    running?.skipTransition();
    update();
    return;
  }
  const doc = document as TransitionDoc & { startViewTransition: (cb: () => void | Promise<void>) => ViewTransitionLike };
  // A second change while one plays: the first one ends at once.
  running?.skipTransition();
  const root = doc.documentElement;
  root.dataset.nav = direction;
  tag('out', sheetOnly);
  const transition = doc.startViewTransition(async () => {
    // Only the newest change touches the names: an older one's would be a later change's now.
    if (id !== latest) return;
    untagAll();
    update();
    // A screen whose code is still loading shows a loading screen first: hold the old picture
    // (the browser keeps it up while this waits, and runs no frames) until the real screen is there.
    await screenLoaded(LOAD_WAIT_MS);
    if (id === latest) tag('in', sheetOnly);
  });
  running = transition;
  const done = () => {
    if (id === latest) untagAll();
    if (running === transition) {
      running = null;
      delete root.dataset.nav;
    }
  };
  transition.finished.then(done, done);
  // A transition the browser aborts (the viewport changed size, a newer change skipped it) rejects
  // its other promises too. That is not an error: the screen still changes. Without these, each
  // abort reached the error reporter as a crash (#1030).
  // A real error from the update itself (the new screen failed to render) also rejects these;
  // updateCallbackDone passes it on, so it is still reported, once.
  transition.ready?.catch(ignoreAbort);
  transition.updateCallbackDone?.catch((error: unknown) => {
    if (!isAbort(error)) throw error;
  });
}

