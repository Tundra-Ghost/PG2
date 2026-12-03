# To-do list

Last updated: 3 Dec 2026. The manager keeps this file current.

## Waiting on you (owner)

1. Turn on the admin dashboard:
   `fly secrets set ADMIN_ACCOUNT_IDS=<your id> -a pigeon-chess-server`
   Your id is in Settings > Account.
2. Turn on survey emails. The command is in `docs/admin.md` under "GoDaddy mailbox".
3. Delete the stray branch `claude/fix-178-feed-the` in GitHub > Branches. The manager session cannot delete it.
4. Check on a real phone:
   - #177: does the drawer hide the top row?
   - Does the Wren fight feel too easy on your phone?
5. Discord: create the server. We can then add a link in the game and a bot or webhook for updates.
6. Check PixelLab's license allows commercial use before release.
7. Questions on your notes:
   - **"Cards similar to G. S.":** what do you like about Gielinor Survivors' cards? Their look, the level-up picks during a run, or something else?
   - **"Remove parentheses from names":** which names? Modifier names, card names, or player names?
   - **Nightreign-style modifiers:** do you mean each modifier rolls random extra effects, like Nightreign relics? Or that you upgrade them over time?

## In progress

- **Friend-match bugs:** #366 (friend code from chat skips the draft, blank screen), #367 (can't see modifiers on the opponent's turn), #368 ("Join a room first").
- **New menu becomes the default.** The old list stays one tap away.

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
- Remove parentheses from names. See the question above.
- Modifiers that can be modified, like relics in Nightreign. See the question above.
- Keep polishing modifier graphics in game, including animation.
- Cards styled like Gielinor Survivors. See the question above.

### Story

- Longer tower sessions: more floors or nodes per tower.
- Animations for the Pretend Rule banner, the phase bell and Margaret's hop.
- Save story games mid-match. Today, closing the tab restarts the match.
- The upgrade tree screen.
- Story achievements, and grouping story replays.
- A full tutorial coach, instead of inline tips.
- Towers 2 to 5 specs: the Archivist, the Groundskeeper, the Diplomat and the Flock.

### Look, feel and sound

- **Screen transitions:** a flock of pigeons sweeps across the screen between menus.
- **Draft screen:** cards fan out like a hand, and flip when picked.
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

- Discord set-up: a link in the game, and an update feed. Needs your server first.

### Small fixes

- On phones, the "Update ready" button overlaps "New Game".
- #364: the contrast check script sometimes crashes on story and match screens.

### 2v1 (#256)

- Disguise cards (Sus, Masquerade) need a fix before they join 2v1.
- More card batches for 2v1.
- A balance run for 2v1.

### Later

- #251: Godot port docs. Due before the new year. Doing these last so they cover everything.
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
