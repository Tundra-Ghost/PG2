# To-do list

Last updated: 2 Dec 2026. The manager keeps this file current.

## Waiting on you (owner)

1. Turn on the admin dashboard:
   `fly secrets set ADMIN_ACCOUNT_IDS=<your id> -a pigeon-chess-server`
   Your id is in Settings > Account.
2. Turn on survey emails. The command is in `docs/admin.md` under "GoDaddy mailbox".
3. Delete the stray branch `claude/fix-178-feed-the` in GitHub > Branches. The manager session cannot delete it.
4. Pick a direction for the UI overhaul. See `docs/status/UI-OVERHAUL-BRAINSTORM.md`.
5. Check on a real phone:
   - #177: does the drawer hide the top row?
   - Does the Wren fight feel too easy on your phone?

## In progress

### Story mode (#298)

- **Builder 43:**
  - Fix the story bugs listed in BUGS.md.
  - Opponents show their own names, and their lines fit their personalities.
  - A stalemate or draw costs 1 Composure.
  - Capturing Margaret moves the fight one phase forward.
  - Wren makes a small mistake about 10% of the time, then gets a balance re-test.
  - Ease Coach Plover.
  - Shorter card text.
- **Graphic artist:**
  - Character icons for Viktor, Wren, Margaret, Plover, Toby and the other Tower 1 characters.
  - Icons in banners, chat, the map and the run summary.
  - Avatars in dialogue scenes.
  - Wren's boss strip moved beside the board on desktop.

## Next up

### Story

- Animations for the Pretend Rule banner, the phase bell and Margaret's hop (animator).
- Save story games mid-match. Today, closing the tab restarts the match.
- The upgrade tree screen.
- Story achievements, and grouping story replays.
- A full tutorial coach, instead of inline tips.
- Towers 2 to 5 specs: the Archivist, the Groundskeeper, the Diplomat and the Flock.

### 2v1 (#256)

- Disguise cards (Sus, Masquerade) need a fix before they join 2v1.
- More card batches for 2v1.
- A balance run for 2v1.

### Other

- #251: Godot port docs. Due before the new year. Doing these last so they cover everything.
- #255: extra game modes. On hold, per owner.

## Done recently

- Drag to move.
- Online polish: avatars, chat, names on the turn line.
- Server ELO, ranked and casual games, friends and challenges.
- Draft Random, opponent strip and modifier stats.
- Survey emails (needs your secret).
- Bot fairness, an easier Chick and the new Egg bot.
- Move timer: Bullet, Blitz and Rapid, plus clocks in bot games.
- Faster loading: the menu loads in about 0.5 to 1.6 s.
- Match replays and share links.
- 40 achievements, the tracker and unlock popups.
- Favorite modifiers.
- Skin and move packs (free).
- 2v1 mode, playable online.
- Crash reporting (admin Errors tab).
- Story mode Tower 1, playable.
