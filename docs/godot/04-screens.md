# 4. Every screen

Each screen below says what it shows, what the player can do, where it leads, and which web files to read. Rebuild the behaviour, not the React code. Web paths are under `game/src/` unless stated.

**Shared rules for every screen:**

- **The park skin.** Every screen outside a match is a parchment panel in a dark wood frame, floating over the dimmed park (art-direction.md 15.7). Build one Godot `Theme` for it (ink `#2e1c0c` on parchment `#f7ecd4`, wood `#6e4220`, cards `#fffaf0`, muted text `#5a4128`) and shared scenes: `ParkScreen`, `ParkPanel`, `ParkSheet`, `Sign`, `Plank` (wooden button, `is_primary` paints it Play blue `#1f5590`), `ParkCard`. Admin stays plain. Matches keep their own clean look.
- **Phones first.** Tap targets at least 44 by 44 px. Body text at least 14 px, labels at least 12 px. Respect safe areas (`DisplayServer.get_display_safe_area()`). Landscape phones (at most 520 px tall) are a real layout, not a stretched portrait.
- **Reduce Motion** turns off every non-essential animation (3.8 and art-direction.md 15.6).
- **Keyboard and controller.** Every screen works with focus navigation. Tab order follows the meaning (Play first), not the art.
- **Screen changes.** Between menu screens a flock of seven pixel pigeons sweeps across (about 400 ms, left to right; right to left going back). It never blocks input or delays the new screen. None in matches, online, draft, team, replay, or with Reduce Motion (`components/FlockSweep`).
- **Screen ids.** Keep the web route names (`routes.ts`) as Router ids, so deep links and analytics stay the same.

## 4.1 Screen map

| Id (web path under `/play/`) | Screen | Web component |
|---|---|---|
| `menu` (empty) | Park menu, or the list menu | `ParkMenu`, `MainMenu` |
| `botselect` (`opponents`) | Choose opponent and game type | `BotSelect` |
| `draft` | Draft | `DraftScreen` |
| `game` (`match`) | Match | inline in `App.tsx`, `Board`, panels |
| `settings` | Settings (overlay) | `Settings` |
| `profile` | Profile editor | `ProfileSetup` |
| `roost` (`stats`) | The Roost: stats, read-only profile | `ProfileSetup` |
| `collection` | Modifier Vault (card browser) | `CollectionVault` |
| `scrapbook` | Scrapbook (Collection log, set builder, avatar) | `Scrapbook` |
| `online` | Online lobby and online match | `OnlineMatch`, `LinkAccountGate` |
| `team` (`two-v-one?team=CODE`) | 2v1 | `TeamMatch` |
| `friends` | Friends, DMs, challenges | `Friends` |
| `puzzles` | Puzzles, editor, play | `PuzzleScreen`, `PuzzleEditor`, `PuzzlePlay` |
| `ongoing` (`games`) | Saved games | `OngoingGames` |
| `replays` | Replay list | `ReplaysList` |
| `replay` (`replay?id=`) | Replay viewer | `ReplayViewer` |
| `achievements` | Achievements | `Achievements` |
| `story` | Story: towers, map, nodes, bosses | `Story/StoryScreen` |
| `admin` | Admin and moderation | `Admin/AdminScreen` |

## 4.2 Park menu

The main menu is one park scene at dusk (or the player's time of day). **Each object is the button.** A painted wooden sign hangs under each object with its name.

| Object | Sign | Depth layer | Opens |
|---|---|---|---|
| Park bench (Viktor sitting) | Play | Front | `botselect` |
| Bell tower on the skyline | Story | Far | `story` |
| Chess table under a lamp | Puzzles | Front | `puzzles` |
| Clocktower | Online | Back | `online` |
| Pigeon coop | Friends | Middle | `friends` (badge: incoming requests plus unread DMs) |
| Notice board | Achievements | Middle | `achievements` |
| Bread stall | Skins | Middle | `scrapbook` |
| Tree stump with a scrapbook | Scrapbook | Middle | `scrapbook` |
| Lost-and-found box | Replays | Front | `replays` |

**Top sign post:** the title sign in the middle; under it one board with List, profile name (to `profile`), More, Settings, and "Resume (N)" when saved games exist (to `ongoing`). **More** opens: Stats (`roost`), Modifier Vault (`collection`), How to play (tutorial), Link account (guests), Admin (admins and moderators), List menu.

**How to build it in Godot.** Keep it 2.5D, as on the web: flat pixel layers stacked in depth. Use a 2D scene with one `Parallax2D` (or `CanvasLayer` plus offset) per layer, scaled up by whole numbers with nearest filtering. A 3D scene with `Sprite3D` layers is also fine if you want a slow camera drift, but 2D is simpler and matches the art.

| Layer | Contents | Max parallax shift |
|---|---|---|
| 0 Sky | Gradient per time of day, sun or moon, clouds | 0 px |
| 1 Skyline | Roofs, bell tower | 4 px |
| 2 Back | Railings, trees, clocktower | 8 px |
| 3 Middle | Stall, coop, notice board, stump, lamps | 14 px |
| 4 Ground | Lawn, paths, fountain | 18 px |
| 5 Front | Bench, chess table, lost-and-found, wandering pigeons | 24 px |
| 6 UI | Title sign, top board, phone dock | 0 px |

- **Parallax** follows the mouse on desktop, and device tilt on phones only where no permission prompt is needed. Ease toward the target over about 300 ms.
- **Time of day** from the player's clock: morning 05:00 to 11:59, day 12:00 to 16:59, dusk 17:00 to 20:59, night otherwise (`ParkMenu/parkTime.ts`, sky colours in art-direction.md 15.4). Signs never change colour.
- **Ambient life:** clouds drift, Gerald walks (about 30 px per second, walk, peck and turn frames), a pigeon pecks by the bench, the fountain shimmers. At most about 8 moving things on phones.
- **Hover** (desktop): the object lifts 3 px and brightens, 150 ms; its sign underlines. **Tap:** squash 4% and spring back in 150 ms, and open the screen at once.
- **Phones (aspect at most 4:5):** a tall portrait crop. A dock of three big signs (Play, Story, Puzzles) on a hedge at the bottom. The objects behind stay tappable. Extra layouts for short screens (max height 700 and 500).
- **Reduce Motion:** a still picture. No parallax, no ambient loops, no hover lift. Gerald stands still.
- **List menu.** A plain list menu is always one tap away (the List sign), and a setting can make it the default (`listMenu`). Web: `MainMenu.tsx` (quick bar, profile card with level, ELO and title, mode cards).
- **Music:** `menu-morning`, `menu-dusk` or `menu-night` by the hour. Ambient park sound under it.
- Art: `game/src/assets/park/` (layers and objects with `-idle` and `-hover` sheets). Rules: art-direction.md section 15, sprite list: [docs/art/sprite-list.md](../art/sprite-list.md).

## 4.3 Choose opponent (`botselect`)

- **Game type:** Modifier draft, Standard chess, or Practice (no draft limits, you can pick for both sides).
- **Clock:** Bullet 1+0, Blitz 3+2, Rapid 10+5, Untimed (saved as `gameClock`).
- **Bots:** Egg (1, mostly random), Chick (2, depth 1, material), Pigeon (3, depth 3, positional), Magnus Carl-seed (4, deep search). Each with sprite, tagline and chat lines (`opponents.ts`, `botChat.ts`, `characters.ts`).
- Leads to `draft` (draft or practice) or straight to `game` (standard).

## 4.4 Draft

What it shows: the budget bar (`x / 8 pts` and pick dots), a card grid, your draft and the opponent's draft, a Viktor quote box.

What the player does:

- Search, filter by category (All, Board, Cursed, Abilities, Fog, Army), Favorites filter, "Show upcoming". Favourites sort first; each card has a star.
- Tap a card for a detail sheet (rules, tier, curse pips, star). Pick it if allowed. If not, show the reason from `pickBlocker()` (budget, count, category cap, conflict, prerequisite).
- Against a bot: you pick, then the bot picks at random from its valid options, in turns. Shared cards can be claimed once.
- **Random:** only before your first pick. Both sides get random legal picks, locked in, and the draft ends. Online, Random needs a second tap within 3 s ("Sure? Tap again") and only fills your own picks.
- **Done picking** ends your draft early.
- **Online:** an opponent chip (avatar, rating, status, random flag, their picks). Picks go through `draft:pick`.
- **Phones:** a bottom bar with a picks summary sheet and the actions.
- **Saving:** a draft in progress saves as a seed plus a draws count, so it resumes after a restart.
- **Look (brainstorm):** cards fan out like a hand and flip when picked; card deal at 60 ms stagger, 150 ms flip. Skip with Reduce Motion.

Rules: [02-rules-spec.md 2.12](02-rules-spec.md#212-the-draft).

## 4.5 Match

The match screen is the 3D board plus panels.

| Part | Shows | Web |
|---|---|---|
| Header | Menu (asks before leaving if it counts as a loss), title, Settings | `App.tsx` |
| Player banners | Name, title, level, ELO or Story rank, motto, portrait, "To move", "Waiting" or "Thinking…", the clock in timed games. Tap opens a read-only profile ("Dossier" for the opponent). | `PlayerBanner`, `ChessClock` |
| Board | [03-board-and-pieces.md](03-board-and-pieces.md). Coordinates, marker legend, hover or long-press info on pieces and squares, legal-move dots, board notices ("RECALCULATING…", "A PIECE MOVED", Spoiler Alert bar). | `Board`, `PhaserBoard/BoardScene.ts` |
| Ability bar | "Extra move" (tempo tokens), "Ctrl+Z" (tap twice, once per match), per-piece ability buttons with cooldown or status text. With nothing selected: "Select a piece to see its ability." | `App.tsx` ability bar |
| Moves and chat | Move list, card events in the list, chat bubbles, composer while the game is on | `MoveHistory` |
| Active Modifiers | Your Draft, Shared Effects, Opponent Draft. Each card with Mastery flair and Trinkets. Collapses to counts. Story boss fights add the Boss strip (phase, round, the announced effect and its squares). | `ModifierPanel`, `BossStrip` |
| Status | Turn line and status pills (Night Shift sky, Jump Scare, Masquerade, Rubber Banding) | `GameStatus` |
| Speedrun timer | 15 s per move with MOD-B009 | `SpeedrunTimer` |
| Promotion picker | Queen, Rook, Bishop, Knight, or the fairy types cards allow. Also Moneyball drops and the 2v1 "Revive partner" option. Skipped with Auto-queen. | `PromotionModal` |
| Dialogue | Story and bot lines in a dialogue box; tap to skip | `DialogueBox`, `DialogueStage` |
| Vs intro | Story only: short vs card with portraits, 1200 ms, tap to close | `VsIntro` |

**Phones:** a one-line ticker with the latest event (`MatchTicker`) and a swipeable drawer with tabs "Moves and chat" (unread badge) and "Modifiers (N)". **Landscape phones:** board fits the height in the middle; your banner, status and moves on the left; opponent and modifiers on the right; no drawer.

**End of game:** a result card with the headline and why, the rating change online, a one-line review from Reginald Beak, the achievement tracker, and buttons: New Game (same bot, new draft), Back to the tower (Story), or Leave Room (online); links See board, Watch replay, Quick debrief. Then the post-game survey if enabled (fun, bot difficulty or connection, favourite and confusing cards, play again, issues; Send, Skip, "Don't ask after games"). There is no rematch button on the web; add one later if wanted.

**Music:** see 5.4. Bed track by mode, tension track in check or at 20 s or less, victory or defeat stinger, then Reginald's.

**Saving:** bot games save as seed plus actions after every move (`savedBotGames.ts`), so a crash or quit resumes. Story matches are kept by the run.

## 4.6 Story

The Story screen holds the whole run (`components/Story/StoryScreen.tsx`, rules in `packages/game-core/src/story/`, design in [docs/story/](../story/README.md)).

**Tower select.** Five towers with Prestige Tokens and a Credits button. Tower 1 is open; each clear opens the next. A tower card shows clears and the boss.

**Run phases** (`RunPending` in `story/session.ts`):

| Phase | Shows and does |
|---|---|
| `startPick` | Pick 1 free card from 3 |
| `map` | The tower map: one column of floors, 2 or 3 nodes per floor, paths between. Whole map visible. Never scrolls sideways on a phone. Pick the next node. |
| `match` | Loadout (pick owned cards against the opponent's fixed cards; curses locked in), then the match, then the result |
| `reward` | Pick 1 of 3 cards (4 with the Library Card), or skip for 8 Feathers |
| `relic` | Pick a relic (after Tough wins: 2 of the tower's Tough relics) |
| `event` | A story event with choices and their effects |
| `roost` | The shop: 3 cards and 1 relic, remove a curse, buy Composure, sell; per tower extras: Repair (T2), Seed Packet (T3), Recoat (T4), Invite the Flock (T5) |
| `perch` | Recover 1 Composure, remove a curse, or scout the next floor |
| `over` | Run end: floors, Prestige, items found, what unlocked |

**Run HUD:** Composure (3 lives), Feathers, relics (max 3, 4 with the Diplomatic Pouch), loadout, Madness meter (Composed, Unsettled 26+, Unravelling 51+, Lost 76+, Full Flock 100). Pause menu with Abandon run.

**Node types:** Match, Tough, Event, Roost, Perch, Boss. Towers 2 to 5 add a Landing Perch, a gatekeeper floor, Overgrown nodes (T3, T5) and Masked nodes (T4, T5). Tower 5 has the Old Friends floor.

**Map themes** (one scene per tower, art per tower):

| Tower | Name and theme | Map look | Boss and mechanic |
|---|---|---|---|
| 1 | The Beginner's Gauntlet: make-believe | Wren's crayon drawing on a notebook page (Patrick Hand labels) | **Wren the Prodigy** with Margaret. Pretend Rules (Lava, Bird Friends, Queens Are Having Tea, My Horse Can Fly, Pawns Can Dance, Freeze Tag, Margaret's Turn) announced ahead. Capturing Margaret moves the fight a phase on. |
| 2 | The Clocktower: time | Clockwork | **Ignatius Ledger the Archivist** with Folio. It Is Written: he shows his next 2 moves and a Footnote. Breaking the Script strikes the Footnote and rattles him. Chapter 2 adds a Prophecy. |
| 3 | The Fungal Board: growth and rot | Garden | **Hazel Moss the Groundskeeper** with Basil. Pruning Season: seedling rows become hedges a round later unless trampled. Seasons change. |
| 4 | The Mirror Palace: information and deals (fog) | Mirrors | **The Diplomat** with Envoy. Terms: Treaties with an Accept and a Refuse outcome; Viktor answers with a choice. |
| 5 | The Pigeon Sanctum: chaos | Murmuration | **The Flock** (12 pigeons; Gerald abstains). The Vote: three blocs lead in turn and set the bot's style; Motions; sittings up to Full Flock. |

Web map scenes: `TowerMap`, `ClockMap`, `GardenMap`, `MirrorMap`, `MurmurationMap`; themes in `Story/towerMapTheme.ts`. Each boss match shows the Boss strip, telegraphs every effect at least a round ahead, and supports boss choices (the Archivist's Script is the bot's; the Diplomat's Terms are the player's). The Tower 5 epilogue leads into the Credits roll (still list with Reduce Motion).

**Saving:** after every node. Signed-in players sync with the server (1.9). Closing mid-match replays that match from its start. Leaving a match from the menu counts as a loss.

**Music:** `tower-N` on the map, `roost-shop` in the shop, `tower-1-battle` in matches, `boss-wren-1/2/3` by phase.

## 4.7 Progression screens

### Scrapbook (Collection log)

Tabs: **Pieces** (with the Set builder), **Boards**, **Pigeons** (Avatar editor), **Items**, **Cards** (Mastery and Trinkets). Web: `components/Scrapbook/`.

- Each entry: the item, name, a one-line flavour text in Viktor's voice, rarity border (Common plain, Rare blue, Epic purple, Mythic animated gold), and how to get it (shown even when locked; secret items show "???").
- "Held by X% of players" for Rare and up (`GET /api/collection/held`).
- Catalog: `packages/game-core/data/collection.json` (78 items: piece sets, single pieces, boards, move effects, avatar parts, Trinkets, titles, frames, keepsakes, companions). `planned` items show but cannot be equipped.
- **Set builder:** pick a set per piece type (King, Queen, Rook, Bishop, Knight, Pawn). Readability rules in progression.md 3.1 are hard rules: side colour fixed by side, standard silhouettes for mixable sets, contrast check on every board, one set per type.
- **Avatar editor:** slots frame, body, neck, eyes, head, held. Starter parts rock dove, slate, beanie, baguette. See `docs/pigeon-avatars-plan.md` and `collection/avatar.ts`.
- **Looks** (also in Settings > Display): piece set, board, move effect (with an animated demo), Gerald companion (Coo-rporate and Goth Gerald). Only owned items show.

### Mastery and Trinkets (Cards tab)

- Each card has a Mastery level 1 to 5. XP per game: 2 for playing it, +2 for a win, +1 if it fired, +1 if it fired 3 or more times, +1 per ability use (up to 2), +2 if a use captured. Cards with no ability always count as fired once. Caps 8 per game, 24 per card per day. Thresholds `[0, 15, 45, 90, 160]`. No XP if either side made fewer than 10 moves, for local games, or games with no draft. Friend challenges: 3 a day. (`collection/mastery.ts`)
- Flair: Bronze frame at 2, Silver at 4, Gold and a card title at 5 (`collection/flair.ts`, `data/upgrades.json`).
- Trinket slots: the card's category colour at Mastery 3, White at 5. Drag or tap a Trinket into a slot. Swap freely between matches. Each Trinket fits only its own card. A duplicate Trinket gives 5 XP to its card.
- Trinkets apply in Story always, in bot and casual games only with "Upgraded cards" on (casual: both players), never in ranked.
- Level-up and Trinket drop popups (Sonniss "reveal" sounds).

### Titles and Mythics

- Titles are catalog `title:*` items plus Mastery 5 card titles. Picked in the profile editor and shown on the banner.
- Ten Mythic items (Full Deck frame, Golden Baguette, Feather Storm, Gilded Gerald, Crumb Crown, Pigeon King title, Moonlit Park, Golden Feathers, Aurora frame, Viktor's Monocle). Each has a slow shimmer, off with Reduce Motion, and still follows every readability rule.

### Modifier Vault (`collection`)

The card browser, separate from the item collection. Category chips (All, Board, Cursed, Abilities, Fog, Army), status filter, search. Each card shows its art icon, rules, cost, curse pips, tier and play stats. Web: `CollectionVault`.

## 4.8 Profile and the Roost

- **Profile** (`profile`): tabs Overview, Stats, Titles, Achievements, History, Edit profile. Edit profile holds name, motto, region, country and title, and its Dress your pigeon button opens Scrapbook > Pigeons; the hero's Edit profile button opens that tab. The hero shows the player's pigeon. There is no photo upload. Guests see "Link account". Web: `ProfileSetup`, `profile.ts`.
- **The Roost** (`roost`): the same, read-only: records per mode (story, quick, online: played, wins, losses, draws), titles, achievements, match history.

## 4.9 Online

**Lobby** (guests see a gate asking them to sign in or create an account, `LinkAccountGate`):

- Toggle Modifier draft or Standard; time control.
- **Find Ranked Game** (signed in, not ranked-banned). A searching state with Cancel.
- **Create Room** (gives a 5-character code to share), **Join** with a code.
- Your saved online games, with Resume.
- **2v1** button.

**Online match:** the match screen (4.5) with the online draft first, plus: Resign (confirm if `confirmResign`), Offer or accept a draw, Ranked or Casual badge, Report player (cheating, abuse, other, with a note), Leave Room. Opponent avatars and skins show (unless "Show opponent skins" is off). The game is casual if a guest plays, the same account holds both seats, it is a friend challenge, or someone is ranked-banned.

**Ratings:** ELO starts at 1200, K = 32, floor 100, ranked only. Show the change after the game, counting up or down over 1.5 s (gold for gain, red for loss).

## 4.10 2v1

Two friends (Friend A and Friend B, both White) against a bot on a 12 by 8 board (`TeamMatch`, rules in [docs/modes/2v1.md](../modes/2v1.md)). Always casual and online.

- Create or join a team room with a code (`team:create`, `team:join`). The game starts when B joins and the draft ends. The bot drafts on its own.
- The 2v1 draft: seats pick A, Bot, B, Bot. Only cards on `TWO_VS_ONE_READY` are offered. A line under the options names the balance-held cards and why.
- Board: seat tags on pieces, each friend's HP bar, frozen pieces of a friend who is out, "Revive partner" on promotion.
- Camera: both friends default to White's side. On phones the board starts zoomed so about 8 files show; pinch to see all 12.
- Music: `battle-2v1`.

## 4.11 Friends

Add by username. Lists: Challenges (Accept or Decline, which opens the online room), Requests, Friends (online, offline, in game), Waiting on. Each friend opens a conversation with DMs, "Challenge (Casual)" with draft or standard and a time control, and Remove friend. Uses the `/social` namespace (1.8). Signed in only. Web: `Friends`.

## 4.12 Replays

- **List** (`replays`): finished games with date, players, result, cards. Open, Share (copies the link, online games only), Remove. Up to 40 kept locally.
- **Viewer** (`replay`): start, back, play, forward, end, speed, Flip board, "Reveal all" or "Show my view" (fog), Share link, move list. Shared links (`?id=`) fetch the record with `replay:get` and show a loading or not-found state.
- A replay stores seed, cards, relics and actions only. The viewer rebuilds every frame with the rules (`replay/replay.ts`, `replayFrames`). Boss effects come back from the seed and the `bossChoice` actions.
- In the 3D board the camera stays free during replays.

## 4.13 Puzzles

- **Puzzle screen:** New puzzle, paste a code (`PC1-...`), Your puzzles (up to 100), Starter puzzles.
- **Editor:** place pieces, close squares, add cards with an owner, set side to move, goal (checkmate in N, capture a target in N, survive N rounds; N at most 10), difficulty (egg, hatchling, grandmaster), seed. `validatePuzzle` checks it. Share as a `PC1-` code (base64url JSON with short keys).
- **Play:** the Pigeon bot defends. Puzzles never give Mastery XP or use Trinkets.
- Web: `PuzzleScreen`, `PuzzleEditor`, `PuzzlePlay`; rules in `packages/game-core/src/puzzle/puzzle.ts`.

## 4.14 Saved games (`ongoing`)

Saved bot games and online games, with Resume and Abandon (confirmed). Abandoning a counted game counts as a loss. Web: `OngoingGames`, `LeaveMatchDialog`.

## 4.15 Achievements

- 75 achievements in categories bot (includes the Story ones), collection, starter, mastery, online, skill, modifier, clock, social (`packages/game-core/src/achievements/data.ts`).
- Sections with progress bars. Pin up to 3 to track (the tracker shows in matches and on the result card). Secret ones show "???". Some carry a reward item.
- **Unlock popup:** a pigeon pops up with the name (a music-box twinkle). Queue several, never cover the board's last move for long.
- **Honesty:** online games are judged by the server. Bot and local games are reported by the client (`POST /api/achievements/game`). Story facts come only from the server's replay. Upgraded games never count as ranked or strong-bot.
- Web: `Achievements`, `useAchievements.ts`, `achievementPins.ts`.

## 4.16 Settings

An overlay with tabs Account, Audio, Display, Gameplay, Accessibility, Feedback (`components/Settings/Settings.tsx`, keys in `settings.ts`).

| Setting | Default | Effect |
|---|---|---|
| Music on, music volume | on, 35 | Music manager |
| Effects on, effects volume | on, 80 | Sound effects |
| UI volume | new | The third volume group from art-direction.md 14 (web merges it into effects) |
| Show legal moves | on | Dots and rings |
| Auto-queen | off | Skips the promotion picker |
| Confirm resign | on | Asks before resign and leave |
| Show coordinates | on | Square labels |
| High contrast | off | High-contrast theme |
| Reduce Motion | off (or the OS) | 3.8 |
| Subtitles | off | Tower 5 coo meanings |
| Show opponent skins | on | Online and replays |
| List menu | off | List menu instead of the Park |
| Post-game surveys | on | The debrief prompt |
| Game clock | untimed | Bot and local clock (set in Choose opponent) |
| Upgraded cards | off | Trinkets in bot and casual games |
| Board view | new: 3D | 3D or Flat view (3.2) |
| Camera projection | new: perspective | Perspective or orthographic (3.2) |
| Looks | | Piece sets, board, move effect, Gerald companion |

- **Account tab:** sign in, create an account, reset password with a recovery code, show or make a recovery code, sign out, reset progress (type RESET; once per 30 days).
- **Feedback tab:** feedback form (bug, idea, other) plus info: version, Audio Credits, Engine, card count.
- The web shows three disabled rows (Clock, Colour-Blind Mode, Large Piece Mode). Leave them out until built.
- Animation Speed is built: Relaxed (motion 1.4x as long), Normal, Fast (0.6x). Board motion only; Reduce Motion wins and turns the row off.

## 4.17 First run and tutorial

- **Profile setup:** a random guest name, editable. No account needed to play.
- **Tutorial coach:** 9 steps from the menu, through a draft, into a match against Chick (`tutorial.ts`, `TutorialCoach`). Saved as done or skipped. Also from More > How to play.
- **Story tutorial beats:** tips on the first Tower 1 run's screens (tower-1.md section 11).

## 4.18 Notices and popups

| Popup | When |
|---|---|
| Achievement toast and tracker | On unlock; pinned progress |
| Friend challenge notice | A friend challenges you (Accept, Decline) |
| Conduct notice | A moderator warning, mute or ranked ban (`GET /api/conduct/status`, then mark seen) |
| Account reset notice | Progress was reset on another device |
| Update notice | A newer client exists (Godot: from `GET /api/version`, see 1.8). The web saves the game before it reloads; the Godot build just tells the player to update. |
| Leave match dialog | Leaving would count as a loss |

## 4.19 Moderation (player side)

- **Report player** from an online match or a profile: reason (cheating, abuse, other) and a note up to 300 characters (`POST /api/conduct/report`).
- **Notices:** warnings, mutes (no game chat or DMs) and ranked bans (no ranked queue) show as notices with the reason and end time.
- **Ban:** sign-in fails with a clear message.

## 4.20 Admin

Only for admins (account ids in the server's `ADMIN_ACCOUNT_IDS`) and moderators (the `moderator` table). `GET /api/admin/check` says which. Plain look, desktop first. Web: `components/Admin/`, routes in `apps/server/src/admin.ts` and `modRoutes.ts`, guide in [docs/admin.md](../admin.md).

| Tab | Who | Does |
|---|---|---|
| Overview | Admin | Server build info |
| Stats | Admin | Usage stats |
| Modifiers | Admin | Per-card play and win stats |
| Achievements | Admin | Unlock counts |
| Surveys | Admin | Survey answers |
| Errors | Admin | Crash reports, resolve |
| Accounts | Admin | Search, view, ban, unban, rename; end a room; grant or revoke moderators; audit log |
| Moderation | Admin, moderator | Queue of flagged players, player view (flags, reports, sanctions, games, rating history), dismiss, warn, mute, ranked-ban (1 to 365 days), unmute, ranked-unban, ban, unban, roll back rated games; audit log |

Admin is a low priority for the Godot build. Until it is ported, admins can keep using the web admin page, which talks to the same server. Keep it running after the switch.
