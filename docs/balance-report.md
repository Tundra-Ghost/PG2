# Balance report

## Wren's boss fight (Tower 1, README PR 12)

Run on 2026-12-02 with `pnpm --filter @pigeon-chess/game-core balance:boss` (settings in `packages/game-core/scripts/boss-balance.run.ts`). Every row is 100 games, seeds 1000 to 1099, cap 200 moves. Raw summaries: [balance/wren-boss-runs.txt](balance/wren-boss-runs.txt). The card table further down comes from `balance` and that run rewrites this file, so copy this section back if you rerun it.

**Player proxy.** Viktor is Pigeon at depth 2 that plays a random legal move 5% of the time ("decent player"). 0% is a strong player, 10% a weak one. Bot results are rough signals. Depth 1 and depth 2 disagree, and the slip rate moves results a lot.

| Viktor | Wren | Loadout, relics | Win | Loss | Draw |
|---|---|---|---|---|---|
| Strong (0% slips) | Depth 2 | None | 59% | 34% | 7% |
| Decent (5%) | Depth 2 | None | 42% | 52% | 6% |
| Decent | Depth 2 | Retaliatory Swipe, Hold My Bread, Lawrence | 41% | 51% | 8% |
| Decent | Depth 2 | Did I Do That?, I've Been Waiting, Monument; Crayon of Truth | 50% | 26% | 24% |
| Decent | Depth 2 | Did I Do That?, Crab Rave, Swipe, Bless You; Glue, Margaret's Feather | 41% | 41% | 18% |
| Decent | Depth 2 | Crab Rave, Hopscotch, Twin Telepathy | 17% | 68% | 15% |
| Weak (10%) | Depth 2 | None | 25% | 65% | 10% |
| Weak (10%) | Depth 1 | Four loadouts | 92 to 97% | 1 to 2% | 2 to 6% |

**Findings**
- **Depth.** Depth 1 is a walkover even for the weak proxy. Depth 2 puts a decent player at 41 to 50% on a first try (45 to 66% of decided games). That is under the 55 to 70% target. The draw replay adds about 1 to 3 points. No data setting sits between depth 1 and depth 2.
- **Pillar 2 holds.** Without Pretend Rules (Hatoful Gambit only) Viktor wins 48% (strong) and 36% (decent). The rules move it +11 and +6 points, inside the 15-point limit. The rules slightly favour Viktor: he moves first in every rule window.
- **No rule decides the game alone.** Mean material swing per rule is within 0.8 points for Lava, Bird Friends, Tea, Dance and Freeze Tag. My Horse Can Fly is the swingiest (mean -1 to -2 for Viktor, a 3+ point loss 27 to 40% of the time). But it fires in only about 0.3 games in 1, and taking it out of every deck did not help Viktor (38% vs 42%). Its bad look comes from firing late in long games. Margaret's Turn fires about 0.1 times a game.
- **Phases don't stall, they rush.** No skipped turns, and 3 to 11% of games hit the move cap. Phase 3 starts by a median round of 17, and in 60 to 76% of games because Margaret was captured. Phase 2 lasts a median of 4 rounds and is skipped in about 1 game in 4. So Margaret's Game and Margaret's Turn are rarely seen.
- **Phase numbers barely matter.** Slower phases (phase 2 at 10 lost or round 18, phase 3 at 20 or round 32): 45%. Slower hops in phase 3: 39%. No Horse in phase 3: 40%. All within noise of 42%. Margaret's capture drives the pace, not the thresholds.
- **Armies loadout.** Crab Rave + Hopscotch + Twin Telepathy loses badly (17% decent, 30% strong). This may be the bot misusing those cards. Worth a playtest before trusting it.

**Changes in this PR.** None to Wren's numbers: depth 2 and the current phase data stay. Nothing tested beat noise. Added the boss harness and docs.

**Needs the owner's call**
1. Wren at depth 2 sits under the 55 to 70% target (about 41 to 50% first try). Data can't close the gap. Option: a builder adds a small slip rate for Wren (code change), for example 10%, then this run is repeated.
2. Capturing Margaret starts phase 3 at once, in about 70% of games, so phase 2 is nearly skipped. Option: Margaret's capture moves to the next phase rather than straight to phase 3 (code change).
3. The in-app bot has a 900 ms budget per move. On slow phones Wren's depth 2 can fall back to depth 1, which makes the fight much easier. Worth a check on a real phone.

### Rerun with Wren's 10% slip (2026-12-02, after the #347 playtest)

Owner decisions: Wren plays a random legal move about 1 move in 10 (`WREN_SLIP`, seeded from the game and the ply, the same in the app and the harness), and capturing Margaret moves the fight on one phase instead of straight to phase 3. Same settings as above: 100 games per row, seeds 1000 to 1099, cap 200 moves, no loadout, Wren at depth 2.

| Viktor | Wren | Win | Loss | Draw | Reached phase 3 |
|---|---|---|---|---|---|
| Strong (0% slips) | Depth 2, 10% slips | 68% | 22% | 10% | 93% |
| Decent (5%) | Depth 2, 10% slips | **56%** | 33% | 11% | 94% |
| Weak (10%) | Depth 2, 10% slips | 36% | 53% | 11% | 88% |

- A decent player now wins 56% on a first try, inside the 55 to 70% target (was 42%). A strong player is at the top of it, a weak one below it.
- Draws now cost 1 Composure and replay the fight while Composure remains, so a draw is a second try, not a loss.
- Margaret's capture no longer skips phase 2: nearly every game passes through phase 2 before phase 3.

## The Archivist's boss fight (Tower 2, README PR 10)

Run on 2026-12-03 with `BOSS=archivist pnpm --filter @pigeon-chess/game-core balance:boss` (settings in `packages/game-core/scripts/archivist-balance.run.ts`). Seeds 1000 to 1099, cap 200 moves, no loadout. Viktor is the decent-player proxy: Pigeon depth 2, 5% random moves. The Archivist is Pigeon depth 2 with his real cards; his Scripts come from `writeScript`, the same code the app's worker runs.

| Setting | Archivist | Games | Win | Loss | Draw |
|---|---|---|---|---|---|
| Spec start: 3-move Scripts, rests 2 and 1, Chapter 3 at 16 or round 30 | 5% slips | 100 | 67% | 19% | 14% |
| No mechanic (his fixed cards only) | 5% slips | 100 | 37% | 48% | 15% |
| **Tuned: 2-move Scripts, rests 5 and 4, Chapter 3 at 12 or round 24** | **no slips** | **100** | **47%** | 39% | 14% |
| No mechanic (his fixed cards only) | no slips | 100 | 33% | 60% | 7% |

Shorter tries (about 30 games each, no slips): 2-move Scripts with rests 3 and 2, 58%; 3-move Scripts with rests 4 and 3, 69%; 1-move Scripts, 45%.

- **Why the spec's numbers failed.** Viktor's search knows the Archivist must play his Script, so it sets traps he cannot answer. That is the skill the fight wants, but a 3-move Script made it worth 30 points (Pillar 2 allows 15).
- **Tuned result.** A decent player wins 47% on a first try. Draws (14%) replay the fight, so about 54% clear the boss on the first visit, inside the 50 to 60% target. The mechanic moves the rate by 14 points.
- **Footnotes.** Mean material swing over the 4 plies after each Footnote: Already Happened -0.87, Closing Time -0.61, Rewind -0.54, Second Hand -0.29, Overdue +0.03, The Pendulum +0.02. None is over 1 point.
- **Scripts.** 2.2 completed and 0.24 broken a game. The proxy never tries to break a Script, so real players will break more; that is the main way a person beats the bot's rate.
- Chapter 3 is reached in 98% of games, nearly always by material.
- Follow-up: the 900 ms phone budget can drop the Archivist to depth 1 on slow phones (as with Wren). Worth a check on a real phone.

## The Groundskeeper's boss fight (Tower 3, README item 16)

Run on 2026-12-03 with `BOSS=groundskeeper pnpm --filter @pigeon-chess/game-core balance:boss` (settings in `packages/game-core/scripts/groundskeeper-balance.run.ts`). Seeds 1000 to 1099, cap 200 moves, no loadout. Viktor is the decent-player proxy: Pigeon depth 2, 5% random moves. The Groundskeeper is Pigeon depth 2 with 5% slips and her real cards (The Roomba and Pruning Season).

| Setting | Games | Win | Loss | Draw | Capped |
|---|---|---|---|---|---|
| **Spec numbers: rows of 2/3/2 every 5 rounds, hedges 3 rounds, Summer at 8 lost or round 16, Mushroom at 16 or round 30** | **100** | **45%** | 51% | 4% | 2 |
| No mechanic (The Roomba only, Pillar 2 baseline) | 100 | 54% | 38% | 8% | 4 |

- **Result.** A decent player wins 45% on a first try. Draws replay the fight, so about 47% clear the boss on the first visit, inside the 45 to 55% target. No tuning needed.
- **Pillar 2.** Pruning Season moves the rate by 9 points (54% to 45%), inside the 15-point limit.
- **Hedges.** 13.7 hedges grow per fight on average (14.8 seedlings planted). Her plantings found nowhere to go 0.3 times a fight. 2% of fights hit the 200-move cap (limit 5%).
- **Seasons.** Mushroom Season is reached in 91% of fights (56 by round 30, 35 by material); 8% end in Summer.
- **Trampling.** The proxy tramples only 0.35 seedlings a fight: its search does not see that a hedge is coming, so it never steps on a seedling on purpose. The spec's 2 to 6 is for people. As with the Archivist's Scripts, a player who tramples well should beat the proxy's rate; a playtest should check tramples per fight.

## Card table

Generated by `pnpm --filter @pigeon-chess/game-core balance` on 2026-11-13.
Win rate is for the side that drafted the card. Shared cards affect both sides, so their rate mostly shows noise. Plain chess is the baseline. A card that matches the baseline row exactly never changed a game: the bot does not use it, or it needs another card. Small samples swing by 10 points or more, so treat flags as leads, not verdicts.

Bot: pigeon depth 1. 40 games per card, card side alternating. Cap 160 moves (counts as a draw). Seed 1.

| Card | Name | Scope | Win rate | W | L | D | Capped | Skipped turns | Avg moves | Flag |
|---|---|---|---|---|---|---|---|---|---|---|
| plain chess |  |  | 42% | 8 | 11 | 21 | 2 | 0 | 85 |  |
| MOD-A001 | The Cordyceptic Spread | Shared | 69% | 11 | 5 | 24 | 2 | 0 | 88 | outside 40-60% |
| MOD-A002 | The Floor Is Lava | Shared | 36% | 8 | 14 | 18 | 2 | 0 | 78 | outside 40-60% |
| MOD-A003 | Vent Tiles | Shared | 54% | 13 | 11 | 16 | 3 | 0 | 81 |  |
| MOD-A004 | Winter Is Coming | Shared | 46% | 11 | 13 | 16 | 0 | 0 | 71 |  |
| MOD-A005 | The Storm Closes In | Shared | 47% | 9 | 10 | 21 | 0 | 0 | 59 |  |
| MOD-A006 | This Is My Swamp | Shared | 56% | 9 | 7 | 24 | 4 | 0 | 91 |  |
| MOD-A007 | Gravitational Anomaly | Shared | 50% | 8 | 8 | 24 | 1 | 0 | 80 |  |
| MOD-A008 | Bandersnatch Protocol | Shared | 43% | 10 | 13 | 17 | 0 | 0 | 57 |  |
| MOD-B001 | YOU DIED | Owner | 35% | 8 | 15 | 17 | 1 | 0 | 79 | outside 40-60% |
| MOD-B002 | Distracted Piece | Owner | 8% | 2 | 24 | 14 | 2 | 0 | 79 | outside 40-60% |
| MOD-B003 | No, I Don't Think I Will | Owner | 42% | 8 | 11 | 21 | 2 | 0 | 85 |  |
| MOD-B004 | Heavy Is The Crown | Owner | 47% | 9 | 10 | 21 | 3 | 0 | 86 |  |
| MOD-B005 | 50 First Moves | Owner | 41% | 7 | 10 | 23 | 3 | 0 | 87 |  |
| MOD-B006 | They Were The Traitor | Owner | 0% | 0 | 29 | 11 | 3 | 0 | 74 | outside 40-60% |
| MOD-B007 | Conscientious Objector | Owner | 40% | 8 | 12 | 20 | 2 | 0 | 81 |  |
| MOD-B008 | 7/10 — Too Many Pieces | Owner | 60% | 12 | 8 | 20 | 1 | 0 | 78 |  |
| MOD-C001 | I Hereby Declare | Owner | 53% | 9 | 8 | 23 | 2 | 0 | 87 |  |
| MOD-C002 | Forgive Me, For I Have Moved | Owner | 42% | 8 | 11 | 21 | 2 | 0 | 85 |  |
| MOD-C003 | Did I Do That? | Owner | 74% | 14 | 5 | 21 | 2 | 0 | 84 | outside 40-60% |
| MOD-C004 | Retaliatory Swipe | Owner | 47% | 8 | 9 | 23 | 2 | 0 | 81 |  |
| MOD-C005 | Quiet Quitting | Owner | 42% | 8 | 11 | 21 | 2 | 0 | 86 |  |
| MOD-C006 | FOR THE EMPEROR | Owner | 36% | 5 | 9 | 26 | 2 | 0 | 83 | outside 40-60% |
| MOD-C007 | This Is Necessary | Owner | 42% | 8 | 11 | 21 | 2 | 0 | 85 |  |
| MOD-C008 | I've Been Waiting For This | Owner | 42% | 8 | 11 | 21 | 1 | 0 | 84 |  |
| MOD-D001 | It's Dark And I'm Scared | Shared | 44% | 7 | 9 | 24 | 4 | 0 | 85 |  |
| MOD-D002 | I'm Literally Right Here | Owner | 89% | 17 | 2 | 21 | 6 | 0 | 97 | outside 40-60% |
| MOD-D003 | What's In The Cloud, Bro | Shared | 44% | 12 | 15 | 13 | 2 | 0 | 81 |  |
| MOD-D004 | Known Unknowns | Shared | 46% | 11 | 13 | 16 | 1 | 0 | 86 |  |
| MOD-D005 | Sus | Owner | 56% | 9 | 7 | 24 | 1 | 0 | 76 |  |
| MOD-D006 | Cat Mode | Owner | 42% | 8 | 11 | 21 | 2 | 0 | 85 |  |
| MOD-D007 | Recalculating… | Shared | 42% | 8 | 11 | 21 | 2 | 0 | 85 |  |
| MOD-D008 | Big Beak Is Watching | Shared | 64% | 9 | 5 | 26 | 6 | 0 | 93 | outside 40-60% |
| MOD-E001 | Hatoful Gambit | Owner | 85% | 17 | 3 | 20 | 1 | 0 | 79 | outside 40-60% |
| MOD-E002 | The Small Council | Owner | 88% | 23 | 3 | 14 | 0 | 0 | 74 | outside 40-60% |
| MOD-E003 | Yeah, There Are Three Of Them | Owner | 93% | 13 | 1 | 26 | 0 | 0 | 92 | outside 40-60% |
| MOD-E004 | Equivalent Exchange | Owner | 72% | 13 | 5 | 22 | 4 | 0 | 86 | outside 40-60% |
| MOD-E005 | Twin Telepathy | Shared | 42% | 10 | 14 | 16 | 1 | 0 | 61 |  |
| MOD-E006 | BOY. | Owner | 87% | 20 | 3 | 17 | 1 | 0 | 71 | outside 40-60% |
| MOD-E007 | Reject Queen, Embrace Knight | Owner | 35% | 6 | 11 | 23 | 2 | 0 | 84 | outside 40-60% |
| MOD-E008 | Moneyball | Owner | 100% | 26 | 0 | 14 | 0 | 0 | 64 | outside 40-60% |
