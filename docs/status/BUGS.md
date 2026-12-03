# Open bugs

Last updated: 3 Dec 2026 (evening).

## Open

| Issue | Severity | Bug | Who |
|---|---|---|---|
| #407 | Medium | Phone: after an online game, "Report player" is hidden under the achievement toast and the Moves & Chat bar, and the result card top is clipped. | Graphic artist |
| #408 | Medium | An incoming friend challenge only shows inside chat. The friends list just says "In a game". | Builder 49 |
| #411 | Medium | Landscape phone (800x390): the draft shows half a row of cards, and the board doesn't fit. | Graphic artist |
| #409 | Low | The signed-in Friends screen lost the park look, and the unread badge has a dark number on red. | Graphic artist |
| #410 | Low | The Park "Skins" sign opens the Modifier Vault. | Builder 49 |
| #412 | Low | Reset my account works, but shows no confirmation after the reload. | Builder 49 |
| #413 | Low | At 360 wide, a draft card's disabled reason is cut off. | Graphic artist |
| #177 | Low | Phone: opening the Moves or Modifiers drawer may hide the bot's back-rank pieces. | Needs a check on a real phone (owner) |

## Fixed in the latest round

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
