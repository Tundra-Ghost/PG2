# 6. Testing, CI, and migrating players

## 6.1 Test layers

| Layer | What it proves | Tool | Runs |
|---|---|---|---|
| Unit tests | Rules helpers, save code, net client, music logic | GUT (Godot Unit Test addon) | Every push |
| Conformance vectors | The GDScript rules match the TypeScript rules exactly | GUT runner over JSON files | Every push |
| Scene smoke tests | Every screen loads, every button leads somewhere, no script errors | GUT plus a scene walker | Every push |
| Server integration | The Socket.IO client and HTTP calls work against the real server code | Local `apps/server` in CI | Every push to main, nightly |
| Asset checks | SpriteFrames are up to date, baselines steady, contrast passes | `tools/*.gd` headless | Every push |
| Screenshots | Phone and desktop layouts look right | Godot with a virtual display | On demand and before release |
| Playtests | It feels right | The `playtester` agent and the owner | Each milestone |

Rule of the repo, same as PG2: never skip or disable a test to get green. Fix the cause.

## 6.2 Conformance vectors

The vectors are the contract between the TS rules (server) and the GDScript rules (client). See [01-architecture.md 1.2](01-architecture.md#12-the-big-decision-where-the-rules-live).

### Making them (in PG2)

`packages/game-core/scripts/export-vectors.ts` (task P1, built) writes JSON files to `vectors/` and a `manifest.json` with the PG2 commit and counts. Run `pnpm --filter @pigeon-chess/game-core vectors`. The file formats are in `packages/game-core/src/vectors/README.md`. Built so far: `prng`, `position_key`, `perft`, `game`, `draft`, `bot` and card cases from `recordVector`. The rest are listed as `pending` in the manifest. Kinds of vector:

| Kind | What | How many |
|---|---|---|
| `prng` | First 1000 outputs of `prngStep`, `prngPickIndex` and `botRandom` for 20 seeds | 20 |
| `position_key` | Positions and their `positionKey` | 200 |
| `perft` | Move counts to depth 3 or 4 from standard and odd positions (fairy pieces, wide boards, void squares) | 30 |
| `game` | Seeded games: a start setup, the draft picks, and every action, with the expected state after each ply | per card: 20 games; plus 200 plain games |
| `ability` | For each C card: targets from given positions, and the result of each target | per card: 10 |
| `visibility` | For each fog card: visible squares and hidden piece ids per viewer, per ply | per card: 10 games |
| `redact` | `redactForViewer` output per viewer per ply (ids replaced by stable aliases) | per D card: 5 games |
| `draft` | Pick sequences with the expected legal or refused result and reason | 500 |
| `bot` | Position, seed and bot: the expected move | per bot: 100 |
| `replay` | `MatchRecord`s and their final state | 100 |
| `story_run` | Full `RunRecord`s from `story/simulate.ts` for each tower, with each step's `RunPending` and the final run state | per tower: 20 |
| `boss` | Boss matches with `bossChoice` actions | per boss: 10 |
| `two_vs_one` | Seeded 2v1 games | 30 |
| `mastery` | `gameFacts` and XP for finished games | 100 |

Games are made by letting seeded bots (Egg and Chick, cheap and varied) play each other with the card drafted on one side, the other side, and both. That covers every hook path a normal game reaches. Each card's own TS test file adds targeted cases (see 6.3).

**Expected state per ply**, compared field by field:

- `position_key`, `turn`, `turn_number`, `status`, `draw_reason`
- pieces by square: `type`, `color`, `seat`, flags, `cooldowns`, `ability_cooldowns` (never `id`; ids are random UUIDs)
- piece order: the list of squares in `pieces` insertion order, and the same for `tiles` (1.4)
- tiles by square
- `modifier_state` (with piece ids replaced by the square the piece stood on at the start of the ply, so it is engine-neutral)
- new events since the last ply: `modifier_id`, `title`, `message`, `squares`, `color`
- `notation` of the last move
- `prng_state`, `tempo_tokens`, `merc_tokens`, `own_moves`, `madness_meter`, `relics_used`

The Godot runner prints the first field that differs, with the ply and the card, so a failure points at one hook.

### Keeping them in sync

- The Godot repo commits `tests/vectors/` with `manifest.json` naming the PG2 commit.
- `tools/sync_vectors.sh <path-to-PG2>` regenerates them. Run it after any rules change in PG2.
- A nightly job in the Godot repo checks out PG2 `main`, regenerates the vectors, and opens an issue if they changed and the Godot tests fail.
- After the switch date, a rules change is one PR in each repo, linked. Neither merges until both pass the new vectors.

## 6.3 Porting the TS tests

The TS tests are the checklist. Today game-core has 154 test files with about 1,550 test cases:

| Area (`packages/game-core/src/`) | Test files | Test cases (approx.) |
|---|---|---|
| `modifiers/` | 89 | 787 |
| `story/` | 25 | 376 |
| `engine/` | 18 | 177 |
| `collection/` | 7 | 61 |
| `modes/` | 3 | 34 |
| `achievements/` | 2 | 33 |
| `puzzle/` | 1 | 22 |
| `balance/` | 2 | 16 |
| `draft/` | 2 | 13 |
| `cosmetics/` | 2 | 11 |
| `clock/` | 1 | 9 |
| `replay/` | 1 | 6 |
| `net/` | 1 | 1 |

Plus 92 test files in `game/src` (client logic: saves, routes, music, replays, clocks) and 32 in `apps/server` (stay with the server).

How to port them:

1. **One GUT file per TS test file**, same name in snake_case (`modifiers/lunchBreak.test.ts` becomes `tests/unit/modifiers/test_lunch_break.gd`). Keep each test's name, so a reviewer can tick them off.
2. **Prefer vectors over hand ports.** Add a `recordVector(name, state, actions)` helper to PG2's `modifiers/testHelpers.ts`. A TS test that builds a scenario can call it, and the exporter collects those into `card_cases/`. Then the Godot side runs them all with one runner and few hand-written tests.
3. Port by hand only tests that check a helper with no state (text, notation, data tables).
4. Track progress in a table in the Godot repo's `tests/PORTED.md`: TS file, GDScript file, cases, status.

Client tests in `game/src` worth porting as GDScript tests: `settings`, `profile`, `progression`, `achievements`, `favorites`, `replays`, `savedBotGames`, `savedBotReplay`, `music`, `localClock`, `routes`, `leaveMatch`, `accountReset`, `matchFeed`, `tutorial`, `Board/interaction`, `Board/drag`, `Board/boardView`.

## 6.4 CI with headless Godot

`.github/workflows/ci.yml` in the Godot repo:

```yaml
name: CI
on:
  pull_request:
  push:
    branches: [main]
jobs:
  check:
    runs-on: ubuntu-latest
    env:
      GODOT_VERSION: "4.x.y"   # pin the exact version
    steps:
      - uses: actions/checkout@v4
      - name: Install Godot
        run: |
          curl -sSL -o godot.zip "https://github.com/godotengine/godot-builds/releases/download/${GODOT_VERSION}-stable/Godot_v${GODOT_VERSION}-stable_linux.x86_64.zip"
          unzip -q godot.zip && mv Godot_v*_linux.x86_64 /usr/local/bin/godot
      - name: Import
        run: godot --headless --import
      - name: Asset checks
        run: godot --headless --script res://tools/check_assets.gd
      - name: Tests (unit, vectors, scenes)
        run: godot --headless -s addons/gut/gut_cmdln.gd -gdir=res://tests -ginclude_subdirs -gexit
```

- `--headless` uses the dummy renderer: logic, scenes and UI layout run, nothing is drawn. Good for every test except screenshots.
- `tools/check_assets.gd` rebuilds SpriteFrames into a temp folder and fails if they differ from the committed ones, checks piece baselines, and runs the contrast audit.
- GDScript warnings as errors: set `debug/gdscript/warnings/treat_warnings_as_errors` for `core/` at least. Untyped code in `core/` is a review comment.
- A lint step with `gdtoolkit` (`gdformat --check`, `gdlint`) keeps style even.

`.github/workflows/export.yml` on main and tags: install export templates for the pinned version, then `godot --headless --export-release "Linux" build/linux/pigeon-chess.x86_64`, the same for Windows and Web, and upload artifacts. macOS and phone signing come later and need the owner's certificates as repo secrets.

**Server integration job:** check out PG2 too, start `apps/server` with in-memory storage (no `DATA_DIR`, no `DB_PATH`), then run `tests/integration/` in Godot against `http://localhost:3001` (the server's default `PORT` outside Fly): sign up, sign in, create a room, join from a second client, play a few moves, check redaction, chat, resign. This proves the Socket.IO client without touching Fly.

**Screenshots at phone and desktop sizes:** headless cannot draw. Use a virtual display: `xvfb-run godot --rendering-driver opengl3 --resolution 392x800 res://tools/screenshot_tour.tscn`, which opens each screen and saves PNGs. Use 392 by 800 (phone) and 1300 by 850 (desktop), the same sizes as the web contrast audit. Upload the PNGs as an artifact for the reviewer and the graphic artist.

**Contrast audit in Godot** (`tools/contrast_audit.gd`): the web script (`game/scripts/contrast-audit.cjs`) walks DOM text. In Godot, walk every `Control` with text in each screen, read its font colour and the colour of the `StyleBox` behind it from the Theme, and compute the WCAG ratio (4.5:1, or 3:1 for large text). For pieces, sample the outline and fill against each board square colour (3:1). Text over images is checked by eye in the screenshots, as on the web.

**Cloud team workflow:** the team agents in `.claude/agents/` carry over. The builder ports cards against vectors; the reviewer runs CI and reads screenshots; the playtester plays exported web builds in a browser at phone and desktop sizes; the animator checks Reduce Motion with the screenshot tour. A Godot MCP on the owner's computer is optional, once Remote Control works.

## 6.5 Migrating accounts and saves

### What already lives on the server

Signed-in players lose nothing. The Godot client signs in to the same server with the same username and password, and these come back from the server:

| Data | Route |
|---|---|
| Account, password, recovery code | Better Auth |
| Profile (name, motto, avatar, stats, match history) | `GET /api/profile` |
| ELO and rating history | Server only |
| Collection, Mastery, Trinkets, sockets, avatar parts | `GET /api/progression` |
| Achievements and unlocks | `GET /api/achievements` |
| Favourite cards | `GET /api/favorites` |
| Skin choice | `GET /api/skins` |
| Story progress (towers cleared, Prestige) | `GET /api/story/progress` |
| Open Story runs | `POST /api/story/runs/:id/sync` resumes them, if the GDScript rules replay them exactly |
| Friends and DMs | `/social` |
| Online games in progress | `room:join` with the saved seat tokens, or by account |
| Shared replays | `replay:get` by id |

### What lives only in the browser

Guests, and some local-only data for everyone: settings, saved bot games, local replays, puzzles, the tutorial flag, and a guest's whole profile, progression and achievements. A native Godot app cannot read a browser's localStorage.

The plan:

1. **Before the switch (December, web game):**
   - Show a notice in the web game: "Pigeon Chess is moving. Create a free account to keep your progress." Guests who make an account are merged up as today.
   - Add **Export save** in Settings > Account: it downloads `pigeon-chess-save.json` holding every `pg2-*` and `pigeon-chess-*` key listed in [01-architecture.md 1.7](01-architecture.md#17-save-data), plus a format version.
   - Built (task P3). The notice is off until the owner sets `MOVING_NOTICE_ON` to `true` in `game/src/movingNotice.ts` (dev builds preview it with `?moving`). Once closed, it stays closed on that device. **Export save** (`game/src/saveExport.ts`) writes `{format: "pigeon-chess-save", v: 1, exportedAt, keys}`, where `keys` maps every localStorage key starting with `pg2-` or `pigeon-chess` to its raw string. New stores, such as the mid-match Story save, are picked up by the prefix. Secrets are left out, since a save file may be shared: the sign-in token (`pigeon-chess-session`) and the online seat tokens (`pigeon-chess-online-games`). Signed-in players sign in again and find their online games by account. sessionStorage seats are not in it either.
2. **In Godot:**
   - First run asks: "Played Pigeon Chess on the web? Sign in, or import a save file."
   - **Import save** reads the JSON and writes each key to its `user://` file (one file per key, as in 1.7). Stores with an `owner` keep it, so the normal sign-in merge applies.
   - **The web export can import by itself.** If the Godot web build is served from the same origin as the web game (`pigeonchess.app`), it can read the old localStorage keys on first run through `JavaScriptBridge.eval("localStorage.getItem(...)")` and import them with no file. Do this, and keep the old keys untouched until the import succeeds.
3. **Validate on import.** Saved bot games and replays are seed plus actions. Replay each one with the GDScript rules. If one fails, keep it in a "could not load" list instead of deleting it, and report it with `POST /api/errors` (kind `worker`, screen `import`), so the team can fix the rules.
4. **Story runs in progress.** Server-tracked runs continue if replays agree (the vectors make sure of that). Guest runs import from `story.json` and replay locally. If a run cannot be replayed, offer to abandon it and pay Prestige for floors cleared, as the web does.
5. **After the switch:** the web game at `pigeonchess.app` shows a page that points to the Godot builds and serves the Godot web export. Keep the Export save button reachable for a few months on a plain page.

### Server changes for the switch

All backward compatible, so the web game keeps working until it is retired:

- `GET /api/version` with `{server, protocol, minClient}` (1.8).
- Add the Godot web export's origin to `CORS_ORIGIN` if it differs.
- Tag errors and usage with `client: "godot"` or `"web"` (new optional field) so the admin page can tell them apart.
- No change to auth, rooms, story sync or merges.

### Rollback

If the Godot client has a bad bug at launch, the web game is still there: same server, same accounts. Keep the web build deployable from PG2 until the Godot build has been live for a month.
