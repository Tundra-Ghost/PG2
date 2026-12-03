# Open bugs

Last updated: 3 Dec 2026. The manager keeps this file current.

## Open

| Issue | Severity | Bug | Who |
|---|---|---|---|
| #177 | Low | Phone: opening the Moves or Modifiers drawer may hide the bot's back-rank pieces. | Needs a check on a real phone (owner) |

## Fixed in the latest round

- Friend-match bugs #366, #367 and #368, plus #364 and the update button overlap: PRs #372 and #375.
- Story playtest bugs #337 to #346 are all fixed: PRs #349, #351, #353, #355, #357, #359.

## Known limits (not bugs, noted for later)

- Replays don't keep clock times per move.
- Abandoned online games get no replay.
- Old saved replays of a Wren match where Margaret was taken in phase 1 may replay differently after the phase rule change.
- On slow phones the bot may search less deeply, which makes Wren easier. Needs a real-phone check.
- One story loadout (Crab Rave + Hopscotch + Twin Telepathy) loses badly to Wren. It may be the test bot misusing the cards.
- Story games can't be saved mid-match yet. The update pop-up waits until the match ends.
