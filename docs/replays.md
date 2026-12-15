# Replays and card rules versions

A replay is a game's seed, its cards and every action, played again through the engine (`packages/game-core/src/replay`). It never stores positions. So when a card's rules change, an old game may not play back under the new rules.

## Shared links

Every finished game can be shared as a link, `/play/replay?id=...`, that opens its replay for anyone, signed in or not.

- An online game's link uses the id the server gave it.
- A bot, local or Story game is sent to the server when it is first shared (`replay:share`, `apps/server/src/sharedReplays.ts`). The server keeps only what a watcher needs (moves, cards, the names shown, the result; no seat, no Story run id). It plays the game back and checks that it ends the way the record says, then keeps it. Its id comes from the game's content, so sharing it again gives the same link. The browser remembers the id for a week (`game/src/replayLinks.ts`).
- Shared games live in their own folder (`shared-replays`) with a 40 MB budget. Over it, the oldest shared games go. They never make room by removing online replays.
- Limits: 10 new shares per player per hour and 40 per day (an IPv6 /64 counts as one player), 300 per hour for the whole server, 64 KB and 1,500 actions per game, names cut to 32 characters.
- A shared copy opened from a link does not count toward "replays watched".
- When the share waits on the server (up to 6 s), the phone or browser may refuse the share sheet or new tab. The player is asked to tap once more, and that tap is instant. If no link could be made, the note says so and the next tap shares without one. Offline, Share to Discord goes out at once without a replay link.
- A screen address that lost its `/play/` part (for example `/replay?id=...`) is moved back into the game folder by the 404 page, keeping the id. Any other missing page goes to the site root, as before.

## Rules versions

Every card starts on rules version 1. A change that alters play gets a new version in `RULE_CHANGES` (`packages/game-core/src/engine/rulesVersions.ts`), with the time it went live and a one-line note.

- **Records keep their versions.** A finished game's record (`MatchRecord.rules`), a saved bot game (`SavedMatch.rules`) and a Story match proof (`StoryMatchProof.rules`) keep the version of each changed card in the game. Live games carry nothing: they always play today's rules.
- **Replays use them.** `replayRecord` passes the versions to `startReplayState`, which puts any older one on `state.rules`. A record's map lists every card above version 1 when it was written, so a changed card missing from it is read as version 1 (`completeRules`). The card reads `rulesVersion(state, card)` and plays its old rule.
- **Old records and saves.** A record, saved game or Story proof from before versions has no `rules`. `ruleCandidates` tries, in order: the versions in force when the game finished and when it started, today's, then every changed card on its first rules (a game played on an old copy of the game after a change). The first that plays is used. The stats backfill replays online games the same way.
- **What players see.** A replay under older rules plays as it was played, with a line: "Played under older rules for YOU DIED." A record this build cannot play (a card removed, or a version from a newer build) says: "This game was played under older rules, and this version of the game cannot play it back."
- **Story runs.** The server replays every match of a run on each sync. A proof names its versions, so a run that spans a change still checks out. The server accepts only versions it knows, and none older than the ones in force when it started the run (`VerifyOptions.startedAt`). A proof with no versions tries `ruleCandidates` from the run's start.

## Changing a card's rules

1. Add a `RULE_CHANGES` entry: the card, the new version, `since` (the time it ships, ISO), and what changed. Use the time you merge, never a later one: a future `since` makes old games and Story proofs without versions replay on the old rule first. A test fails if one is in the future.
2. Keep the old rule in the card behind `rulesVersion(state, ID) < <new version>`. Keep it as small as possible: the old numbers and the old move pool, nothing else.
3. Add a test that a game played under the old version replays with its record, and fails or plays differently under today's rules (see `replay/rulesVersions.test.ts`).
4. Old rules are never offered in new games. They exist only so old games play back.
5. Read the card's Coach lesson (`packages/game-core/data/card-lessons.json`) against the new rule, fix it if needed, and set its `"rules"` to the new version. `cardLessons.test.ts` fails until you do.

## Changes so far

| Card | Version | Since | What changed |
|---|---|---|---|
| YOU DIED (MOD-B001) | 2 | 4 Dec 2026 | The random move comes every 12th move (was every 7th) and never leaves a piece to be taken for free when it can avoid it. |
| Vent Tiles (MOD-A003) | 2 | 6 Dec 2026 | A used vent stays open and shown instead of becoming a shaft that blocks moves. Every non-king piece that moves onto it jumps. |
| Bandersnatch Protocol (MOD-A008) | 2 | 8 Dec 2026 | A move and its mirrored move count as one move for the 50-move rule. Before, the clock ran twice as fast, and games were drawn after about 45 moves in all. |
| Yeah, There Are Three Of Them (MOD-E003) | 2 | 8 Dec 2026 | The owner keeps their Queen and gets one Royal Guard on their third rank. Before, the Queen became a Guard and a second Guard was added. The starting setup is versioned: an old game starts with the old army. |
| The Small Council (MOD-E002) | 2 | 8 Dec 2026 | The owner keeps their bishops; only the knights go, for 10 pawns (8 on the third rank, 2 behind on b and g). Before, knights and bishops went, for 12 pawns. The starting setup is versioned. |
| Slay Queen (MOD-E009) | 2 | 8 Dec 2026 | The Amazon's knight jump lands only on an empty square: it never captures or gives check. Under fog she jumps only to squares she can see. |
| Holy Knight (MOD-E010) | 2 | 8 Dec 2026 | The Archbishop's knight move lands only on an empty square: it never captures or gives check. Under fog it jumps only to squares it can see. |
| BOY. (MOD-E006) | 2 | 8 Dec 2026 | The Berserker's extra capture never takes a King the rules protect (in 2v1: the bot's King or a friend's last King; a spare King can still be taken). Before, it could take the enemy King when the first capture gave check. |
| Hopscotch (MOD-E012) | 2 | 8 Dec 2026 | The Grasshopper keeps its rook moves and can also hop. This Is My Swamp, The Cordyceptic Spread and Monument To Gerald treat its rook moves like a rook's. Moving Day can castle with it. |
| Camouflage (MOD-D015) | 2 | 8 Dec 2026 | Only one of your pieces is hidden at a time, after 6 still moves, and a hidden piece shows when an enemy piece attacks it. Before, every piece that stood still for 4 moves hid, and attacks did not show it. |
| Rubber Banding (MOD-B018) | 2 | 8 Dec 2026 | The lag comes every 12th move (was every 7th), and the piece never snaps back if that would leave one of the owner's pieces free to take when it would not be if the move stood; that lag is then skipped. |
| Moneyball (MOD-E008) | 2 | 8 Dec 2026 | At most 2 drops a game. After the second drop, no more Mercenary Tokens. |
| Did I Do That? (MOD-C003) | 2 | 8 Dec 2026 | The rook move lands only on an empty square: it can no longer capture. |
| Lunch Break (MOD-B016) | 2 | 8 Dec 2026 | Only the rooks (and a Chancellor, Cannon or Grasshopper, which replaced a rook) go to lunch. The Queen keeps working. Before, the Queen went to lunch too. |
| They Were The Traitor (MOD-B006) | 2 | 8 Dec 2026 | The traitor is a knight, bishop or other light piece (Pigeons, the Archbishop, Camels, Elephants, Nightriders, Royal Guards); never the Queen (an Amazon too), a rook (or a Chancellor, Cannon or Grasshopper) or the Bodyguard. A pawn only if none is left. Before, any non-king, non-pawn piece could be picked. |
| Main Character Syndrome (MOD-B010) | 2 | 8 Dec 2026 | The Queen must move at least once every 3 of your moves (was every 4). |
| Equivalent Exchange (MOD-E004) | 2 | 8 Dec 2026 | The Chancellor's knight move lands only on an empty square: it never captures or gives check. Under fog it jumps only to squares it can see. Its rook moves capture as before. |
| Bullet Time (MOD-C016) | 2 | 8 Dec 2026 | 1 use a game (was 2). The Slow Motion Trinket still adds one. Story boss grants (Second Hand) have no use limit, as before. |
| Recalculating… (MOD-D007) | 2 | 14 Dec 2026 | Picking a fake move dot costs the turn (it passes and counts as the move). Before, the player chose again. While a pass is forbidden (in check, a touched piece, Spoiler Alert, a move demand) the player still chooses again. A replay or Story proof applies a recorded fake-dot pick as recorded: which dots were fake depends on what that player was shown. |
| Spoiler Alert (MOD-D019) | 2 | 14 Dec 2026 | A mark is owed only when your Spoiler fires. Each side rolls at the start of its turn with the match's seeded randomness: 10% at first, 5 points more after each roll that misses, back to 10% when one fires. A mark binds the next move only. Before, every move marked the next piece. |
| Known Unknowns (MOD-D004) | 2 | 14 Dec 2026 | At a shift both Blind Spots move to a new place (a spot may still overlap where it was). Before, only Black's had to move; White's could land where it already was. |
| Death And Taxes (MOD-B013) | 2 | 14 Dec 2026 | The tax ends en passant only when it takes the pawn that just stepped two squares. Before, any tax ended en passant, even when another pawn had made the double step. |
| MINE! (MOD-B017) | 2 | 14 Dec 2026 | The seagull ends en passant only when it carries the pawn that just stepped two squares. Before, any carry ended en passant, even when another pawn had made the double step. |
| What's In The Cloud, Bro (MOD-D003) | 2 | 14 Dec 2026 | Timed clouds take turns: the 1st, 3rd, 5th... is Black's, the 2nd, 4th... White's. Before, each timed cloud went to the side that had just moved, nearly always Black. |
| Moneyball (MOD-E008) | 3 | 14 Dec 2026 | Each of your pieces an enemy takes earns a Token, however it is taken: a Berserker or Reject Queen extra capture, a Pigeon hop and a vent jump now count. A piece your own side takes (your own cannon shot) earns nothing. Before, only the move's own capture counted, whoever made it. |
| Hatoful Gambit (MOD-E001) | 2 | 14 Dec 2026 | A Pigeon hop never gives check, and never adds a checker when the King is already in check. The Pigeon picks another square, or stays put. |
| They Were The Traitor (MOD-B006) | 3 | 14 Dec 2026 | A traitor never defects into a check on the King it served: such a piece is not picked, and a marked one that would give check stays loyal while the search starts again. |
| They Were The Traitor (MOD-B006) | 4 | 14 Dec 2026 | The search starts again only once: a second hesitation ends the curse. |
| Conscientious Objector (MOD-B007) | 2 | 14 Dec 2026 | The pacifist attacks nothing: no check, no guarding. |
| This Is My Swamp (MOD-A006) | 2 | 14 Dec 2026 | Abilities that leave the piece in place (FOR THE EMPEROR, Forgive Me, GET OVER HERE!) work from the Swamp at any range. |
| I Hereby Declare (MOD-C001) | 2 | 14 Dec 2026 | An enemy ability is refused only when a piece it moves, pulls or drops lands on or crosses the line. |
| Bandersnatch Protocol (MOD-A008) | 3 | 14 Dec 2026 | The echo must be legal under every other card, or there is none. Demands, a touched piece and a Spoiler mark do not bind it. It runs after every other card's post-move clean-up. |
| Crop Circles (MOD-A019) | 2 | 14 Dec 2026 | A Vent jump never captures a piece inside an active circle. |
| Ctrl+Z (MOD-C015) | 2 | 14 Dec 2026 | After an undo the move list matches the board. Before, the opponent's reply before the undone round dropped out of the list (the board kept it), so cards that count moves could count one short. |
