# To-do list

Last updated: 4 Dec 2026. The manager keeps this file current.

## Waiting on you (owner)

0. Find sound effects using the checklist in `docs/audio/sfx-list.md`. Start with the P1 rows and pigeon coos. To swap one, edit its line in `game/scripts/build-sfx.mjs` and run it against D:\ZIP again.

1. Turn on the admin dashboard:
   `fly secrets set ADMIN_ACCOUNT_IDS=<your id> -a pigeon-chess-server`
   Your id is in Settings > Account.
2. Turn on survey emails. The command is in `docs/admin.md` under "GoDaddy mailbox".
3. Delete the stray branches `claude/fix-178-feed-the` and `fix/park-online-sign` in GitHub > Branches. The manager session cannot delete them.
4. Check on a real phone:
   - #177: does the drawer hide the top row?
   - Does the Wren fight feel too easy on your phone?
5. Make Suno tracks from `docs/audio/music-list.md` and send them to me.
6. Grant moderators: Admin > Moderation > open a player > Make moderator.
7. Discord update feed: in Discord, open #updates > Edit channel > Integrations > Webhooks > "Pigeon Chess Updates" > Copy Webhook URL. Then in GitHub > Settings > Secrets and variables > Actions, add it as `DISCORD_UPDATES_WEBHOOK`.
8. Check PixelLab's and Suno's licenses allow commercial use before release.

## In progress

- **Builder 61:** a "Join our Discord" link in the game, and an automatic update feed to #updates.

### Done 4 Dec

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

### Collection and customization

- A collection log: chess pieces, boards, pigeons and items you have found or unlocked.
- Collected pieces can be used in game.
- Customize your chess set: mix and match pieces from unlocked sets.
- Uber-rare skins earned from achievements and collections.
- A customizable pigeon avatar.

### Modifiers

- Revamp modifier names and balance.
- Make sure all names match everywhere: cards, docs, achievements and admin stats.
- Review the flagged names in `docs/status/NAME-REVIEW.md`. Parentheses are already gone (PR #378).
- Modifier upgrades over time: modifiers level up as you use them, with Nightreign-style relic upgrades. Needs a design doc first: how they level, what changes, and how ranked stays fair.
- Keep polishing modifier graphics in game, including animation.

### Story

- Longer tower sessions: more floors or nodes per tower.
- The upgrade tree screen.
- A full tutorial coach, instead of inline tips.

### Look, feel and sound

- **Screen transitions:** a flock of pigeons sweeps across the screen between menus.
- **Result screen:** Reginald Beak, the critic, gives a one-line review of your game.
- **Story map:** drawn like a child's crayon map in Tower 1, since it is Wren's world.
- **Opponent intros:** a short vs-screen with character portraits before story and ranked matches.
- **Sound design pass:** each menu object makes its own sound.
- Unique battle music for chess matches.
- Animations on the board.
- Animated pigeon chess pieces (sprite list step 3).
- Park extras: walking pigeons, night layers, a sun and moon.

### More content

- More achievements.

### Community


### Small fixes

- On phones, the "Update ready" button overlaps "New Game".
- #364: the contrast check script sometimes crashes on story and match screens.

### 2v1 (#256)

- Disguise cards (Sus, Masquerade) need a fix before they join 2v1.
- More card batches for 2v1.
- A balance run for 2v1.

### Godot plan (owner decisions, 3 Dec)

- A new GitHub repo for the Godot project. The team edits the text files (`.gd`, `.tscn`, `.tres`), and the owner focuses on sprites and animation with the team's help.
- The cloud team uses headless Godot for tests and builds. A Godot MCP on the owner's computer is optional, once Remote Control works.
- **Board:** a real 3D board you can rotate, tilt and zoom, with 8-direction pixel sprite pieces (Sprite3D billboards). Each piece faces the camera angle. Full 3D models are a later option.
- **Art pipeline:** PixelLab via the API for sprites and animations: 8 directions, idle, hop, capture and check. These are turned into Godot SpriteFrames, with a sprite list and style guide kept current.
- #251: the Godot port docs, written for this 2.5D rotatable board. Due before the new year.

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
