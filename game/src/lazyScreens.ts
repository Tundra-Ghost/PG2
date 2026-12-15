type Loader = () => Promise<unknown>;

type IdleWindow = Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number };

function saveData(): boolean {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { connection?: { saveData?: boolean } }) : undefined;
  return nav?.connection?.saveData === true;
}

/**
 * Fetches split-off code after the page has loaded and the browser is idle, one chunk at a
 * time, so it never competes with the first screen. Skipped when the player asked to save data.
 */
export function preloadAfterIdle(loaders: Loader[]): void {
  if (typeof window === 'undefined' || saveData()) return;
  const win = window as IdleWindow;
  const idle = (cb: () => void) =>
    win.requestIdleCallback ? win.requestIdleCallback(cb, { timeout: 4000 }) : window.setTimeout(cb, 1500);
  const run = async () => {
    for (const load of loaders) {
      // A failed preload is fine: the screen loads again when it is opened.
      await load().catch(() => undefined);
    }
  };
  const start = () => idle(() => void run());
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}

/**
 * Fetches the Story maps' handwriting font (Patrick Hand, --font-hand) ahead of time. It loads with
 * font-display swap and the map is the first place it is used, so without this the floor labels
 * drew in the fallback face and re-wrapped when it arrived, moving the whole map (layout shift).
 */
export function warmHandFont(): Promise<unknown> {
  if (typeof document === 'undefined' || !document.fonts?.load) return Promise.resolve();
  return document.fonts.load('16px "Patrick Hand"').catch(() => undefined);
}
