# Open bugs

Last updated: 3 Dec 2026 (evening).

## Open

| Issue | Severity | Bug | Who |
|---|---|---|---|
| #474 | Medium | Phone: in the Flock fight, the speech box covers Viktor's back rank and blocks taps there. | Graphic artist |
| #475 | Low | Boss notices say their name twice ("Filibuster: Filibuster:"). | Builder 55 |
| #476 | Low | The World Champion profile title is missing. It is only an achievement. | Builder 55 |
| #477 | Low | Desktop: the boss blurb in the match banner shows a sliced third line. | Graphic artist |
| #177 | Low | Phone: opening the Moves or Modifiers drawer may hide the bot's back-rank pieces. | Needs a check on a real phone (owner) |

## Fixed in the latest round

- Story Towers 2 to 5 playtest (log #478): no crashes. All bosses, Magnus and Subtitles work on phone and desktop.
- Round 7 bugs #407 to #413 are fixed (PRs #416 to #421).
- Playtest round 7 (log #414): no crashes on any screen. The non-match crash from the music manager was fixed in PR #397.
- Friend-match bugs #366, #367 and #368, plus #364 and the update button overlap: PRs #372 and #375.
- Story playtest bugs #337 to #346 are all fixed: PRs #349, #351, #353, #355, #357, #359.

## Known limits (not bugs, noted for later)

- Replays don't keep clock times per move.
- Abandoned online games get no replay.
- Old saved replays of a Wren match where Margaret was taken in phase 1 may replay differently after the phase rule change.
- On slow phones the bot may search less deeply, which makes Wren easier. Needs a real-phone check.
- One story loadout (Crab Rave + Hopscotch + Twin Telepathy) loses badly to Wren. It may be the test bot misusing the cards.
- Story games can't be saved mid-match yet. The update pop-up waits until the match ends.
