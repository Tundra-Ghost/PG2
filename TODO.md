# TODO

This backlog is ordered against the current repo state and the intended GDD/TDD direction.

## Current State

- Phase 0 prototype is playable locally in `game/`
- Architecture is client-side today
- TDD target architecture is server-authoritative shared game-core
- All 40 modifier definitions in the modifier bible are registered
- Vitest is now installed in `game/` and baseline engine tests are passing
- Engine tests now cover opening movement, wrong-turn rejection, self-check rejection, castling safety/rights, en passant, promotion, checkmate, stalemate, threefold repetition, 50-move rule, and insufficient material
- Engine rule-regression coverage now also includes rook-capture castling-rights loss, en-passant expiry, pinned-piece legal movement along the pin line, and SAN disambiguation/capture notation
- Legality coverage now also includes queenside castling safety, double-check king-only responses, rank/file SAN disambiguation, and modifier edge safety for pacifist en passant, Gerald non-king targeting, and lava empty-tile placement
- Modifier presentation now classifies shared-vs-owned effects using modifier scope instead of raw draft source, so shared environmental cards like Floor Is Lava appear under Shared Effects in-match
- Gerald clear-and-forfeit interaction is now isolated in board interaction logic and covered by tests
- Winter now uses true frozen rows for prototype rules, freezes pieces on zone entry from outside, and blocks castling through frozen path tiles
- Berserker now reassigns its title to a surviving allied piece when the current berserker is captured
- Modifier audit is in progress to make currently shipped cards visible and testable in play
- Shipped modifier tests now cover lava safety, Gerald distraction timing, Winter freeze timing, Conscientious Objector capture refusal, and Berserker self-check-safe chaining
- `gameLoop` now executes `onPreMoveApply` and `onMatchEnd`, and validation now checks legality against the effective post-hook move
- In-game history now supports modifier event messages in addition to SAN move notation
- In-game history now supports modifier events, local match chat, and simple bot reaction lines in one merged feed
- Bot reaction dialogue is now split into a code-level module so Chick can expand without bloating the app shell
- Opponent speaker metadata and reaction personas are now separated from UI components, which keeps future bots and NPCs viable
- Prototype app and landing page now have an explicit mobile-responsive baseline
- In-match mobile layout now favors readable full-width sections over compressed desktop mimicry while preserving the GDD HUD hierarchy: player banners, board focus, support panels, then status/dialogue
- In-match UI now separates the primary play surface from the modifier rail and supports collapsible modifier browsing
- Main menu now presents a stacked card poster layout with future image slots instead of visible placeholder art labels
- Collection now opens a read-only Modifier Vault sourced from the 40-card modifier bible, with playable/design status filters
- Modifier events now surface as short in-match status banners in addition to the chat/move feed
- App-level match feed and bot dossier helpers are split out of the main React shell for easier future polish work
- New Run now follows bot select -> alternating draft -> match start, with owned vs shared modifier rules enforced during draft
- Curse modifiers now respect draft ownership instead of always behaving as shared effects
- Local player profile state and basic progression stats are now stored client-side for the serverless prototype
- Local profiles now track titles, achievements, match history, mode stats, region, and placeholder ELO entirely on-device
- The Roost can now serve as a real local records destination instead of a menu placeholder
- Turn resolution is now modifier-aware: if modifiers block every move, the side in check is checkmated, otherwise the turn is skipped (both sides stuck back to back is a stalemate draw)
- Shooing Gerald now actually clears him, spends the turn, and is refused while in check
- The start position now counts toward threefold repetition

## Priority 1: Stabilize The Prototype Core

- [x] Add a test runner for `game/` and create the first engine test suite
- [x] Cover remaining TDD-critical chess rule edges with tests: broader move legality matrix, check-state handling, and rule-regression cases
  - [x] Perft test (`engine/perft.test.ts`): 5 standard positions to depth 3 or 4, checks castling, en passant, promotion, pins and check
  - [x] Draw rules (`engine/drawRules.test.ts`): insufficient material cases, 50-move resets and mate on the 100th half-move, threefold with castling rights
- [x] Add deterministic tests for draw logic: threefold repetition, 50-move rule, insufficient material
- [x] Audit engine state transitions in `packages/game-core/src/engine/gameLoop.ts` against the TDD move-validation pipeline
- [x] Confirm current modifier hooks do not break core chess legality

## Priority 2: Formalize Modifier Architecture

- [x] Document the implemented hook model in code-facing terms
- [x] Add tests for the 5 currently registered modifiers
- [x] Verify the existing 5 modifiers match their modifier-bible intent
- [x] Separate shipped modifiers from design-only modifiers in the UI/data layer (Vault Playable/Design filter; draft hides unbuilt cards)
- [x] Add a draft filter to hide unavailable modifiers during modifier testing
- [ ] Track implementation status per shipped modifier: engine logic, board visuals, interaction feedback, tests
- [ ] Build an implementation checklist for the remaining modifiers by category
- [x] MOD-A005 The Storm Closes In (corners first, 6×6 after turn 32; kings spared until they step off)
- [x] MOD-A007 Gravitational Anomaly (sideways only, east then west every 12 turns; pawns keep their direction)
- [x] Storm: pawns promote on the last open rank once the square ahead is storm (Tanner confirmed 2026-10-30)
- [x] Fog of war layer: `getVisibleSquares` combines fog cards; the board draws hidden squares dark and hides enemy pieces there; the log hides enemy moves into the dark
- [x] MOD-D001 It's Dark And I'm Scared (2-square vision around own pieces; pigeons always visible)
- [x] MOD-D004 Known Unknowns (2×2 Blind Spot per side in ranks 3-6, dashed outline, shifts every 15 rounds)
- [x] MOD-D008 Big Beak Is Watching (golden eye in the middle 4×4; pieces moving next to it are shown through fog for 3 rounds)
- [x] MOD-D003 What's In The Cloud, Bro (2×2 smoke on captures and every 10 rounds for 3 rounds; the maker sees through it)
- [x] MOD-D006 Cat Mode (owner sees 3 squares in It's Dark And I'm Scared)
- [x] MOD-D005 Sus (one piece shows a fake type to the opponent, also in the move log)
- [x] MOD-D002 I'm Literally Right Here (2 Ghost decoys that never capture or give check)
- [x] MOD-C002 Forgive Me, For I Have Moved (bishop Confession: the target declares its move a turn early)
- [x] MOD-B003 No, I Don't Think I Will (first 5 moves: clicks flipped across the board centre)
- [x] MOD-A008 Bandersnatch Protocol (mirror twin copies each move across the d/e line)
- [x] Event banners name the players instead of white and black
- [x] Fog: bots plan on their own fogged view (they still know where the enemy King is)
- [x] Fog: Grasshopper and Cannon hops need their whole path in view (#157)
- [ ] Fog: online play shows fog from the player's side only once draft works online
- [x] MOD-E001 Hatoful Gambit (owner's knights become Pigeons; every 5 rounds they announce a square and hop there one move later)
- [x] MOD-D007 Recalculating… (1-2 fake dots per selection; picking one flashes RECALCULATING… and you pick again)
- [x] UX: info messages ("That piece is frozen", ability errors) show in the footer, below the fold on a 1366×768 screen. Show them near the board. Done: they show over the top of the board.
- [x] MOD-B004 Heavy Is The Crown (King moves take an order turn first; free in check; abilities now count as moves for skip-turn checks)
- [x] MOD-E008 Moneyball (captures earn tokens, King's Buy back drops a lost piece; no check, no back-rank pawns)
- [x] MOD-A001 The Cordyceptic Spread (new Infected tile every 5 rounds, 25% spread per round, sliders lose reach, pawns lose double step, bishop/queen clears)
- [x] Slow down Gerald and lava cadence to improve readability in the shipped prototype

## Priority 3: Close TDD/GDD Gaps

- [x] Decide whether the next milestone remains a local prototype or begins migration to server-authoritative play (decided 2026-10-15: migrate)
- [x] If migrating, extract pure game logic into a shared package boundary (`packages/game-core`)
- [x] Define the smallest viable multiplayer slice: room code, two seats, standard rules, server-validated moves (`apps/server`)
- [x] Online: resign and draw offer (TDD §05 game:resign, game:draw_offer)
- [x] Online: phones show draw offers in a banner above the board
- [x] Online: save games to a Fly volume after every action; resume from a Your games list (games last for days, expire after 14 idle days)
- [ ] Online: live mode with the 30s reconnect / forfeit rule from TDD §05 (saved games never forfeit for being away)
- [x] Online: modifier draft over sockets (TDD P1-03)
  - [x] Draft rules and a two-player draft turn model live in game-core (server can enforce them)
  - [x] Server draft phase and socket events (room:create {draft}, draft:pick, draft:finish)
  - [x] Online draft screen (Modifier draft or Standard chess when creating a room)
- [x] Server hosting restored on paid Fly.io (2026-11); site lives at pigeonchess.app with the game at /play
- [x] Site: publish to GitHub Pages from Actions on every merge (`.github/workflows/pages.yml`)
- [x] Site: stop committing `game/dist` (Pages builds it fresh; 30+ green deploys confirmed it)
- [x] Online: host the server so the Pages build can reach it (Fly.io: pigeon-chess-server.fly.dev, region sjc)
- [x] Accounts for playtesting: username + password (Better Auth, SQLite on the Fly volume); profiles sync to the account (Settings > Account). Replaces Clerk (P0-06) for now; no custom domain needed
- [x] Accounts: password reset with a one-time recovery code (no email)
- [x] Online: seats belong to the signed-in account, so Your games follows the player across devices; opponents show by username
- [x] Feedback: in-game form (Settings > Feedback); read it with `pnpm --filter @pigeon-chess/server feedback`
- [x] Online: match chat, saved with the game and placed between moves in the log
- [x] Friends: requests by username, live status (online / in a game), direct messages, challenge a friend into a room
- [ ] Friends: block/report, and push notifications for invites when the app is closed
- [x] Feedback: optional post-game survey (fun, bot difficulty or connection, modifiers, play again, free text); summary with `pnpm --filter @pigeon-chess/server feedback surveys`
- [x] Characters: pixel art sprites for Gerald, Chick, Pigeon, Magnus Jr. in play; Margaret and Reginald ready in `game/src/assets/characters` for the Prodigy boss and review panel
- [ ] Characters: confirm PixelLab license terms before a commercial release; idle and landing animations
- [ ] Avatars: customizable pigeon avatars with swag (plan: `docs/pigeon-avatars-plan.md`); Phase 0 prototype with placeholder art next
- [ ] Accounts: record online results (win/loss, ELO) on the server instead of trusting the client profile
- [ ] Persist rooms in Redis and results in Postgres (TDD P0-05)
- [ ] Reconcile current menu promises with actual scope so the prototype does not over-claim

## Priority 4: Expand Playable Surface Area

- [x] Add more bot tiers beyond `Chick` (Egg, Chick, Pigeon, Magnus)
  - [x] Pigeon (medium): 3-ply alpha-beta through the full rules, so it sees lava and abilities; 900ms time budget
  - [x] Bots think in a Web Worker (board never freezes) and the banner shows "Thinking…"
  - [x] Magnus (hard): Magnus Carl-seed in the opponent list and in Story
- [x] Route New Run through bot select before draft and show bot-owned draft picks
- [x] Scope drafted curses to the side that selected them while preserving true shared modifiers
- [x] Add a local-only player profile flow for the current serverless prototype
- [x] Track local-only progression basics: runs played, wins, favorite drafted modifier
- [x] Expand local profiles with titles, achievements, mode stats, match history, and placeholder online sections
- [x] Turn The Roost into a real local records/profile destination
- [x] Rework Story draft into alternating player-first picks with early finish support
- [x] Classify prototype modifiers by draft scope so owned effects can be drafted by both sides
- [x] Build `VS Bots` as a complete menu-to-match flow
  - [x] Play > Choose Opponent offers Modifier draft or Standard chess (standard was unreachable from the menu)
  - [x] Practice mode (GDD sandbox): no draft limits, you pick for both sides, picks can be removed
- [x] Expose a read-only Modifier Vault sourced from the modifier bible/data set
- [x] Track run state if Story Mode is meant to be more than a one-match draft (Story towers, saved runs)

## Priority 4A: UI, VFX, And SFX Readability

- [x] Phaser board (art direction: Phaser 3 board + React UI; Tanner approved 2026-10-31). The only board renderer since step 4.
  - [x] Step 1: board, highlights, legal dots, pieces and clicks in a Phaser scene (lazy-loaded chunk)
  - [x] Step 2: tile effects, piece markers, Gerald; clicks, tooltips and labels come from transparent DOM squares over the canvas
  - [x] Step 3: event flashes play in Phaser; pieces glide between squares; "A PIECE MOVED" stays a DOM overlay
  - [x] Step 4: phone check passed at 390px; Phaser is the only board; DOM squares only take clicks and tooltips; old DOM piece and tile drawing removed

- [x] UX: board legend explains the marker badges of active modifiers; Winter zone is a light tint, frozen pieces show ❄
- [ ] GDD UI: replace temporary letter badges with authored icon badges for Gerald, lava, freeze, pacifist, and berserker states
- [ ] GDD UI: animate modifier triggers on board and pieces: lava burn, Gerald fly-off, freeze thaw, berserker chain, pacifist refusal
  - [x] Lava burn: events carry `squares`, the board flashes them (other modifiers can add squares to get a gold flash)
  - [x] Storm waves flash pale blue; next wave's squares are striped one wave ahead
  - [x] Berserker chain: both squares flash red; the square that inherits the title flashes too
- [x] GDD UI: add short event banners for autonomous or curse-driven actions so modifier outcomes never feel silent
- [x] GDD UI: route modifier-trigger messages into the in-game history feed
- [x] GDD UI: separate match log from modifier browsing so the board surface reads more clearly
- [x] GDD UI: merge local chat and move history into one in-match feed with typewriter-style bot/player delivery
- [x] GDD UI: restore explicit bot icon presence in the match HUD/feed so dialogue reads as authored speaker output
- [x] GDD UI: move opponent identity and reaction metadata into shared data modules instead of component-local constants
- [x] GDD UI: add per-speaker dialogue frame themes so player, Chick, and future speakers can read as distinct voices
- [x] GDD UI: carry basic dialogue expression state through the speaker/feed system so future portrait variants have a clean hook
- [x] GDD UI: show modifier hover and long-press tooltips for affected pieces and tiles
- [x] GDD UI: restructure the in-match HUD into top banners, a framed board stage, and bottom dock panels
- [x] GDD UI: restructure the main menu into a hub layout that scales consistently across desktop resolutions
- [x] GDD UI: establish named art-slot regions in the main menu for future illustration drops
- [ ] GDD UI: add a shared icon set for modifier categories, settings controls, and board hazards
- [x] GDD SFX: add distinct one-shot sounds for lava death, Gerald interference, freeze block, pacifist refusal, and berserker chain (game/src/sfx.ts, every card has an entry)
- [ ] GDD SFX: add subtle UI sounds for draft select/deselect, disabled-card hover, modal open/close, and settings toggles
- [ ] GDD polish: review current emoji and placeholder symbols in the app shell against the art-direction doc and replace where needed
- [x] GDD UI: establish a mobile-responsive baseline for the landing page and playable prototype
- [x] Mobile: board fills the phone width (341px on a 390px screen) and fits landscape screens
- [x] Modifier names in the match match the draft cards (test enforced)
- [x] Main menu cards no longer overlap on desktop
- [x] Draft detail explains tier (S match-changing, A strong, B light) and curse level in words

## Doc Follow-ups (from the 2026-10-30 doc review)

- [ ] Art guide 2.4: storm in slate, Tier C badge in grey, cost shown with +/- icon instead of gold/green
- [ ] Art guide 7.3: authored icons for piece status badges (replace G, O, B, ! letters)
- [x] Art guide 14: wire the made modifier sounds (lava, Gerald, freeze, cannon, storm, vent, traitor, gong)
- [x] Art guide 9/13: Reduce Motion setting (Settings > Accessibility, also follows the device setting); event banners and notices already use role="status"
- [x] Bible D006: only offer Cat Mode once It's Dark And I'm Scared is drafted
- [x] TDD 4: move bot tie-breaks and runRandomDraft to the seeded PRNG
- [x] Bible balance test plan: bot-vs-bot win-rate harness per modifier (`pnpm --filter @pigeon-chess/game-core balance`)
- [x] Lava: amber preview of the next spots (Bible A002)

## Priority 5: Product Hygiene

- [ ] Keep `README.md` aligned with the actual repo state
- [ ] Keep this backlog updated after every substantial change
- [ ] Mark tasks with explicit TDD or GDD linkage during implementation

## Recommended Next Slice

TDD-first smallest useful slice:

1. Add a test runner
2. Lock down chess-engine behavior with core rule tests
3. Add tests for the 5 implemented modifiers
4. Then expand features
