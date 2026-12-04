# Open bugs

Last updated: 4 Dec 2026.

## Open

| Issue | Severity | Bug | Who |
|---|---|---|---|
| none | Medium | Possible leak: the hop animation is chosen by the real piece type, not what the viewer sees. An enemy Shell Game cup or masked piece that is really a Pigeon may hop and give itself away. Found by the reviewer. | Builder (next free) |
| #177 | Low | Phone: opening the Moves or Modifiers drawer may hide the bot's back-rank pieces. | Needs a check on a real phone (owner) |

## Fixed in the latest round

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

- Replays of YOU DIED games played before 4 Dec show as unavailable, because the card's rule changed. A rules version in replays would fix it.
- Unstoppable (10 ranked wins in a row) and Tag Team could be farmed with a second account.
- A Discord achievements line that hits the rate limit is dropped, not retried.
- Small landscape phones (667x375): the coach's tour card covers the sideways draft grid.
- Lava squares: the owner sees them in Firefox. The animator missed them in its test browser (Chromium). Check in Chrome before calling it fixed.
- Gerald riding a hopping Pigeon glides instead of hopping.
- Replays keep only the newest 40, so two long story runs can push out older games.
- Dirt Hut: a wall that crumbles a turn late can give Mastery credit to the other player.
- 2v1: two teammates who drafted the same card share each other's Mastery credit, since card events have no seat.
- Credits list Treasure Trove Tango (CC) for music. Update them when the Suno tracks land.
- Replays don't keep clock times per move.
- Abandoned online games get no replay.
- Old saved replays of a Wren match where Margaret was taken in phase 1 may replay differently after the phase rule change.
- On slow phones the bot may search less deeply, which makes Wren easier. Needs a real-phone check.
- One story loadout (Crab Rave + Hopscotch + Twin Telepathy) loses badly to Wren. It may be the test bot misusing the cards.
- A second tab can still tap "Abandon run" while another tab plays the story match. Rare.
