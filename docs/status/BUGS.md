# Open bugs

Last updated: 8 Dec 2026.

## Open

| Issue | Severity | Bug | Who |
|---|---|---|---|
| #177 | Low | Phone: opening the Moves or Modifiers drawer may hide the bot's back-rank pieces. | Needs a check on a real phone (owner) |
| None yet | Medium | Bandersnatch Protocol (MOD-A008) cannot be balanced yet. With the card on, both depth-2 Pigeon bots stop capturing and stop moving pawns after ply 8, so all 160 games end in a 50-move draw at ply 108 (seeds 7000 to 7159, after the 50-move clock fix). A bot problem, not a balance call. Possible fix: a small push toward pawn moves or progress when no capture is in sight. Numbers: `docs/balance-report.md`, full 1v1 sweep. | Bot work (builder) |

## Fixed in the latest round

- Unstoppable and Tag Team are much harder to farm with a second account: a win only counts against (or with) an account with at least 5 ranked games, at most 2 a day per opponent or partner. Unstoppable also skips an opponent on the same device (a random per-browser id, hashed in memory, never stored). No addresses are used.
- 2v1: card events carry the seat of the friend whose card made them. Mastery and the Stats screen count them per friend, so two teammates who drafted the same card no longer share each other's credit.
- Discord achievements line: a rate-limited post is retried after the wait Discord asks for (at most 3 tries, never over a minute), off the game's path.
- Dirt Hut: a wall that crumbles a turn late now credits only the player who built it, even when both sides drafted the card.
- Hop leak: an enemy cup or masked piece that is really a Pigeon now slides like what it looks like and shows no Hatoful hop ring. It hops again once uncovered.
- Hatoful Gambit hop ring colour (now yellow, reads for colour-blind players) and Style perch timing (hidden during the hop): PR #681.
- Playtest round 10 (log #642): all 13 issues #629 to #641 fixed.
- Story save bugs #510 and #511: PRs #512, #513.
- Towers 2 to 5 playtest bugs #474 to #477: PRs #480, #482, #483, #484.
- Story Towers 2 to 5 playtest (log #478): no crashes. All bosses, Magnus and Subtitles work on phone and desktop.
- Round 7 bugs #407 to #413 are fixed (PRs #416 to #421).
- Playtest round 7 (log #414): no crashes on any screen. The non-match crash from the music manager was fixed in PR #397.
- Friend-match bugs #366, #367 and #368, plus #364 and the update button overlap: PRs #372 and #375.
- Story playtest bugs #337 to #346 are all fixed: PRs #349, #351, #353, #355, #357, #359.

## Known limits (not bugs, noted for later)

- Unstoppable and Tag Team can still be farmed with effort: a second account can reach 5 ranked games, then play from another device or browser.
- Lava squares: the owner sees them in Firefox. The animator missed them in its test browser (Chromium). Check in Chrome before calling it fixed.
- Credits list Treasure Trove Tango (CC) for music. Update them when the Suno tracks land.
- In a browser without Web Locks, a second tab can still tap "Abandon run" while another tab plays the Story match. (Elsewhere a second tab can no longer change a run another tab has moved on.)
- Old saved replays of a Wren match where Margaret was taken in phase 1 may replay differently after the phase rule change.
- On slow phones the bot may search less deeply, which makes Wren easier. Needs a real-phone check.
- One story loadout (Crab Rave + Hopscotch + Twin Telepathy) loses badly to Wren. It may be the test bot misusing the cards.
