# 1. Overview and architecture

## 1.1 What we are building

Pigeon Chess in Godot 4: the same game as the web build, with a 3D board you can rotate, tilt and zoom, pixel pigeon pieces as 8-direction billboards, and the Park diorama as the menu. The online server (`apps/server`, Fly.io) stays as it is, and the Godot client talks to it like the web client does.

| Owner decision | What it means here |
|---|---|
| Switch after the new year; the web game stays live until then | The server must serve web and Godot clients at the same time. No breaking protocol changes. |
| New GitHub repo for the Godot project | Suggested name `pigeon-chess-godot`. This repo (PG2) keeps the server, game-core and these docs. |
| The team edits text files (`.gd`, `.tscn`, `.tres`) | No binary scenes. No C#. Scenes stay small, and logic lives in `.gd` files. |
| The owner focuses on sprites and animation | Art drops into `art/` folders and an import script builds `SpriteFrames` ([05-assets.md](05-assets.md)). |
| 3D board, Sprite3D billboard pieces | [03-board-and-pieces.md](03-board-and-pieces.md) |
| Park diorama menus | [04-screens.md](04-screens.md) |
| PixelLab for sprites, 8 directions, idle, hop, capture, check | [05-assets.md](05-assets.md) |
| Headless Godot for tests and builds | [06-testing-ci-and-migration.md](06-testing-ci-and-migration.md) |

Platforms, in order: desktop (Windows, macOS, Linux), then web export (to replace the web game at `pigeonchess.app`), then Android and iOS.

Engine version: the latest Godot 4.x stable when the repo starts. Pin the exact version in `project.godot` notes, CI and the README, and upgrade on purpose only.

## 1.2 The big decision: where the rules live

`packages/game-core` is about 31,000 lines of TypeScript (rules, 100 modifiers, story, bots, draft, achievements, progression). The Godot client needs those rules. There are four options.

| Option | How | Good | Bad |
|---|---|---|---|
| **A. Port to GDScript** | Rewrite game-core in GDScript. The server keeps the TS version. Both pass the same conformance vectors. | Offline play, bots and Story work with no network. Instant legal-move dots. One language in the Godot repo. Works on every export target. The team already edits `.gd`. | Two copies of the rules. Every rules change lands twice, checked by vectors. A big port (the biggest milestone). |
| B. Rules only on the server | The client sends input and draws what the server sends. | One copy of the rules. | No offline play. Every bot game and Story run needs the server. Latency on every tap. Server cost grows with bot search. Story would need a full server rewrite. |
| C. Embed a JS runtime | Run the game-core bundle inside Godot through a GDExtension (QuickJS or V8). | One copy of the rules. | Native builds per platform, poor web export support, weak debugging across two languages, and the extension can fall behind Godot releases. Breaks "the team edits text files". |
| D. Port to C# | Rewrite in C#. | Typed, fast. | Godot 4 C# cannot export to the web. Breaks the text-file workflow less, but adds .NET to CI. |

**Decision: Option A, port to GDScript, keep the TS server authoritative, and tie the two together with conformance vectors.**

Why:

1. **The game is mostly offline.** Bot games, practice, puzzles and all five Story towers run on the client today. Option B would make all of them depend on the network.
2. **Story already depends on exact replay.** The server re-runs a Story run with `verifyStoryRun` (`story/verify.ts`) before paying rewards. That only works if the client's rules and the server's rules agree move for move. Vectors make that a test, not a hope.
3. **Seeded randomness makes parity testable.** All randomness goes through Mulberry32 (`engine/prng.ts`), and replays store only seed and actions. Same seed and same actions must give the same states. That is easy to check in CI.
4. **The web export matters.** Options C and D both struggle on the web.
5. **It fits the team.** The cloud team edits `.gd` files and runs headless Godot. No native toolchain is needed.

**The cost is real, so we contain it:**

- **The vectors are the contract.** A script in PG2 (`packages/game-core/scripts/export-vectors.ts`, milestone M1) plays seeded games with every card and dumps JSON: start setup, actions, and the expected result after each ply. The Godot test runner replays them. See [06-testing-ci-and-migration.md](06-testing-ci-and-migration.md).
- **Rules freeze in the web game during the port.** After the switch date, new cards and rule changes land in GDScript first, then in the server's TS, in the same week, with new vectors.
- **Later option: one rules copy on the server too.** Once the GDScript rules pass every vector, the server could validate moves by running headless Godot as a worker (like `botWorker.ts` today), and drop game-core. Decide after launch. It is not needed to ship.

What stays only on the server: accounts, ELO, matchmaking, friends, chat, moderation, replay storage, Story reward checks, achievement checks for online games, error reports. The client never decides these.

## 1.3 Repo layout (Godot)

```
pigeon-chess-godot/
├── project.godot
├── addons/                      gut (tests), nothing else at first
├── autoload/                    singletons (1.5)
├── core/                        the rules port: pure GDScript, no nodes
│   ├── engine/                  types, board, move_generator, move_validator, game_loop, prng,
│   │                            abilities, visibility, seats, team, result, bot, magnus ...
│   ├── modifiers/               registry.gd, owner.gd, move_rules.gd, army.gd, ...
│   │   └── definitions/         one .gd per card, same file names as the TS (floor_is_lava.gd)
│   ├── draft/                   rules.gd, online.gd, two_vs_one.gd
│   ├── story/                   run, map, session, events, roost, relics, pools, boss/ ...
│   ├── collection/              catalog, mastery, trinkets, drops, save, avatar
│   ├── achievements/            data, facts, rules, progress
│   ├── replay/                  record, replay
│   ├── puzzle/                  puzzle
│   └── net/                     wire (to and from server JSON), redact
├── data/                        JSON copied from PG2: collection.json, upgrades.json, cards.json,
│                                achievements.json, story data, dialogue
├── scenes/
│   ├── app/                     main.tscn (root), screen_router, transitions
│   ├── park/                    the Park menu diorama
│   ├── board/                   board_3d, camera_rig, piece_sprite, effects
│   ├── match/                   match screen, panels, ability bar, result card
│   ├── draft/  story/  online/  friends/  scrapbook/  achievements/  replays/
│   ├── puzzles/  settings/  profile/  admin/  ui/ (shared widgets: plank, sign, card, sheet)
├── art/                         source PNG sheets and JSON from PixelLab (05-assets.md)
├── assets/                      imported .tres: SpriteFrames, themes, fonts, materials
├── audio/                       music/ and sfx/ (.ogg)
├── tools/                       import_pixellab.gd, build_spriteframes.gd, contrast_audit.gd
├── tests/                       unit/, vectors/ (generated JSON), scenes/
└── .github/workflows/           ci.yml, export.yml
```

`core/` never touches nodes, scenes or autoloads. It takes plain data and returns plain data, like game-core. This keeps it testable headless and portable.

## 1.4 Data model in GDScript

- **State as typed classes.** `GameState`, `Piece`, `TileState`, `Move`, `GameEvent` as `RefCounted` classes with typed fields and `to_dict()` and `from_dict()`. Use the TS field names in snake_case. `from_dict` reads both the wire JSON and the vectors.
- **Maps.** `pieces` and `tiles` are `Dictionary` keyed by square string (`"e4"`). On the wire they are `[square, value]` arrays (`net/wire.ts`), so `wire.gd` converts.
- **Keep the insertion order of `pieces` and `tiles`.** In TS they are `Map`s, which keep insertion order, and many cards build a candidate list in that order and then pick with the PRNG (for example `berserker.ts` and `gerald.ts`). GDScript `Dictionary` also keeps insertion order, so copy the TS pattern exactly: a removed piece leaves the order, a piece set on a new square goes to the end, and `from_dict` and `wire.gd` keep array order. A wrong order shows up plies later as a different random pick, so the vectors check piece order too (6.2).
- **Immutability.** Rules functions take a state and return a new one (`clone()`). Never mutate an input. Write a debug assert in tests that hashes the input before and after.
- **Card data.** Static card info (name, text, cost, category, tier, curse) goes in `data/cards.json`, generated from `modifiers/data.ts` by the export script. Behaviour lives in `core/modifiers/definitions/*.gd`.
- **`modifierState` stays JSON.** Each card keeps its private state as plain JSON in `modifier_state[id]`, as in TS, so vectors and the wire match.

## 1.5 Autoloads

| Autoload | Job | Web equivalent |
|---|---|---|
| `Settings` | Loads and saves settings, Reduce Motion, volumes, display options. Emits `changed`. | `game/src/settings.ts` (`pg2-settings`) |
| `SaveStore` | Reads and writes JSON files under `user://` with atomic writes (write temp, then rename) | localStorage |
| `Profile` | Local profile, name, motto, stats, match history | `profile.ts` (`pg2-profile`) |
| `Account` | Sign in, sign up, sign out, recovery codes, bearer token, guest-to-account merge | `online/account.ts`, `useAccount.ts` |
| `Api` | HTTP client for `/api/*` with the bearer token, retries and JSON errors | `fetch` calls |
| `Net` | Socket.IO client for the default and `/social` namespaces (1.8) | `socket.io-client` |
| `Progression` | Collection, Mastery, Trinkets, sockets, avatar, sync | `useProgression.ts`, `progression.ts` |
| `Achievements` | Progress, unlocks, pins, toasts, sync | `useAchievements.ts`, `achievements.ts` |
| `Skins` | Chosen piece sets, board, move effect, Gerald companion | `skins/` (`pg2-skins`) |
| `Favorites` | Favourite cards | `favorites.ts` |
| `Music` | Music manager: tracks, crossfades, stingers, ducking | `music.ts` |
| `Sfx` | Sound effects with pitch variation | `sound.ts` |
| `Router` | Screen stack, transitions, deep links (`?replay=`, `?team=`) | `routes.ts`, `App.tsx` |
| `ErrorReport` | Sends crashes and script errors to `POST /api/errors` | `errorReport.ts` |
| `Usage` | Visit and bot game counts (`POST /api/usage`) | `usage` calls |

Keep autoloads thin. Rules never call autoloads.

## 1.6 Scenes and flow

```
main.tscn
├── Router (screen host)
│   └── current screen: Park | BotSelect | Draft | Match | Story | Online | ...
├── Overlays (CanvasLayer)  toasts, achievement popups, update notice, conduct notice, dialogs
└── Transition (CanvasLayer) the pigeon flock sweep
```

- One screen at a time, with a back stack. Settings opens as an overlay on top of any screen, as on the web.
- The Match scene holds `Board3D` (a `SubViewportContainer` with the 3D board) and the 2D UI around it.
- Screens load lazily (`ResourceLoader.load_threaded_request`) so start-up stays fast.

Every screen is listed in [04-screens.md](04-screens.md).

## 1.7 Save data

All local saves are JSON under `user://`. File names follow the web keys, so migration is a copy ([06-testing-ci-and-migration.md](06-testing-ci-and-migration.md#65-migrating-accounts-and-saves)).

| File | Web key | Holds |
|---|---|---|
| `settings.json` | `pg2-settings` | Settings |
| `profile.json` | `pg2-profile` | Local profile |
| `session.json` | `pigeon-chess-session` | Bearer token. On desktop, consider the OS keychain later. |
| `progression.json` | `pg2-progression` | `{owner, save: ProgressionSave}` |
| `achievements.json` | `pg2-achievements` | `{owner, progress}` |
| `achievement_pins.json` | `pg2-achievement-pins` | Up to 3 pinned ids |
| `favorites.json` | `pg2-favorite-modifiers` | `{owner, ids, unsent}` |
| `skins.json` | `pg2-skins` | `{owner, choice, unsent}` |
| `replays.json` | `pigeon-chess-replays` | Up to 40 `MatchRecord` |
| `bot_games.json` | `pigeon-chess-bot-games` | Up to 20 saved bot games |
| `story.json` | `pigeon-chess:story:v1` | `StorySave` with the run record |
| `online_games.json` | `pigeon-chess-online-games` | Up to 20 `{roomId, token}` seats |
| `online_seat.json` | `pigeon-chess-online-seat` (sessionStorage) | The 1v1 seat of the current tab |
| `team_seat.json` | `pigeon-chess-team-seat` (sessionStorage and localStorage) | The 2v1 seat. The tab's own copy wins; a new tab takes back the localStorage copy unless it opened a 2v1 room link. Never exported |
| `puzzles.json` | `pigeon-chess-puzzles` | Up to 100 puzzle codes |
| `tutorial.json` | `pg2-tutorial` | `done` or `skipped` |

Rules for saves:

- **Same JSON shapes as the web.** The server merges them (`/api/progression/merge`, `/api/achievements/merge`, `/api/favorites/merge`), so the shapes must not change.
- **Every synced store has an `owner`** (null for a guest, else the username). On sign-in, a guest copy merges up into the account. Another account's copy is replaced by the server's. Sign-out starts a fresh guest copy. This is how the web does it; keep it.
- **Saved games store seed and actions, not positions.** A bot game, a Story match and a replay rebuild by replaying actions. This keeps saves tiny and makes old saves work after a rules fix.
- **Version every file** (`"v": 1`) and migrate on load.

## 1.8 Online protocol

The server is Fastify plus Socket.IO, with Better Auth for accounts. It is described in full by the code (`apps/server/src/server.ts`, `packages/game-core/src/net/protocol.ts`, `net/social.ts`, `net/wire.ts`, `net/redact.ts`). This section is the client's view.

### Hosts and auth

| Thing | Value |
|---|---|
| Server | `https://pigeon-chess-server.fly.dev` (Fly app `pigeon-chess-server`, region sjc, one always-on machine, volume at `/data`) |
| Health | `GET /health` gives `{ok: true}` |
| Auth | Better Auth with the `username` and `bearer` plugins. No cookies. Send `Authorization: Bearer <token>`. Sessions last 30 days. |
| Sign up | `POST /api/auth/sign-up/email` with `{email, password, name, username}`. The email is a placeholder: `<name lowercase>@players.pigeon-chess.invalid`. |
| Sign in | `POST /api/auth/sign-in/username` with `{username, password}`. The token is in the JSON body. A refreshed token can arrive in the `set-auth-token` header. |
| Session | `GET /api/auth/get-session`. Sign out: `POST /api/auth/sign-out`. |
| Usernames | `^[a-zA-Z0-9_.]{3,30}$`, stored lowercase |
| Password reset | Recovery code, not email. `POST /api/account/recovery-code` (signed in) makes one. `POST /api/account/reset-password` with `{username, recoveryCode, password}`. 5 failed tries per 15 minutes. |
| CORS | Only matters for the web export. Add the Godot web origin to `CORS_ORIGIN` in `fly.toml`. Native builds are not affected. |

### HTTP routes the client uses

| Route | Use |
|---|---|
| `GET/PUT /api/profile` | Profile JSON (1 MB max). The server owns `elo`. |
| `GET /api/achievements`, `POST /api/achievements/merge`, `POST /api/achievements/game` | Achievement sync. Only bot and local games are reported by the client. |
| `GET/PUT /api/favorites`, `POST /api/favorites/merge` | Favourite cards |
| `GET/PUT /api/skins` | Skin choice, filtered to owned items |
| `GET /api/progression`, `POST /api/progression/merge`, `GET /api/collection/held` | Collection, Mastery, Trinkets; "held by X%" |
| `GET /api/story/progress`, `POST /api/story/runs`, `POST /api/story/runs/:id/sync` | Story runs (1.9) |
| `GET/POST /api/account/reset` | Reset progress (confirm word `RESET`, once per 30 days) |
| `POST /api/feedback`, `POST /api/survey`, `POST /api/usage`, `POST /api/errors` | Feedback, post-game survey, usage counts, crash reports |
| `POST /api/conduct/report`, `GET /api/conduct/status`, `POST /api/conduct/notices/:id/seen` | Reports and moderation notices |
| `GET /api/admin/check`, `/api/admin/*`, `/api/mod/*` | Admin and moderator screens |

Errors are always `{error: string}` with a 4xx code.

### Socket.IO in Godot

Godot has no Socket.IO client, but it has `WebSocketPeer`. Write `autoload/net.gd` as a small Socket.IO v4 client over WebSocket only (about 300 lines). It must speak Engine.IO v4:

| Frame | Meaning |
|---|---|
| Connect to `wss://<host>/socket.io/?EIO=4&transport=websocket` | |
| `0{...}` from server | Open: `sid`, `pingInterval`, `pingTimeout` |
| `2` from server, reply `3` | Ping and pong. Drop the connection if no ping comes within `pingInterval + pingTimeout`. |
| `40{"token":"..."}` | Connect to the default namespace with auth. A guest sends `40` or `40{}`. |
| `40/social,{"token":"..."}` | Connect to `/social` (signed in only) |
| `42["event",payload]` | Event, no ack |
| `42<id>["event",payload]` | Event that wants an ack |
| `43<id>[response]` | Ack reply |
| `42/social,<id>["event",payload]` | Same, on `/social` |
| `44{...}` | Connect error (for example "Sign in to see friends.") |

Reconnect with backoff (1, 2, 4, 8, max 15 seconds), then rejoin seats with `room:join` and the saved token. Test the client against the real server in CI with a local server (see 06).

An alternative is a plain WebSocket JSON endpoint added to the server. Do not do this first: it changes the server while the web game still uses it.

### Socket events (default namespace)

Most client events take an ack: `{ok: true}` or `{ok: false, reason}`. Room acks add `{roomId, color, token}` (2v1: `{roomId, seat, token}`). Exceptions: `room:skins`, `room:upgraded` and `team:skins` take no ack, `match:cancel`'s ack is optional, and `room:list` acks with `GameSummary[]`.

| Client to server | Payload | Notes |
|---|---|---|
| `room:create` | `{draft?, timeControl?}` | Creator is White |
| `room:join` | `{roomId, token?}` | Reclaim by token, or by account when signed in; else take Black. Codes are 5 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`. |
| `room:list` | `SeatRef[]` (max 50) | Ack is `GameSummary[]` |
| `replay:get` | `replayId` | `{ok, record: MatchRecord}` |
| `game:move` | `{from, to, promotion?, ability?, dropType?, spoiler?}` | The seat sets the colour, never the client |
| `game:shoo_gerald`, `game:touch {square}`, `game:undo`, `game:resign` | | |
| `game:draw_offer` | `{accept?}` | No field offers; `true` accepts; `false` declines |
| `draft:pick {modifierId}`, `draft:finish`, `draft:random` | | Online draft. White picks first, then sides alternate. |
| `match:find {timeControl, draft?}`, `match:cancel` | | Ranked queue, signed in only. Cancel within 10 s of pairing, before any move, ends it unrated. |
| `chat:send {text}` | | 200 characters, 5 per 5 s |
| `room:skins`, `room:upgraded` | `SkinChoice`, `boolean` | No ack |
| `team:create {draft?}`, `team:join {roomId, token?}`, `team:move`, `team:resign`, `team:draft_pick`, `team:draft_finish`, `team:skins` | | 2v1 rooms |

| Server to client | Payload |
|---|---|
| `game:state` | `RoomSnapshot`, redacted for your seat, after every change |
| `team:state` | `TeamRoomSnapshot` |
| `chat:history`, `chat:message` | `ChatMessage {id, color, seat?, author, text, ply, at}` |
| `match:found` | Room ack for a ranked pairing |
| `room:closed` | Reason string. The socket is then disconnected. |

`RoomSnapshot` has `roomId`, `seats` (`empty`, `connected`, `disconnected`), `state` (wire game state), `drawOffer`, `names`, `draft` (`{picks, done, turn, random?}`, not redacted), `kind` (ranked or casual), `ratings`, `ratingChange`, `ratingFailed`, `timeControl`, `clock` (`{control, remaining, running, serverNow}`), `replayId`, `skins`, `mastery`, `avatars`, `upgraded`.

**Clocks.** Bullet 60 s, Blitz 180 s +2 s, Rapid 600 s +5 s. The server starts White's clock when both seats are connected and the draft is done. Disconnecting does not stop it. Draw the clock from `remaining` and `serverNow`, ticking locally between snapshots.

### Social namespace (`/social`)

| Client to server | Payload |
|---|---|
| `friends:list` | gives `{friends[{username, status, unread, challenge?, avatar?}], incoming, outgoing}` |
| `friends:request`, `friends:respond {username, accept}`, `friends:remove` | |
| `friends:challenge {username, timeControl?, draft?}` | Makes a casual room; both then `room:join` it |
| `friends:decline {roomId}` | No ack |
| `dm:history`, `dm:send {username, text}` (500 max), `dm:read` (no ack) | DMs only between friends |

Server to client: `friend:status`, `friends:changed`, `dm:message`.

### Hidden information online

The server sends each seat only what it may know (`net/redact.ts`, `redactForViewer`). The client must not expect more. While a game is active:

- Enemy pieces that are hidden or fogged are left out (a fogged piece giving check is still sent). Enemy ids are stable aliases, not real ids.
- Disguised enemy pieces arrive with the type the viewer sees.
- Enemy moves the viewer cannot see arrive as blank records with `hidden: true`.
- Events on unseen squares arrive as "Something happens out of sight."
- `prngSeed` and `prngState` are 0, `positionHistory` is empty, and unused vents lose their `isVent` mark.
- When anything is secret, flags are faked: `halfMoveClock` is 0, the enemy's castling rights read all true, and the en passant square is cleared after a hidden move. So a client running rules on its view shows a wrong 50-move count and castling; never trust them for decisions.
- A finished game is sent whole, with nothing redacted.

**So the online client never runs rules to decide anything.** It may run the GDScript rules on its own redacted view to show legal-move dots and ability targets, but the server's next `game:state` always wins.

### Versioning

`GET /api/version` returns `{server, protocol, minClient}` (task P2 in [07-milestones.md](07-milestones.md), built):

- `server` is the server's build version, as on the admin page.
- `protocol` is the protocol the server speaks, a whole number (1 today). It goes up only for a change an older client cannot follow.
- `minClient` is the oldest client protocol the server still serves.

The Godot client sends nothing; it reads the route at start and shows "Please update" if its own protocol number is below `minClient`. The web client ignores it. The numbers live in `apps/server/src/version.ts`.

## 1.9 Story runs online

Story runs are client-run and server-checked:

1. `POST /api/story/runs {tower, teachingMap?}` gives a `RunRecord` with an `srv-` id and a seed. The server keeps a secret drop seed for Trinket drops. Starting a new run on a Tower closes the old open one. 40 runs a day, each Tower gated on clearing the one before.
2. The client plays the run with its own rules (`story/session.ts` port): map, events, Roost, matches.
3. After each step, `POST /api/story/runs/:id/sync {actions}`. Matches carry a `StoryMatchProof {cards, trinkets?, actions}`.
4. The server replays the whole run with `verifyStoryRun`. If it agrees, it pays items, duplicate XP and Prestige once. If not, it closes the run with `{ok: false, note}`.

This is why GDScript and TS must agree exactly. A run that diverges is lost for the player. The vectors include full Story runs for each tower.

Guests keep Story runs locally only (`story.json`) and get no server-checked rewards.
