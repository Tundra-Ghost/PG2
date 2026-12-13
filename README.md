# PG2

Pigeon Chess: chess with modifier cards, a pigeon cast, and a Story mode.

## What This Repo Is

This repository currently contains:

- A marketing/landing page at `index.html` (kept in the repo, not published: the site root redirects to `/play/`)
- A playable prototype app in `game/`
- Design documentation in `docs/`

The project vision is defined in the GDD and TDD:

- `docs/gdd.md`
- `docs/tdd.md`
- `docs/art-direction.md`
- `docs/modifier-bible.md`
- `docs/characters.md`

## Current Implementation

pnpm workspace (TDD §02 layout, web app kept at `game/` so the GitHub Pages URL keeps working):

- `packages/game-core`: pure TypeScript chess engine and modifier state machine. Every card in the modifier bible is built (`docs/modifier-bible.md` marks each card Built or Design). Also the bots (`Egg`, `Chick`, `Pigeon` and `Magnus`), Story mode rules, achievements, fog of war, the draft rules and the bot-vs-bot balance harness. No framework code.
- `apps/server`: Fastify + Socket.IO game server. Room codes, the online modifier draft, server-side move validation, seat reconnect, saved games, accounts, friends, feedback and surveys, and an admin dashboard with moderation tools.
- `game/`: React + Vite client with a Phaser board. The park menu, Coach lessons, bot matches with the modifier draft (Random draft too), Story runs through themed towers, 2v1 with a friend against a bot, online play, a puzzle editor and player with share codes, profiles, stats, achievements, skins, replays and the card collection.

## Community

Join the Pigeon Chess Discord: https://discord.gg/3NdQH9BHdU

Chat with other players, follow updates, and report bugs or share ideas.

## Running It

Needs Node 20+ and pnpm (`corepack enable` once, or `npm i -g pnpm`).

```
pnpm install
pnpm dev            # web app at http://localhost:5173/
pnpm dev:server     # game server at http://localhost:3001 (needed for Online)
pnpm test           # all packages
pnpm typecheck
```

Online games are saved after every move when `DATA_DIR` is set (a Fly volume in production), so a game can be resumed days later from the Your games list. Locally, with no `DATA_DIR`, games live in memory.

Players can create an account under Settings > Account (username + password, no email). Their profile, stats and titles then sync to the server and follow them to other devices. Accounts live in a SQLite file at `DB_PATH` (on the Fly volume in production) and need `BETTER_AUTH_SECRET` set; locally, with no `DB_PATH`, they live in memory and vanish when the server restarts.

Playtest feedback lands in the same database: players send notes from Settings > Feedback, and an optional survey follows each finished game. Read them on the server with:

```
fly ssh console -C "pnpm --filter @pigeon-chess/server feedback"          # open feedback
fly ssh console -C "pnpm --filter @pigeon-chess/server feedback surveys"  # survey summary
```

Story shortcut for playtests (dev server only, never in the built site): add `?story=` to the address. `?story=5` opens Tower 5 with Towers 1 to 4 cleared. `?story=5:boss` starts a Tower 5 run standing just before the boss. `?story=3:7` starts a Tower 3 run with floor 7 next. It replaces the saved Story run, then opens the Story screen.

2v1 result shortcut for playtests (dev server only): open the 2v1 screen with `?dev2v1=win` or `?dev2v1=lose` (for example `/two-v-one?dev2v1=win`). Once the game starts, it ends as a friends win (the bot mated) or a bot win, so the result splash can be checked. It needs the local game server started with `pnpm dev:server`, which turns on dev tools; the live server and built site never accept it. A dev end never counts for stats or achievements.

Mastery shortcut for playtests (dev server only): `?devMastery=MOD-C009:4` sets that card to Mastery level 4 in this browser's save (several: `?devMastery=yeet:5,dirt-hut:3`, by id or name). It never touches an account's Mastery on the server; a signed-in player's next sync replaces the local copy.

Abandoned-game shortcut (dev server only): open `http://localhost:3001/api/dev/expire-room?code=ABCDE` to end that online game now as if it had sat idle for 14 days (the side to move loses). Only a game where both sides have moved; a ranked one is rated and counted like a real abandon on the local server. The live server has no such route.

Online playtest positions (dev server only): with both players seated in a casual, untimed room without a draft, open `http://localhost:3001/api/dev/room-scenario?code=ABCDE&scenario=tax-dark` and both boards jump to that position (`apps/server/src/devRoomScenarios.ts`). `tax-dark`: White's Tax Day in Jump Scare's dark round; Black sees White's e4 pawn but no Tax Day mark (the tax pawn, a2, is hidden). `tax-light`: the same tax day with the lights on; both see the mark on a2. Guests cannot open Online, and two signed-in players get a Ranked room (refused), so use a friend's Challenge set to Casual, Standard and Untimed.

To try online play, run both, open the web app in two tabs, create a room in one and join with the code in the other.

The live site (pigeonchess.app, with the game at /play) is built and published by `.github/workflows/pages.yml` on every merge to main. Online play there connects to the game server on Fly.io at `https://pigeon-chess-server.fly.dev` (`fly.toml`, `apps/server/Dockerfile`). The server deploys itself from `.github/workflows/fly-deploy.yml` when server code reaches main (needs the `FLY_API_TOKEN` repo secret); it can also be run by hand from the Actions tab, or with `fly deploy` from the repo root.

## Repo Map

- `index.html`: landing page / product pitch (not published)
- `docs/`: GDD, TDD, art direction, modifier bible
- `packages/game-core/src/engine/`: chess rules and game loop
- `packages/game-core/src/modifiers/`: modifier data, registry, definitions
- `packages/game-core/src/net/`: wire format and Socket.IO protocol types
- `packages/game-core/src/draft/`: draft rules (budget, conflicts, bot picks)
- `packages/game-core/src/puzzle/`: puzzle format and share codes
- `packages/game-core/src/balance/`: balance harness (`pnpm --filter @pigeon-chess/game-core balance`)
- `apps/server/src/`: rooms, socket wiring, accounts (`accounts.ts`), admin (`admin.ts`)
- `game/src/components/`: gameplay and menu UI (`PhaserBoard/` draws the board)
- `game/src/online/`: client socket hook
- `.claude/agents/`: the role agents (builder, reviewer, playtester and others; see `CLAUDE.md`)

## Working Rules

When making changes in this repo:

- Use the GDD for product/scope decisions
- Use the TDD for system architecture and implementation order
- Prefer TDD for engine and modifier work
- Game rules live in `packages/game-core` only. The client and server import them
- Keep large tasks split into small, testable increments

## Backlog

The active backlog lives in:

- `TODO.md`
- `docs/project-map.md`
