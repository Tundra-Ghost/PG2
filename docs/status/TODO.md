# To-do list

Last updated: 4 Dec 2026. The manager keeps this file current.

## Waiting on you (owner)

0. Turn on "Sign in with Discord" (steps also in `docs/admin.md`):
   1. In the Discord Developer Portal, open Cooper (PigeonChess Bot) > OAuth2.
   2. Under Redirects, add exactly `https://pigeon-chess-server.fly.dev/api/auth/callback/discord` and save.
   3. Press Reset Secret and copy the Client Secret. This is not the bot token, so the bot keeps working.
   4. Run `fly secrets set -a pigeon-chess-server DISCORD_CLIENT_ID=1578264333786423429 DISCORD_CLIENT_SECRET='your-client-secret'`
   5. Try it on your phone: Settings > Account > Sign in with Discord. Please try iPhone Safari too if a friend has one.
0. Review the naming list in `docs/status/NAME-REVIEW.md`. It now has 19 items, 7 of them new (13 to 19).
0. Find sound effects using the checklist in `docs/audio/sfx-list.md`. Start with the P1 rows and pigeon coos. To swap one, edit its line in `game/scripts/build-sfx.mjs` and run it against D:\ZIP again.

1. Turn on the admin dashboard:
   `fly secrets set ADMIN_ACCOUNT_IDS=<your id> -a pigeon-chess-server`
   Your id is in Settings > Account.
2. Turn on email (survey emails and email linking for password resets): set the four SMTP secrets in `docs/admin.md` under "Survey answers by email".
3. Delete the stray branches `claude/fix-178-feed-the` and `fix/park-online-sign` in GitHub > Branches. The manager session cannot delete them.
4. Check on a real phone:
   - #177: does the drawer hide the top row?
   - Does the Wren fight feel too easy on your phone?
5. Make Suno tracks from `docs/audio/music-list.md` and send them to me.
6. Grant moderators: Admin > Moderation > open a player > Make moderator.
7. Discord update feed: in Discord, open #updates > Edit channel > Integrations > Webhooks > "Pigeon Chess Updates" > Copy Webhook URL. Then in GitHub > Settings > Secrets and variables > Actions, add it as `DISCORD_UPDATES_WEBHOOK`.
8. Check PixelLab's and Suno's licenses allow commercial use before release.

## In progress

- **Builder 62:** 2v1 balance run (re-running after a bot-depth fix), then report.
- **Balance analyst:** modifier upgrade gate. Lava 54%, Minesweeper 48%, YEET 54%, Invisibility Cloak 53%, Hatoful Gambit 45% pass. YOU DIED 9% needs a fix.
- **Next, after both:** modifier upgrades (Styles and Quirks).
- **Graphic artist:** Pigeon Set second pass (side views, blocked, Chancellor, Royal Guard, the Pigeon piece) and pictures for Skins and Scrapbook in the list menu.
- **Builder 71:** three more coach lessons: Mastery and Trinkets, Online, and 2v1.
- **Builder 72:** about 15 more achievements, and an opt-in Discord #achievements feed for mega-rare finds and ELO milestones.

### Done 4 Dec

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

### Collection and customization

- Uber-rare skins earned from achievements and collections.
- Avatar frames: a frame around the player's pigeon avatar, earned from achievements, towers and ranked. The avatar already has a frame slot, so this is mostly art and unlocks.

### Modifiers

- Revamp modifier names and balance.
- Review the flagged names in `docs/status/NAME-REVIEW.md`. Parentheses are already gone (PR #378).
- Keep polishing modifier graphics in game, including animation.

### Story

- More coach lessons: Mastery and Trinkets, Online, and 2v1 (listed under More, not written yet).
- Longer tower sessions: more floors or nodes per tower.
- The upgrade tree screen.

### Look, feel and sound

- Unique battle music for chess matches (needs your Suno tracks).
- Sounds: the owner is finding them with `docs/audio/sfx-list.md`. Each Park object gets its own sound from that list.
- Animations on the board.
- Park extras: walking pigeons, night layers, a sun and moon.

### More content


### Godot plan (owner decisions, 3 Dec)

- A new GitHub repo for the Godot project. The team edits the text files (`.gd`, `.tscn`, `.tres`), and the owner focuses on sprites and animation with the team's help.
- The cloud team uses headless Godot for tests and builds. A Godot MCP on the owner's computer is optional, once Remote Control works.
- **Board:** a real 3D board you can rotate, tilt and zoom, with 8-direction pixel sprite pieces (Sprite3D billboards). Each piece faces the camera angle. Full 3D models are a later option.
- **Art pipeline:** PixelLab via the API for sprites and animations: 8 directions, idle, hop, capture and check. These are turned into Godot SpriteFrames, with a sprite list and style guide kept current.

### Discord and community (owner ideas, 4 Dec)

- A feedback flow: Discord suggestions become tracked issues, the owner approves them, and the playtester checks bugs.
- A Modifier of the Week poll.
- A Discord role for players who link their account.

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
