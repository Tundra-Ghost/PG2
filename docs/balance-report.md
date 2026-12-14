# Balance report

## Watch list: real-player data

Cards that ship where the harness cannot settle them. Recheck each one when real-player win rates are in.

| Card | Why it is watched | Harness reading | Since |
|---|---|---|---|
| They Were The Traitor (B006) | Rules v4 sits on the band's floor; cost is already the curse floor (-3) | 40% ±8 | 2026-12-14 |
| Peer Pressure (B019) | Below the band at the curse floor | 39% ±8 | 2026-12-08 |
| Roll For Initiative (B020) | Held below the band | 37% ±8 | 2026-12-08 |
| Camouflage (D015) | Above the band; the bot never hunts hidden pieces | 78% | 2026-12-08 |
| Shell Game (D014) | Above the band; the bot reads every cup as a pawn | 72% ±8 | 2026-12-08 |

## Wren's boss fight (Tower 1, README PR 12)

Run on 2026-12-02 with `pnpm --filter @pigeon-chess/game-core balance:boss` (settings in `packages/game-core/scripts/boss-balance.run.ts`). Every row is 100 games, seeds 1000 to 1099, cap 200 moves. Raw summaries: [balance/wren-boss-runs.txt](balance/wren-boss-runs.txt). The card table further down comes from `balance` and that run rewrites this file, so copy this section back if you rerun it.

**Player proxy.** Viktor is Pigeon at depth 2 that plays a random legal move 5% of the time ("decent player"). 0% is a strong player, 10% a weak one. Bot results are rough signals. Depth 1 and depth 2 disagree, and the slip rate moves results a lot.

| Viktor | Wren | Loadout, relics | Win | Loss | Draw |
|---|---|---|---|---|---|
| Strong (0% slips) | Depth 2 | None | 59% | 34% | 7% |
| Decent (5%) | Depth 2 | None | 42% | 52% | 6% |
| Decent | Depth 2 | Retaliatory Swipe, Wonderbread, Lawrence | 41% | 51% | 8% |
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
- **Armies loadout.** Crab Rave + Hopscotch + Twin Telepathy loses badly (17% decent, 30% strong). This may be the bot misusing those cards. Worth a playtest before trusting it. Update 2026-12-08: the cause was Hopscotch; see "Hopscotch keeps the rook".

**Changes in this PR.** None to Wren's numbers: depth 2 and the current phase data stay. Nothing tested beat noise. Added the boss harness and docs.

**Needs the owner's call**
1. Wren at depth 2 sits under the 55 to 70% target (about 41 to 50% first try). Data can't close the gap. Option: a builder adds a small slip rate for Wren (code change), for example 10%, then this run is repeated.
2. Capturing Margaret starts phase 3 at once, in about 70% of games, so phase 2 is nearly skipped. Option: Margaret's capture moves to the next phase rather than straight to phase 3 (code change).
3. ~~The in-app bot has a 900 ms budget per move. On slow phones Wren's depth 2 can fall back to depth 1.~~ Fixed 8 Dec: in Story fights the bot now has a fixed budget of positions per move instead of a time (Pigeon 8,000, Magnus 25,000; time is only a safety net), so Wren and every Story opponent reach the same depth on every device. A depth-2 move needs at most about 1,300 positions. Casual bots keep their quick time limits.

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
- Follow-up (fixed 8 Dec): Story fights now use a position budget, not 900 ms, so the Archivist plays at the same depth on every device.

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

## The Diplomat's boss fight (Tower 4, README item 21)

Run on 2026-12-03 with `BOSS=diplomat pnpm --filter @pigeon-chess/game-core balance:boss` (settings in `packages/game-core/scripts/diplomat-balance.run.ts`). Seeds 1000 to 1099, cap 200 moves, no loadout. Viktor is the decent-player proxy: Pigeon depth 2, 5% random moves, and it answers each Treaty by a rule of thumb per Treaty (`diplomatProxyAnswer`: for example, accept a Ceasefire when their pieces have more to take, take the Final Offer only when 6 or more points behind). The Diplomat is Pigeon depth 2 with Poker Face, Sus and Terms. Both bots see only their own seat's view under fog.

| Setting | Games | Win | Loss | Draw | Capped |
|---|---|---|---|---|---|
| Spec start: no slips, Terms | 20 | 20% | 10% | 70% | 0 |
| 10% slips, Terms (old proxy: Final Offer at 3 behind) | 100 | 34% | 18% | 48% | 4 |
| 10% slips, no Terms (Poker Face and Sus only) | 100 | 34% | 51% | 15% | 9 |
| **15% slips, Terms (shipped)** | **100** | **48%** | 20% | 32% | 5 |
| 15% slips, no Terms (Pillar 2 baseline) | 100 | 44% | 42% | 14% | 7 |

- **Tuning.** With no slips a decent player wins about 1 in 5; with 10% about 1 in 3. The Diplomat ships with **15% seeded slips**: a decent player wins **48%** on a first try, inside the 40 to 50% target. A draw replays the fight, so the first visit clears a little more often.
- **Pillar 2.** Terms moves the rate by 4 points (44% to 48%), inside the 15-point limit. Terms mostly turns losses into draws: the Final Offer is an escape hatch.
- **The Final Offer.** 84% of fights reach the Final Offer; the proxy accepts it in 26% of them (target 10 to 30%). With the first proxy rule (accept at 3 points behind) it was 47%, so the rule was made stricter.
- **No Treaty is always right.** Accept rates by Treaty: Diplomatic Immunity 84% (with its Refuse at 1 round; at 2 rounds Accept was always better), Exchange of Prisoners 82%, Trade Embargo 75%, Border Agreement 68%, Ceasefire 47%, Lights Out 47%, The Concession 38%. None is over the 85% limit; Immunity and Prisoners are close and are the first to watch in playtests.
- **Treaties per fight.** 4.8 laid on average. Hard Bargaining starts by material in 54 fights, by round 16 in 40, by refusals in 3 (with answers at rounds 5, 11 and 17, three refusals rarely come before round 16).
- 5% of fights hit the 200-move cap (limit 5%).
- The run was made before the review fixes to Immunity's marks (only pieces the other side can see) and the Border's castling ruling; both are rare and do not move these numbers.

## The Flock's boss fight (Tower 5, README item 27)

Harness: `scripts/flock-balance.run.ts` (`BOSS=flock`). Viktor is the decent proxy (Pigeon depth 2, 5% random moves). The Flock is Pigeon depth 2 with the bloc lean, The Birds and The Vote. 120 games per row unless noted, move cap 200.

| Setup | Viktor wins | Flock wins | Draws | Notes |
|---|---|---|---|---|
| No slips (first try) | 33% | 55% | 12% | Under the 35-45% target |
| Lean margin 80 cp (60 games) | 35% | 55% | 10% | The margin barely matters |
| 5% slips (60 games) | 58% | 35% | 7% | Too easy |
| 3% slips | 53% | 38% | 8% | Too easy |
| **2% slips (chosen)** | **42%** | **45%** | **13%** | In the 35-45% target |
| Pillar 2 baseline: The Birds only, 2% slips | 40% | 48% | 12% | The Vote moves the rate 2 points (limit 15) |
| Capture Doves first (40 games) | 12% | 75% | 12% | |
| Capture Hawks first (40 games) | 20% | 72% | 8% | |
| Capture Crumbs first (40 games) | 28% | 60% | 12% | |

- **Leans matter.** On 12 games with a second search, the lean changed the Flock's move in 65% of Dove-led positions and 47% of Hawk-led ones (target: at least 15%). The Crumbs never led long enough to measure.
- **Sittings.** Most fights reach Full Flock, mostly by round 30 (102 of 120), the rest by material. About 12 Motions are tabled per fight; 0.4 fizzle.
- **Bloc choice.** The proxy "capture this bloc first" plan takes a voter of that bloc whenever it costs at most a pawn. Every such plan does worse than plain play, so no plan is a trap to exploit. Crumbs-first is 16 points above Doves-first on small samples (40 games each), above the 10-point target; worth a rerun with a better proxy before tuning anything.
- No skipped turns. 5 to 10 of 120 games hit the move cap.
- **Still open:** the lean's average cost (target 0.3 pawns or less; the margin allows 0.5), and the strong- and weak-player rates. To run with the screens PR.

## House Rules: full run (Story run shop item 16, 2026-12-05)

This replaces the partial run from earlier today. Every Tower is measured: each Elite rule, each gatekeeper with and without its rule, and each boss with and without its House Rules and with and without the shop.

**How it was run.** `HOUSE_TOWER=<n> HOUSE_ROWS=<rows> HOUSE_GAMES=100 HOUSE_SEED=0 pnpm --filter @pigeon-chess/game-core balance:house`, 10 background jobs (4 at a time, 7000 s cap each), bots as on main today. 100 games a row, seeds 0 to 99, cap 200 plies (a capped game is a draw). Every ending is scored (mate, streak payoff, draws). Rows with the same game number use the same seed, so each "with" row pairs with its "without" row game by game. Raw rows: [balance/house-rules-rows.jsonl](balance/house-rules-rows.jsonl).

Viktor is the decent-player proxy (Pigeon depth 2, 5% random moves), empty loadout, with the **typical shop preset**: Picnic Blanket and Pawn Helmet (not in boss fights) and one Umbrella Napkin a match on his most valuable attacked piece. Opponents use their own Story bot settings.

**Harness changes in this PR.**
- New row `boss-house-noshop`: the boss with its House Rules and no Napkin. Boons are already off in boss fights, so this row against `boss-house` is guard rail 3.
- Tower 5 Tough rows now name a Tough pigeon (Sid or Margaret, by game). Before, Tower 5 looked the opponent up by a made-up map node and found nobody in about half the games.
- Magnus is pinned to depth 4 (`HOUSE_MAGNUS_DEPTH`). With no time limit he searches 6 deep and one game took over 8 minutes. On his live 2.5 s budget he reached depth 5 (sometimes 4) on the build machine, so the harness Magnus is a bit weaker than live on a fast machine and close to live on a phone.

**What did not finish.** The two Magnus gatekeeper jobs hit the 7000 s cap at 57 games (no rule) and 59 games (No Tricks). They were not restarted. Everything else finished at 100 games.

### Win rates by row

| Tower | Opponent | No House Rule | With rule(s) |
|---|---|---|---|
| 1 | Tough (Coach Plover, Street Pigeon) | 45% W, 48% L, 7% D | Blanket Fort 42% W; Imaginary Friend 50% W |
| 1 | Wren (boss) | 54% W, 38% L | Blanket Fort + Crayon Wall 53% W (no shop 52%) |
| 2 | Tough (Blitz Bertrand, Madame Horologe) | 29% W, 61% L | Stopwatch Freeze 26% W; Second Guess 32% W |
| 2 | Reginald Beak (gatekeeper) | 19% W, 73% L | Stopwatch Freeze 14% W |
| 2 | Archivist (boss) | 60% W, 32% L | Overtime 59% W (no shop 55%) |
| 3 | Tough (Mortimer Mole, Mycelia Spore) | 44% W, 44% L | Moss Creep 41% W; Perennial 47% W |
| 3 | Hedge Maze Pigeon (gatekeeper) | 58% W, 33% L | Perennial 51% W |
| 3 | Groundskeeper (boss) | 40% W, 51% L | Graft 40% W (no shop 45%) |
| 4 | Tough (Mr Nobody, Madame Vex) | 29% W, 61% L | Diplomatic Immunity 24% W; Mirror Step 28% W |
| 4 | Reflection (gatekeeper) | 26% W, 64% L | Mirror Step 22% W |
| 4 | Diplomat (boss) | 63% W, 14% L, 23% D | Point of Order 63% W (no shop 61%) |
| 5 | Tough (Sid, Margaret) | 33% W, 56% L | Updraft 38% W; No Tricks 34% W |
| 5 | Magnus (gatekeeper, depth 4, before the 2026-12-07 slip) | 0% W of 57 | No Tricks 0% W of 59 |
| 5 | Flock (boss) | 41% W, 45% L | Murmuration Swap 35% W (no shop 41%) |

### Each rule against the same seeds without it (guard rail 4, cap 5 points)

"Win change" is the paired change in Viktor's win rate; "score change" counts a draw as half a win. The ± is one standard error. With 100 paired games the error is 2 to 6 points, so a single number near 5 is not proof on its own.

| Rule | Where | Games | Win change | Score change | Fires a game | Verdict |
|---|---|---|---|---|---|---|
| Blanket Fort | T1 Elite | 100 | -3 ± 4 | -2 ± 4 | 0.72 | Inside |
| Imaginary Friend | T1 Elite | 100 | **+5** ± 4 | +5 ± 4 | 0.95 | At the edge, and it **helps Viktor** |
| Stopwatch Freeze | T2 Elite | 100 | -3 ± 4 | -5 ± 4 | 0.99 | Inside |
| Second Guess | T2 Elite | 100 | +3 ± 4 | +5 ± 4 | 0.18 | Inside (rarely used) |
| Stopwatch Freeze | T2 gatekeeper | 100 | **-5** ± 4 | **-7** ± 4 | 0.99 | At the edge on wins, over on score |
| Moss Creep | T3 Elite | 100 | -3 ± 6 | -3 ± 6 | 7.6 | Inside |
| Perennial | T3 Elite | 100 | +3 ± 5 | +2 ± 5 | passive | Inside |
| Perennial | T3 gatekeeper | 100 | **-7** ± 4 | **-7** ± 4 | passive | **Over** |
| Diplomatic Immunity | T4 Elite | 100 | **-5** ± 6 | **-8** ± 6 | always on | At the edge, over on score (noisy) |
| Mirror Step | T4 Elite | 100 | -1 ± 2 | -1 ± 2 | 0.40 | Inside |
| Mirror Step | T4 gatekeeper | 100 | -4 ± 2 | -3 ± 2 | 0.61 | Inside |
| Updraft | T5 Elite | 100 | **+5** ± 6 | +5 ± 5 | 0.86 | At the edge, and it **helps Viktor** |
| No Tricks | T5 Elite | 100 | +1 ± 1 | 0 ± 1 | passive | Inside (does almost nothing) |
| No Tricks | T5 gatekeeper | 57 | 0 | 0 | passive | Cannot measure: Magnus wins every game (before the 2026-12-07 slip) |
| Blanket Fort + Crayon Wall | Wren | 100 | -1 ± 5 | +1 ± 5 | 4.0 | Inside |
| Overtime | Archivist | 100 | -1 ± 4 | +1 ± 4 | 0.69 | Inside |
| Graft | Groundskeeper | 100 | 0 | 0 | 0 real | **Does nothing** (bug, below) |
| Point of Order | Diplomat | 100 | 0 ± 2 | 0 ± 2 | 0.33 | Inside |
| Murmuration Swap | Flock | 100 | **-6** ± 4 | **-9** ± 4 | 0.55 | **Over** |

### Out of band, with suggested fixes

- **Perennial at the Hedge Maze Pigeon (-7).** The same rule on Tower 3 Elites is +3, so the gatekeeper's style makes the sapling worth more. Suggested fix: the sapling grows 5 rounds after the capture instead of 3. If the owner would rather not change the rule, give the Hedge Maze Pigeon Moss Creep instead (-3 as an Elite).
- **Murmuration Swap at the Flock (-6, score -9).** Used about every other fight, and it hurts when it lands. Suggested fix: the Flock swaps once per fight, not once per Sitting. Pillar 2 is fine either way (The Vote 2 points plus the swap 6 is 8, limit 15).
- **Stopwatch Freeze at Reginald (-5 wins, -7 score).** Fires in every game. Suggested fix: freeze only a piece whose capture is worth 3 or more (a minor piece or better), so pawn grabs are not frozen. Reginald is already the hardest gatekeeper for the proxy (19% without the rule).
- **Diplomatic Immunity (-5 wins, -8 score, but ± 6).** Same as the partial run. Suggested fix: only the Queen is blocked from taking the marked piece; Rooks may take it. Worth a second 100 seeds before changing, as this row is the noisiest (no game played out the same, since the mark changes the bot's plans from move 1).
- **Imaginary Friend (+5) and Updraft (+5) point the wrong way.** They are enemy powers that help Viktor. The ghost pawn sits on the enemy's own 3rd rank and blocks its own pieces; Updraft pushes a pawn forward where Viktor can win it. Inside the cap, so no change for balance, but the builder may want the ghost on a square that blocks Viktor's lines and Updraft only when the landing square is safe.

### Graft never takes (rules bug for a builder; fixed 6 Dec, see the rerun below)

In 100 Groundskeeper games Graft announced 416 grafts and none grew: every one ended "No room on d5. The graft does not take." The capturing piece is still standing on the pawn's square next round, and the rule only checks that one round. All 100 games played out exactly as without Graft. The player is told "A seedling sprouts there next round" and then nothing happens. Suggested fix: the seedling sprouts the first round in the next 3 that the square is empty, or on an empty square next to it. Then rerun this one row.

### Boss rates with the typical shop (guard rail 3, at most +8)

| Boss | No shop | With shop | Change |
|---|---|---|---|
| Wren | 52% | 53% | +1 ± 6 |
| Archivist | 55% | 59% | +4 ± 4 |
| Groundskeeper | 45% | 40% | -5 ± 4 |
| Diplomat | 61% | 63% | +2 ± 5 |
| Flock | 41% | 35% | -6 ± 6 |

Inside the limit everywhere. Two limits on what this shows: in a boss fight the shop is only the one Napkin (Boons are off there), and the proxy always plays Umbrella. A real player picks their best Napkin, so the real rise will be somewhat higher, but there is room under +8.

### Pillar 2 (boss mechanic plus House Rules, at most 15)

Mechanic shifts come from the boss sections above; House Rule shifts from this run.

| Boss | Mechanic | House Rules | Total |
|---|---|---|---|
| Wren | 6 to 11 | 1 | 7 to 12 |
| Archivist | 14 | 1 | 15 (at the limit) |
| Groundskeeper | 9 | 0 (Graft does nothing) | 9 |
| Diplomat | 4 | 0 | 4 |
| Flock | 2 | 6 | 8 |

The Archivist sits on the limit. When Graft is fixed, recheck the Groundskeeper.

### Magnus

Since today's bot change Magnus (depth 4, weaker than live) beat the proxy in all 116 games, in about 36 plies. No Tricks cannot be measured against that, and it is not a shop problem. But the Tower 5 gatekeeper is now a wall for a decent player with the shop (before the 2026-12-07 slip; see "Story: Magnus, the Tower 5 gatekeeper"). That is for the manager and the owner, with the 2v1 question.

## House Rules rerun after the launch fixes (2026-12-06)

Rerun of the three rows the launch fixes touched, on main with the Graft fix (bud waits for its square to empty) and the owner's tuning (Perennial 5 rounds, Flock swaps once per fight). Same harness and settings as the full run above (`HOUSE_TOWER=<n> HOUSE_ROWS=... pnpm --filter @pigeon-chess/game-core balance:house`), 100 games a row, seeds 0 to 99, so each pair plays the same games with and without the rule. The no-shop boss rows (guard rail 3) were not rerun. Raw rows: [balance/house-rules-rerun-2026-12-06.jsonl](balance/house-rules-rerun-2026-12-06.jsonl).

| Rule | Where | Games | Win without | Win with | Win change | Score change | Before the fix | Verdict |
|---|---|---|---|---|---|---|---|---|
| Graft | Groundskeeper | 100 | 40% | 42% | +2 ± 2 | +1 ± 2 | 0 (never grew) | Inside, now does something |
| Murmuration Swap | Flock | 100 | 41% | 36% | **-5** ± 4 | **-6** ± 4 | -6 / -9 | At the edge on wins, just over on score |
| Perennial | T3 gatekeeper (Hedge Maze Pigeon) | 100 | 58% | 56% | -2 ± 4 | -2 ± 4 | -7 / -7 | Inside |

**Graft.** In 100 fights: 226 grafts left, 70 sprouted (31%), 58 grew into hedges, 153 dried up (the square never emptied within 3 rounds), 3 still waiting when the game ended. No game ever showed a sprout line without a seedling. 73 of 100 fights played out exactly as without Graft: it is live in phase 2 only, and in the rest a hedge rarely changes the result. Before the fix, 0 of 416 grew.

**Murmuration Swap.** Announced once in 95 of 100 fights (before: up to 3 times a fight, about 1.8 a fight on average). The change moved it from -6 / -9 to -5 / -6, inside the ± 4 error of the cap. No further change suggested before launch; worth watching in playtests.

**Perennial at the gatekeeper.** The sapling bud is set in 84 of 100 games. The 5-round wait brought it from -7 to -2, inside the cap.

## Rare Napkin unlocks (first cut check, 2026-12-05)

Thresholds at the time: Eraser 2 finished runs, Rain Check 4, Double Espresso 6, Back From Lunch 10, Promotion Slip for beating Wren. (Since 6 Dec: Back From Lunch 8, owner; and only runs with at least one match count.)

**How long that is.** A finished Tower 1 run took 30 to 45 minutes and later Towers 50 to 100 minutes on the maps of the time (since Dec 2026: 40 to 55 and about 75 to 110). Runs that end early are shorter, so a new player averages about 25 to 35 minutes a run. In this run the proxy beats Wren 52 to 54% of the time and wins 45% of Tower 1 Tough Matches, so a decent player reaches and beats Wren in roughly 1 run in 3 or 4.

| Napkin | Unlock | About when |
|---|---|---|
| Eraser | 2 runs | 1 hour |
| Promotion Slip | Beat Wren | runs 2 to 5 for a decent player |
| Rain Check | 4 runs | 2 hours |
| Double Espresso | 6 runs | 3 hours |
| Back From Lunch | 10 runs (now 8) | 5 to 8 hours; more once runs move to Tower 2 and up |

**Problem: abandoned runs count.** The server adds 1 to `runsFinished` for any run that ends, and an abandoned run ends (`runOver` counts it). A player can start and quit a run 10 times in a few minutes and unlock every run-count Napkin. Suggested fix: count a run only if Viktor played at least one match in it. (Fixed: unlocks read `runsPlayed`.)

**Suggestions**
- Keep Eraser at 2, Rain Check at 4, Double Espresso at 6.
- Back From Lunch at **8**, not 10. The gap from 6 to 10 is 2 to 4 extra hours, and by then most players are on longer Towers.
- Keep Promotion Slip on beating Wren. It is the most situational Rare (needs a pawn on the 6th rank), so an early unlock is fine.
- Fix the abandon count before the shop goes live.

## Trinkets and Mastery (progression plan 15)

Run on 2026-12-03 with `pnpm --filter @pigeon-chess/game-core balance:trinkets` (settings in `packages/game-core/scripts/trinket-balance.run.ts`). Raw results: [balance/](balance/) (`trinkets-*.json`, `mastery-*.json`). The card table further down comes from `balance` and that run rewrites this file, so copy this section back if you rerun it.

**Method.** Each Trinket plays on its card against the same card without it, same seeds, card side alternating, cost-aware like the card table. Bots are deterministic for a seed, so the two runs only split where the Trinket changed something. "Changed" counts those games. Bot results are rough signals.

### Trinket vs base card

Seeds 1000 onward (1000 to 1399 at depth 1, 1000 to 1059 at depth 2). Each cell: card side's win rate without the Trinket, then with it (wins over decided games), and how many games changed result.

| Trinket | Card | Depth 1 (400 games) | Depth 1, eager (400) | Depth 2 (60) | Ability uses a game (d1 / eager / d2) |
|---|---|---|---|---|---|
| Warm Up (6 to 5) | YEET (C009) | 8% to 8%, 0 changed | 7% to 7%, 1 | 57% to 57%, 0 | 0 / 0.5 / 0.15 |
| Short Chain (8 to 7) | GET OVER HERE! (C011) | 6% to 6%, 0 | 0% to 0%, 0 | 46% to 46%, 0 | 0 / 0.6 / 0.08 |
| Long Cloak (10 to 12 rounds) | Invisibility Cloak (D009) | ~~13% to 13%, 0~~ rerun 8 Dec: 13% to 13%, 4 | (no ability) | ~~57% to 57%, 0~~ rerun 8 Dec: 53% to 58%, 3 | n/a |
| Slow Motion (8 to 7) | Bullet Time (C016) | 11% to 11%, 0 | 2% to 2%, 0 | 67% to 65%, 9 | 1.9 / 2.0 / 2.8 to 3.0 |
| Quick Change (7 to 6) | Freaky Friday (C012) | 20% to 20%, 1 | 0% to 3%, 92 (score 5% to 10%) | 61% to 58%, 9 | 0.2 / 17 to 22 / 4.5 to 4.7 |
| Fresh Loaf (6 to 5) | Wonderbread (C013) | 19% to 19%, 0 | 0% to 0%, 20 | 51% to 52%, 38 (260 games) | 0.03 / 26 to 27 / 7 to 9 |
| Running Start (5 to 4) | Leap Of Faith (C010) | 8% to 8%, 0 | 0% to 0%, 0 | 63% to 63%, 0 | 0 / 2.0 / 0.85 |

"Eager" means the card side uses its ability whenever it is ready (best material result first). Bots rarely pick these abilities on their own, so eager play is the upper bound on what a shorter cooldown can do.

**Findings**
- **No Trinket moves its card by more than 5 points.** In normal bot play at most 1 game in 400 changed result at depth 1. At depth 2, Slow Motion and Quick Change each changed 9 games in 60 but moved their card down 2 and 3 points (noise, and the wrong way). Fresh Loaf showed +5.4 points on the first 60 games (49% to 54%), so it got 200 more on seeds 2000 to 2199: over all 260 it is 50.8% to 51.9%, +1 point. None is flagged for the 5-point rule.
- **Quick Change under eager play.** When the bot swaps every time it can (17 to 22 swaps a game), Quick Change changed 92 games in 400 and moved the score by 5 points (win rate 0% to 3%). That player is not real: it throws away its moves and loses almost every game. But it shows Quick Change is the one Trinket that bites when the ability is spammed, because Freaky Friday has many piece pairs to swap. Watch it in playtests.
- **Why so little.** A cooldown only matters when the player wants the ability again before it is ready. At depth 1 bots use these abilities 0 to 2 times a game, so the wait almost never binds. At depth 2 Wonderbread is used 7 to 9 times and Freaky Friday about 4.5, and still nothing moved more than noise. A one-step cooldown gives at most 14% (8 to 7) to 25% (5 to 4) more uses even for a player who fires every time it is ready. Running Start is the biggest relative step.
- **Long Cloak.** *Void, rerun 8 Dec.* The 3 Dec run never gave the cloak its 2 extra rounds: the harness put relics on after the cards started, and the cloak reads its length when it starts. Fixed rerun, same seeds: depth 1, 4 games changed in 400 (13% both); depth 2, 3 changed in 60 (53% to 58%, inside the noise of 60 games). Still small. The depth-2 base reads 53% now, not 57%, because the game has changed since 3 Dec.
- **The 40 to 60% band.** At depth 1 the card+Trinket pairs sit at 6 to 20%. That is the base card, not the Trinket: the bot pays the card's cost in pawns but almost never uses the ability. At depth 2 the pairs sit at 46 to 63%, the same with or without the Trinket. **Bullet Time (67%), Leap Of Faith (63%) are above 60% at depth 2 with or without their Trinket, and Freaky Friday is 61% (58% with Quick Change)**: flagged, but as base-card questions for the card table (60 games is a small sample), not Trinket ones.
- **The bot is the limit.** The bots cannot show what a skilled human gets from a shorter cooldown. A playtest with the Trinkets on is the next real check.

### Mastery pace

Every built card (100) played 60 games at depth 1, seeds 1000 to 1059; XP from `cardGameXp` with the 10-move rule. "Typical" swaps the bot's win rate for 50%. "Skilled" is the card side at depth 2 against depth 1 (30 games each, 12 sample cards across all five categories); it wins nearly every game.

| Player | XP a game | Games to Mastery 5 (160 XP) |
|---|---|---|
| Typical, all cards | 3.9 | **41** |
| Typical, cards that fire or have an ability (65) | 4.5 | 36 |
| Typical, passive cards that never fire (35) | 2.9 | 55 |
| Skilled (12 cards) | 3.9 to 8.0 (mean 5.5) | **29** (20 to 41) |
| Best case (8 XP cap every game) | 8 | 20 |

By category (typical): Board Mutations 36 games, Cursed 39, Active Abilities 40, Fog 43, Asymmetric Armies 49.

**Anti-farming holds.**
- Daily cap: 24 XP a card a day means at least 7 days to Mastery 5, however many games are played. At typical pace the cap starts to bite after about 6 games with one card in a day.
- Short games: games where either side made fewer than 10 moves gave 0 XP (164 of 6000 bot games, 2.7%). Slay Queen (E009) has half its bot games end that fast, so its bot number is not a real pace.
- Resign-farming (play 10 moves, resign) earns 2 to 3 XP a game, less than a real game, and still hits the same 24 a day cap.
- Friend challenges: 3 a day count. A Trinket duplicate (5 XP) shares the day's cap.

**Changes in this PR.** None to Trinket numbers or XP values. Every Trinket is inside the limit, and typical pace is at the 40-game target. The harness gained Trinkets on the card side, a per-side depth, eager abilities and card use per game.

**Needs the owner's call**
1. **Passive cards level slowly** (about 55 games vs 36 for active cards). They can never earn the "fired" bonus. Option (code change): count a passive card as fired in any game where it was in play, or give passive cards +1 "played". Either puts them near 41 games.
2. **Trinkets are very mild.** The bots can't feel them. That fits "small numbers", but players may find them dull. Option: keep them, and playtest before making any stronger.
3. **Effect events are not tied to a side** (known since plan 4). When both players draft the same shared card, both get its fired XP. Small, but worth fixing with the passive-card change.

### Follow-up on the owner's decisions (2026-12-03)

**1. Passive cards (changed).** A card with no ability now counts as fired in every game that counts (`isPassiveCard` in `collection/mastery.ts`). It gets the +1 fired bonus even with no match event; the +1 for firing 3 or more times still needs real events. Cards with an ability (23 built, listed in `ABILITY_CARDS`, kept in step with the registry by a test) are unchanged. Anti-farming, the 8 a game cap and the 24 a day cap are unchanged. The server runs the same `applyMasteryGame`, so server XP matches.

Mastery pace rerun: every built card (100), 60 games at depth 1, seeds 1000 to 1059, typical = bot win rate swapped for 50%, games that do not count left out. Raw: [balance/mastery-d1.json](balance/mastery-d1.json).

| Cards | Games to Mastery 5, before | After |
|---|---|---|
| All (100) | 40 | **37** |
| Passive cards that never fired (28) | 54 | **40** |
| All passive cards (77) | 41 | 37 |
| Cards with an ability (23) | 38 | 38 |
| Ability cards the bot never uses (7: YEET, Leap Of Faith, GET OVER HERE!, Forgive Me, Quiet Quitting, This Is Necessary, Flashlight) | 53 | 53 |

By category after: Board Mutations 34, Cursed 36, Active Abilities 38, Fog 38, Asymmetric Armies 39 (was 36 to 47). The 7 ability cards at 53 are a bot limit: the bot never presses their button. A player who uses the ability earns +1 or +2 a game and lands near 40. Slay Queen (E009) still reads 52 because half its bot games end before move 10.

**2. Trinkets (no change).** They stay mild until playtests.

**3. Depth-2 check on the flagged cards.** Pigeon depth 2 on both sides, cost-aware, cap 160 moves, card side alternating (half White, half Black), new seeds 3000 to 3319. Win rate is wins over decided games; the ± is a 95% range. Raw: [balance/depth2-flagged.json](balance/depth2-flagged.json).

| Card | Cost | Games | Win rate | As White / Black | W-L-D | Ability uses a game | Capped |
|---|---|---|---|---|---|---|---|
| Bullet Time (C016) | 4 | 320 | **73.5%** ±5 | 80% / 68% | 191-69-60 | 3.0 | 46 |
| Bullet Time | 5 (test) | 160 | 72.5% ±8 | 69% / 76% | 100-38-22 | 3.1 | 15 |
| Bullet Time | 6 (test) | 160 | 66% ±8 | 71% / 62% | 90-46-24 | 2.7 | 18 |
| Bullet Time | 4, cooldown 12 (test) | 160 | 70% ±8 | 74% / 66% | 94-40-26 | 2.6 | 19 |
| Bullet Time | 4, cooldown 16 (test) | 160 | 72% ±8 | 75% / 69% | 100-39-21 | 2.4 | 14 |
| Bullet Time | 4, second jump cannot capture (test) | 160 | 67% ±8 | 71% / 64% | 89-43-28 | 2.9 | 22 |
| Leap Of Faith (C010) | 3 | 320 | **50%** ±6 | 63% / 40% | 125-124-71 | 0.7 | 58 |
| Freaky Friday (C012) | 2 | 320 | **66%** ±6 | 62% / 69% | 176-91-53 | 4.4 | 46 |
| Freaky Friday | 3 (test) | 160 | 60% ±8 | 68% / 52% | 79-53-28 | 3.3 | 21 |
| Freaky Friday | 4 (test) | 160 | 52% ±10 | 74% / 41% | 56-51-53 | 5.8 | 46 |

No skipped turns in any game. The harness gives 1 pawn per cost point, rounded up, so 2.5 and 3 play the same here.

- **Leap Of Faith: fine.** The 63% came from 60 games. On 320 it is 50%. No change.
- **Freaky Friday: cost 2 to 3 (changed).** 66% is above 60% even at the low end of its range. Cost 3 brings it to 60% and cost 4 overshoots to 52%. Cost 3 is the smallest step that works. A Rule 07 step is 0.5, but the harness cannot tell 2.5 from 3, so 2.5 is untested. It is still a 3-point card in a budget of 8.
- **Bullet Time: cost cannot fix it.** Cost 5 changes nothing and cost 6 still gives 66%. Reaching 60% by cost would need about 8, the whole draft budget. No cost change. Rule options are below for the owner.
- **Bullet Time: no single tweak works.** A longer cooldown changes little because the bot uses the jump only 2 to 3 times a game. Taking away the capture on the second jump (0 ability captures in those games) still leaves 67%. Most of the edge seems to be the knight's reach for position, not the capture. The cooldown and no-capture rows were tested by patching the harness only; the card is unchanged.
- **Depth 1 disagrees.** At depth 1 these cards sit at 6 to 20% because the bot almost never uses the ability. Depth 2 is the better signal for ability cards. Freaky Friday at cost 3 will read lower at depth 1.

**Changes in this follow-up.** Passive cards count as fired (code, with tests). Freaky Friday costs 3 (was 2) in `data.ts`, its definition and the bible. Nothing else.

**Needs the owner's call**
1. **Bullet Time (74% at depth 2). Done: 2 uses a game, 59% (see below).** Cost cannot fix it (66% at cost 6 of a budget of 8), and neither can cooldown 12 or 16 (70 to 72%) or no capture on the second jump (67%). Options, all rule changes for a builder:
   - **a.** A limited number of uses: 2 per game instead of a cooldown. This targets the repeated repositioning. Not yet tested; I can test it next.
   - **b.** Combine: no capture on the second jump, plus cost 5. Not yet tested together.
   - **c.** Keep it as it is until playtests. The edge may be partly the bot: the opponent has no double jumps of its own to plan around.

   My pick is **a**, tested first, then playtests.
2. **Freaky Friday at 2.5 instead of 3?** Rule 07 prefers 0.5 steps. The harness rounds both to 3 pawns, so only playtests can tell them apart. I applied 3, the tested value.
3. **Effect events are still not tied to a side** (item 3 above). Not part of this change.

### Bullet Time: 2 uses a game (2026-12-03)

The owner picked option **a**. Bullet Time now has 2 uses a game per side, shared by its knights, and no cooldown. Cost stays 4.

Same setup as the depth-2 check above: Pigeon depth 2 on both sides, cost-aware, cap 160 moves, card side alternating, new seeds. Raw: [balance/depth2-bullet-time-uses.json](balance/depth2-bullet-time-uses.json).

| Card | Cost | Games | Win rate | As White / Black | W-L-D | Ability uses a game | Capped |
|---|---|---|---|---|---|---|---|
| Bullet Time, cooldown 8 (before) | 4 | 320 | 73.5% ±5 | 80% / 68% | 191-69-60 | 3.0 | 46 |
| Bullet Time, 2 uses a game (seeds 4000 to 4319) | 4 | 320 | **59%** ±6 | 71% / 51% | 140-97-83 | 1.9 | 74 |
| Bullet Time + Slow Motion, 3 uses (seeds 5000 to 5159) | 4 | 160 | 63% ±8 | 78% / 49% | 85-50-25 | 2.7 | 20 |

No skipped turns.

- **2 uses a game lands in range (59%).** It is the first option tried, so no smaller change was needed. The top of its range still touches 60%, so it is worth a look in playtests.
- **Slow Motion now gives a third use** (it was cooldown 8 to 7, which no longer exists). With it the pair reads 63% on 160 games, close to the 65% the old pair read. Trinkets are Story only and never ranked.
- Story bosses that lend Bullet Time for one move (Second Hand) are not limited and spend no use. Their knight still rests 8 turns after the jump, as before.
- The Oil Can relic no longer touches the drafted card, since it has no cooldown.

## Launch set and Quirks (2026-12-04)

The owner approved the modifier upgrades design (`docs/design/modifier-upgrades.md`). Its gate: no Quirks for a card whose base win rate is outside 40% to 60%. This run checks the 6 launch cards at their current costs and rules, then each Quirk as a variant.

**Setup.** Same as the depth-2 follow-up above: Pigeon depth 2 on both sides, cost-aware (1 point = 1 pawn), cap 160 moves, card side alternating (even seed = White). New seeds 6000 to 6319 for the base cards (320 games each). Quirks ran on seeds 6000 to 6159 (160 games), the same seeds as the base card, so each pair can be compared game by game. "Changed" counts games whose result differs from the base card on the same seed. Win rate is wins over decided games; the ± is a 95% range. Run with `pnpm --filter @pigeon-chess/game-core balance:launch` (settings in `scripts/launch-balance.run.ts`). Quirks are harness-only copies in `scripts/launch-quirks.ts`; the game is unchanged. Raw: [balance/launch-depth2.json](balance/launch-depth2.json).

### Base cards

| Card | Cost | Games | Win rate | As White / Black | W-L-D | Capped | Gate |
|---|---|---|---|---|---|---|---|
| The Floor Is Lava (A002, Shared) | 3 | 320 | 54% ±6 | 51% / 58% | 150-127-43 | 30 | Pass |
| Minesweeper (A014, Shared) | 3 | 320 | 48% ±6 | 48% / 47% | 133-145-42 | 31 | Pass |
| YOU DIED (B001) | -3 | 320 | **9%** ±3 | 7% / 11% | 26-277-17 | 13 | **Fail** |
| YEET (C009) | 3 | 320 | 54% ±6 | 66% / 45% | 125-107-88 | 76 | Pass |
| Invisibility Cloak (D009) | 3 | 320 | 53% ±6 | 56% / 51% | 139-121-60 | 45 | Pass |
| Hatoful Gambit (E001) | 5 | 320 | 45% ±6 | 53% / 37% | 120-149-51 | 34 | Pass |

No skipped turns in any game.

- **Lava (old 36%) and Hatoful Gambit (old 85%) are in band.** The old numbers came from 40 games at depth 1 with no cost compensation. Both pass the gate. No change.
- **Lava and Minesweeper are Shared.** They change the game for both sides alike and get no compensation pawns, so the drafter's true edge is zero. Their rows (and their Quirk rows) can only show noise around 50%.
- **YEET is barely used.** The bot shoves 0.24 times a game. Its 54% is mostly the card side's position, not the ability.
- **YOU DIED is far out of band at 9%.** At depth 2 a random move every 7th move loses a piece most of the time, and 3 extra pawns do not cover it. At depth 1 it read 35% because the bots blunder anyway.

### YOU DIED: fixes tested

All on seeds 6000 to 6159 (160 games). "Safe" means that after the random move, none of the owner's pieces can be taken for free (undefended, or attacked by a cheaper piece), when such a move exists. This checks every piece, not only the one that moved, so it often turns the random move into a rescue.

| Version | Cost | Win rate | W-L-D |
|---|---|---|---|
| Every 7th, as built | -3 | 9% (320 games) | 26-277-17 |
| Every 7th | -5 (test) | 11% ±5 | 16-135-9 |
| Every 10th | -3 | 16% ±6 | 24-122-14 |
| Every 7th, safe | -3 | 26% ±7 | 36-103-21 |
| Every 10th, safe | -3 | **36%** ±8 | 49-86-25 |
| Every 14th, safe | -3 | 33% ±8 | 46-94-20 |

- **Cost cannot fix it.** Cost -5 moves it 2 points. Reaching 40% by cost would take far more than the 6 extra pawns the harness can place.
- **The damage is the hung piece, not the lost move.** Making the move safe adds 17 points; making it rarer adds 7. Safe plus every 10th is the best tested (36%), still below 40%, though its range reaches 44%. Every 14th is no better than every 10th, so the rest is the lost tempo and the compensation model.
- **No change applied.** No cost lands in range. Recommendation for a builder: make the random move safe (after the move, none of the owner's pieces can be taken for free, when such a move exists) and play it every 10th move, then rerun. If that still reads under 40%, the owner should re-rate it as curse 4 (cost -4) or accept it as a Story-only curse. Until the base is in band, **YOU DIED gets no Quirks**.

### Quirks vs base card

Flag: the Quirk moves the card side's win rate by more than 5 points from the base card on the same seeds (this run's rule). The design doc's own pass mark is 3 points; with 160 games the noise on a difference is about ±8 points when most games change, so a single run cannot prove a 3-point rule. Treat flags as leads.

| Card | Quirk | How it was modelled | Win rate | Base, same seeds | Change | Games changed | Flag |
|---|---|---|---|---|---|---|---|
| Lava | Slow Burn | Moves every 4, 5 tiles | 49% | 53% | -5 | 97 | |
| Lava | Rising Heat | 3 tiles, 5 after 15 rounds | 40% | 53% | -13 | 100 | Flag (Shared: noise) |
| Lava | Cool Shoes | First piece of each side to land on lava lives; tile goes out | 46% | 53% | -7 | 91 | Flag (Shared: noise) |
| Minesweeper | Flag It | Not modelled: needs a square picker and a bot that uses it | | | | | |
| Minesweeper | Big Board | 6 mines, 3 a half. Pass clues not modelled (information only) | 45% | 46% | -1 | 98 | |
| Minesweeper | Late Bloom | Mines placed after 6 rounds (12 moves in total) | 45% | 46% | -1 | 99 | |
| YOU DIED | Second Bonfire | Every 5th, safe | 28% | 9% | **+19** | 71 | **Flag: curse hurts less** |
| YOU DIED | Marked Hollow | Pick a piece, then one of its moves. The one-move warning is not modelled (bots do not plan around it) | 6% | 9% | -3 | 38 | |
| YOU DIED | Pawn Hollow | Every 5th, a pawn move when one exists | 6% | 9% | -3 | 36 | |
| YOU DIED | (every 5th, no other change) | Reference for Pawn Hollow | 3% | 9% | -6 | 33 | |
| YEET | Long Throw | 2 squares if both empty (always 2 when possible), cooldown 7 | 54% | 52% | +2 | 6 | |
| YEET | Follow Through | Rook steps in; no shove if it would be in check or on lava. Castling rights are not removed (0.07 shoves a game, so no effect) | 50% | 52% | -2 | 8 | |
| YEET | Side Arm | Sideways shove, never onto lava | 52% | 52% | 0 | 9 | |
| Cloak | Tailor's Choice | For bots, the same as an 8-round cloak (bots pick at random) | 52% | 50% | +2 | 14 | |
| Cloak | Short Cloak, Long Shadow (dropped 4 Dec) | 8 rounds. The missing log line is not modelled (bots do not read the log) | same run as above | | | | |
| Cloak | Two Cloaks | 2 pieces, 5 rounds, any move of the piece breaks it | 46% | 50% | -4 | 99 | |
| Hatoful | Carrier Pigeon | Hops never capture; the hop square is picked by a simple rule (safe square nearest the centre), standing in for the owner's pick | 59% | 47% | **+12** | 100 | **Flag** |
| Hatoful | Carrier Pigeon, every 6 rounds (test) | As above, hops every 6 rounds | 56% | 47% | **+9** | 106 | **Flag** |
| Hatoful | Homing | Every 4 rounds; a hop never goes further from its own back rank | 48% | 47% | +1 | 110 | |
| Hatoful | Lone Bird | One Pigeon (the queen-side knight), hops every 3 rounds | 54% | 47% | **+8** | 106 | **Flag** |
| Hatoful | Lone Bird, every 4 rounds (test) | As above, hops every 4 rounds | 51% | 47% | +5 | 107 | |

**Findings**
- **Lava's flags are noise.** Lava is Shared and symmetric, and the card side alternates colour, so no Quirk can favour the drafter. Nearly every game changed result (91 to 100 of 160), so the difference is two noisy runs, not an edge. No change suggested. A better Lava check is draws and game length, or the combos with YEET and GET OVER HERE!, which this run did not cover.
- **Second Bonfire breaks the curse rule.** It makes YOU DIED hurt much less (+19), even at every 5th move. The design says such a Quirk is cut. It is also close to the base-card fix above, so if the safe move becomes the base rule, Second Bonfire has nothing left to do. Cut it, or replace it.
- **Marked Hollow and Pawn Hollow keep the curse's bite** (-3 each), so they pass the curse rule in this model. But at the same pace, Pawn Hollow hurts a little less than every 5th move alone (6% vs 3%); it only stays below the base card because it comes more often. Both wait on the base fix anyway.
- **Carrier Pigeon is too strong (+12).** The design's own fallback, every 6 rounds, still reads +9. Even a plain rule beats random hops by a lot; a person picking will do better. Suggest every 8 rounds, or keep it out of v1 (it needs the picker anyway).
- **Lone Bird is strong (+8).** At every 4 rounds it reads +5, on the line. Suggest "every 4 rounds" in its text.
- **YEET's Quirks change almost nothing** (6 to 9 games of 160) because the bot rarely shoves. The bot cannot judge them. Long Throw with Lava needs a combo run or a playtest.
- **Cloak's Quirks are in range.** Two Cloaks changed most games but moved the rate only -4.
- **Not modelled:** Flag It (picker and bot use), Big Board's pass clues, the one-move warning of Marked Hollow, the log line of Short Cloak, Long Shadow (since dropped), and a real player's pick for Tailor's Choice and Carrier Pigeon.

**Changes in this run.** None to cards or costs. The harness gained `balance:launch` and the Quirk variants (harness only).

**Needs the owner's call**
1. **YOU DIED (9% at depth 2).** Cost cannot fix it. Best tested rule: the random move is safe and comes every 10th move (36%). Options: **a.** build that and rerun; **b.** a, plus re-rate to curse 4 (cost -4) if it still reads low; **c.** keep it as is and accept it is a strong-player trap. My pick is **a**. *Answered: the owner picked a. Built as every 12th, see below.*
2. **Second Bonfire.** Cut it (it makes the curse hurt less), or replace it after the base fix. *Now the base rule, so it is cut.*
3. **Carrier Pigeon and Lone Bird.** Carrier Pigeon every 8 rounds (or out of v1), Lone Bird every 4 rounds. Both need a recheck after the change.

### YOU DIED: safe move built (2026-12-04)

The owner picked the safe random move as the base rule. It is now built in the game (`leavesPieceHanging` in `you-died.ts`), and the harness variants use the same check. Same setup as above: depth 2, cost-aware, cap 160 moves, card side alternating, 320 games a run.

| Version | Cost | Seeds | Games | Win rate | As White / Black | W-L-D |
|---|---|---|---|---|---|---|
| Safe, every 10th | -3 | 6000 | 320 | 36% ±6 | 36% / 36% | 102-178-40 |
| Safe, every 10th | -4 (test) | 6000 | 320 | 39% ±6 | 42% / 36% | 108-168-44 |
| **Safe, every 12th (built)** | -3 | 6000, 6320 | 640 | **39%** ±4 | 40% / 39% | 220-338-82 |
| Safe, every 12th | -4 (test) | 6000 | 320 | 39% ±6 | 41% / 38% | 109-168-43 |
| Safe, every 14th | -3 | 6000 | 320 | 36% ±6 | 39% / 32% | 99-179-42 |

No skipped turns. Draws are mostly games that hit the move cap.

- **Built: safe, every 12th, cost -3.** It is the best measured version. The first seed read 41%; the second read 38%, so the honest number is 39%, just under 40%.
- **Small steps do not reach the band.** Every 10th to 14th and cost -3 or -4 all land between 36% and 41%, inside each other's noise. What is left is the lost move itself and the compensation model.
- **Cost beyond -3 is the owner's call.** The curse pricing table stops at -3, so -4 or more means re-rating it as curse 4. A 1-point step moved it only about 3 points.
- **Gate:** YOU DIED still gets no Quirks.

## Respawn, Whack-A-Mole and the capture streak (2026-12-04)

Checks for `docs/design/tactical-nuke.md` sections 2 and 7.

**Setup.** Pigeon depth 2 on both sides, cap 160 moves (counts as a draw), card side alternating (even seed = White), seeds 1 to 200. 200 games per row. The capture streak is on in every game (`withStreak(state, 'on')`), and a bot with the payoff ready presses it at once (`botPayoffMove`). No game reached 25, so every game played exactly as the normal harness plays it (checked game by game on 20 seeds). Win rate is wins over decided games; the ± is a 95% range. Throwaway scripts, not in the repo; the -2 and -1 prices changed the catalog in memory only.

### Card prices (cost-aware: 1 point = 1 pawn)

| Row | Cost | Extra pawns | Win rate | W | L | D | Capped | Skipped turns | Avg moves | Flag |
|---|---|---|---|---|---|---|---|---|---|---|
| Plain chess | | | 43% ±7 | 74 | 99 | 27 | 22 | 0 | 93 | |
| Respawn (E021, Shared) | 2 | 0 (shared) | 44% ±8 | 74 | 94 | 32 | 21 | 0 | 101 | |
| Whack-A-Mole (B021) | -3 | 3 | 49% ±8 | 70 | 73 | 57 | 47 | 0 | 109 | |
| Whack-A-Mole at -2 | -2 | 2 | 39% ±8 | 59 | 92 | 49 | 39 | 0 | 107 | outside 40-60% |
| Whack-A-Mole at -1 | -1 | 1 | 46% ±8 | 66 | 79 | 55 | 15 | 0 | 100 | |
| Whack-A-Mole, no pawns | (-3) | 0 | 46% ±8 | 77 | 91 | 32 | 22 | 0 | 99 | |

- **Respawn: in range.** Shared, so no pawns, and the row mostly shows noise. It fired about 4 times a game.
- **Whack-A-Mole: keep -3 for now.** -3 lands at 49%. The -2 row dips to 39%, but -1 reads 46%, so the three prices sit inside each other's noise. With no pawns at all the owner still wins 46%, close to plain chess: the bot barely feels the curse (about 3 pop-ups a game, on the receiver's own second rank). If a 1,000 game run confirms that, raise it in 0.5 steps toward -2.
- **Draws.** Whack-A-Mole games hit the cap more often (47 of 200 at -3, against 22 in plain chess). At -1, 40 games ended by a draw rule. No skipped turns anywhere, so no sign of a softlock.

### How often the payoff happens

Streak on, no compensation pawns. The card side holds the cards. 200 games per row.

| Setup | Max streak (card side / other) | Games with a best streak of 9 or more | Reached 25 | Payoffs |
|---|---|---|---|---|
| Plain chess | 8 / 9 | 1 | 0 | 0 |
| Respawn | 9 / 9 | 3 | 0 | 0 |
| Whack-A-Mole on one side | 10 / 7 | 3 | 0 | 0 |
| Respawn plus Whack-A-Mole | 12 / 11 | 4 | 0 | 0 |
| Mismatch: Magnus depth 2 (holds both cards) vs Pigeon depth 1 | 16 / 2 | 23 | 0 | 0 |

The cost-aware Whack-A-Mole rows above (600 more games) peaked at 14. Over 1,600 games no side got past 16. The median best streak was 3 to 4 in every setup. In the mismatch Magnus won all 200 games, in 32 moves on average: it mates long before it runs out of targets. 200 games cannot confirm or rule out the design's guess of about 1 in 1,000 for Respawn plus Whack-A-Mole, but bots never came within 9 captures of 25. No payoff happened, so the "already winning at the 25th capture" check had nothing to measure.

## 2v1 tuning (2026-12-04)

The first 2v1 run had the bot winning all 100 no-card games. This section tests ways to tune the mode. When it ran, every option was a harness setting only. The owner then picked one bot queen, which is now the live start: see "2v1 cards with one bot queen" below.

**How it was run.** `pnpm --filter @pigeon-chess/game-core balance:2v1` with the new harness settings (see `packages/game-core/scripts/twoVsOne-balance.run.ts`). Both friends and the bot search 2 moves deep, with the fixed harness (the bot gets its full search). Each option row is 100 or 200 games, in chunks of 25 with seeds 1 to 200. Card rows are 100 games, in chunks of 50 with seeds 1 to 100. A game that reaches 400 moves is a draw. With 100 games a rate can swing about 10 points. Raw rows: [balance/2v1-tuning-rows.jsonl](balance/2v1-tuning-rows.jsonl).

The 2v1 turn order is fixed (A, Bot, B, Bot), so there is no second seat order to swap. "Both sides" here means each card drafted by Friend A and, separately, by the bot.

### Options tested, no cards

The target is the friends winning about 45% to 55%.

| Option | What changes | Games | Friends win | Bot wins | Draws | Avg moves |
|---|---|---|---|---|---|---|
| Old start (two bot queens) | Nothing | 100 | 0% | 100% | 0% | 87 |
| Bot army: no rook | Rook on l8 removed | 100 | 2% | 96% | 2% | 112 |
| **Bot army: one queen** | **Queen on j8 removed** | **200** | **41.5%** | **55.5%** | **3%** | **107** |
| Bot army: one queen, one rook | j8 and l8 removed | 200 | 60.5% | 38% | 1.5% | 103 |
| Bot army: one queen, one bishop | i8 and j8 removed | 200 | 56.5% | 42.5% | 1% | 63 |
| Bot army: one queen, one knight | j8 and k8 removed | 100 | 12% | 81% | 7% | 125 |
| Bot army: one queen, one pawn | j8 and l7 removed | 100 | 0% | 100% | 0% | 78 |
| Bot army: one queen, two pawns | j8, a7 and l7 removed | 100 | 0% | 100% | 0% | 47 |
| Bot army: no queens | d8 and j8 removed | 100 | 89% | 10% | 1% | 86 |
| Bot searches 1 deep | Friends still 2 deep | 100 | 60% | 25% | 15% | 125 |
| One queen, bot 1 deep | Both | 100 | 68% | 18% | 14% | 123 |
| Random drafts, 8 and 12 points | Every seat drafts at random (today's budgets) | 100 | 16% | 80% | 4% | 105 |
| Random drafts, 8 and 8 | Bot budget cut to 8 | 100 | 14% | 84% | 2% | 94 |
| Random drafts, 12 and 8 | Friends 12 each, bot 8 | 100 | 12% | 84% | 4% | 96 |
| One queen, random drafts 8 and 12 | Both | 100 | 26% | 70% | 4% | 107 |
| One queen, random drafts 8 and 8 | Both | 100 | 21% | 74% | 5% | 112 |
| One queen and rook, random drafts 8 and 12 | Both | 100 | 35% | 58% | 7% | 113 |

Not tested: **revive cost** and the **HP threshold**. The harness cannot change them with a setting. A friend goes out at exactly 0 HP (`engine/elimination.ts`), and revive has no cost to change. Testing them needs an engine flag first.

Main turned on the capture streak in 2v1 during this work. A recheck of the one-queen row with it on (seeds 1 to 100) gave the same 100 results, game for game, so the numbers above still hold.

### What the numbers say

- **The bot's queens are the whole gap.** One queen less moves the friends from 0% to 41.5%. Both queens less moves them to 89%. A rook less does almost nothing.
- **Budgets barely matter.** With random drafts, changing the budgets moved the friends only between 12% and 16%. Budget is a weak lever. Cards in random drafts help the bot more than the friends: with one queen removed, random drafts drop the friends from 41.5% to 21% to 26%.
- **Small army changes can flip a game.** Removing one pawn as well as the queen took the friends from 41.5% to 0%, because it opens a file for the bot's rook. Removing a knight took them to 12%. So the next-closest options are fragile. The queen-and-bishop row hits 56.5%, but its games are short (63 moves), which looks like a mating pattern the 2-deep friends found, not a fair fight.
- **Bot depth 1** gives the friends 60% with the full army and 68% with one queen less. That fits an easy bot level.
- **Bots, not people.** Two 2-deep bots are a weak stand-in for two people who talk to each other. Real friends may do better than these numbers.

### Recommendation

**Done (owner approved):** the bot now starts without its j8 queen.

**Remove one bot queen (j8).** The bot keeps 23 pieces, one queen, two rooks, four knights and three bishops. It changes the owner's rules least: one piece, and no change to HP, revive, turn order or budgets. The friends win 41.5% over 200 games. That is inside the doc's 40% to 60% target, a little under the 45% to 55% aim. The two-piece options are further from 50% or look fragile.

For bot levels: keep the depth-2 bot as the normal level and use depth 1 as an easy level (friends about 60% to 70%).

Watch out: with cards, the friends drop back to about 25%. Once the owner picks an army, the next lever is the bot's card count or budget in 2v1, tested with drafts on.

### Cards with one bot queen removed

Superseded: the full run is in "2v1 cards with one bot queen" below. It includes every row that was here.

## 2v1 cards with one bot queen (2026-12-04)

The owner approved removing the bot's j8 queen, and it is now the live 2v1 start (`modes/twoVsOneSetup.ts`). This is the rerun of every card offered in 2v1 on that start.

**How it was run.** Same harness and settings as the tuning run: both friends and the bot search 2 moves deep, a game that reaches 400 moves is a draw. Each card row is 100 games, seeds 1 to 100, once drafted by Friend A ("friend") and once by the bot. The run was split across several machines with `packages/game-core/scripts/twoVsOne-lanes.sh` (4 lanes, resumes after a restart). The harness is deterministic: the 3 rows rerun first matched the tuning run game for game, so 7 cards fully run there on this same start are reused (marked †). Raw rows: [balance/2v1-one-queen-rows.jsonl](balance/2v1-one-queen-rows.jsonl).

**Baseline, no cards.** 200 games (seeds 1 to 200): friends 41.5%, bot 55.5%, draws 3%, 107 moves on average. Same as the tuning run.

**Read the card rows against seeds 1 to 100.** On those seeds alone, no cards gives friends 40%, bot 58%, draws 2%. So a friend row at 40% or a bot row at 58% is "no change", and "vs no card" is the drafting side's rate minus that. A row of exactly 40/58/2 with the same game length means the card never changed a game ("no effect"): the bots do not use it, or it needs a situation they never reach.

⚠ marks a drafting side outside 40% to 60%. With 100 games a rate can swing about 10 points, so a flag within 10 points of no change is a lead, not a verdict. Skipped turns are not tracked by the 2v1 harness. Draws stay at 7% or less, and no row shows a softlock.

| Card | Cost | Drafted by | Games | Friends win | Bot wins | Draws | Drafting side wins | vs no card |
|---|---|---|---|---|---|---|---|---|
| 7/10 — Too Many Pieces | 0 | friend | 100 | 40% | 58% | 2% | 40% | no effect |
| 7/10 — Too Many Pieces | 0 | bot | 100 | 40% | 58% | 2% | 58% | no effect |
| BOY. ⚠ | 4 | friend | 100 | 28% | 69% | 3% | 28% | -12 |
| BOY. ⚠ | 4 | bot | 100 | 36% | 62% | 2% | 62% | +4 |
| Camouflage | 3 | friend | 100 | 43% | 54% | 3% | 43% | +3 |
| Camouflage ⚠ | 3 | bot | 100 | 0% | 100% | 0% | 100% | +42 |
| Cat Mode | 1 | friend | 100 | 40% | 58% | 2% | 40% | no effect |
| Cat Mode | 1 | bot | 100 | 40% | 58% | 2% | 58% | no effect |
| Conscientious Objector ⚠ | -1 | friend | 100 | 35% | 64% | 1% | 35% | -5 |
| Conscientious Objector | -1 | bot | 100 | 37% | 59% | 4% | 59% | +1 |
| Crab Rave | 3 | friend | 100 | 41% | 58% | 1% | 41% | +1 |
| Crab Rave ⚠ | 3 | bot | 100 | 2% | 96% | 2% | 96% | +38 |
| Did I Do That? † | 3 | friend | 100 | 42% | 56% | 2% | 42% | +2 |
| Did I Do That? ⚠ † | 3 | bot | 100 | 0% | 100% | 0% | 100% | +42 |
| Elephant In The Room ⚠ † | -3 | friend | 100 | 36% | 61% | 3% | 36% | -4 |
| Elephant In The Room ⚠ † | -3 | bot | 100 | 67% | 29% | 4% | 29% | -29 |
| Equivalent Exchange | 5 | friend | 100 | 44% | 52% | 4% | 44% | +4 |
| Equivalent Exchange ⚠ | 5 | bot | 100 | 35% | 65% | 0% | 65% | +7 |
| Everyone Has A Price | 5 | friend | 100 | 40% | 58% | 2% | 40% | +0 |
| Everyone Has A Price | 5 | bot | 100 | 39% | 59% | 2% | 59% | +1 |
| Forgive Me, For I Have Moved | 3 | friend | 100 | 40% | 58% | 2% | 40% | no effect |
| Forgive Me, For I Have Moved ⚠ | 3 | bot | 100 | 2% | 98% | 0% | 98% | +40 |
| Freaky Friday | 3 | friend | 100 | 42% | 57% | 1% | 42% | +2 |
| Freaky Friday | 3 | bot | 100 | 41% | 58% | 1% | 58% | +0 |
| Get Off My Lawn | 3 | friend | 100 | 40% | 58% | 2% | 40% | +0 |
| Get Off My Lawn | 3 | bot | 100 | 39% | 60% | 1% | 60% | +2 |
| GET OVER HERE! | 4 | friend | 100 | 40% | 58% | 2% | 40% | no effect |
| GET OVER HERE! | 4 | bot | 100 | 40% | 58% | 2% | 58% | +0 |
| Gotta Go Fast | 2 | friend | 100 | 42% | 58% | 0% | 42% | +2 |
| Gotta Go Fast ⚠ | 2 | bot | 100 | 37% | 62% | 1% | 62% | +4 |
| Holy Knight ⚠ | 4 | friend | 100 | 15% | 83% | 2% | 15% | -25 |
| Holy Knight ⚠ | 4 | bot | 100 | 28% | 70% | 2% | 70% | +12 |
| Hopscotch ⚠ † | 2 | friend | 100 | 38% | 59% | 3% | 38% | -2 |
| Hopscotch † | 2 | bot | 100 | 51% | 48% | 1% | 48% | -10 |
| I'm Literally Right Here ⚠ | 3 | friend | 100 | 31% | 66% | 3% | 31% | -9 |
| I'm Literally Right Here ⚠ | 3 | bot | 100 | 16% | 77% | 7% | 77% | +19 |
| Imposter Syndrome ⚠ | -1 | friend | 100 | 26% | 73% | 1% | 26% | -14 |
| Imposter Syndrome | -1 | bot | 100 | 40% | 57% | 3% | 57% | -1 |
| Invisibility Cloak ⚠ | 3 | friend | 100 | 35% | 64% | 1% | 35% | -5 |
| Invisibility Cloak ⚠ | 3 | bot | 100 | 35% | 63% | 2% | 63% | +5 |
| It's Dark And I'm Scared ⚠ | 4 | friend | 100 | 9% | 84% | 7% | 9% | -31 |
| It's Dark And I'm Scared ⚠ | 4 | bot | 100 | 9% | 84% | 7% | 84% | +26 |
| Knight Rider ⚠ † | 4 | friend | 100 | 38% | 60% | 2% | 38% | -2 |
| Knight Rider ⚠ † | 4 | bot | 100 | 2% | 96% | 2% | 96% | +38 |
| Lawrence Of Arabia † | 1 | friend | 100 | 40% | 58% | 2% | 40% | +0 |
| Lawrence Of Arabia ⚠ † | 1 | bot | 100 | 26% | 69% | 5% | 69% | +11 |
| Leap Of Faith | 3 | friend | 100 | 53% | 45% | 2% | 53% | +13 |
| Leap Of Faith ⚠ | 3 | bot | 100 | 31% | 67% | 2% | 67% | +9 |
| Masquerade ⚠ | 4 | friend | 100 | 19% | 77% | 4% | 19% | -21 |
| Masquerade ⚠ | 4 | bot | 100 | 19% | 77% | 4% | 77% | +19 |
| Night Shift ⚠ | 3 | friend | 100 | 14% | 80% | 6% | 14% | -26 |
| Night Shift ⚠ | 3 | bot | 100 | 14% | 80% | 6% | 80% | +22 |
| Overseas Hire ⚠ | 3 | friend | 100 | 34% | 59% | 7% | 34% | -6 |
| Overseas Hire ⚠ | 3 | bot | 100 | 27% | 70% | 3% | 70% | +12 |
| Poker Face | 1 | friend | 100 | 40% | 58% | 2% | 40% | no effect |
| Poker Face | 1 | bot | 100 | 40% | 58% | 2% | 58% | no effect |
| Reject Queen, Embrace Knight ⚠ | 2 | friend | 100 | 38% | 59% | 3% | 38% | -2 |
| Reject Queen, Embrace Knight | 2 | bot | 100 | 40% | 57% | 3% | 57% | -1 |
| Retaliatory Swipe | 2 | friend | 100 | 40% | 56% | 4% | 40% | +0 |
| Retaliatory Swipe ⚠ | 2 | bot | 100 | 67% | 32% | 1% | 32% | -26 |
| Run, Forrest, Run ⚠ | 2 | friend | 100 | 39% | 60% | 1% | 39% | -1 |
| Run, Forrest, Run | 2 | bot | 100 | 45% | 54% | 1% | 54% | -4 |
| Shell Game ⚠ | 3 | friend | 100 | 24% | 76% | 0% | 24% | -16 |
| Shell Game ⚠ | 3 | bot | 100 | 25% | 68% | 7% | 68% | +10 |
| Slay Queen † | 5 | friend | 100 | 49% | 51% | 0% | 49% | +9 |
| Slay Queen † | 5 | bot | 100 | 40% | 57% | 3% | 57% | -1 |
| Sus ⚠ | 3 | friend | 100 | 31% | 63% | 6% | 31% | -9 |
| Sus ⚠ | 3 | bot | 100 | 26% | 70% | 4% | 70% | +12 |
| Wonderbread | 2 | friend | 100 | 40% | 58% | 2% | 40% | +0 |
| Wonderbread ⚠ | 2 | bot | 100 | 8% | 91% | 1% | 91% | +33 |
| YEET | 3 | friend | 100 | 40% | 58% | 2% | 40% | +0 |
| YEET | 3 | bot | 100 | 40% | 58% | 2% | 58% | no effect |
| Zerg Rush † | 3 | friend | 100 | 42% | 57% | 1% | 42% | +2 |
| Zerg Rush † | 3 | bot | 100 | 37% | 59% | 4% | 59% | +1 |

### What the numbers say

Costs are shared by every mode, and a one-card harness row does not spend points, so a price change only changes who drafts the card. Where cost cannot fix a row, the suggestion is a 2v1 rule instead. Nothing below is changed yet: costs and rules are the owner's.

**1. Far too strong when the bot drafts it (90% to 100%).** Did I Do That? (bot 100%, cost 3), Camouflage (100%, 3), Forgive Me, For I Have Moved (98%, 3), Crab Rave (96%, 3), Knight Rider (96%, 4), Wonderbread (91%, 2). Drafted by a friend, the same cards sit at 38% to 43%, close to no change. No price step pulls 96% back to 60%, and a higher price would also change 1v1. **Suggestion:** put these six on the bot's 2v1 ban list (friends can still draft them), after a check on seeds 101 to 200. The pawn test in "2v1 tuning" shows one small start change can flip these bots, so one seed range is not enough for a ban.

**2. Strong when the bot drafts it (67% to 70%, 9 to 12 points over no change).** Holy Knight (70%, cost 4), Sus (70%, 3), Overseas Hire (70%, 3), Lawrence Of Arabia (69%, 1), Shell Game (68%, 3), Leap Of Faith (67%, 3). Close to the noise line. **Suggestion:** rerun on seeds 101 to 200. If it holds, +0.5 each (Lawrence Of Arabia +1, to 2, as it is the cheapest).

**3. Hurts the bot that drafts it.** Elephant In The Room (bot 29%, cost -3) and Retaliatory Swipe (bot 32%, cost 2, games end fast at 75 moves). Friend-drafted rows are near no change (36% and 40%). **Suggestion:** no cost change. Both look like the bot misusing the card, not a pricing problem: check the bot's use of them in 2v1 first.

**4. Hurts the friends whoever drafts it.** Holy Knight (friend 15%), Shell Game (24%), BOY. (28%, cost 4), Sus (31%). Drafting the card makes the drafting friend's team lose more, and the bot does better with it too. A cost change cannot fix a card that hurts its owner. **Suggestion:** rules-keeper check of how these work with the friends' HP (which counts material) and their two-king armies. Until then, consider taking them off the 2v1-ready list for friends.

**4b. A curse that costs the friends more than its price.** Imposter Syndrome (cost -1, a curse) drops a friend's team to 26%, 14 points under no change. When the bot drafts it, it makes no difference (57%). **Suggestion:** if seeds 101 to 200 agree, check its moves-lost count against the curse table. In 2v1 it is worth more than 1 point to the friends.

**5. Same result whoever drafts it.** It's Dark And I'm Scared (friends 9%), Night Shift (14%) and Masquerade (19%) give the exact same numbers for both drafters: the effect hits every seat, and it hurts two friends much more than one bot. I'm Literally Right Here also hurts the friends both ways (31% and 16%). **Suggestion:** no cost change; take these four off the 2v1-ready list until fog and hidden pieces are tuned for two friends.

**6. Small flags, within the noise.** Equivalent Exchange (bot 65%), Invisibility Cloak (bot 63%, friend 35%), Gotta Go Fast (bot 62%), BOY. (bot 62%), Conscientious Objector (friend 35%), and friend rows at 38% to 39% (Hopscotch, Knight Rider, Reject Queen, Embrace Knight, Run, Forrest, Run), plus Overseas Hire (friend 34%) and Elephant In The Room (friend 36%). All are within about 6 points of no change. No change suggested.

**7. No effect.** 7/10 — Too Many Pieces, Cat Mode and Poker Face (both drafters), and YEET (bot), Forgive Me, For I Have Moved and GET OVER HERE! (friend) never changed a game. These rows say nothing about balance. The bots do not use these cards; a person might.

**In short:** the friends' cards are mostly fine in 2v1. The problems are on the bot side (groups 1 and 2) and with cards that hide things or change friend pieces (groups 4 and 5). Bans and rule checks fit these better than prices.

### Second seed range (seeds 101 to 200, 2026-12-05)

The 12 cards in groups 1 and 2 were rerun on seeds 101 to 200, both drafters, 100 games each, same settings (`LANES_SEED=101` in `twoVsOne-lanes.sh`). No cards on these seeds gives friends 43% and bot 53% (from the tuning run). "All 200 games" adds both ranges, and "vs no card" compares it with the 200-game baseline: friends 41.5%, bot 55.5%. Raw rows: [balance/2v1-one-queen-s101-rows.jsonl](balance/2v1-one-queen-s101-rows.jsonl).

| Card | Drafted by | Seeds 1-100 | Seeds 101-200 | All 200 games | vs no card |
|---|---|---|---|---|---|
| Camouflage | friend | 43% | 44% | 43.5% | +2 |
| Camouflage ⚠ | bot | 100% | 100% | 100% | +44.5 |
| Crab Rave | friend | 41% | 42% | 41.5% | +0 |
| Crab Rave ⚠ | bot | 96% | 98% | 97% | +41.5 |
| Did I Do That? | friend | 42% | 43% | 42.5% | +1 |
| Did I Do That? ⚠ | bot | 100% | 100% | 100% | +44.5 |
| Forgive Me, For I Have Moved | friend | 40% | 43% | 41.5% | +0 |
| Forgive Me, For I Have Moved ⚠ | bot | 98% | 94% | 96% | +40.5 |
| Holy Knight ⚠ | friend | 15% | 22% | 18.5% | -23 |
| Holy Knight ⚠ | bot | 70% | 65% | 67.5% | +12 |
| Knight Rider ⚠ | friend | 38% | 26% | 32% | -9.5 |
| Knight Rider ⚠ | bot | 96% | 94% | 95% | +39.5 |
| Lawrence Of Arabia | friend | 40% | 44% | 42% | +0.5 |
| Lawrence Of Arabia ⚠ | bot | 69% | 63% | 66% | +10.5 |
| Leap Of Faith | friend | 53% | 51% | 52% | +10.5 |
| Leap Of Faith ⚠ | bot | 67% | 63% | 65% | +9.5 |
| Overseas Hire ⚠ | friend | 34% | 29% | 31.5% | -10 |
| Overseas Hire ⚠ | bot | 70% | 68% | 69% | +13.5 |
| Shell Game ⚠ | friend | 24% | 14% | 19% | -22.5 |
| Shell Game ⚠ | bot | 68% | 65% | 66.5% | +11 |
| Sus ⚠ | friend | 31% | 36% | 33.5% | -8 |
| Sus ⚠ | bot | 70% | 73% | 71.5% | +16 |
| Wonderbread | friend | 40% | 43% | 41.5% | +0 |
| Wonderbread ⚠ | bot | 91% | 85% | 88% | +32.5 |

**What the second range shows.**
- **Group 1 holds.** All six still win 85% to 100% for the bot on new seeds. Drafted by a friend, five of them stay near no change. Knight Rider is the exception: it drops to 26% for friends on the new seeds, 32% over 200 games.
- **Group 2 holds.** All six stay over 60% for the bot on 200 games (65% to 71.5%).
- **A pattern across groups 2 and 4.** Holy Knight, Shell Game, Sus, Overseas Hire and Knight Rider help the bot when it drafts them, and hurt the friends when a friend drafts them. Most of these swap or hide a friend's start pieces. That points at how start-piece cards meet the friends' HP and two-king armies, not at their price.
- Lawrence Of Arabia and Leap Of Faith only help the bot. Drafted by a friend they sit at or above no change (Leap Of Faith 52%).

### Suggested changes (final, for the owner)

**Done 2026-12-05 (owner approved):** rows 1 to 3 are built as 2v1 balance holds, and row 4 as a bot-seat hold instead of a price change (`TWO_VS_ONE_BALANCE_HOLDS` in `draft/rules.ts`). Cat Mode is held too, as it needs a dark card first. Rows 5 and 6 are follow-ups. Card costs are shared with 1v1, where most of these cards test fine, so 2v1-only rules came first.

| # | Change | Cards | Why |
|---|---|---|---|
| 1 | The bot may not draft them in 2v1 (friends still may) | Did I Do That?, Camouflage, Crab Rave, Forgive Me, For I Have Moved, Knight Rider, Wonderbread | Bot wins 88% to 100% on 200 games; no price step fixes that |
| 2 | Off the 2v1 list for both seats until a rules check | Holy Knight, Shell Game, Sus, Overseas Hire | Help the bot, hurt the friends whoever drafts them (200 games) |
| 3 | Off the 2v1 list until fog is tuned for two friends | It's Dark And I'm Scared, Night Shift, Masquerade, I'm Literally Right Here | Friends 9% to 31% whoever drafts them (seeds 1 to 100) |
| 4 | Price: Lawrence Of Arabia +1 (1 to 2), Leap Of Faith +0.5 (3 to 3.5) | Lawrence Of Arabia, Leap Of Faith | Bot 65% to 66% on 200 games, fine for friends. This also changes 1v1, so a bot-seat ban in 2v1 is the alternative |
| 5 | Rules check, no change yet | Knight Rider (friends 32%), BOY. (friends 28%), Imposter Syndrome (friends 26%, a -1 curse) | Hurt the friends who draft them. BOY. and Imposter Syndrome are on seeds 1 to 100 only |
| 6 | Check how the bot uses them, no price change | Elephant In The Room, Retaliatory Swipe | The bot loses with its own card (29% and 32%) |

## Stronger bots: card and 2v1 rates will shift (2026-12-05)

The 2v1 bot and Magnus now use a deeper shared search (docs/bot-engine.md). Magnus beat the old Magnus 30 of 30 games without cards and 85% with cards. Pigeon, Chick and Egg are unchanged, so the 1v1 card table (Pigeon harness) is not affected. Every 2v1 number above was measured against the old 2v1 bot and needs a recheck. No-card rows were rechecked with the 20% slip on 2026-12-06, and card rows on 2026-12-07 (see "Rechecks with the new bots").

### 2v1 no-card baseline with the new bot

Same harness as "2v1 tuning" (live one-queen start, friend bots 2 deep, 400-move cap). `BALANCE_BOT_LIVE=1` runs the bot on its live time budget; `BALANCE_BOT_QUIET` sets how many capture plies it looks past its depth.

| Bot setting | Games | Friends win | Bot wins | Draws | Avg moves |
|---|---|---|---|---|---|
| Old bot, 2 deep (from "2v1 tuning") | 200 | 41.5% | 55.5% | 3% | 107 |
| New bot, 2 deep | 200 | 0% | 100% | 0% | 58 |
| New bot, live time budget | 100 | 0% | 100% | 0% | 83 |
| New bot, 2 deep, 1 capture ply | 100 | 0% | 100% | 0% | 77 |
| New bot, 2 deep, no capture search | 100 | 23% | 77% | 0% | 101 |
| New bot, 1 deep | 100 | 67% | 18% | 15% | 125 |

The live-budget row depends on the machine's speed, so it does not repeat game for game like the fixed-depth rows. The friend bots are the plain 2-deep search, much weaker than the new bot; real friends who talk should do better than these rows. Options for the owner are with the manager: a capped live bot (depth or capture search), a weaker army, or friend bots on the new search for a fairer stand-in before deciding. Nothing in the game has changed yet.

### 2v1: friend bots on the new search, and the bot's slip (2026-12-06)

The owner asked for a fairer stand-in for two people, then a seeded slip on the live bot tuned to about 50%. `BALANCE_FRIEND_SEARCH=1` gives the friends the bot's own search on the same time budget; `BALANCE_BOT_SLIP` sets the bot's slip rate (the chance per move of a seeded random legal move, like Story opponents; the same game and move always slip the same way). No cards, live one-queen start, live time budget for both sides, 400-move cap. The live budget rows depend on the machine's speed.

| Bot slip | Games | Friends win | Bot wins | Draws | Avg moves |
|---|---|---|---|---|---|
| 0% | 100 | 1% | 99% | 0% | 103 |
| 15% | 50 | 40% | 58% | 2% | 139 |
| 18% | 100 | 41% | 58% | 1% | 118 |
| **20% (live now)** | **100** | **52%** | **43%** | **5%** | **133** |
| 22% | 100 | 57% | 38% | 5% | 132 |
| 30% | 50 | 82% | 18% | 0% | 105 |

Even with the same search on both sides the friends won 1 game in 100: the bot's bigger army and two turns a cycle decide it. The live 2v1 bot now slips on 20% of its moves (`TWO_VS_ONE_BOT_SLIP`). Card rows were rechecked on 2026-12-07 (see "Rechecks with the new bots").

### Story: Magnus, the Tower 5 gatekeeper (2026-12-07)

After the search change Magnus won all 116 House Rules test games against Viktor (the decent-player proxy: Pigeon 2 deep, 5% random moves, typical shop preset). He now plays at most depth 4 (`MAGNUS_GATE_DEPTH`; his 2.5 s time limit can stop a slow phone at depth 3, a little weaker than measured) with a seeded 28% slip (`MAGNUS_GATE_SLIP`, the Story slip: a random legal move, the same on a replay). Run: `HOUSE_TOWER=5 HOUSE_ROWS=gate-none` with `HOUSE_MAGNUS_DEPTH` and `HOUSE_MAGNUS_SLIP`, no House Rule, cap 200 moves.

| Magnus | Games | Viktor wins | Losses | Draws | Avg moves |
|---|---|---|---|---|---|
| Depth 4, no slip (before) | 116 | 0% | 100% | 0% | about 36 |
| Depth 4, 10% slip | 30 | 7% | 93% | 0% | 48 |
| Depth 4, 20% slip | 30 | 17% | 83% | 0% | 75 |
| Depth 3, 20% slip | 30 | 10% | 87% | 3% | 77 |
| **Depth 4, 28% slip (live now)** | **60** | **37%** | **55%** | **8%** | **89** |
| Depth 4, 35% slip | 30 | 57% | 33% | 10% | 90 |

37% sits in the middle of the other gatekeepers (19% to 58%). The slip rate moves the result far more than depth. The No Tricks row and the full Tower 5 run were rechecked on 2026-12-07: Viktor 40%, No Tricks -1 (see "Rechecks with the new bots"). Magnus outside Story (the casual hard bot) is unchanged: as the hard tier he should beat a Pigeon-level player most of the time.

## Rechecks with the new bots (2026-12-07)

Both rechecks the 2026-12-06 and 2026-12-07 sections asked for: the 2v1 card rows with the bot's 20% slip, and the Tower 5 House Rules rows with the new Story Magnus.

### 2v1 random drafts (live settings)

Every seat drafts at random (friends 8 points each, bot 12), live one-queen start, live time budget for all three bots, friends on the bot's search, bot slip 20%. 100 games, seeds 1 to 100, 400-move cap (`BALANCE_BOT_LIVE=1 BALANCE_FRIEND_SEARCH=1 BALANCE_BOT_SLIP=0.2`).

Friends won 43%, the bot 53%, draws 4%, 129 moves on average. With the old bot (depth 2, same drafts and start) the friends won 26%.

Random drafts are back inside 40% to 60%.

### 2v1 flagged cards (repeatable proxy)

The live time budget gives a different game on a faster or slower machine, and one card row on it takes hours. So the card rows use a repeatable stand-in: friends and bot both run the new search at a fixed depth 2, bot slip 20% (`BALANCE_DEPTH=2 BALANCE_FRIEND_SEARCH=1 BALANCE_BOT_SLIP=0.2`). This PR makes the friends search at `BALANCE_DEPTH` when the bot is not live; before, they used the live budget while the bot did not. 100 games a row, seeds 1 to 100, each card drafted once by Friend A ("friend") and once by the bot.

**Baseline, no cards, 200 games (seeds 1 to 200):** friends 39.5%, bot 50.5%, draws 10%, 126 moves on average. Read the rows against this: "vs no card" is the drafting side's rate minus 39.5% (friend) or 50.5% (bot). With 100 games a row swings about 10 points.

The cards are the ones flagged on the old bot that are still offered to someone in 2v1, plus Retaliatory Swipe and Elephant In The Room (row 6 of the owner's list).

| Card | Drafted by | Friends win | Bot wins | Draws | Drafting side | vs no card |
|---|---|---|---|---|---|---|
| Lawrence Of Arabia | friend | 32% | 50% | 18% | 32% | -7.5 |
| Lawrence Of Arabia (bot hold) | bot | 35% | 55% | 10% | 55% | +4.5 |
| Leap Of Faith | friend | 35% | 55% | 10% | 35% | -4.5 |
| Leap Of Faith (bot hold) | bot | 33% | 59% | 8% | 59% | +8.5 |
| Knight Rider | friend | 48% | 38% | 14% | 48% | +8.5 |
| Knight Rider ⚠ (bot hold) | bot | 18% | 80% | 2% | 80% | +29.5 |
| BOY. | friend | 38% | 51% | 11% | 38% | -1.5 |
| BOY. | bot | 32% | 59% | 9% | 59% | +8.5 |
| Imposter Syndrome | friend | 35% | 52% | 13% | 35% | -4.5 |
| Imposter Syndrome | bot | 38% | 54% | 8% | 54% | +3.5 |
| Elephant In The Room | friend | 42% | 49% | 9% | 42% | +2.5 |
| Elephant In The Room | bot | 45% | 45% | 10% | 45% | -5.5 |
| Retaliatory Swipe | friend | 39% | 47% | 14% | 39% | -0.5 |
| Retaliatory Swipe ⚠ | bot | 26% | 64% | 10% | 64% | +13.5 |

**What changed.**
- **Knight Rider** still wins 80% for the bot. It stays on the bot's 2v1 hold. Drafted by a friend it is now fine (48%, was 32%).
- **Lawrence Of Arabia and Leap Of Faith** drop to +4.5 and +8.5 for the bot (were +10.5 and +9.5). Both are inside the noise and still held for the bot, so no change is needed.
- **BOY. and Imposter Syndrome** no longer hurt the friends who draft them (-1.5 and -4.5, were -12 and -14).
- **Elephant In The Room** no longer hurts the bot that drafts it (45%, was 29%).
- **Retaliatory Swipe flips.** It used to hurt the bot that drafted it (32%). With the new search the bot uses it well: friends drop to 26%, 13.5 points over no change for the bot. This is the one card newly outside its band. **It holds on seeds 101 to 200:** friends 28%, bot 59%, draws 13% (no cards on those seeds, lanes 101 and 151: friends 47%, bot 44%). Over all 200 games: friends 27%, bot 61.5%, draws 11.5%, 11 points over the bot's 50.5% with no cards. **Done 2026-12-07 (owner decision):** not held. The bot picks it at a quarter weight (`TWO_VS_ONE_BOT_PICK_WEIGHTS`); see "Retaliatory Swipe: bot pick weight" below.
- Draws rise to 8% to 18% in most rows (2% for Knight Rider with the bot) (the cap is hit in 1 to 6 games a row). The friends now defend as well as the bot attacks, so more games run long.

Raw rows: [balance/2v1-recheck-2026-12-07.jsonl](balance/2v1-recheck-2026-12-07.jsonl) (one line per 25 or 50 game lane).

### Retaliatory Swipe: bot pick weight (2026-12-07)

The owner chose a lower bot pick rate over a hold. The 2v1 bot's random draft now counts Retaliatory Swipe at weight 0.25 instead of 1 (`TWO_VS_ONE_BOT_PICK_WEIGHTS` in `draft/rules.ts`). Friends' drafts are unchanged.

**How often the bot drafts it.** In 1,000 seeded random drafts (friends 8 points, bot 12), the bot's draft held the card 294 times before and 100 times now. Friends: 271 times in both. On the 100 rerun seeds below: 32 before, 7 now.

**Random drafts, live settings, rerun.** Same setup as the 43% / 53% run above (seeds 1 to 100, live time budget, friends on the bot's search, bot slip 20%).

| Bot draft | Friends win | Bot wins | Draws | Avg moves |
|---|---|---|---|---|
| Even picks (above) | 43% | 53% | 4% | 129 |
| **Swipe at a quarter weight** | **51%** | **45%** | **4%** | **123** |

Still inside 40% to 60%. Changing one bot pick changes every pick after it, so many drafts differ, not only the ones that held Swipe. With 100 games a rate swings about 10 points, so part of the 8-point move is noise. The harness's random drafts use the same weight, so reruns of older draft rows on the same seeds will not match exactly.

### Tower 5 House Rules, full run with the new Magnus

Same harness and settings as the full run of 2026-12-05 (`HOUSE_TOWER=5 HOUSE_ROWS=<row> pnpm --filter @pigeon-chess/game-core balance:house`): Viktor with the typical shop preset, 100 games a row, seeds 0 to 99, 200-ply cap. Magnus plays his live Story settings (depth 4, 28% slip). Every row finished; the gatekeeper rows ran as two lanes of 50 games, about 90 minutes each. Raw rows: [balance/house-rules-tower5-2026-12-07.jsonl](balance/house-rules-tower5-2026-12-07.jsonl).

| Opponent | No House Rule | With rule(s) |
|---|---|---|
| Tough (Sid, Margaret) | 33% W, 56% L, 11% D | Updraft 38% W; No Tricks 34% W |
| Magnus (gatekeeper) | 40% W, 52% L, 8% D | No Tricks 39% W, 51% L, 10% D |
| Flock (boss) | 41% W, 45% L, 14% D | Murmuration Swap 36% W, 52% L (no shop 48% W) |

The Tough and Flock bots did not change, and their rows match the earlier runs game for game. The exception is the Flock's no-shop row, last run before the Swap became once per fight.

| Rule | Where | Win change | Score change | Verdict |
|---|---|---|---|---|
| No Tricks | T5 gatekeeper | -1 ± 3 | 0 ± 3 | Inside (was "cannot measure") |
| No Tricks | T5 Elite | +1 ± 1 | 0 ± 1 | Inside (does almost nothing) |
| Updraft | T5 Elite | **+5** ± 6 | +5 ± 5 | At the edge, still **helps Viktor** |
| Murmuration Swap | Flock | **-5** ± 4 | **-6** ± 4 | At the edge, as in the 2026-12-06 rerun |

**What it shows.**
- **Magnus is in band.** Viktor wins 40% at the gate, inside the other gatekeepers' 19% to 58%. Games average 89 moves; the longest took 4 minutes on the build machine.
- **No Tricks is inside the cap** at the gate (-1). Like the Elite row, it barely changes a game.
- **Nothing new is outside its band.** Updraft and Murmuration Swap sit at the edge, as before.
- **The shop against the Flock (guard rail 3).** With its House Rules the Flock is harder with the Napkin than without it: 36% against 48% (-12 ± 6) on seeds 0 to 99. This is not over the +8 cap, which limits how much the shop helps, but the shop should not hurt. It is the proxy, not a bug (checked below).

**Why the Napkin hurts the proxy against the Flock.** Five extra runs of 100 games against the Flock with its House Rules (Tower 5, same harness), on seeds 0 to 99 and 100 to 199 (the effect-removed run on seeds 0 to 99 only). Raw rows: [balance/flock-napkin-2026-12-07.jsonl](balance/flock-napkin-2026-12-07.jsonl).

| Viktor | Seeds 0-99 | Seeds 100-199 | All 200 |
|---|---|---|---|
| No Napkin | 48% | 39% | 43.5% |
| Umbrella (as in the run) | 36% | 35% | 35.5% |
| Umbrella played, effect removed at once | 48% | | |
| Umbrella, but Viktor's search cannot see it | 47% | 42% | 44.5% |

- Playing the Napkin with no effect gives exactly the no-Napkin games, so the feed line and the spent Napkin change nothing. The Umbrella's effect is what moves the games.
- The rule works as written: it lasts one enemy move, the Flock never tried a covered capture, and no game got stuck.
- When Viktor's own search cannot see the Umbrella, the Napkin is neutral (+1). So the harm comes from the proxy's 2-move search trusting the Umbrella: it leaves the covered piece where it is, or uses it to grab material, and finds the trouble one move later, when the cover is gone. A person reads "cannot be captured on the next move" and knows it ends.
- No rules change. For later balance runs, the proxy should play the Umbrella and then search as if it were not there. The other bosses' shop rows (-5 to +4) may carry the same small error.

## Curses that spend their points, and Quirk choices (2026-12-08)

Two harness changes, then rechecks. Raw rows: [balance/curse-spend-and-quirk-bot-2026-12-08.json](balance/curse-spend-and-quirk-bot-2026-12-08.json).

**Curses spend their points.** A curse grants draft points. Before, the 1v1 harness turned them into extra pawns, and the 2v1 single-card rows dropped them. Now the side buys random legal cards with them, like a player would (`spendGrantedPoints` in `balance/harness.ts`, `spendTwoVsOneGrants` in `balance/twoVsOne.ts`; `LAUNCH_SPEND=1` and `BALANCE_SPEND=1`). It buys cards with a cost above 0 that fit what is left, under the normal draft rules. 1v1 skips Shared cards (their cost is no edge for the drafter). The 2v1 bot picks with its live weights. Points left unspent still become pawns.

**A bot that uses Quirk choices.** Live bots play base cards, so Flag It, Carrier Pigeon and Tailor's Choice were never measured with a real choice. `balance/quirkBot.ts` (harness only, `LAUNCH_QUIRK_BOT=1`) gives the card side a simple use of each, reading only what that side may see:
- *Flag It:* flag the square a clue points at, when the chance is 1 in 2 or better. Never in check, never instead of a capture. Used 0.99 times a game.
- *Carrier Pigeon:* when a hop is announced, move it to a square no enemy attacks, nearest the centre, if that beats the announced square. Used 4.2 times a game.
- *Tailor's Choice:* cloak a bishop, king side first (else a knight, else a rook).

The harness now uses the real built Quirks (`LAUNCH_RELICS`), not the 4 Dec copies. Relics now go on before the cards start, as the server does. This fixes one old result: the 3 Dec Long Cloak Trinket row never got its extra rounds. It is rerun and corrected in "Trinkets and Mastery" (still a small effect). Base rows are unchanged: Minesweeper 48%, Hatoful Gambit 45% and Invisibility Cloak 53% match the 4 Dec run game for game.

**Setup.** 1v1: Pigeon depth 2 on both sides, cost-aware, cap 160 moves, card side alternating, seeds 6000 to 6319 (320 games a row). 2v1: the repeatable proxy of 2026-12-07 (depth 2, friends on the bot's search, bot slip 20%), seeds 1 to 100.

### Imposter Syndrome and Elephant In The Room, 1v1

| Card | Cost | Points become | Win rate | W-L-D | Cards bought |
|---|---|---|---|---|---|
| Imposter Syndrome | -1 | 1 pawn (old way) | **35%** ±6 | 84-155-81 | |
| Imposter Syndrome | -1 | 1 random card | **36%** ±6 | 97-173-50 | Lawrence Of Arabia 178, Poker Face 142 |
| Elephant In The Room | -3 | 3 pawns (old way) | **28%** ±6 | 68-177-75 | |
| Elephant In The Room | -3 | random cards | 42% ±6 | 120-168-32 | 436 cards, 25 kinds; Poker Face 78, Lawrence Of Arabia 42 |

- **Elephant In The Room is in band when it spends its points (42%).** Three pawns were worth less to the bot than three points of cards. No change.
- **Imposter Syndrome is out of band either way (35%, 36%).** One point buys only Lawrence Of Arabia or Poker Face, and bots never use Poker Face, so spending changes little. The curse costs the drafter more than 1 point. **Suggestion (needs the manager's OK):** re-rate it to curse 2 (cost -2), then rerun.

### Imposter Syndrome and Elephant In The Room, 2v1

No-card baseline on this proxy: friends 39.5%, bot 50.5%. "Old" is the row without spending (rerun today on the same seeds; it matches the 2026-12-07 table).

| Card | Drafted by | Old: friends / bot / draws | Spend: friends / bot / draws | Drafting side, spend | vs no card |
|---|---|---|---|---|---|
| Imposter Syndrome | friend | 35% / 52% / 13% | 33% / 56% / 11% | 33% ⚠ | -6.5 |
| Imposter Syndrome | bot | 38% / 54% / 8% | 38% / 54% / 8% | 54% | +3.5 |
| Elephant In The Room | friend | 42% / 49% / 9% | 44% / 46% / 10% | 44% | +4.5 |
| Elephant In The Room | bot | 45% / 45% / 10% | 46% / 42% / 12% | 42% | -8.5 |

- The bot's Imposter row cannot change: with 1 point, every one of its drafts buys Poker Face, which bots never use.
- Imposter Syndrome drafted by a friend reads 33%, 6.5 under no cards. Inside the noise on its own, but it agrees with the 1v1 result: the curse is worth more than 1 point.
- Elephant In The Room stays inside the noise for both drafters.

### Quirk choices with the Quirk bot, 1v1

Same seeds as the base card, so each pair is compared game by game. "Seeded" means the Quirk is on but the side never chooses (the hop square or cloaked piece is the seeded one).

| Card | Quirk | Seeds | Base | With Quirk | Change | Games changed |
|---|---|---|---|---|---|---|
| Minesweeper (Shared) | Flag It | 6000-6159 | 46% | 53% | +6 | 101 |
| | | 6160-6319 | 49% | 53% | +4 | 100 |
| | | **all 320** | 48% | **53%** | **+5** | 201 |
| Hatoful Gambit | Carrier Pigeon, seeded | 6000-6159 | 47% | 48% | +2 | 98 |
| | Carrier Pigeon, bot picks | 6000-6159 | 47% | 50% | +3 | 94 |
| | | 6160-6319 | 43% | 50% | +7 | 98 |
| | | **all 320** | 45% | **50%** | **+5** | 192 |
| Invisibility Cloak | Tailor's Choice, seeded | 6000-6159 | 50% | 52% | +2 | 14 |
| | Tailor's Choice, bot picks | 6000-6159 | 50% | 55% | +5 | 74 |
| | | 6160-6319 | 57% | 63% | +5 | 67 |
| | | **all 320** | 53% | **59%** | **+5** | 141 |

- **All three are in band (50% to 59%).** None is outside 40% to 60%.
- **All three gain about 5 points**, over the design's 3-point mark. With about 200 changed games the noise on a difference is about ±7, so Flag It and Carrier Pigeon are leads, not verdicts.
- **Carrier Pigeon at every 8 rounds is fine.** It lifts Hatoful Gambit from 45% to 50%. On 4 Dec the old proxy at every 5 rounds read +12. No change suggested.
- **Flag It** is the one owner-only edge on a Shared card. Its +5 leaves the drafter at 53%. No change suggested.
- **Tailor's Choice is the one to watch.** +5 on both seed ranges, and it changes fewer games (141), so the gain is steadier. 59% sits at the top of the band, and 63% on the second range. **Suggestion (needs the manager's OK):** cloak lasts 7 rounds instead of 8, then rerun. Keep it as is if the team prefers to wait for player data.
- A person may choose better than these simple rules, so treat these as a floor.

## Longer Towers: full-run clear rate (2026-12-07)

Run with `LONG_TOWER=<n> LONG_RUNS=4000 pnpm --filter @pigeon-chess/game-core balance:long` (`scripts/long-run-balance.run.ts`). Every run choice goes through the real run rules (maps, events, Roost, Perch, Composure, boss draw replays), seeds 1000 to 4999, random path. Each match result is drawn from the decent proxy's measured rates: Tough, gatekeeper and boss from the House Rules full run (Tower 5 from the 2026-12-07 rerun), regular Matches 60% win and 10% draw (the tower-5.md target middle; no measured row). So this measures what the extra floors do to a run, not the chess. It does not credit the extra cards and Feathers a longer run brings, since the loadout limit caps what Viktor can bring to one match.

| Tower | Today (short map) | Long, 3 open floors (first try) | Long, as built (middle floor a Perch) |
|---|---|---|---|
| 1 | 46.2% | 36.5% | 49.1% |
| 2 | 45.5% | | 45.2% |
| 3 | 29.1% | | 28.6% |
| 4 | 38.7% | | 41.1% |
| 5 | 23.7% | 14.9% | 23.3% |

- **Open floors alone are too hard.** Two or three more matches cost a decent player about 0.4 Composure each, so Tower 5 fell 9 points, outside its 20 to 30% full-run target (tower-5.md section 14). Taking Tough Matches off the added floors only got back 2 points (17.0%).
- **A second Landing fixes it.** With the middle added floor a single Perch, every Tower is within 3 points of today, and Tower 5 stays inside its target. Runs average one more match (Tower 5: 7.5 to 8.6).
- The model's short-map Tower 5 rate (23.7%) sits inside the 20 to 30% target, so the rates used are a fair stand-in.

## Imposter Syndrome cost and Tailor's Choice length (2026-12-08)

The manager approved both suggestions from the section above. Imposter Syndrome's new cost is applied. Tailor's Choice was tested but not applied (see below). Same setup: depth 2, cost-aware, curses spend their points, seeds 6000 to 6319 (320 games a row).

| Change | Before | After | W-L-D after |
|---|---|---|---|
| Imposter Syndrome cost -1 to **-2** | 36% ±6 | **42%** ±6 | 114-160-46 |
| Tailor's Choice cloak 8 to 7 rounds, test only (Quirk bot picks) | 59% ±6 | 58% ±6 | 157-112-51 |

- **Imposter Syndrome is in band at -2.** Two points buy a wider mix of cards (9 kinds) than one did (only Lawrence Of Arabia or Poker Face). Its curse rating stays 1: Story runs keep their costs in the run record, but not curse ratings, so a new rating would change Madness and Roost offers when the server replays a run in progress. It is now the one curse whose cost does not match its rating; the bible notes this as a known break from the curse pricing table.
- **Tailor's Choice at 7 rounds barely moves (59% to 58%), so it stays at 8.** The chosen bishop does its work early, so a shorter cloak changes little. 10 to 7 rounds would also break the design rule that a Quirk changes a number by at most one step (2 rounds), which needs the owner's OK. It is in band at 8 rounds (59%). No change; a person's picks are the real test.

## Story opponents with a fixed Quirk (2026-12-08)

Run with `HOUSE_TOWER=<n> HOUSE_ROWS=npc-<id>-base,npc-<id>-quirk HOUSE_GAMES=100 pnpm --filter @pigeon-chess/game-core balance:house` (the `npc` rows in `scripts/house-balance.run.ts`), before Mortimer, "Nobody" and Geraldine lost their Quirks. Viktor is the decent-player proxy with the typical shop preset, as in the House Rules runs. No House Rule. 100 games a row on seeds 0 to 99, 200-ply cap. Each "with" game pairs with the same seed without the Quirk. ± is one standard error. Raw rows: [balance/story-npc-quirks-2026-12-08.jsonl](balance/story-npc-quirks-2026-12-08.jsonl).

| Opponent | Quirk | Without (W / L / D) | With (W / L / D) | Win change | Score change | Verdict |
|---|---|---|---|---|---|---|
| Sid (T5 Tough, YEET) | Long Throw | 41 / 45 / 14 | 43 / 42 / 15 | +2 ± 2 | +2 ± 2 | **Kept.** Changed 6 games in 100. |
| "Nobody" (T4 Tough, Invisibility Cloak) | Two Cloaks | 31 / 50 / 19 | 27 / 63 / 10 | -4 ± 6 | **-8** ± 6 | Dropped |
| Geraldine (T5 Match, Hatoful Gambit) | Homing | 55 / 33 / 12 | 45 / 34 / 21 | **-10** ± 6 | -6 ± 6 | Dropped |
| Mortimer Mole (T3 Tough, Minesweeper) | Late Bloom | 48 / 35 / 17 | 33 / 44 / 23 | **-15** ± 10 | **-11** ± 10 | Dropped (stopped at 48 paired games) |

- The manager's rule: flag any Quirk that moves its node more than 5 points. Three did, all against Viktor, so only Sid keeps his Quirk (manager's call, 8 Dec).
- **Update:** retried the same day; see "Story opponent Quirks, second try". Mortimer and Geraldine kept milder Quirks; "Nobody" stays without one.

## Story opponent Quirks, second try (2026-12-08)

The three opponents dropped above were retried with milder Quirks. Same harness and preset, plus `HOUSE_NPC_QUIRK` (off by default) to swap in any Quirk. Seeds 0 to 199 for Mortimer and Geraldine (seeds 0 to 99 match the first run), 0 to 99 for "Nobody".

Games won, lost and drawn by Viktor; the changes are in points of win rate and of score.

| Opponent | Quirk | Games | Without (W / L / D) | With (W / L / D) | Win change | Paired score change | Verdict |
|---|---|---|---|---|---|---|---|
| Mortimer Mole (T3 Tough, Minesweeper) | Big Board | 200 | 86 / 89 / 25 | 80 / 89 / 31 | -3 | -2 ± 9 | **Kept** |
| Geraldine (T5 Match, Hatoful Gambit) | Lone Bird | 200 | 97 / 71 / 32 | 101 / 68 / 31 | +2 | +2 ± 8 | **Kept** |
| "Nobody" (T4 Tough, Invisibility Cloak) | Tailor's Choice | 100 | 31 / 50 / 19 | 32 / 50 / 18 | +1 | 0 ± 4 | Not used |

- Both new Quirks change almost every game but lean neither way. They ship behind `RunRecord.npcQuirks` 2, so runs at 1 (Sid only) and older runs replay as played.
- Tailor's Choice needs a start pick. The harness picks as the bot does (`tailorsChoicePick`), but Story has no opponent start picks. It changed only 6 games in 100, so the manager chose not to add verify code for it: "Nobody" stays without a Quirk.

## Hopscotch keeps the rook (2026-12-08)

The Story loadout Crab Rave + Hopscotch + Twin Telepathy lost badly to Wren. A probe found the cause was Hopscotch itself: the hop-only Grasshopper was weaker than the rook it replaced, and valuing it higher in the bot did not help. The manager chose to let it keep its rook moves (rules version 2). Data: `docs/balance/wren-armies-loadout-2026-12-08.jsonl`.

**Wren.** Viktor depth 2 at 5% slips, Wren depth 2 at 10% slips, seeds 1000 to 1099 (100 games).

| Loadout | Viktor wins | W-L-D |
|---|---|---|
| Armies loadout, hop-only Grasshopper | 41% | 41-50-9 |
| Hopscotch only, hop-only | 42% | |
| Crab Rave + Twin Telepathy | 62% | |
| No loadout | 58% | |
| **Armies loadout, rules v2** | **66%** | 66-27-7 |

**1v1.** Depth 2, cost-aware, seeds 6000 to 6319 (320 games a row). Plain chess 50%.

| Hopscotch v2 | Win rate | W-L-D |
|---|---|---|
| Cost 2 | 72% | 194-77-49 |
| **Cost 3** | **59%** | 162-111-47 |
| Cost 4 (test only) | 59% | 143-100-77 |

- **Cost 2 to 3, Tier B to A**, like Overseas Hire. Cost 3 is the lowest in band; 4 reads the same.
- Bots value the Grasshopper at 550 (`botPieceValue`). Cards and Story house rules keep 250, so old games and Story proofs replay the same.

## Hopscotch v2 in Story: NPC slips (2026-12-08)

Rules v2 made Hopscotch a rook that can also hop, so the three Story opponents that bring it got much harder. The old hop-only Grasshopper was weaker than a rook, so they had been easier only because Hopscotch handicapped them. Fix: more slips for each, so Viktor wins about as often as before.

**Setup.** House harness (`balance:house`), Viktor with the typical shop preset, 100 games a row on seeds 0 to 99 unless marked 200. New env options, off by default: `HOUSE_CARD_RULES=MOD-E012=1` (old Hopscotch), `HOUSE_SWAP_CARD`, `HOUSE_NPC_SLIP`.

| Opponent | v1 | v2 | v2, fixed | Slip |
|---|---|---|---|---|
| Street Pigeon (T1 Tough) | 47% | 30% | 43% | none to 6% |
| Hedge Maze gatekeeper, Perennial (T3) | 53% | 29% | 52% (200) | none to 8% |
| Hedge Maze gatekeeper, no House Rule | 46% | 22% | 52% (200) | none to 8% |
| Ruy Lopeck (T5 Match) | 58% | 40% | 59% (200) | 5% to 14% |

- **Card swaps do not help.** Leap Of Faith in place of Hopscotch (same cost 3): Street 27%, gatekeeper 26% / 34%, Ruy 47%. The gatekeeper without Lawrence Of Arabia (its 8 Dec loadout): 24% / 22%.
- **Gatekeeper.** Every new run's House Rule pool includes Perennial, so the live gatekeeper always brings it; that row is the target. The no-rule row only covers runs from before House Rules. The gatekeeper rows are on his 8 Dec loadout (no Lawrence).
- **Ruy Lopeck.** 10% read 46%, 12% read 53% (200), 15% read 68%; 14% is 59% (200).
- **Proofs.** Slip changes no Story proof check: matches replay both sides' recorded moves.
- **Perennial "0 effects".** Earlier House Rule runs showed 0 effects for Perennial and Graft because they never counted a use. Their feed lines show they fire (Perennial in 91 of 100 gatekeeper games on v1). A grown sapling or hedge now counts a use, and the summary also shows feed lines a game. Diplomatic Immunity and No Tricks are standing rules, so read their feed lines.

## Full 1v1 sweep of every live card (2026-12-08)

Every card in the registry, 1v1, with today's bot and harness. Costs are unchanged; this is a list for the manager and owner to decide on.

**Setup.** Pigeon depth 2 on both sides, cost-aware (1 point = 1 pawn), cap 160 plies (a capped game is a draw). Card side alternates (even seed = White). Curses spend their points on random legal cards (`LAUNCH_SPEND=1`). Relics go on before the cards, as on the server. 80 games per card on seeds 7000 to 7079. Every card that first read outside 42% to 58% got 80 more games on seeds 7080 to 7159, so the flagged rows below are 160 games. Win rate is wins over decided games; the ± is a 95% range. Raw: [balance/full-sweep-1v1-2026-12-08.json](balance/full-sweep-1v1-2026-12-08.json).

**How to read it.**
- **Noise floor.** Cat Mode, Footprints, Poker Face, Crystal Ball and Tells (all cost 1) gave the exact same games: 32-25-23, 56%. The bots never use hidden or extra information, so those cards change nothing. That row is the noise for one 80-game seed range; a card within about ±10 of 50% on 80 games is not a finding.
- **Shared cards** change the game for both sides alike and get no pawns, so the drafter has no edge by design. A Shared row away from 50% is noise or a bot habit, not a cost problem.
- **Hidden-piece cards** (Camouflage, Shell Game, Sus, Invisibility Cloak) play against a bot that cannot see the hidden piece and never guesses. People will guess and test. These rows overstate the card.
- **Cost moves.** The Imposter Syndrome recheck moved about 6 points of win rate per point of cost; YOU DIED moved only about 3. The fixes below use 6 as a rough step and aim for the nearest band edge with 2 points to spare (42% or 58%), so each one needs a recheck. The draft budget is 8.
- **Story pins card costs per run** (`story/costs.ts`), so a cost change does not touch runs in progress. Curse ratings are read live, so none of the fixes below change a curse rating.

### Out of band (160 games each)

Suggested fix: cost first; a rule change only where cost cannot reach the band inside the budget, where an earlier test showed cost does not help, or where the number comes from a bot habit. Weakest first, then strongest first.

| Card | Scope | Cost | W-L-D | Win rate | Suggested fix |
|---|---|---|---|---|---|
| Yeah, There Are Three Of Them (E003) | Owner | 3 | 7-139-14 | **5% ±3** | Rule. The Queen becomes a one-step Guard; no cost covers losing the Queen. Keep the Queen and add the one Guard on the third rank, then re-price. |
| The Small Council (E002) | Owner | 3 | 13-83-64 | **14% ±7** | Rule. No knights or bishops for 4 pawns is worth far less than 3 points. Keep the bishops (lose only the knights), then re-price. Cost alone would need about -2. |
| Rubber Banding (B018) | Owner, curse | -2 | 21-124-15 | **14% ±6** | Rule, like the YOU DIED fix: lag every 12th move (was 7th), and never snap back if the snap would leave a piece free to take. Then keep -2. |
| Overseas Hire (E013) | Owner | 3 | 43-92-25 | **32% ±8** | Cost 3 to 1. |
| Lunch Break (B016) | Owner, curse | -2 | 44-95-21 | **32% ±8** | Cost -2 to -4. Beyond the -3 floor of the curse table; owner's call. |
| Hopscotch (E012) | Owner | 2 | 39-75-46 | **34% ±9** | Done another way: rules v2 keeps the rook moves, now cost 3 and 59% (see "Hopscotch keeps the rook"). This row is the old hop-only rule. |
| They Were The Traitor (B006) | Owner, curse | -3 | 49-94-17 | **34% ±8** | Cost -3 to -5. Beyond the -3 floor of the curse table; owner's call. |
| Peer Pressure (B019) | Owner, curse | -2 | 49-84-27 | **37% ±8** | Cost -2 to -3. |
| Roll For Initiative (B020) | Owner, curse | -3 | 55-91-14 | **38% ±8** | Cost -3 to -4. |
| Hatoful Gambit (E001) | Owner | 5 | 51-80-29 | **39% ±8** | Cost 5 to 4. It read 45% on 320 games on 4 Dec, so this one is borderline. |
| Camouflage (D015) | Owner | 3 | 151-2-7 | **99% ±2** | Rule. At most one hidden piece at a time, and it shows when an enemy piece attacks it. The bot is blind to it, so people will see less than 99%, but no cost fixes this row. |
| Moneyball (E008) | Owner | 4 | 89-10-61 | **90% ±6** | Rule. The bot spends about 7 tokens a game (6.75 over 160 games). At most 2 drops a game, then cost 4 to 5. |
| Slay Queen (E009) | Owner | 5 | 106-28-26 | **79% ±7** | Cost alone would need 9, past the budget of 8. Rule: the knight move cannot capture, then cost 6. |
| Holy Knight (E010) | Owner | 4 | 80-25-55 | **76% ±8** | Cost 4 to 7. |
| Did I Do That? (C003) | Owner | 3 | 93-30-37 | **76% ±8** | Cost 3 to 6. |
| Shell Game (D014) | Owner | 3 | 100-39-21 | **72% ±7** | Cost 3 to 5. Hidden-piece row, likely lower against people, so one step short of the rule of thumb. |
| Main Character Syndrome (B010) | Owner, curse | -1 | 97-42-21 | **70% ±8** | Rule: the Queen must move every 3rd move (was 4th), then recheck. The depth-2 bot already likes Queen moves, so this may not be enough. Cost 0 would make it no longer a curse, which changes its curse rating (read live by Story runs); not suggested. |
| Equivalent Exchange (E004) | Owner | 5 | 84-42-34 | **67% ±8** | Cost 5 to 7. |
| Zerg Rush (E018) | Owner | 3 | 80-42-38 | **66% ±8** | Cost 3 to 5. |
| Retaliatory Swipe (C004) | Owner | 2 | 71-37-52 | **66% ±9** | Cost 2 to 4. |
| Gotta Go Fast (C020) | Owner | 2 | 77-41-42 | **65% ±9** | Cost 2 to 4. |
| BOY. (E006) | Owner | 4 | 64-36-60 | **64% ±9** | Cost 4 to 5. |
| Wonderbread (C013) | Owner | 2 | 71-40-49 | **64% ±9** | Cost 2 to 3. |
| Invisibility Cloak (D009) | Owner | 3 | 72-42-46 | **63% ±9** | Hold. It read 53% on 320 games on 4 Dec; hidden-piece row. Recheck on 320 games before any change. |
| Sus (D005) | Owner | 3 | 82-50-28 | **62% ±8** | Hold, hidden-piece row; or cost 3 to 4. |
| Everyone Has A Price (C019) | Owner | 5 | 78-48-34 | **62% ±8** | Cost 5 to 6. |
| Bullet Time (C016) | Owner | 4 | 71-44-45 | **62% ±9** | Rule: 1 use a game (was 2). On 3 Dec cost 5 and 6 did not move it (see "Bullet Time: 2 uses a game"). Or recheck at cost 5. |
| Stonks (E015) | Owner | 3 | 87-56-17 | **61% ±8** | Hold; inside the range of 60%. Recheck after the other changes. |

**Shared, no cost change.** It's Dark And I'm Scared (D001) 64% ±9 and Let It Go (A012) 60% ±8 are Shared, so the drafter has no edge by design. Dark's 64% is worth a look at why the bot does better as the drafter (it may be how the bot reads the dark). Spoiler Alert (D019) decided only 17 of 160 games (114 capped), so it has no read.

**Bandersnatch Protocol (A008): 46% ±8, in the band.** Before the fix, every game was drawn by the 50-move rule after about 90 plies (45 moves each), because the mirrored move ticked the clock twice (fixed as rules version 2). After that, 160 of 160 games were still 50-move draws at ply 108: the mirror leaves both sides with matching pawn walls, and at depth 2 every push looked like a lost pawn because the recapture was past the search's horizon. The bot now follows captures up to 4 plies past the horizon in Bandersnatch games only (other games are unchanged). Rerun on seeds 7000 to 7159, same setup: 66-78-16, 10% draws (16 capped), 83 plies on average. No cost change. White wins far more often than Black (121 to 23 decided games): moving first is strong under the mirror. Both sides have the card, so that is not a drafter's edge. **Online (Casual and Ranked) it is a colour edge:** whoever draws White in a Bandersnatch game wins about 5 decided games in 6 in the bot runs (121 to 23; plain chess on the same harness and seeds is even, White 70, Black 74, 16 draws). Players get colours at random, so it is fair across games but lopsided in each one. The bible lists the card for Casual and Story only; since 8 Dec the Ranked draft keeps it out too, so the edge no longer reaches rated games. Options if casual players notice: draw colours again when it is in an online match, or give Black the first mirrored move. Story: see "Bandersnatch in Story (the Reflets)" below.

**Bandersnatch in Story (the Reflets).** Tower 4 Match against Monsieur and Monsieur Reflet (Bandersnatch Protocol and Twin Telepathy, Pigeon depth 2, 15% slips) with the decent-player Viktor (Pigeon depth 2, 5% random moves, typical shop: two match Boons and the Umbrella Napkin). 200 games (harness game numbers 0 to 199; match seeds 5000 + game), colour alternating so 100 a colour, 200-ply cap, no Quirk or House Rule. Run with `HOUSE_TOWER=4 HOUSE_NPC=npc:reflet-twins:match HOUSE_ROWS=npc-reflet-twins-base HOUSE_GAMES=200 pnpm --filter @pigeon-chess/game-core balance:house` (it was run as two halves of 100, HOUSE_SEED=0 and HOUSE_SEED=100).

| Viktor plays | W-L-D | Win rate |
|---|---|---|
| White | 77-11-12 | 77% ±8 |
| Black | 72-17-11 | 72% ±9 |

The Tower 4 target for Matches is 60 to 70% (tower-4.md section 14). Viktor as Black is inside the noise of the top of that range, not below it, so no fix is needed: the Reflets' slips and Viktor's Boons hide most of the White edge. Both colours read a little above the target, which is worth a recheck if more Tower 4 Matches read high.

**On the edge of the band.** Imposter Syndrome (B014) at -2 reads 39.9% ±8 here and 42% on 320 games earlier; no change suggested.

### Phase 1 rechecks: piece cards

The four piece cards (category E) after the approved changes, same setup as the sweep: 160 games, seeds 7000 to 7159, `LAUNCH_SPEND=1`. Raw: [balance/phase1-piece-cards-2026-12-08.json](balance/phase1-piece-cards-2026-12-08.json).

| Card | Change | Cost | W-L-D | Win rate | Was | Result |
|---|---|---|---|---|---|---|
| Yeah, There Are Three Of Them (E003) | Rule (v2): keep the Queen, add one Royal Guard on e3/e6 | 3 | 71-63-26 | **53% ±8** | 5% | In band. Cost stays 3. |
| The Small Council (E002) | Rule (v2): keep the bishops, only the knights go; 10 pawns (rank 3 full, b and g behind) | 3 | 40-51-69 | **44% ±10** | 14% | In band. Cost stays 3. 61 of 160 games hit the 160-ply cap, so fewer games are decided. |
| Slay Queen (E009) | Rule (v2): the knight jump cannot capture or give check | 6 | 61-75-24 | **45% ±8** | 79% | In band at the planned 6. |
| Holy Knight (E010), first try | Cost 4 to 7, no rule change | 7 (measured as 6) | 97-38-25 | 72% ±8 | 76% | Still out of band. Correction: the harness then added at most 6 compensation pawns, so this row is really cost 6 (see "Phase 2 step 1"). It does not change what shipped: Holy Knight is at 5 with its new rule. |
| Holy Knight (E010) | Rule (v2): the knight move cannot capture or give check, as for Slay Queen (manager approved after the first try) | 5 | 63-55-42 | **53% ±9** | 76% | In band at 5. |

White and Black tallies (W-L-D): Three Of Them 35-31-14 / 36-32-12; Small Council 24-29-27 / 16-22-42; Slay Queen 31-34-15 / 30-41-9; Holy Knight at 7 (old rule) 48-17-15 / 49-21-10; Holy Knight v2 at 5 28-21-31 / 35-34-11.

### Phase 2 rechecks: pieces

Equivalent Exchange and Bullet Time after the approved rule changes, same setup as the sweep: 160 games, seeds 7000 to 7159, `LAUNCH_SPEND=1`, run with the real card code. Raw: [balance/phase2-pieces-2026-12-08.json](balance/phase2-pieces-2026-12-08.json).

| Card | Change | Cost | W-L-D | Win rate | Was | Result |
|---|---|---|---|---|---|---|
| Equivalent Exchange (E004) | Rule (v2): the Chancellor's knight move lands only on an empty square (no capture, no check), as for Slay Queen and Holy Knight | 5 | 71-51-38 | **58% ±9** | 67% | In band, at the top edge. Cost stays 5. |
| Bullet Time (C016) | Rule (v2): 1 use a game (was 2) | 4 | 58-49-53 | **54% ±9** | 62% | In band. Cost stays 4. The card side used it 156 times in 160 games. 49 of 160 games hit the 160-ply cap. |

White and Black tallies (W-L-D): Equivalent Exchange 34-21-25 / 37-30-13; Bullet Time 31-13-36 / 27-36-17.

### All cards

160 games for the flagged rows and Bandersnatch, 80 for the rest.

| Card | Name | Scope | Cost | Games | W-L-D | Win rate |
|---|---|---|---|---|---|---|
| MOD-A001 | The Cordyceptic Spread | Shared | 4 | 80 | 32-34-14 | 48% ±12 |
| MOD-A002 | The Floor Is Lava | Shared | 3 | 80 | 42-32-6 | 57% ±11 |
| MOD-A003 | Vent Tiles | Shared | 2 | 80 | 36-38-6 | 49% ±11 |
| MOD-A004 | Winter Is Coming | Shared | 2 | 80 | 32-36-12 | 47% ±12 |
| MOD-A005 | The Storm Closes In | Shared | 3 | 80 | 31-37-12 | 46% ±12 |
| MOD-A006 | This Is My Swamp | Shared | 2 | 80 | 30-36-14 | 45% ±12 |
| MOD-A007 | Gravitational Anomaly | Shared | 5 | 80 | 34-42-4 | 45% ±11 |
| MOD-A008 | Bandersnatch Protocol | Shared | 3 | 160 (bot fix) | 66-78-16 | 46% ±8 |
| MOD-A009 | The Birds | Shared | 2 | 80 | 38-31-11 | 55% ±12 |
| MOD-A010 | The Factory Must Grow | Shared | 3 | 80 | 36-35-9 | 51% ±12 |
| MOD-A011 | Thinking With Portals | Shared | 2 | 80 | 38-33-9 | 54% ±12 |
| MOD-A012 | Let It Go | Shared | 3 | 160 | 80-53-27 | 60% ±8 |
| MOD-A013 | The Magic Roundabout | Shared | 2 | 80 | 39-33-8 | 54% ±12 |
| MOD-A014 | Minesweeper | Shared | 3 | 80 | 42-31-7 | 58% ±11 |
| MOD-A015 | The Roomba | Shared | 2 | 80 | 35-37-8 | 49% ±12 |
| MOD-A016 | Monument To Gerald | Shared | 1 | 80 | 12-9-59 | 57% ±21 |
| MOD-A017 | Tide Goes In, Tide Goes Out | Shared | 3 | 80 | 30-39-11 | 43% ±12 |
| MOD-A018 | Shake It Off | Shared | 4 | 160 | 58-86-16 | 40% ±8 |
| MOD-A019 | Crop Circles | Shared | 2 | 80 | 38-32-10 | 54% ±12 |
| MOD-A020 | One Way Street | Shared | 2 | 80 | 40-31-9 | 56% ±12 |
| MOD-B001 | YOU DIED | Owner | -3 | 80 | 35-38-7 | 48% ±11 |
| MOD-B002 | Distracted Piece | Owner | -2 | 160 | 83-56-21 | 60% ±8 |
| MOD-B003 | No, I Don't Think I Will | Owner | -1 | 80 | 31-38-11 | 45% ±12 |
| MOD-B004 | Heavy Is The Crown | Owner | -2 | 160 | 74-64-22 | 54% ±8 |
| MOD-B005 | 50 First Moves | Owner | -2 | 80 | 30-35-15 | 46% ±12 |
| MOD-B006 | They Were The Traitor | Owner | -3 | 160 | 49-94-17 | 34% ±8 |
| MOD-B007 | Conscientious Objector | Owner | -1 | 80 | 35-39-6 | 47% ±11 |
| MOD-B008 | 7/10 — Too Many Pieces | Owner | 0 | 80 | 32-36-12 | 47% ±12 |
| MOD-B009 | Speedrun Any% | Owner | -2 | 80 | 31-34-15 | 48% ±12 |
| MOD-B010 | Main Character Syndrome | Owner | -1 | 160 | 97-42-21 | 70% ±8 |
| MOD-B011 | Case Of The Mondays | Owner | -1 | 80 | 34-37-9 | 48% ±12 |
| MOD-B012 | Bless You | Owner | -1 | 160 | 59-78-23 | 43% ±8 |
| MOD-B013 | Death And Taxes | Owner | -3 | 80 | 30-36-14 | 45% ±12 |
| MOD-B014 | Imposter Syndrome | Owner | -2 | 160 | 55-83-22 | 40% ±8 |
| MOD-B015 | Commitment Issues | Owner | -1 | 80 | 31-38-11 | 45% ±12 |
| MOD-B016 | Lunch Break | Owner | -2 | 160 | 44-95-21 | 32% ±8 |
| MOD-B017 | MINE! | Owner | -2 | 80 | 36-34-10 | 51% ±12 |
| MOD-B018 | Rubber Banding | Owner | -2 | 160 | 21-124-15 | 14% ±6 |
| MOD-B019 | Peer Pressure | Owner | -2 | 160 | 49-84-27 | 37% ±8 |
| MOD-B020 | Roll For Initiative | Owner | -3 | 160 | 55-91-14 | 38% ±8 |
| MOD-B021 | Whack-A-Mole | Owner | -3 | 80 | 33-36-11 | 48% ±12 |
| MOD-C001 | I Hereby Declare | Owner | 4 | 160 | 78-54-28 | 59% ±8 |
| MOD-C002 | Forgive Me, For I Have Moved | Owner | 3 | 80 | 35-28-17 | 56% ±12 |
| MOD-C003 | Did I Do That? | Owner | 3 | 160 | 93-30-37 | 76% ±8 |
| MOD-C004 | Retaliatory Swipe | Owner | 2 | 160 | 71-37-52 | 66% ±9 |
| MOD-C005 | Quiet Quitting | Owner | 5 | 80 | 25-33-22 | 43% ±13 |
| MOD-C006 | FOR THE EMPEROR | Owner | 4 | 160 | 61-46-53 | 57% ±9 |
| MOD-C007 | This Is Necessary | Owner | 4 | 80 | 24-26-30 | 48% ±14 |
| MOD-C008 | I've Been Waiting For This | Owner | 2 | 160 | 65-49-46 | 57% ±9 |
| MOD-C009 | YEET | Owner | 3 | 80 | 28-27-25 | 51% ±13 |
| MOD-C010 | Leap Of Faith | Owner | 3 | 80 | 28-28-24 | 50% ±13 |
| MOD-C011 | GET OVER HERE! | Owner | 4 | 80 | 24-27-29 | 47% ±14 |
| MOD-C012 | Freaky Friday | Owner | 3 | 160 | 67-56-37 | 54% ±9 |
| MOD-C013 | Wonderbread | Owner | 2 | 160 | 71-40-49 | 64% ±9 |
| MOD-C014 | Run, Forrest, Run | Owner | 2 | 80 | 28-29-23 | 49% ±13 |
| MOD-C015 | Ctrl+Z | Owner | 4 | 80 | 23-27-30 | 46% ±14 |
| MOD-C016 | Bullet Time | Owner | 4 | 160 | 71-44-45 | 62% ±9 |
| MOD-C017 | Get Off My Lawn | Owner | 3 | 80 | 31-28-21 | 53% ±13 |
| MOD-C018 | Dirt Hut | Owner | 3 | 80 | 29-28-23 | 51% ±13 |
| MOD-C019 | Everyone Has A Price | Owner | 5 | 160 | 78-48-34 | 62% ±8 |
| MOD-C020 | Gotta Go Fast | Owner | 2 | 160 | 77-41-42 | 65% ±9 |
| MOD-D001 | It's Dark And I'm Scared | Shared | 4 | 160 | 72-41-47 | 64% ±9 |
| MOD-D002 | I'm Literally Right Here | Owner | 3 | 80 | 34-26-20 | 57% ±13 |
| MOD-D003 | What's In The Cloud, Bro | Shared | 2 | 160 | 67-71-22 | 49% ±8 |
| MOD-D004 | Known Unknowns | Shared | 2 | 80 | 36-29-15 | 55% ±12 |
| MOD-D005 | Sus | Owner | 3 | 160 | 82-50-28 | 62% ±8 |
| MOD-D006 | Cat Mode | Owner | 1 | 80 | 32-25-23 | 56% ±13 |
| MOD-D007 | Recalculating… | Shared | 3 | 80 | 30-40-10 | 43% ±12 |
| MOD-D008 | Big Beak Is Watching | Shared | 2 | 80 | 37-33-10 | 53% ±12 |
| MOD-D009 | Invisibility Cloak | Owner | 3 | 160 | 72-42-46 | 63% ±9 |
| MOD-D010 | Night Shift | Shared | 3 | 80 | 37-34-9 | 52% ±12 |
| MOD-D011 | Footprints | Owner | 1 | 80 | 32-25-23 | 56% ±13 |
| MOD-D012 | Flashlight | Owner | 2 | 160 | 65-49-46 | 57% ±9 |
| MOD-D013 | Poker Face | Owner | 1 | 80 | 32-25-23 | 56% ±13 |
| MOD-D014 | Shell Game | Owner | 3 | 160 | 100-39-21 | 72% ±7 |
| MOD-D015 | Camouflage | Owner | 3 | 160 | 151-2-7 | 99% ±2 |
| MOD-D016 | Jump Scare | Shared | 2 | 80 | 33-38-9 | 46% ±12 |
| MOD-D017 | Crystal Ball | Owner | 1 | 80 | 32-25-23 | 56% ±13 |
| MOD-D018 | Tells | Owner | 1 | 80 | 32-25-23 | 56% ±13 |
| MOD-D019 | Spoiler Alert | Shared | 3 | 160 | 5-12-143 | 29% ±22 |
| MOD-D020 | Masquerade | Shared | 4 | 80 | 41-32-7 | 56% ±11 |
| MOD-E001 | Hatoful Gambit | Owner | 5 | 160 | 51-80-29 | 39% ±8 |
| MOD-E002 | The Small Council | Owner | 3 | 160 | 13-83-64 | 14% ±7 |
| MOD-E003 | Yeah, There Are Three Of Them | Owner | 3 | 160 | 7-139-14 | 5% ±3 |
| MOD-E004 | Equivalent Exchange | Owner | 5 | 160 | 84-42-34 | 67% ±8 |
| MOD-E005 | Twin Telepathy | Shared | 2 | 80 | 39-30-11 | 57% ±12 |
| MOD-E006 | BOY. | Owner | 4 | 160 | 64-36-60 | 64% ±9 |
| MOD-E007 | Reject Queen, Embrace Knight | Owner | 2 | 80 | 30-24-26 | 56% ±13 |
| MOD-E008 | Moneyball | Owner | 4 | 160 | 89-10-61 | 90% ±6 |
| MOD-E009 | Slay Queen | Owner | 5 | 160 | 106-28-26 | 79% ±7 |
| MOD-E010 | Holy Knight | Owner | 4 | 160 | 80-25-55 | 76% ±8 |
| MOD-E011 | Lawrence Of Arabia | Owner | 1 | 80 | 33-38-9 | 46% ±12 |
| MOD-E012 | Hopscotch | Owner | 2 | 160 | 39-75-46 | 34% ±9 |
| MOD-E013 | Overseas Hire | Owner | 3 | 160 | 43-92-25 | 32% ±8 |
| MOD-E014 | Crab Rave | Owner | 3 | 80 | 25-32-23 | 44% ±13 |
| MOD-E015 | Stonks | Owner | 3 | 160 | 87-56-17 | 61% ±8 |
| MOD-E016 | Hatchery | Owner | 4 | 80 | 31-32-17 | 49% ±12 |
| MOD-E017 | The Bodyguard | Owner | 3 | 160 | 77-55-28 | 58% ±8 |
| MOD-E018 | Zerg Rush | Owner | 3 | 160 | 80-42-38 | 66% ±8 |
| MOD-E019 | Knight Rider | Owner | 4 | 80 | 40-31-9 | 56% ±12 |
| MOD-E020 | Elephant In The Room | Owner | -3 | 80 | 35-32-13 | 52% ±12 |
| MOD-E021 | Respawn | Shared | 2 | 80 | 31-32-17 | 49% ±12 |

### Phase 1 rechecks

#### Hidden-piece cards (Camouflage, Shell Game)

Same setup as the sweep: 160 games, seeds 7000 to 7159, depth 2, cost-aware, curses spend (`LAUNCH_SPEND=1`). Raw: [balance/phase1-rechecks-hidden-2026-12-08.json](balance/phase1-rechecks-hidden-2026-12-08.json). The bot never guesses where a hidden piece is, so both rows still overstate the card against people.

| Card | Change | Cost | W-L-D | Win rate | Sweep | Verdict |
|---|---|---|---|---|---|---|
| Camouflage (D015) | Rules version 2, first try: one hidden piece at a time, 4 still moves; it shows when an enemy piece attacks it | 3 | 87-32-41 | **73% ±8** | 99% | Big drop, still above 60%. |
| Camouflage (D015) | Same rule at cost 5 (manager's run) | 5 | 93-29-38 | **76% ±8** | 99% | Cost did not move it. |
| Camouflage (D015) | Rules version 2, as shipped: also 6 still moves (was 4); pieces shielding their King never take the slot | 3 | 96-27-37 | **78% ±7** | 99% | Ships. Watch with real-player data. |
| Shell Game (D014) | Cost 3 to 5 | 5 | 88-35-37 | **72% ±8** | 72% | Ships at 5. Watch with real-player data. |

**Decision (manager, 2026-12-08):** both cards ship as above and are on the watch list for real-player data. Neither cost nor these rules pull the bot rows into the band, because the bot never looks for a hidden piece.

- **Camouflage: watch with real-player data.** The one-piece rule took about 25 points off. After that, neither cost 5 (76%) nor 6 still moves (78%) moved the row; all three version 2 rows are within each other's ± range. The bot never tests a square for a hidden piece, so a single hidden piece wins about as often whatever it costs or however long it takes to hide.
- **Shell Game: watch with real-player data. The bot reads every cup as a pawn.** Two more points of cost gave the same 72%. The edge is likely not the price: the bot reads every cup as a pawn, so it likely leaves its pieces where the hidden Queen takes them, and trades a minor piece for a cup it thinks is a pawn. People will guess the Queen. Suggestion: hold at 5 and recheck on 320 games against a bot that treats a cup as its most dangerous possible piece, before any rule change. If a rule change is wanted: one decoy instead of two.

### Phase 1 rechecks: ability cards

Same setup as the sweep: depth 2, cost-aware, curses spend their points (`LAUNCH_SPEND=1`), cap 160 plies, card side alternating, seeds 7000 to 7159 (160 games). Win rate is W/(W+L). Raw: [balance/phase1-ability-cards-2026-12-08.json](balance/phase1-ability-cards-2026-12-08.json).

| Card | Rule | Cost | W-L-D | Win rate | Before |
|---|---|---|---|---|---|
| Moneyball (E008) | At most 2 drops a game, then no Tokens | 5 | 73-48-39 | 60% (60.3) | 90% at 4 |
| **Moneyball (E008), built** | Same | **6** | 64-65-31 | **50%** ±9 | |
| Rubber Banding (B018), draft | Every 12th; no snap if any piece is free after it; that lag waits | -2 | 47-87-26 | 35% ±8 | 14% |
| Rubber Banding (B018), draft | Same; that lag waits | -3 (test) | 59-75-26 | 44% ±8 | |
| Rubber Banding (B018), draft | Same; that lag is skipped | -2 | 57-81-22 | 41% ±8 | |
| Rubber Banding (B018) | Every 12th; no snap only if the snap itself leaves a piece free; that lag is skipped | -2 | 47-95-18 | 33% ±8 | |
| **Rubber Banding (B018), built** | Same | **-3** | 63-69-28 | **48%** ±9 | |
| Did I Do That? (C003) | Cost only (rook move captures) | 6 | 96-40-24 | 71% ±8 | 76% at 3 |
| **Did I Do That? (C003), built** | Rook move to an empty square only | **3** | 67-50-43 | **57%** ±9 | |

- **Moneyball: in band at cost 6.** The cap works (the bot now drops 2 times a game, was about 7), but at cost 5 it sat just over the line, so it took the one extra point the manager allowed. Cost 6 lands at 50%.
- **Did I Do That?: in band at cost 3 with the new rule.** Three points of cost alone moved it only 5 points (71% at 6). With the rook move unable to capture it reads 57% at its old cost 3, so the cost goes back to 3 and Story needs no legacy cost for it. It stays on the 2v1 bot hold until a 2v1 recheck.
- **Rubber Banding: below the band at -2 (33%).** The first draft skipped the snap whenever any piece was free after it (41%), but that let a player dodge the lag by leaving an unrelated piece hanging. The built rule skips the snap only for a piece the snap itself leaves free, as the rules-keeper and reviewer asked, and it reads 33%. The draft rows sit inside each other's noise (±8), so the true drop may be smaller. At -3 the built rule reads 48%. **Decision (manager):** cost -2 to -3, curse rating stays 2. A known break from the curse pricing table (curse 2 would price at -2), priced by the balance run like Imposter Syndrome and YOU DIED. A cheaper curse needs no Story legacy cost: an old run keeps the lower of its old and new cost, and -3 is lower.

### Phase 2 step 1: rechecks before any change

Every remaining out-of-band card from the sweep, tested before anything shipped, so the manager could pick from one table. Same setup as the sweep (depth 2, cost-aware, curses spend, relics first, cap 160 plies), 160 games each on seeds 7000 to 7159. Cost rows use a test cost (`LAUNCH_COST`); rule rows use a harness-only copy of the card with one rule changed (not kept in the repo; the shipped rules are rechecked in their own sections). Raw: [balance/phase2-step1-2026-12-08.json](balance/phase2-step1-2026-12-08.json).

**Harness fix: up to 8 compensation pawns.** The harness gave the other side one pawn per point of cost, but had only six squares for them. Any cost above 6 was measured as 6: Equivalent Exchange read 89-54-17 at both 6 and 7. It now has eight squares (the first six in the same order, so every row at cost 6 or less is unchanged). The 7 below is rerun with the new cap.

| Card | Sweep | Tested | W-L-D | Win rate | Pick (manager) |
|---|---|---|---|---|---|
| Overseas Hire (E013) | 32% at 3 | cost 2 | 49-96-15 | 34% ±8 | |
| | | cost 1 | 58-83-19 | 41% ±8 | **Cost 1** |
| Peer Pressure (B019) | 37% at -2 | cost -3 | 56-89-15 | 39% ±8 | **Cost -3** |
| Hatoful Gambit (E001) | 39% at 5 | cost 4 | 68-67-25 | 50% ±8 | **Cost 4** |
| Wonderbread (C013) | 64% at 2 | cost 3 | 46-59-55 | 44% ±9 | **Cost 3** |
| BOY. (E006) | 64% at 4 | cost 4 again (after its King fix) | 74-33-53 | 69% ±9 | |
| | | cost 5 | 69-52-39 | 57% ±9 | **Cost 5** |
| Gotta Go Fast (C020) | 65% at 2 | cost 3 | 68-44-48 | 61% ±9 | |
| | | cost 4 | 46-53-61 | 46% ±10 | **Cost 4** |
| Retaliatory Swipe (C004) | 66% at 2 | cost 3 | 77-46-37 | 63% ±9 | |
| | | cost 4 | 51-54-55 | 49% ±10 | **Cost 3**: at 4 the 2v1 friends fell to 36%, under the 38% line; 63% at 3 is logged as watch |
| Zerg Rush (E018) | 66% at 3 | cost 4 | 56-43-61 | 57% ±10 | **Cost 4** |
| | | cost 5 | 78-45-37 | 63% ±9 | (noise against cost 4) |
| Equivalent Exchange (E004) | 67% at 5 | cost 6 | 89-54-17 | 62% ±8 | |
| | | cost 7 (8-pawn cap) | 81-50-29 | 62% ±8 | Cost does not move it: **rule**, the Chancellor's knight move cannot capture, cost 5 |
| Lunch Break (B016) | 32% | only the rooks go to lunch | 60-80-20 | 43% ±8 | **Rule** |
| They Were The Traitor (B006) | 34% | never the Queen | 42-100-18 | 30% ±8 | worse |
| | | only a knight or bishop | 61-77-22 | 44% ±8 | **Rule** |
| Roll For Initiative (B020) | 38% | roll every 6th move | 50-86-24 | 37% ±8 | **Hold**: watch with real-player data |
| Main Character Syndrome (B010) | 70% | Queen every 3rd move | 70-64-26 | 52% ±8 | **Rule** |
| Bullet Time (C016) | 62% | 1 use a game | 58-49-53 | 54% ±9 | **Rule** |

Everyone Has A Price (62% at 5) holds at 5: at 6, The Pigeon Who Was There would be over 8 points. Invisibility Cloak, Sus and Stonks hold too.

**Retaliatory Swipe in 2v1.** The 2v1 bot drafts it at a quarter weight. Random drafts (friends 8 points, bot 12; repeatable proxy: depth 2, friends on the bot's search, bot slip 20%; seeds 1 to 100), with a test cost (`BALANCE_COST`, harness only):

| Swipe cost | Friends win | Bot wins | Draws |
|---|---|---|---|
| 2 | 45% | 49% | 6% |
| 3 | 38% | 55% | 7% |
| 4 | 36% | 55% | 9% |

A dearer Swipe is drafted less by the friends, so they dip; 100 games swing about 10 points.

### Phase 2 rechecks: curses

The four approved curse changes, checked once with the real code. Same setup as the sweep: depth 2, cost-aware, curses spend their points (`LAUNCH_SPEND=1`), cap 160 plies, card side alternating, seeds 7000 to 7159 (160 games). Win rate is W/(W+L). Raw: [balance/phase2-curses-2026-12-08.json](balance/phase2-curses-2026-12-08.json).

| Card | Change | Cost | W-L-D | Win rate | Sweep | Result |
|---|---|---|---|---|---|---|
| Lunch Break (B016) | Rules v2: only the rooks (and rook stand-ins) go to lunch; the Queen keeps working | -2 | 60-80-20 | **43% ±8** | 32% | In band. Harness test copy read 43%. |
| They Were The Traitor (B006) | Rules v2: the traitor is a knight, bishop or other light piece, never the Queen, a rook or the Bodyguard; a pawn only if none is left | -3 | 62-75-23 | **45% ±8** | 34% | In band. Harness test copy read 44%. Rerun after the Bodyguard was excluded: the same 160 results (the owner bought The Bodyguard in 7 games; no game changed). |
| Main Character Syndrome (B010) | Rules v2: the Queen must move every 3 of your moves (was 4) | -1 | 70-64-26 | **52% ±8** | 70% | In band. Harness test copy read 52%. |
| Peer Pressure (B019) | Cost -2 to -3, no rule change | -3 | 56-88-16 | **39% ±8** | 37% | Still below the band; on the manager's watch list. -3 is the curse table's floor. |

White and Black tallies (W-L-D): Lunch Break 31-39-10 / 29-41-10; Traitor 26-40-14 / 36-35-9; Main Character Syndrome 27-36-17 / 43-28-9; Peer Pressure 30-40-10 / 26-48-6.

- **Peer Pressure:** one point of cost moved it about 2 points (37% to 39%), inside the noise. The bot plays into forced pawn captures it does not see coming; a rule change would be the next step if real-player data agrees.
- Old games replay these three rule changes under rules version 1 (`docs/replays.md`). Story needs no legacy costs: no cost went up.

### Phase 2 rechecks: costs

Cost changes only, no rule changes, manager approved. Same setup as the sweep (depth 2, cost-aware, curses spend their points, cap 160 plies, card side alternating), 160 games each. Win rate is W/(W+L).

| Card | Cost | Win rate | Sweep (old cost) |
|---|---|---|---|
| Overseas Hire (E013) | 3 to **1** | **41%** | 32% at 3 |
| Hatoful Gambit (E001) | 5 to **4** | **50%** | 39% at 5 |
| Wonderbread (C013) | 2 to **3** | **44%** | 64% at 2 |
| BOY. (E006) | 4 to **5** | **57%** | 64% at 4 |
| Gotta Go Fast (C020) | 2 to **4** | **46%** | 65% at 2 |
| Zerg Rush (E018) | 3 to **4** | **57%** | 66% at 3 |
| Retaliatory Swipe (C004) | 2 to **3** | **63%** ±9 (77-46-37), watch | 66% at 2 |

- Six of the seven are in band. Zerg Rush lands in band at 4, one point short of the sweep's suggested 5.
- **Retaliatory Swipe ships at 3, on watch.** 1v1 reads 63% at 3 and 49% at 4, but 4 drops the 2v1 friends under the manager's 38% line. 2v1 random drafts, win rate of the friends / the bot when the card is drafted: cost 2 45% / 49%, cost 3 38% / 55%, cost 4 36% / 55%. Its 2v1 bot pick weight (0.25) stays.
- Story: runs keep the costs they started with; runs recorded before costs were kept play the cards made dearer at their old cost (`story/costs.ts`). Two fixed opponents went over 8 points with Gotta Go Fast at 4, so they changed on opponent loadouts 2: the Feral Choir brings Run, Forrest, Run instead of Gotta Go Fast (7), and "Blitz" Bertrand drops Run, Forrest, Run (7 with Swipe at 3). Coach Plover reads 8 with Swipe at 3 and stays. Runs on earlier loadouts keep the old ones.

### Card audit rule changes (2026-12-14)

Same setup as the Phase 2 rechecks: `balance:launch`, depth 2, curses spend their points, 160 games on seeds 7000-7159, 160-ply cap, sides alternate. Each card was also run on its old rules on the same main, to split the rule change from drift.

| Card | Change | Cost | Old rules | W-L-D | Win rate | Result |
|---|---|---|---|---|---|---|
| Hatoful Gambit (E001) | v2: a hop never gives check | 4 | 50% (v1) | 63-70-27 | **47% ±8** | In band. 22 of 160 games changed. Keep 4. |
| They Were The Traitor (B006) | v3: never defects into check; the search restarts every time | -3 | 41% (v2) | 46-93-21 | **33% ±8** | Below the band. Cost is at the curse floor. |
| They Were The Traitor (B006) | Option: the first hesitation ends the curse | -3 | | 62-78-20 | 44% ±8 | In band, but a player could park the King to dodge the curse for good. Not shipped. |
| They Were The Traitor (B006) | Option: picks that would check allowed, restart every time | -3 | | 49-88-23 | 36% ±8 | Below the band. Not shipped. |
| They Were The Traitor (B006) | **v4: the search restarts once, then the curse ends** | -3 | | 57-85-18 | **40% ±8** | At the band's floor. Shipped (manager ruling); watch with real-player data. |
| Conscientious Objector (B007) | v2: the pacifist attacks nothing | -1 | 45% (v1) | 65-77-18 | **46% ±8** | In band. 1 of 160 games changed. Keep -1. |
| Bandersnatch Protocol (A008) | v3: the echo obeys every other card | 3 | 46% (8 Dec) | 66-78-16 | **46% ±8** | Same games as 8 Dec: no other card blocks an echo in a solo run. Shared, so no drafter edge. Keep 3. |

No turn skips in any run.

### Story opponents without Ctrl+Z (2026-12-08)

Ctrl+Z is human only: no bot ever presses it, so three fixed Story opponents carried a dead 4-point card. Each swaps it for a bot-usable card of the same cost (opponent loadouts 3; runs on earlier loadouts keep Ctrl+Z). House-balance harness with `HOUSE_SWAP_CARD`, 60 games, seeds 0 to 59. W-L-D is Viktor's; the % is his wins over all 60 games, as in the gatekeeper rows above.

| Opponent | Before (Ctrl+Z) | After | Card |
|---|---|---|---|
| Reginald Beak, Tower 2 gate | 17-32-11 (28%) | 17-35-8 (28%) | I Hereby Declare |
| Agatha Overdue (Match) | 59-0-1 (98%) | 59-0-1 (98%) | Gotta Go Fast |
| Magnus, Tower 5 gate | 24-26-10 (40%) | 23-29-8 (38%) | I Hereby Declare |

- Reginald and Agatha read the same before and after: the swap gives them a card they can use without making them harder.
- Magnus ran the same 60 seeds before and after (his slip is seeded). Viktor's score (win 1, draw 0.5) moved by -3.3 points; 39 of 60 games changed result, so the pairing removes little noise. Inside the 5-point line the manager set, so no slip change. The 40% before matches the live 37% row (60 games) within noise.

## Card table

Generated by `pnpm --filter @pigeon-chess/game-core balance` on 2026-11-13. This table is old (depth 1, 40 games, no cost compensation). Use the full 1v1 sweep of 2026-12-08 above instead.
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
