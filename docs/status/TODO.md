# To-do list

Last updated: 15 Dec 2026. The manager keeps this file current.

## Waiting on you (owner)

0. Fill player stats from old games (backfill). In PowerShell, when few people are playing:
   1. Dry run, read the numbers: `fly ssh console -a pigeon-chess-server -C "pnpm --filter @pigeon-chess/server stats backfill --dry-run"`
   2. If they look right, the real run: `fly ssh console -a pigeon-chess-server -C "pnpm --filter @pigeon-chess/server stats backfill"`
   Until then, stats count from 4 Dec only.
0. Review the naming list in `docs/status/NAME-REVIEW.md`. It now has 19 items, 7 of them new (13 to 19).
0. Find sound effects using the checklist in `docs/audio/sfx-list.md`. Start with the P1 rows and pigeon coos. To swap one, edit its line in `game/scripts/build-sfx.mjs` and run it against D:\ZIP again.
   Still silent or borrowing another sound (found 9 Dec): sheet open and close, draft unpick, Start match, level-up and XP tick, tab flick, check, checkmate, promote, pick-up, illegal move, premove, stalemate, pigeon move and capture, clock low, flag fall, clock press, your turn, resign, Reginald, Elo up and down, draft hover, budget full, random, lock, opponent reveal, ability arm, target, cancel and ready, UI hover, back, toggles, slider, error, success, notify, update ready, screen change, and all coos and voices.

1. Turn on the admin dashboard:
   `fly secrets set ADMIN_ACCOUNT_IDS=<your id> -a pigeon-chess-server`
   Your id is in Settings > Account.
2. Turn on email (survey emails and email linking for password resets): set the four SMTP secrets in `docs/admin.md` under "Survey answers by email".
3. Delete these finished branches in GitHub > Branches (the manager session cannot): `claude/fix-178-feed-the`, `fix/park-online-sign`, `builder/2v1-rerun-driver`, `claude/2v1-rerun-A` to `claude/2v1-rerun-E`, `claude/2v1-s101-F` to `claude/2v1-s101-H`, `claude/graft-takes-screens`, `builder93/screenshots`, `builder94/screenshots`, `fix/board3d-no-webgl`, `claude/board3d-beta`, `claude/board3d-online`, `claude/board3d-lessons`, `claude/board3d-cards`, `claude/board3d-motion-beta`, `claude/board3d-wall-rise`, `claude/board3d-motion-followup`, `art/board3d-tall`, `art/board3d-tiles`, `art/font-fallbacks`.
4. Check on a real phone:
   - #177: does the drawer hide the top row?
   - Does the Wren fight feel too easy on your phone?
5. Make Suno tracks from `docs/audio/music-list.md` and send them to me.
6. Grant moderators: Admin > Moderation > open a player > Make moderator.
7. Turn on the Discord #achievements feed. The channel exists. On a computer (desktop app or browser), right-click #achievements > Edit Channel > Integrations > Webhooks > New Webhook > Copy Webhook URL. Then run: `fly secrets set -a pigeon-chess-server DISCORD_ACHIEVEMENTS_WEBHOOK='url'`
8. Check PixelLab's and Suno's licenses allow commercial use before release.
9. Turn on the Discord role for players who link their account (the game only gives an existing role; it never makes roles or posts):
   1. In the Discord Developer Portal, open the Pigeon Chess app (the one used for "Sign in with Discord") > Bot > Reset Token, and copy the token. Under OAuth2 > URL Generator, tick `bot` and the `Manage Roles` permission, open the link, and add the bot to the Pigeon Chess server.
   2. In the server: Server Settings > Roles > Create Role (any name, for example "Linked"; the game just says "the linked-player role"). Drag the bot's own role above it, or Discord refuses to give it.
   3. Turn on Developer Mode (User Settings > Advanced). Right-click the server icon > Copy Server ID, and right-click the new role > Copy Role ID.
   4. Run: `fly secrets set -a pigeon-chess-server DISCORD_BOT_TOKEN='token' DISCORD_GUILD_ID='server id' DISCORD_LINKED_ROLE_ID='role id'`
   5. Settings > Account then tells players that linking gives the role. Linked players already in the server get it within 5 minutes; others when they join (checked every few hours).
10. Turn on phone alerts for online games (once, on your computer): run `npx web-push@3.6.7 generate-vapid-keys`, then `fly secrets set -a pigeon-chess-server VAPID_PUBLIC_KEY='public key' VAPID_PRIVATE_KEY='private key' VAPID_SUBJECT='mailto:your email'`. Then try it on an Android phone in Chrome, and on an iPhone from the Home Screen app.
9. Check the server disk: Admin > Overview > "Data disk", or `fly ssh console -a pigeon-chess-server -C "df -h /data"`. If it is over about 50%, grow it to 3 GB: `fly volumes list -a pigeon-chess-server`, then `fly volumes extend VOLUME_ID -s 3 -a pigeon-chess-server`.

## In progress

Owner away until about 21 Dec. All pending questions approved to the manager's recommendation; the manager approves designs and UI meanwhile.

- **Polish push (owner, 9 Dec):** heavy UI/UX, graphics and animation work. Sessions stop on usage limits now and then; the manager restarts them at each check-in.
- **All sessions:** standing by for the next playtest round. Sessions stop on usage limits now and then; the manager restarts them at each check-in.
- **Owner to confirm:** Recalculating v2 allows picking a fake dot on purpose to pass (manager ruling, 14 Dec).
- **Data analyst, when active:** count fake-dot passes per player per game; revisit Recalculating's curse if the average goes above 3. Note that think time after a pass includes the passer's thinking.
- When 2v1 gets Quirks: reserve the ability bar's room for Quirk-only sides (see closed PR 957), with a screenshot test.
- Watch with real-player data: Camouflage, Shell Game, Retaliatory Swipe, Roll For Initiative, Peer Pressure.
- Turn alert testing waits on your VAPID keys (item 10 above).

### Done 15 Dec

- New players: a "New here? / Learn to play" sign on the Coach in the park; "No" to the first question opens the first lesson; the first lesson shows only the two Kings and says what to tap; the weekly card waits until the first match; the level-up line says what the next level gives.
- Matches: a "Key" toggle folds long legends on phones; New game always asks before leaving an unfinished game; no empty Modifiers tab; 44 px tabs and result links; the board never moves for a draw offer on phones; "Draw declined" messages; Spoiler chips fit one line; the Spoiler marking bar never covers the board.
- Look: draft cards and the rules sheet in the parchment palette; draft screen and puzzle editor fit small phones; the 3D board shows storm, vent and lava markers clearly.
- Keyboard and screen readers: focus moves to each screen's heading; the result card takes focus; clear focus rings on text fields; one Tab stop per draft card with a skip link; clearer contrast in the move list.
- Rules: Traitor rules version 4 (back in balance at 40%); Ctrl+Z keeps the move list in step with the board.
- Testing: dev-only scenarios for the edge cases of the 14 Dec rule changes; all pass.
- Phones: long names wrap on the Roost, Stats, Friends, Replays and Ongoing games, and Accept and Decline never go off screen; page titles get their own row at 320; stat numbers never split.
- Settings: volume sliders have 44 px touch targets, and a swipe that starts on one scrolls without changing the volume; sliders and the replay scrubber show a focus ring.
- Playtest round 25: nothing new found.

### Done 14 Dec

- Owner request: Spoiler Alert v2. Each side has a chance (10%, +5 a turn, reset when it fires) to have to mark its next piece; cost stays 3. Games are decisive again (v1 games were 97% draws).
- Rules: card text matched to the code on about 45 cards; rule fixes for Hatoful Gambit, Traitor, Conscientious Objector, This Is My Swamp, I Hereby Declare, Bandersnatch, Crop Circles, Death And Taxes / MINE! en passant, Moneyball, What's In The Cloud and Known Unknowns (old replays keep the old rules).
- Speed: the board stops drawing when nothing moves (a still board went from about 60 frames a second to 0).
- Motion: everything follows Reduce Motion and Animation Speed; a short fizzle when a fake Recalculating dot is picked; a gold ring for a new Spoiler mark.
- Look: pixel art for Story towers 3 to 5; one title style on every park screen; Story maps, end-of-run screen and dialogue fixes; draft cards show three lines of rules on phones; draft screen fits small phones; online draw and resign controls tidy, and the board never moves for a draw offer; storm warnings clear on occupied squares.
- Rules: Recalculating v2 (a fake dot costs the turn, fake dots follow the piece's move shape, a short fizzle beat, a one-line notice); cost stays 3. Bots never draft cards they can't use or feel (8 cards).
- Speed: looping animations that repainted every frame now composite (park glint, Coach dot, in-match badges and clock pulse, shimmers and loading peck). About 7,000 fewer paints a minute in a bot game.
- Look: popups wait for the result splash and level badge; New stamps on Achievements and a shine on new Scrapbook finds; Scrapbook opens on the first new find; Coach names wrap and short tab names; Settings in sentence case; even Achievements chip rows; List menu and Skins in the shared park panel; Collection cards in parchment; one blue button on Puzzles; hover never sticks after a tap on phones; vent legend shows once a vent opens; the phone board leaves room for New game.
- Fixes: the tap that skips the result card no longer presses New game; no gear jump on cold reload.
- Look: Online lobby, Friends, Choose opponent, Replays, Achievements, the Roost, Skins, puzzle editor, the 2v1 and 1v1 match panels, List and More menus, Roadmap and Coach in one park style; sentence-case titles, chips and tabs; real bold font; 10 clearer modifier icons; desktop panels on two shared widths.
- Motion: check flash and mate tip, capture pop with feathers, draft picks, the Story map hop and card deal-in, achievement popups that hang in, a quieter park with breathing lamps and fountain glints.
- Fixes: signed-in players never see "Sign in" while the server is slow; Story tokens show one count; Story map paths never cross; the phone drawer never covers the board; bot chat bubble, Profile save and edit, stats counts, and a flaky server test.
- Roadmap updated (14 Dec).

### Done 13 Dec

- Menus: panels lift in and sink out on Back; the bird flock flies only on the way back to the park, behind the towers.
- One look across menus: one Back button and gear everywhere (Scrapbook too), filled selected chips in sentence case, one blue main button style, Coach, Online lobby and Friends in the park style, Settings cleaned up (no unfinished rows, account ID behind a Copy link).
- Draft screen: Start match leads in a solid bottom bar with one points meter; small motion for picks and a single Start match pulse.
- Results: an ordered entrance (title, Elo count-up, Mastery bars).
- Achievement popups: park look on park screens, hang-in motion, fade out; Flock Together now shows its popup.
- Story start: tower pictures and a token badge.
- Desktop puzzles and Coach lessons: a bigger board beside a readable panel.
- Fixes: signed-in players never see "Sign in" while the server is slow; loading skeletons with Retry; Ongoing shows the opponent's pigeon and old drafts clear; the bot chat bubble no longer covers the board on phones; aborted screen changes are no longer reported as crashes; "Elo" spelled the same everywhere.

### Done 9 Dec

- Card Mastery: card icons and XP bars on the result splash and in the Scrapbook, with a fill animation; rows on online and 2v1 results too.
- Polish: one hover, press and focus style on all park buttons; bigger small text; two shared desktop panel widths; desktop Play layout; empty states; run stats; solved puzzle panel; Skins pickers no longer cut off; Achievements section buttons; draft cards (lighter Draft button, cost on top, points short shown); idle pill contrast.
- Motion and feel: Animation Speed setting; landing squash; match start draws pieces at once; puzzle feathers in pigeon colours; Coach pigeon idles; light phone haptics with a Vibration switch.
- Sound: opponent, bot and 2v1 friend moves play their sounds; quieter UI taps and clicks where they were missing.
- Loading: shared loading skeletons and a friendly error with Retry.
- 2v1 ends on the same result card as 1v1.
- 3D board: standing walls, hedges, vents and statue plinth; tile looks; motion (hops, knight arcs, YEET throws, mine and lava bits, camera turn, walls rise and sink, cup reveal); focus ring on the tile; readable clue, sneeze and infected badges.
- 3D on phones: every rank tappable (the steep tilt is chosen per board size: 40° to 55°), no blank frame when the YEET bar shows, a clear note when 3D is not available.
- Hidden pieces show no marks (Jump Scare dark round, disguises); Tax Day marks the right pawn online; Shell Game card text matches its rule.
- Lesson boards keep their size on desktop. Toast warning fixed.

### Done 8 Dec

- 3D board beta (opt-in): settings toggle, bot and Story, online and 2v1, replays, puzzles and Coach; wooden frame and cream labels; contrast check for 3D. Falls back to flat with no WebGL or offline before first use.
- Keyboard play on the board (arrows, Enter, Escape, screen-reader text), also on a turned 3D board.
- Light pieces get a slightly bolder outline, so every piece reads on its square.
- CI: the Story map stall is fixed (each layout check page opens in a fresh tab).

- Balance: full 1v1 sweep of 101 cards; two rounds of fixes (rules and costs) for 25 cards, all versioned so old games and Story runs replay as played. Hopscotch's Grasshopper keeps rook moves. Bandersnatch bot fixed and the card kept out of Ranked, with 9 other Casual-only cards.
- Story: three opponents swap Ctrl+Z for cards bots use; NPC loadouts kept at 8 points; Mortimer and Geraldine get mild Quirks; Story opponents play the same on every device, with a "Thinking hard…" sign.
- New: play Black or Random vs bots; Modifier of the Week on the menu; Discord linked role (off until you set its secrets); Coach tactics T15 to T19.
- Look: 9 card icons redrawn, clearer drawer colours, the Settings gear no longer covers anything (CI check added).

- Story: longer Towers (T1 10 floors to T5 18, second Landing), Redemption Tree upgrades, Sid's fixed Quirk, switch Quirks from the loadout badge, two-tab safety.
- Gold Styles at Mastery 5 for 10 Styles.
- Online: Leave unrated after a 90 s draft stall; abandoned games keep a replay; replays show clocks; Story replays have their own space; pin up to 20 replays.
- 2v1: fixed resume after reload, phone and landscape board sizes, win splash checked.
- Balance: curses spend their points in tests; Imposter Syndrome cost -2 (42%); Tailor's Choice, Flag It, Carrier Pigeon in band.
- Fixes: Roost repeats, twin card text, See board line, Settings button, Clocktower labels, contrast audit covers Story again, Dirt Hut and 2v1 Mastery credit, Discord rate-limit retry.

### Done 7 Dec

- Story map: card names are never under 9.6 px on phones; on three-node floors they sit on their own line under the floor.
- Bot rechecks: 2v1 friends 43%, bot 53%. Tower 5 Magnus in band. No House Rule outside its band.
- 2v1: the bot picks Retaliatory Swipe a quarter as often (owner's call). Friends now win 51%, bot 45%.

### Done 6 Dec

- The 2v1 bot makes a random move 20% of the time: friends win 52%. Story Magnus at the Tower 5 gate: Viktor wins 37% (was 0%). Casual Magnus is unchanged.
- The Story run shop is live: a random 5-Napkin pack each run, Boons, Elite matches and House Rules. Not announced yet.
- Story launch fixes: Graft works, quitting a run no longer counts toward Rare Napkins, Perennial 5 rounds, Murmuration Swap once per fight, Back From Lunch after 8 runs.
- Story: the opponent's line after the win/lose splash; card rewards no longer repeat.
- Vent Tiles stay open after use, so pieces move across and onto them freely.
- A cards icon on the opponent's banner lists their active modifiers (hidden cards stay hidden).
- Coach Tactics: forks, pins, discovered attacks and mate, skewers, double check, back-rank mate, removing the defender, in-between moves, deflection, decoy, smothered mate, with practice puzzles.
- Turn alerts for online games (switch on in Settings > Gameplay once the keys are set).

### Done 5 Dec

- Phone Park menu redone: each place once, small More and Settings icons, More as a tidy sheet, player card with a ribbon. A layout check in CI now blocks overlapping or tiny buttons.
- 2v1: lobby and draft match the rest of the game, faster bot replies early on, update notice only on the main menu, the stuck banner fixed, one room code box on Online, invite a friend.
- Win, lose and draw splash after every match.
- Coach: a real board in the 2v1 lesson, and a Modifiers section with a lesson for every card.
- Fixed: a Dirt Hut crash in some drafts, and Heavy Is The Crown in check.
- Online games are safer across server restarts: saves can't be half-written, a save that fails to load is kept aside (Admin > Moderation), disk use shows in Admin with a warning at 80%, and the server uses about 100 MB of memory instead of 170.
- Retaliatory Swipe and Did I Do That? can no longer capture a King, in every mode.
- Pigeon Set armies face each other, by board side (PR #699).
- 2v1: the bot starts with one queen; 8 cards the bot can't draft and 8 held out of 2v1 for now (PRs from Builder 83).

### Done 4 Dec

- A Settings gear on every screen, top right. Opening it keeps your place (PR #688).
- Hidden pieces (Shell Game cup, Masquerade) no longer hop and give away a Pigeon (PR #690).
- Tailor's Choice: you pick the cloaked piece at the end of the draft (PR #684).
- Old YOU DIED replays play back again, under the rules they were played with (PR #686).
- Hatoful hop ring is yellow and reads for colour-blind players; a Style perch waits for the hop to land (PR #681).
- YOU DIED: its random move never leaves a piece free to take, and it fires every 12th move. It now wins 39%, up from 9% (PR #676).
- Modifier upgrades part 2: in-match picks for Flag It and Carrier Pigeon, a level-up list on the result card, a Quirk badge in Story loadouts. Short Cloak dropped. The bot's last line shows at once (PRs #667, #668, #672 to #674).
- Board looks for all 10 Styles, with previews in the Scrapbook (PR #669).
- Round 10 content fixes: the Roadmap is current, locked frames show how to earn them, Share to Discord counts moves right, and screen readers skip ASCII art. Stats now count puzzles solved and replays watched (PRs #644 to #661).
- Modifier upgrades: Styles at Mastery 2 and Quirks at Mastery 4 on Lava, Minesweeper, YEET, Invisibility Cloak and Hatoful Gambit. 11 Quirks are playable. Off in Ranked and 2v1 (PRs #622, #628).
- Draft screen bugs from playtest round 10 (#629 to #631) and the Park layout bugs (#632 to #639) are fixed.
- 2v1: hidden-piece cards work, Mastery credit per teammate, and 37 cards allowed (PRs #538, #544, #546, #551, #552). The 2v1 bot is far too strong; tuning is being tested.
- Player stats: 163 stats in 17 groups (`docs/stats/catalog.md`), personal records, game-wide records and 19 firsts, and a new Stats screen with a Summary / Everything / Hidden setting (PRs #612, #616, #623, #625). Old games need the backfill above.
- Board animations, modifier effects and Park day and night extras (PRs #604, #613, #617).
- Avatar frames (14) and three uber-rare Mythics: Phosphor Set, Prism Feathers and The Halo.
- Pigeon Set second pass (side views, blocked, Chancellor, Royal Guard, Pigeon) and list-menu pictures for Skins and Scrapbook.
- Draft screen revamp: sort menu, hide cards you can't afford, and sidebars for each player's picks.
- Three more coach lessons: Mastery and Trinkets, Online, and 2v1 (PRs #598, #609, #614).
- 16 new achievements (coach, 2v1, ranked, piece sets, Scrapbook, Mastery, puzzles, replays). "Leap of Faith" the achievement is now "Blind Draft". An opt-in Discord #achievements feed is ready once you set its webhook.
- Link Discord on your profile card, and "Sign up with Discord" at account creation (PR #597).
- The Tactical Nuke stays out of Discord posts and the Roadmap (PR #599).
- Sign in with Discord is live, and the owner's account is linked.
- Coach fixes: graduation counts after a reload or leaving to the Park, gold pointers for pieces and squares, Minesweeper hints, and a way back to your draft (PRs #575 to #591).
- Skins and Scrapbook are separate pages. Skins has "Use whole set". The Scrapbook is a 12-page collection log (PRs #584, #586, #589).
- A game-styled dropdown replaces the phone's built-in menus (PR #582).
- The animated Pigeon Set: 12 PixelLab pigeon pieces (PR #585).
- Tests: .test.tsx files now run (PR #583).
- In-game Roadmap with a suggestion box, and Share to Discord for replays and results. Roadmap text lives in `game/src/roadmap.json` (PRs #562, #573, #574).
- Hold My Bread is now Wonderbread. Note: Wonder Bread is a real bread brand and trademark; confirm before release (PR #563).
- Playtest round 9 (log #572): the Park name wraps instead of cutting off, and the graduation tour starts at 1 (PRs #578, #579).
- Coach whistle art: Park Whistle and Tin Whistle (PR #560).
- The tutorial coach: the Pigeon teaches Modifier School (10 lessons) and Chess Basics (10 lessons), with a first-launch question, hints, Graduate titles, one-time tips in bot games, and a hand-off to Tower 1 (PRs #549, #553, #557, #558).
- Sign in with Discord, link Discord or a verified email in Settings > Account, and reset a password by email. Both turn on once you set the secrets (PRs #550, #554).
- Photo avatars are gone. The pigeon is everyone's avatar, guests included online. The Park header shows your pigeon and name, with Discord top-right (PRs #540, #541, #543, #547, #555).
- Discord #updates now gets one daily post with the version number (PR #548).
- Every card name now matches across code and docs, with a test that catches new mismatches (PR #535).
- Park on phones: the Replays crate no longer covers Skins, and the Story tower is bigger (PR #533).
- The Discord feed never links to GitHub (PR #539).
- Design docs: modifier upgrades and the tutorial coach (PRs #532, #534).
- "Join our Discord" link in the game, an automatic #updates feed, and a README Community section (PRs #527, #528, #530).
- pigeonchess.app now goes straight to the game. The landing page is unpublished (PR #529).
- Discord server built: Start Here, News, Community, Play, Feedback (forums for bugs and ideas), Voice and a private Team area. Roles: Developer, Moderator, Playtester. Welcome and rules posts, the game icon, and a permanent invite: https://discord.gg/3NdQH9BHdU
- Sound effects from the Sonniss bundle: 32 trimmed sounds (272 KB) for moves, captures, cards, achievements, clocks and more (PR #523).
- Story animations: Wren's rule card, the phase bell and the pigeon hop. The tutorial card no longer covers the story result card on phones (PRs #520, #522).
- Ten story achievements, and story replays grouped by run (PRs #519, #521).
- Story matches save mid-match, bosses included. Lines, replay links and Wren's count come back after a reload. Only one tab can play a story match (PRs #504, #505, #512 to #516).
- Godot port docs in `docs/godot/` (PR #503, closes #251).
- Godot prep: test game exporter, server version check, Export save in Settings > Account, and a "we are moving" notice that is off (PRs #506 to #509).

### Done 3 Dec

- Bullet Time: 2 uses a game instead of a cooldown. Now 59%, was 74% (PR #498).
- Profile > Titles shows every owned title. Tower 1 gives Bird-Approved (PR #496).
- Gerald's Crown (King piece, Quorum reward), Coo-rporate Gerald (Tower 5) and Goth Gerald are unlockable (PRs #497, #499).
- The ten Tower 5 voters speak in the Flock fight (PR #501).
- Story runs keep their card costs, and card XP goes only to the owner (PRs #493, #494).
- The Park clocktower sign says "Online" (PR #500).
- Towers 2 to 5 playtest: no crashes. Bugs #474 to #477 fixed.
- Tower 5 art: the Full Flock board, new portraits, Gerald's Crown, the murmuration map and credits (PRs #486 to #489).
- Tower titles: On Schedule, Green Fingers, Plenipotentiary and World Champion (PR #483).
- Dev-only story jump for testers: `?story=5:boss` (PR #485).
- Balance: passive cards count as fired for Mastery. Freaky Friday costs 3 (PR #472).
- Towers 2 to 4 are playable and balanced: the Archivist, the Groundskeeper and the Diplomat. Magnus is built.
- Tower 5, the Pigeon Sanctum, is playable: the Flock boss (42%), Magnus, the Full Flock card, Subtitles with Viktor's coo Easter egg, and rewards (PRs #462, #470, #471, #473).
- The ASCII Set, the Terminal board and the Typed Trail move effect, all free (PRs #467, #468). Idea pending: a "Phosphor" Mythic version.
- Round 7 fixes: friend challenge banner, Skins sign, reset notice, landscape phones, result card and the Friends look (PRs #416 to #421).
- An online modifier panel with Mastery flair and Trinkets, and pigeon avatars in banners, chat and Friends (PR #421).
- Server-checked story runs (PRs #423, #424). Duplicate Trinket XP and Viktor's Monocle now work for accounts.
- Specs for Towers 2 to 5 (PR #425).

- Friend-match bugs fixed. The Park menu is the default, and pigeons sweep between screens.
- Gielinor-style cards, the draft fan and a one-tap Draft button.
- Parentheses removed from modifier names. See `docs/status/NAME-REVIEW.md` for the 12 names to review.
- All menus restyled to match the Park, with a smoother park, a grounded clocktower, walking pigeons and a Scrapbook stump.
- Progression is live (`docs/progression.md`): Mastery, Trinkets, the Scrapbook, mixed sets, Mythics, Held by X% and the avatar editor.
- Fair play: player reports, auto flags, a moderator queue and a moderator role.
- Reset my account. ELO is kept.
- Reginald's reviews, the vs-screen and the crayon story map.
- The app icon and web manifest.
- The music manager, plus `docs/audio/music-list.md` with 23 Suno prompts.

## Next up (from your notes, 3 Dec)

- Balance harness: when testing a curse card, also draft random cards with the points the curse gives. Then recheck Imposter Syndrome and Elephant In The Room in 2v1.

### Collection and customization


### Modifiers

- Modifier upgrades, part 2: let the other player leave unrated when a draft or a Tailor's Choice pick stalls online; board looks for each Style. Story opponents' Quirks: done. Mortimer Mole brings Big Board and Geraldine Lone Bird (npcQuirks 2, within 5 points). "Nobody" stays without one: Two Cloaks was too strong, and Tailor's Choice needs an opponent start pick that Story does not have (it changed 6 games in 100, not worth the verify code). See the balance report, "Story opponent Quirks, second try". (Built: tap the Story loadout badge to switch Quirks; Sid's fixed Long Throw, behind `RunRecord.npcQuirks`.)
- Revamp modifier names and balance.
- Review the flagged names in `docs/status/NAME-REVIEW.md`. Parentheses are already gone (PR #378).
- Keep polishing modifier graphics in game, including animation.

### Stats


### Story

- Longer tower sessions: more floors or nodes per tower.
- The upgrade tree screen.

### Look, feel and sound

- Unique battle music for chess matches (needs your Suno tracks).
- Sounds: the owner is finding them with `docs/audio/sfx-list.md`. Each Park object gets its own sound from that list.

### Godot plan (owner decisions, 3 Dec)

- A new GitHub repo for the Godot project. The team edits the text files (`.gd`, `.tscn`, `.tres`), and the owner focuses on sprites and animation with the team's help.
- The cloud team uses headless Godot for tests and builds. A Godot MCP on the owner's computer is optional, once Remote Control works.
- **Board:** a real 3D board you can rotate, tilt and zoom, with 8-direction pixel sprite pieces (Sprite3D billboards). Each piece faces the camera angle. Full 3D models are a later option.
- **Art pipeline:** PixelLab via the API for sprites and animations: 8 directions, idle, hop, capture and check. These are turned into Godot SpriteFrames, with a sprite list and style guide kept current.

### Discord and community (owner ideas, 4 Dec)

- A feedback flow: Discord suggestions become tracked issues, the owner approves them, and the playtester checks bugs.
- A Modifier of the Week poll. (A Modifier of the Week banner, with a Mastery bonus, is built; the poll is not.)
- A Discord role for players who link their account: built, off until you set its three secrets (Waiting on you, step 9).

### Later

- #255: extra game modes. On hold.

## Done recently

- Drag to move.
- Online polish: avatars, chat, names on the turn line.
- Server ELO, ranked and casual games, friends and challenges.
- Draft Random, opponent strip and modifier stats.
- Survey emails (needs your secret).
- Bot fairness, an easier Chick and the new Egg bot.
- Move timer: Bullet, Blitz and Rapid, plus clocks in bot games.
- Faster loading.
- Match replays and share links.
- 40 achievements, the tracker and unlock popups.
- Favorite modifiers.
- Skin and move packs (free).
- 2v1 mode, playable online.
- Crash reporting (admin Errors tab).
- Story mode Tower 1: playable and polished, with names, voices and avatars. Wren is tuned.
- Update-ready pop-up that saves your game before it reloads.
- Park menu with PixelLab art. The sprites are the buttons, with wooden signs.
