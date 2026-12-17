// Pigeon Chess service worker.
// - Offline play: after the first load it keeps the game's files, so bot matches and Story
//   still open without a connection. The build fills in PRECACHE (vite.config.ts); the dev
//   server serves this file as is, with an empty list, and then nothing is cached.
// - Turn alerts (game/src/online/turnAlerts.ts).

/** Build files to keep, relative to this file. Replaced at build time. */
const PRECACHE = []; /* __PRECACHE__ */
/** The build this list belongs to. A new build changes this file, so the browser installs it again. */
const BUILD = 'dev'; /* __BUILD__ */

// Uncompressed sizes aligned with PRECACHE. Never estimate a download from the number of files.
const SIZES = []; /* __SIZES__ */
const CACHE = 'pigeon-offline-v1';
const FONT_CACHE = 'pigeon-fonts-v1';
const OFFLINE = PRECACHE.length > 0;
const scope = () => self.registration.scope;
const shellUrl = () => new URL('./', scope()).href;

/**
 * The whole build is kept up front only on Wi-Fi or another unmetered link. On cellular, or
 * with Data Saver on, files are kept as they are used, and the rest when the phone is next on
 * Wi-Fi (the page asks, see src/offline.ts). Browsers that do not say what the link is
 * (Safari, desktop) count as unmetered.
 */
function bulkAllowed() {
  const link = self.navigator.connection;
  if (!link) return true;
  if (link.saveData) return false;
  return link.type !== 'cellular';
}

/** Keeps the files not kept yet, 6 at a time. A failed file throws. */
async function keep(paths, progress) {
  const cache = await caches.open(CACHE);
  const urls = paths.map(path => new URL(path, scope()).href);
  for (let i = 0; i < urls.length; i += 6) {
    await Promise.all(
      urls.slice(i, i + 6).map(async url => {
        if (await cache.match(url)) return;
        const res = await fetch(url);
        if (!res.ok || res.status === 206 || (res.headers.get('content-type') || '').includes('text/html'))
          throw new Error(`sw: ${url} ${res.status}`);
        await cache.put(url, res);
      }),
    );
    progress?.(Math.min(urls.length, i + 6));
  }
}

/**
 * Keeps a page, after the files it loads itself (main script, styles, preloads), so the kept
 * page always opens offline. If one of them fails, the old page stays and this throws.
 */
async function keepPage(page) {
  const html = await page.clone().text();
  // A previous worker can serve the live page while its replacement is still
  // installing. Never replace the last working shell with an unknown build.
  const entry = html.match(/<script[^>]+src=["'](?:\.\/)?(assets\/index-[^"']+\.js)["']/)?.[1];
  if (!entry || !PRECACHE.includes(entry)) throw new Error('sw: page belongs to another build');
  const own = PRECACHE.filter(path => html.includes(`./${path}`) || html.includes(`"${path}"`));
  await keep(own);
  await (await caches.open(CACHE)).put(shellUrl(), page);
}

self.addEventListener('install', event => {
  self.skipWaiting();
  if (!OFFLINE) return;
  event.waitUntil(
    (async () => {
      // A failed file fails the install, so the last worker (and the build it kept) stays in
      // charge: otherwise activate would drop files an older kept page still needs. The
      // browser tries the install again on a later visit.
      const shell = await fetch(shellUrl(), { cache: 'no-store' });
      if (!shell.ok) throw new Error(`sw: page ${shell.status}`);
      if (bulkAllowed()) await keep(PRECACHE);
      await keepPage(shell);
    })(),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      if (OFFLINE) {
        // Drop hashed files from older builds. Other kept files (sounds, icons) stay, and
        // so do this build's on-demand files once they were used.
        const keep = new Set(PRECACHE.map(path => new URL(path, scope()).href));
        const cache = await caches.open(CACHE);
        for (const req of await cache.keys()) {
          if (req.url.includes('/assets/') && !keep.has(req.url)) await cache.delete(req);
        }
      }
      await self.clients.claim();
    })(),
  );
});

/** The kept copy at once if there is one, refreshed in the background; else the network. */
async function staleWhileRevalidate(event, cacheName, refresh) {
  const cache = await caches.open(cacheName);
  const kept = await cache.match(event.request);
  const fresh = fetch(event.request)
    .then(res => {
      if (res && res.status !== 206 && (res.ok || res.type === 'opaque')) return cache.put(event.request, res.clone()).then(() => res);
      return res;
    })
    .catch(() => null);
  if (kept) {
    if (refresh) event.waitUntil(fresh);
    return kept;
  }
  return (await fresh) || Response.error();
}

/**
 * Audio asks for byte ranges, and a cache keeps only whole files. Answer from the kept file
 * with the part asked for (Safari plays media only from a partial answer); else the network.
 */
async function rangeFromCache(event) {
  const kept = await caches.match(event.request.url);
  if (!kept) {
    // Keep the whole file for next time (music is not in the first download); not with Data Saver on.
    if (!(self.navigator.connection && self.navigator.connection.saveData)) event.waitUntil(
      fetch(event.request.url)
        .then(res => (res.ok && res.status === 200 ? caches.open(CACHE).then(cache => cache.put(event.request.url, res)) : null))
        .catch(() => null),
    );
    return fetch(event.request);
  }
  const body = await kept.arrayBuffer();
  const match = /bytes=(\d*)-(\d*)/.exec(event.request.headers.get('range') || '');
  let start = match && match[1] ? Number(match[1]) : 0;
  let end = match && match[2] ? Number(match[2]) : body.byteLength - 1;
  if (match && !match[1] && match[2]) {
    start = Math.max(0, body.byteLength - Number(match[2]));
    end = body.byteLength - 1;
  }
  end = Math.min(end, body.byteLength - 1);
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${body.byteLength}` } });
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': kept.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${start}-${end}/${body.byteLength}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

/** The live page when online, so a new deploy shows at once; the kept page offline. */
async function networkFirstPage(event) {
  try {
    const res = await fetch(event.request);
    const url = new URL(event.request.url);
    if (res.ok && url.href.split(/[?#]/)[0] === shellUrl()) {
      // In the background: the page shows now, and is kept once its own files are.
      event.waitUntil(keepPage(res.clone()).catch(() => undefined));
    }
    return res;
  } catch {
    // Every screen (play/story, play/online...) is the same page.
    return (await caches.match(shellUrl())) || Response.error();
  }
}

self.addEventListener('fetch', event => {
  if (!OFFLINE || event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin) {
    if (!url.href.startsWith(scope())) return;
    if (event.request.mode === 'navigate') return event.respondWith(networkFirstPage(event));
    // The update notice reads this: always the live one.
    if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('/sw.js')) return;
    if (url.pathname.includes('/api/')) return;
    if (event.request.headers.has('range')) return event.respondWith(rangeFromCache(event));
    // Hashed files never change, so only the others are refreshed.
    return event.respondWith(staleWhileRevalidate(event, CACHE, !url.pathname.includes('/assets/')));
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    return event.respondWith(staleWhileRevalidate(event, FONT_CACHE, url.hostname === 'fonts.googleapis.com'));
  }
});

// A port keeps progress on the requesting page, including when another tab is open.
async function reportOffline(port, download, commit) {
  const cache = await caches.open(CACHE);
  const kept = new Set((await cache.keys()).map(req => req.url));
  const missing = PRECACHE.filter(path => !kept.has(new URL(path, scope()).href));
  const total = PRECACHE.length;
  const left = new Set(missing);
  const bytes = PRECACHE.reduce((n, path, i) => n + (left.has(path) ? SIZES[i] : 0), 0);
  if (!OFFLINE || !BUILD.includes('-' + commit + '-')) {
    port.postMessage({ state: 'updating' });
    return;
  }
  const shell = kept.has(shellUrl());
  if (!download) {
    port.postMessage({ state: missing.length || !shell ? 'partial' : 'ready', total, missing: missing.length, bytes });
    return;
  }
  await keep(missing, count => port.postMessage({ state: 'saving', total, missing: missing.length - count, bytes }));
  if (!shell) {
    const page = await fetch(shellUrl(), { cache: 'no-store' });
    if (!page.ok) throw new Error('sw: shell missing');
    await keepPage(page);
  }
  // Check again in case the browser evicted data while making room.
  await reportOffline(port, false, commit);
}

self.addEventListener('message', event => {
  if (event.data?.type === 'check-offline' && event.ports[0]) {
    const port = event.ports[0];
    event.waitUntil(
      reportOffline(port, event.data.download === true, event.data.commit)
        .catch(() => port.postMessage({ state: 'failed' }))
        .finally(() => port.close()),
    );
    return;
  }
  // The page tells the worker the phone is on Wi-Fi now: keep the rest of the build.
  if (event.data && event.data.type === 'keep-all') {
    if (OFFLINE && bulkAllowed()) event.waitUntil(keep(PRECACHE).catch(() => undefined));
    return;
  }
  if (event.data && event.data.type === 'offline-status') {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE);
        const kept = new Set((await cache.keys()).map(req => req.url));
        const missing = PRECACHE.filter(path => !kept.has(new URL(path, scope()).href)).length;
        event.source?.postMessage({ type: 'offline-status', build: BUILD, total: PRECACHE.length, missing });
      })(),
    );
  }
});

self.addEventListener('push', event => {
  let alert = {};
  try {
    alert = event.data ? event.data.json() : {};
  } catch {
    alert = {};
  }
  const title = typeof alert.title === 'string' ? alert.title : 'Pigeon Chess';
  const body = typeof alert.body === 'string' ? alert.body : 'Your turn.';
  // Only a path inside the game's folder, never another site.
  const url = typeof alert.url === 'string' && /^[a-z0-9-]+(\?[A-Za-z0-9=&%_-]*)?$/.test(alert.url) ? alert.url : 'games';
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag: typeof alert.tag === 'string' ? alert.tag : 'turn',
      renotify: true,
      icon: 'icons/icon-192.png',
      data: { url },
    }),
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = event.notification.data && event.notification.data.url ? event.notification.data.url : 'games';
  const target = new URL(url, self.registration.scope).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find(client => client.url.startsWith(self.registration.scope));
      if (open) {
        // The game is open: it switches to the room itself, without a reload.
        open.postMessage({ type: 'turn-alert', url });
        return open.focus();
      }
      return self.clients.openWindow(target);
    })(),
  );
});
