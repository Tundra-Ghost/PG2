# Rule the Roost · matched balance trials

Recorded against the uncapped economy at `83db8963`. Campaign tests remove `winter.marketVersion` to keep pre-cap shops and impose the requested cap only once. Other gameplay patches can change results. These are deterministic policy comparisons on Street difficulty. A result of 50% means the scripted player cleared half of this particular sample. Human players have different goals, strategies, reaction times and tolerance for risk. Use the comparisons to pick playtests.

## Reproduce

From `game/`, run the opt-in experiments on one worker. Substitute one of `sample` (quick policy check), `turf`, `captains`, `cards`, `hatch`, `journey`, `economy`, `approach` or `restock` to isolate a trial. The complete sweep takes several minutes.

```sh
ROOST_MATCHED=all pnpm exec vitest run src/components/Roost/matchedBalance.test.ts --maxWorkers=1 --disableConsoleIntercept > /tmp/roost-matched.log
```

Each `MEASURE` line contains a JSON group summary. Divide the sums by `n`. Each `JOURNEY` line is one campaign with a seed, hero, player policy and outcome. Pair campaigns on seed and hero. All comparisons use the same initial positions or campaign starts within each trial. Downstream decisions, RNG consumption and rewards can diverge. The simulation files are test-only. Positions are terminal or the test throws.

## Why Turf scored 46.5%

Replayed the exact 1,120 Turf openings from `ROOST_SOAK`, including the two loadouts, all ten districts, rotating hands and quarter elite share. Each policy starts after the same deal, with the same captain and pieces.

| Move and power policy | Wins | Rate | Saved / reversed vs first | Empty flag-to-flag moves | Leader deaths |
|---|---:|---:|---:|---:|---:|
| Original greedy, first target | 521 | 46.5% | — | 3,321 | 463 |
| Correct leaving cost only, first target | 634 | 56.6% | 179 / 66 | 570 | 409 |
| Capture early, first target | 782 | 69.8% | 319 / 58 | 363 | 274 |
| Capture early, aimed powers | 810 | 72.3% | 345 / 56 | 369 | 250 |
| Guard high-risk squares, aimed powers | 782 | 69.8% | 324 / 63 | 516 | 243 |

The original heuristic pays 22 and another 30 for reaching a flag but charges only 20 to leave one. Charging 52 instead recovers 113 net wins. The capture player values flags at 4 until the last two turns and then at 36, and passes if all moves lose value. The guard player values early flags at 11 and discounts squares in visible enemy reach. Neither sees future rolls.

Of the original 599 failures, 463 lost the king, 105 tied with a living king, and 31 finished behind with a living king. Of 592 leads entering the last reply, 76 became losses. Even the capture player with aimed powers wins only 124/336 late short-squad tables, compared with 303/336 late veteran tables. Those loadouts differ in multiple ways. See the controlled comparison below.

**Keep the strict majority and the rival's last reply.** Teach players to remove threats first, hold claimed flags and pass when moving would abandon one. Show a tie as a losing position. Test the late short-squad scenario with people before changing board generation.

## Captain powers under identical conditions

All eight standard districts × nine goals × 12 seeds = 864 positions. Levels by district ID are 10, 20, 30, 40, 50, 60, 20 and 40. Each uses the first three offered rules, no elite and the same king, two pawns, knight and bishop. Bare has zero XP. Equipped has eight XP each, a bomb pawn, a berserker knight, Echo, Shock, Fang, Clock and Clone. Armor is excluded because it can disqualify Night watch and reroll the hand. The test checks the same opening terrain, targets, RNG, locked rules, hazards and piece locations for every captain and build. Three policies × two builds × nine arms = 46,656 fights.

| Captain | Bare direct | Bare capture | Bare guard | Equipped guard | Bare guard vs bosses (96) |
|---|---:|---:|---:|---:|---:|
| Powers off | 47.8% | 53.1% | 64.7% | 77.9% | 22.9% |
| Pip | 56.1% | 62.2% | 70.9% | 86.2% | 34.4% |
| Duchess | 58.9% | 66.8% | 70.8% | 84.1% | 32.3% |
| Mortimer | 60.1% | 67.0% | 76.0% | 86.9% | 40.6% |
| Rat King | 69.9% | 74.2% | 79.2% | 87.7% | 60.4% |
| Bishop Beak | 75.1% | 78.9% | 79.9% | 92.9% | 42.7% |
| Magpie | 48.5% | 58.3% | 66.0% | 77.5% | 30.2% |
| Architect | 52.1% | 58.3% | 66.7% | 80.8% | 25.0% |
| Lunatic | 47.1% | 56.2% | 67.2% | 78.8% | 32.3% |

The control is Pip with power use disabled. Direct spends charges on the first available target. Capture and guard use captain-specific targeting and sometimes save charges. Bishop Beak and Rat King deliver robust value. The bots rarely exploit deliberate walls or weather. Magpie's copied movement can hurt flag defense (45.8% vs 50% bare guard) while helping escort (99% vs 82.3%). Show which movement will be replaced before confirming a copy. Test a version retaining the king's adjacent steps before granting blanket buffs. Captain-specific starting squads return in the campaign trial.

## Which rules justify a slot?

The card trial uses 3,456 non-elite deals with native starting squads and no relics. Half add a knight and rook. It rotates captains across 48 seeds per goal and district. All ten legal triples are played in offer order by both capture and guard for 69,120 fights. For each offered rule, compare the six triples containing it to the other four on that very deal. Payout is the actual settled crumb delta on wins and zero on losses.

The contrast includes synergies and the opportunity cost of dropping another rule. Both styles are averaged within each deal before calculating spread. Bands are descriptive ±1.96 sample standard errors over deal means, without multiple-comparison adjustment. Read differences in percentage points (pp).

| Rule | Deals | Win difference | Crumbs per attempt |
|---|---:|---:|---:|
| Shunt | 374 | +9.5 ± 2.0 pp | +1.4 |
| Bodyguard | 322 | +9.2 ± 2.3 pp | +1.3 |
| Mourning veil | 386 | +9.0 ± 2.1 pp | +1.2 |
| Rush hour | 241 | −2.1 ± 2.0 pp | +5.9 |
| Hatchlings | 405 | −5.8 ± 3.0 pp | −2.7 |
| Glass crown | 340 | −16.9 ± 2.4 pp | +2.8 |

Changing the triple changed the outcome on 41.8% of capture deals and 38.0% of guard deals. Taking a named combination vs no combination averaged +2.12 ± 0.68 pp. Keep competing combinations. Flag Glass crown's lost HP prominently and show the resulting total. The 12-crumb upside is weak compared with Rush hour, but increasing common payouts is a low priority given the wallet data below.

### Why two more pawns can hurt

For every triple with Hatchlings, replayed the same opening with the extra pawns removed, or moved towards the edges on their original ranks, leaving shields, rules and pickups intact. The edge variant avoids occupied, blocked, targeted and dangerous tiles. Over 813 deals, non-summoned pieces averaged 18.16 starting moves without the pawns, 12.08 with them and 14.52 with edge placement. Corresponding wins were 69.7%, 66.4% and 68.5%.

| Matched subset | Deals | Edge placement vs current |
|---|---:|---:|
| Original sample | 405 | +2.4 ± 3.1 pp |
| New seeds | 408 | +1.8 ± 2.7 pp |
| 4-wide | 39 | +7.5 ± 8.9 pp |
| 6-wide | 447 | +4.4 ± 2.6 pp |
| 8-wide | 327 | −1.7 ± 3.4 pp |

Try edge placement only on six-wide boards first. The overall holdout is inconclusive and boss results were weaker. A more concrete issue is that reversing click order changed starting unit state in 8.5% of these triples. Night watch shields only pawns already present when it resolves. Resolve opening summons before shielding so a hand has consistent effects, or make selection order explicit in the preview.

## Campaign progression

Each policy plays all eight captain kits on each seed 4100–4131 with all four standard route combinations balanced. This is a synthetic profile with all eight captains, twelve feathers and an empty vault. Mimic and Stampede normally require twelve feathers. These trials standardized access to both from the start, including in initial sweeps where the test called the evolution engine directly. The first feather-based vault unlock is at eighteen. Treat this as a controlled kit comparison, not a new-save forecast. No detours, wagers, sacrifices, swaps, checkpoint resumes or rewinds. The player chooses Free Flock at the council. It takes one preferred affordable reward per stop, prioritizing life when low, and evolves and mutates eligible units. It spends Aegis and Shockwave on opening if available, skipping Aegis with Armor. It does not use time cards. After a loss it changes lane if possible and cycles through other triples on repeats. Boss repeats keep their table.

| Policy | Clears / 256 | First boss first try | Ended on a boss | Ended on 59 wins |
|---|---:|---:|---:|---:|
| Direct, left lane, first three | 85 | 164/253 | 128 | 44 |
| Guard, left lane, first three | 129 | 209/255 | 115 | 57 |
| Guard, route and draft priorities | 118 | 225/255 | 125 | 76 |
| Capture, route and draft priorities | 105 | 194/255 | 140 | 70 |

Route priorities favor heist, escort and non-elites. Draft priorities favor protective picks, escort mobility and combinations. They improve first-boss results but leave the player weaker late. The bots do not optimize builds or adapt to every loss. **508 of 587 failed campaigns end on a boss**, including 247 at the final table. Rescue options and persuasive previews before boss battles deserve priority over changes to the general Turf rules.

The guard policy's 129 clears by captain in the order above are 20, 21, 19, 19, 20, 12, 9 and 9 out of 32 each. The small sample includes the real starting squads, including Magpie's twin knights, Architect's twin rooks and Lunatic's queen and extra pawn. Look for strategy gaps on those three captains.

### Pacing a first clear

Each winning run averages 62–66 battles including losses, 425–467 moves or passes, 305–348 rival replies, 105–118 captain actions and about 29.6 minutes of authored scenes. The timing estimate counts each cinematic once, 0.63 seconds per reply, 0.94 per result and the following assumed interaction times. The model excludes loading, tutorials, pausing and rewatching.

| Pace | Move | Draft | Loot | Shop | Power/card | Travel per stop | Upgrade | Median minutes across the four policies |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Fast | 5 | 10 | 6 | 12 | 3 | 3 | 6 | 101–105 |
| Considered | 11 | 18 | 10 | 18 | 4 | 5 | 10 | 163–172 |
| Deliberate | 16 | 27 | 14 | 25 | 6 | 8 | 12 | 222–234 |

For guard, the middle half of considered clears lasts 164–179 minutes. One extra second per move adds roughly 7–8 minutes. Three hours is plausible for first-timers without lengthening battles. Measure actual play before adding compulsory encounters. A player skipping scenes could save another half-hour.

## Shop prices and first-attempt boss aid

**Recommendation.** Limit ordinary relics to two per bakery or market, keep the first at list price and add 30 crumbs to the second. Offer a single extra captain charge for the upcoming boss at 50, 80, 110, 140, 170 or 200 crumbs by chapter. Preview the next price, let the player decline and make the purchase expire after the first attempt. Preserve unlimited access on legacy saves. Avoid selling an automatic Shockwave here.

### One purchase per shop

Repeat the guard campaigns, changing only consumable or purchase behavior. Saving one Aegis and Shockwave for bosses improved 129 clears to 139 (24 rescued, 14 reversed). Buying a supply on the approach is much more powerful. The experimental offer bypasses hand capacity, fires just after the usual opening cards and cannot repeat an active card. Aegis is skipped with Armor. Each card policy falls back to the other if its preferred card would be redundant. No supply can be bought on retries.

| Optional provision when affordable | Clears / 256 | Saved / reversed vs none | Ended on 59 wins | Median wallet at victory |
|---|---:|---:|---:|---:|
| None | 129 | — | 57 | 1,375 |
| One captain charge | 156 | 27 / 0 | 39 | 629 |
| Aegis first | 191 | 64 / 2 | 39 | 640 |
| Shockwave first | 186 | 58 / 1 | 41 | 646 |

Every reached boss was affordable in this cohort. The separate `probe` replayed only the immediate encounter with and without the hypothetical provision, then continued the original campaign. Among eligible first attempts, power changed 1,100 wins to 1,147/1,377 (+3.4 pp), Aegis 397 to 457/503 (+11.9 pp) and Shockwave 1,006 to 1,122/1,280 (+9.1 pp). On the last boss, power changed 86 to 104/186 and Shockwave 86 to 105/186. Different eligibility makes the card comparisons conditional.

### Multiple purchases per shop

Keep the first choice, then buy affordable preferred items and ordinary relics while available. This includes new items revealed by purchases. A cap applies only to ordinary relics per shop. No cursed relics or gambling. The unrestricted control matched the earlier economy sweep for every seed and captain on wins, moves, wallet, purchases and relic count.

| Ordinary relic policy | Clears / 256 | Saved / reversed vs two +30 | Ended on 59 wins | Mean relics bought per clear | Median wallet at victory |
|---|---:|---:|---:|---:|---:|
| Unlimited | 229 | 56 / 7 | 3 | 22.3 | 835 |
| One | 150 | 24 / 54 | 50 | 4.3 | 1,195 |
| Two, flat price | 180 | 3 / 3 | 35 | 8.1 | 1,145 |
| Two, second +30 | 180 | — | 36 | 8.0 | 1,034 |
| Two, second +30 and paid power | 183 | 13 / 10 | 34 | 7.7 | 338 |
| Two, second +30 and paid Shockwave first | 221 | 45 / 4 | 18 | 7.6 | 377 |

The stock cap drives most of the difficulty change. The surcharge alone barely moves outcomes. In the capped economy paid power was affordable on 1,272/1,417 approaches. Its net gain of three clears in 256 is small and hides 23 outcomes that flipped. Saving for a relic can beat buying a charge. Shockwave-first restores almost the entire advantage of unlimited shopping. The model always buys eligible aid, so experienced players who decline bad purchases may do better. Watch clear rates by captain and spending habits before tuning again.
