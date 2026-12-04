# Project Map

Where things live in the repository today (December 2026). For the design, read the GDD and TDD. For the planned move to Godot, read [godot/README.md](godot/README.md).

## Product

Pigeon Chess is chess with drafted modifier cards, bots, online play, a Story mode of five Towers, and collection and progression systems around them. The web game runs at pigeonchess.app. A Godot client is planned ([godot/](godot/)).

Main references:

- [gdd.md](gdd.md) and [tdd.md](tdd.md)
- [modifier-bible.md](modifier-bible.md): every card, its rules and status (all 100 are built)
- [modifier-hook-model.md](modifier-hook-model.md): how cards plug into the engine
- [story/README.md](story/README.md) and the Tower specs
- [progression.md](progression.md): Mastery, Trinkets, the Collection, the pigeon avatar (the only player avatar)
- [art-direction.md](art-direction.md), [characters.md](characters.md), [audio/](audio/)

## Layout

| Path | What |
|---|---|
| `packages/game-core/` | All rules, in pure TypeScript with no framework. Used by the server and the web client. |
| `apps/server/` | Fastify and Socket.IO server. Owns online games and accounts. |
| `game/` | The web client (React and Vite). |
| `docs/` | Design, technical and status documents. |
| `scripts/` | Shared build scripts (`build-info.mjs`). |
| `index.html` | The landing page. Not published: the site root redirects to `/play/`. |

## game-core (`packages/game-core/src/`)

| Folder | What |
|---|---|
| `engine/` | Board, move generation and validation, applying moves, draw rules, the seeded PRNG, the bots (Egg, Chick, Pigeon, Magnus), 2v1 seats, relics, boss choices |
| `modifiers/` | The card catalog (`data.ts`), the registry, hooks, and one file per card in `definitions/` |
| `draft/` | Draft rules, the online draft and the 2v1 draft |
| `story/` | Story runs: maps, events, NPCs and bosses for all five Towers, and `verifyStoryRun`, which the server uses to check runs |
| `collection/`, `cosmetics/`, `achievements/` | Collection, Mastery, Trinkets, skins and achievements |
| `net/` | The socket protocol, wire format and hidden-information redaction |
| `modes/`, `puzzle/`, `replay/`, `clock/` | 2v1, puzzles, replays, clocks |
| `balance/` | The bot-vs-bot balance harness (scripts in `packages/game-core/scripts/`, run with `pnpm --filter @pigeon-chess/game-core balance`) |

## Server (`apps/server/src/`)

- The server is authoritative online. Every online move runs through game-core on the server, and clients get redacted state.
- `rooms.ts` and `teamRooms.ts` run 1v1 and 2v1 rooms. `store.ts` saves rooms and replays to `DATA_DIR` (a Fly volume in production, memory locally).
- `accounts.ts` runs Better Auth (username and password, bearer tokens) on SQLite at `DB_PATH`.
- Profile routes are in `accounts.ts`. Progression, achievements, favorites, skins, Story runs, social, conduct and moderation, admin, feedback, surveys, usage and errors each have their own file.
- `GET /health` answers health checks.

## Web client (`game/src/`)

- `App.tsx` holds the screen flow. Screens and panels live in `components/` (Park menu, bot select, draft, board, Story, online, Settings, Scrapbook, replays, puzzles, admin).
- Local bot games, the tutorial and guest Story runs run game-core in the browser. Bot moves are worked out in a worker (`bot/`).
- Saves live in localStorage (`pg2-*` and `pigeon-chess*` keys). Signed-in players sync them to the server.

## Checks

`pnpm typecheck`, `pnpm test` and `pnpm --filter @pigeon-chess/web build` run in CI. Visual changes also run `game/scripts/contrast-audit.cjs`. Open work is in GitHub issues and [status/](status/).
