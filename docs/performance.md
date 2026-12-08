# Performance

How fast the game starts, what it keeps for offline play, and the checks that guard both.

## Start-up (8 Dec 2026)

The menu waits for the main script, the one file `index.html` loads first. Everything else (the board, the engine, Story, Coach, Settings, Admin, the profile screen) loads on demand or once the menu is idle.

| | Before (7 Dec) | Now (8 Dec) |
|---|---|---|
| Main script | 1,673 KB | 538 KB |
| Main script, gzip | 616 KB | 190 KB |
| First paint | 3.98 s | 1.99 s |
| Menu shows (Play button) | 5.23 s | 3.22 s |

How these were measured: the production build, served gzipped, loaded cold in Chromium on slow 4G (150 ms latency, 1.6 Mbps down) with the CPU slowed 4 times, at 390x844. Medians of 5 runs. To measure again:

```
pnpm --filter @pigeon-chess/web build
node game/scripts/startup-timing.cjs
```

Timings vary by machine. Compare before and after on the same machine.

### What keeps the main script small

- Menu code imports game-core through `game/src/gameCoreLite.ts`, never `@pigeon-chess/game-core` itself. The package root pulls in the engine, every modifier and Story.
- Screens most visits never open are `React.lazy` in `App.tsx`. The game part (board, engine, Story) loads through `gameRuntimeLoader.ts`.
- Portraits and sounds are files, not base64 inside the script (`assetsInlineLimit` in `game/vite.config.ts`).
- The menu reads lesson titles from `packages/game-core/data/coach-index.json`, not the full lessons. After changing a lesson file, run `pnpm --filter @pigeon-chess/game-core coach:index`. A test fails if you forget.

### The size check

CI fails if the main script grows past 650 KB (`game/scripts/bundle-size-check.cjs`). To find what grew, build with source maps and open the main script's map in a source map viewer (for example `source-map-explorer`):

```
cd game
npx vite build --sourcemap
```

Then load the new code on demand, or import a smaller file instead of a whole package.

## Offline play

After the first load, the service worker (`game/public/sw.js`) keeps the game's files, so the menu, bot matches and Story open without a connection.

- On Wi-Fi, or where the browser does not say what the link is (Safari, desktop), it keeps the whole build once the page is idle: 243 files, about 10 MB.
- On cellular or with Data Saver on, it keeps the page and the files the page loads first, then other files as they are used. The rest is kept once the phone is on Wi-Fi.
- Music (about 3 MB) is kept the first time it plays.
- Pages come from the network first, so a new deploy shows at once. `version.json` and `sw.js` are never kept, so the update notice still works.
- A failed download stops the new worker from taking over, so the kept page always has its own files.

`game/scripts/offline-check.cjs` runs in CI. It plays a bot move, opens a Story match and opens a screen by its own address while offline. Back online, it checks that a new deploy shows.
