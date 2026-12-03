# Open bugs

Last updated: 3 Dec 2026. The manager keeps this file current.

## Open

| Issue | Severity | Bug | Who |
|---|---|---|---|
| #366 | High | Friend code from chat: the friend (iOS) lands in a game instead of the draft, and the host sees a blank screen. | Builder |
| #367 | Medium | Draft: you can't see board modifiers while it's the opponent's turn. | Builder |
| #368 | Low | An occasional "Join a room first" message while already in a room. | Builder |
| #364 | Low | The contrast check script sometimes crashes on story and match screens. Team tooling, not players. | Next small fix batch |
| (new) | Low | Phone: the "Update ready" button partly covers the left edge of "New Game" during a bot match. It can be dismissed. | Next small fix batch |
| #177 | Low | Phone: opening the Moves or Modifiers drawer may hide the bot's back-rank pieces. | Needs a check on a real phone (owner) |

## Fixed in the latest round

- Story playtest bugs #337 to #346 are all fixed: PRs #349, #351, #353, #355, #357, #359.

## Known limits (not bugs, noted for later)

- Replays don't keep clock times per move.
- Abandoned online games get no replay.
- Old saved replays of a Wren match where Margaret was taken in phase 1 may replay differently after the phase rule change.
- On slow phones the bot may search less deeply, which makes Wren easier. Needs a real-phone check.
- One story loadout (Crab Rave + Hopscotch + Twin Telepathy) loses badly to Wren. It may be the test bot misusing the cards.
- Story games can't be saved mid-match yet. The update pop-up waits until the match ends.
