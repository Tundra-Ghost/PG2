/**
 * Offline play: the service worker (public/sw.js) keeps the game's files after the first
 * load, so bot matches and Story open without a connection. Registered once the page has
 * loaded and gone idle, so the first paint never waits for it. Only in a built game: the
 * dev server's sw.js keeps nothing.
 *
 * On cellular the worker keeps files only as they are used. Each load, and whenever the
 * connection changes, the page asks it to keep the rest; it does so only on Wi-Fi.
 */
type Link = EventTarget & { type?: string; saveData?: boolean };

export function registerOffline(): void {
  if (!import.meta.env.PROD || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const askToKeepAll = () => navigator.serviceWorker.controller?.postMessage({ type: 'keep-all' });
  const register = () => {
    // Relative to the page, like turnAlerts.ts, so it works under /play/ and at the root.
    navigator.serviceWorker
      .register('sw.js')
      .then(() => {
        askToKeepAll();
        (navigator as Navigator & { connection?: Link }).connection?.addEventListener('change', askToKeepAll);
      })
      .catch(() => undefined);
  };
  const whenIdle = () => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(register, { timeout: 10_000 });
    else setTimeout(register, 3000);
  };
  if (document.readyState === 'complete') whenIdle();
  else window.addEventListener('load', whenIdle, { once: true });
}
