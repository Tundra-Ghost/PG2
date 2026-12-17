# Rule the Roost · do bosses get to fight?

**Recommendation.** Give the boss a net +2 move score in phase II. Let it sidestep once when the threshold hit leaves the same bird able to repeat the attack on a bonus move. An occupied or threatened escape route can still pin it. Keep boss HP, bonus actions, Kingslayer, promotions and the courier intact. On 256 full-shopping Street campaigns this raised personal phase-II actions from 36% to 81% of first victories and preserved 183 clears.

New-market baseline at `382267b2`. This study separates four events that can look identical in a short fight.

1. **Opening knockout** means the player won before the first rival reply. One turn can contain three moves, powers and consumables. A kill by a hazard during the first reply does not count.
2. **Boss action** means the actual boss moved or attempted a capture. Guards, teleports, environmental effects and free reactions are counted separately. An attack can be blocked.
3. **Phase II opportunity** means at least one AI selection ran after the HP threshold. This includes cases where a guard took the move, or no legal move existed.
4. **Signature resolved** means a sweep, toll, root, flood, awakening or rewind forecast issued during phase II actually reached resolution, a phase-II grate spawn, shuffle or resurrection happened, or the Crown took a move using its queen movement. This counts execution even when the player dodges the attack. It excludes the phase banner, the Grandmaster's passive knight movement, and the Crown's immediate theft and broken tiles. A forecast alone does not count. The Belfry tracks a pending strike, so resolving a rewind in phase II need not mean that both new targets were struck.

## How a turn-one kill happens

The engine guarantees the threshold **per hit**. A hit that would cross the threshold stops there. Another hit during the same action or the next bonus action can immediately finish the boss. The threshold itself does not grant a reply.

| Street boss | HP | Phase II starts at | Ordinary direct hits to kill | With Kingslayer |
|---|---:|---:|---:|---:|
| Chapters 1–3 | 3 | 1 | 3 | 2 |
| Chapters 4–5 | 4 | 2 | 4 | 2 |
| Black Crown | 6 | 2 | 6 | 3 |

Each higher difficulty adds one HP. The Crown always changes phase at two HP. Other bosses use half maximum HP rounded down. The calculation assumes no shield, additional boost, chain damage or hazard. Kingslayer adds a point to **every** direct attack on the boss. A surviving target stays on its square, so a line attacker can repeat the same attack without repositioning.

Three Street runs illustrate how the same opening pattern can come from different captains.

* Seed 4100, Rat King at the Grandmaster. Sewer call puts a pawn on the far rank. It promotes on spawn. False start and Lightning rod give the summoned queen three strikes from e6 to f6. The second triggers the phase change and the third kills.
* Seed 4101, Rat King at the Black Crown. The same summoned **pawn** attacks g7 to h8 three times for two damage each. Restricting immediate promotion alone would miss this case.
* Seed 4101, Magpie at the Black Crown. A queen repeats a1 to h8 three times with Kingslayer. The Crown still steals power and breaks tiles on surviving hits.

The rival AI also subtracts two points from every boss move in `battle.ts`. It compares the best move across the entire side. A guard can win this comparison even if the boss has an open lane. This is particularly visible in a large late-game formation. Increasing HP would add more opportunities for guards, with no guarantee that the boss itself acts.

## Campaign sample

1,920 runs through the live capped shelves, including a lower-spending policy and one that explicitly focuses the visible boss. The tables below use full shopping, a courier when affordable and threat-aware moves. They count first attempts only. Exposure columns use the number of first-attempt player victories as their denominator.

| Difficulty | Campaign clears | First-attempt boss wins | Opening knockouts | Boss acted | Phase II AI opportunity | Boss acted in II | Signature resolved |
|---|---:|---:|---:|---:|---:|---:|---:|
| Street | 183/256 | 1,247/1,417 | 67 (5.4%) | 531 (42.6%) | 1,101 (88.3%) | 445 (35.7%) | 551 (44.2%) |
| Rival | 80/128 | 506/648 | 11 (2.2%) | 224 (44.3%) | 485 (95.8%) | 193 (38.1%) | 359 (70.9%) |
| Ruthless | 57/128 | 365/528 | 2 (0.5%) | 167 (45.8%) | 357 (97.8%) | 132 (36.2%) | 258 (70.7%) |
| Black Crown | 25/128 | 187/314 | 0 | 94 (50.3%) | 185 (98.9%) | 77 (41.2%) | 148 (79.1%) |

All victories triggered the phase transition. In 16 Street wins, a chain of hits crossed the threshold and killed the boss within the same action. None of those 16 occurred in an opening knockout. Of 67 opening knockouts, 39 used two moves and 28 used three. In **54/67**, the player repeated the same direct attack from the same square. The 67 kills came from 38 distinct tables on 20 seeds. Rat King accounted for 19, Pip for 18. Fourteen involved a summoned queen. False start was equipped in 51 cases, Kingslayer in 44. Having a relic equipped does not show it was decisive.

Spending and loadout matter. On Street the single-purchase policy without a courier won 1,100/1,377 first attempts, only 14 on the opening turn. Prioritizing the boss above every capture in the full shopping policy changed opening wins from 67 to 66. The base policy already heavily weights the displayed boss target. Including retries, 67/1,350 full-shopping Street wins happened on turn one.

### Street districts

| Keeper | First wins / attempts | Opening kills | Boss acted | II AI opportunity | Boss acted in II | Signature resolved | Median replies on wins |
|---|---:|---:|---:|---:|---:|---:|---:|
| Groundskeeper | 220/255 | 5 | 125 | 192 | 98 | 54 | 3 |
| Rat Regent | 115/121 | 10 | 35 | 98 | 20 | 66 | 2 |
| Glass Widow | 114/123 | 0 | 63 | 102 | 56 | 20 | 3 |
| Grandmaster | 229/238 | 14 | 123 | 194 | 111 | 79 | 4 |
| Magician | 103/120 | 5 | 66 | 97 | 63 | 73 | 7 |
| Admiral Gull | 111/114 | 9 | 35 | 98 | 28 | 64 | 3 |
| High Inquisitor | 200/229 | 17 | 19 | 174 | 15 | 141 | 2 |
| Black Crown | 155/217 | 7 | 65 | 146 | 54 | 54 | 4 |

* **The final Crown often delegates its best move.** On Street the AI selected a phase-II action in 146 victories, but the Crown itself acted in only 54. On Rival, Ruthless and Black Crown difficulties, the corresponding opportunities were 56/57, 39/40 and 18/18. Actual queen moves occurred in 13, 6 and 4 of these victories. Stronger enemies often keep the boss on the sidelines. The Crown accounted for 62 of the 170 first-attempt boss losses on Street (36%).
* **Hazards need another turn to resolve.** A new phase forecast is usually made after the AI turn, then resolved after the next player turn. The Groundskeeper issued a phase-II sweep in 188 wins and resolved one in 54. The Glass Widow warned in 99 and resolved in 20. A warning can still affect a player's plan. Never apply a more dangerous hazard retroactively to squares marked under phase I.
* **A boss can be active without moving.** The High Inquisitor took a move in only 19 wins, but its phase-II resurrection resolved in 141. On the branching routes the Magician is a longer fight than Admiral Gull, with fewer first-attempt victories. The upper difficulties also eliminate more campaigns before the last table. Comparing survivors across difficulties overstates the strength of a typical starting build.

Including failed first attempts, Street bosses personally acted in 604/1,417 fights, attempted a capture in 506, reached phase II in 1,340 and resolved the signature in 594. Short boards can contribute to a fast opener. The 8×6 format produced 43 opening knockouts in 676 first victories versus 24 in 571 on 8×8. Seeds determine the format, so this is a correlation. Full-shopping Street wins had a median first hit on turn one, phase change on turn three and victory on turn four. **223 of 1,247** ended with at most one rival reply. Only 67 ended before it.

## Pacing

The timing sensitivity model from [the matched trials](roost-balance.md) counts actual actions, cards, powers, rival replies, stops, upgrades and authored scenes played once per winning run. The boss subtotal includes all boss attempts in that clear, their drafts, results and map travel. It excludes cinematics, upgrades and loot.

| Difficulty | Clears | Fast median | Considered median (middle half) | Deliberate median | Considered boss subtotal |
|---|---:|---:|---:|---:|---:|
| Street | 183 | 104 min | 169 (163–176) min | 231 min | 11.6 min |
| Rival | 80 | 106 min | 175 (166–182) min | 239 min | 16.0 min |
| Ruthless | 57 | 108 min | 178 (173–188) min | 244 min | 19.1 min |
| Black Crown | 25 | 110 min | 181 (174–196) min | 249 min | 18.6 min |

A single extra move and reply per boss adds roughly 70 seconds across six victories at the considered pace. Slowing bosses is a poor way to fill an eleven-minute gap. Real players may spend longer reading movement options or skip the 30 minutes of film. Measure first-play think time and scene skips before extending the route.

## Matched first-attempt replays

The experiment replayed all 1,417 opening positions in the full Street cohort. Only the original outcome advanced the campaign. All 256 control runs matched the live sweep on every logged campaign field. Counts in this table use **all attempts**, including losses, so the populations are identical.

| Test-only rule | Wins | Opening knockouts | Boss acted | Boss attacked | Boss acted in II | Signature resolved | Total player moves |
|---|---:|---:|---:|---:|---:|---:|---:|
| Current boss score −2 | 1,247 | 67 | 604 | 506 | 475 | 594 | 9,728 |
| Neutral score in II | 1,243 | 67 | 790 | 657 | 689 | 648 | 9,644 |
| +2 score in II | 1,246 | 67 | 1,101 | 852 | 1,020 | 721 | 9,875 |
| Sidestep only | 1,241 | 41 | 614 | 512 | 488 | 630 | 9,882 |
| Neutral in II + sidestep | 1,237 | 41 | 815 | 675 | 716 | 690 | 9,818 |

* **Initiative.** Phase I and the number of rival moves stay unchanged. Neutral removes the two-point boss penalty in phase II. The +2 version instead gives the boss a two-point advantage, a swing of four points. With +2, 23 defeats became victories and 24 victories became defeats. Personal boss attacks in phase II occurred in 701/1,246 wins, up from 339/1,247. A more active boss can also step into danger. Keep the threat penalty.
* **Sidestep.** If a direct hit crosses the threshold, a player bonus action remains and the same attacker can still strike the same square, try one free adjacent step breaking that piece's attack line. Choose the first clear cell in board order excluding terrain, holes, hazards, objectives, food and units. No damage, extra attack, immunity or canceled player action. Other attackers can exploit the new square. This was eligible on 118 tables, and a destination existed on 83. Of the original 67 opening knockouts, 41 remained opening wins and **66 still won**. The boss can be pinned. A live implementation should preview the escape and animate it, especially where the Crown also breaks tiles.
* **The final Crown.** Removing the penalty raised its phase-II moves from 60/217 to 112/217 attempts. First-try wins fell from 155 to 151. The step plus neutral bias gave 116 moves and 150 wins.

### Removing individual benefits

These replays are restricted to positions with the relevant benefit. The groups overlap, so the deltas do not add.

| Suppressed on first attempt | Tables | Opening wins before → after | Wins before → after |
|---|---:|---:|---:|
| Kingslayer | 225 | 44 → 6 | 214 → 180 |
| False start | 806 | 51 → 13 | 699 → 684 |
| Bell courier's extra charge | 1,272 | 62 → 55 | 1,120 → 1,096 |
| Rat King summoning either rat on promotion rank | 189 | 19 → 18 | 180 → 177 |

Kingslayer and False start are key enablers. Removing either strips value from many other encounters as well. Blocking promotion-rank summons does little on its own. The remaining pawn can still appear one square diagonally behind the boss and immediately attack.

## Controlled build stress test

Each cell is **opening knockouts / wins**, out of 960 matching starts. There are 19,200 boss fights including both hidden districts. These are intentionally extreme loadouts to isolate a combination, with the same eight allies and courier. They estimate what an optimized build can do when the right pieces line up. The regular campaign above estimates how often these opportunities arise under one shopping strategy.

| Relics | Street | Rival | Ruthless | Black Crown |
|---|---:|---:|---:|---:|
| None | 6/432 | 0/286 | 0/209 | 0/148 |
| False start | 15/551 | 0/381 | 0/277 | 0/213 |
| Kingslayer | 49/633 | 29/484 | 6/388 | 0/299 |
| Both | 315/724 | 158/621 | 15/493 | 0/401 |
| Both + Thunder hooves, Knightmare, Chain reaction | 316/762 | 158/646 | 17/537 | 0/432 |

The two-relic build won 43.5% of its Street victories on the opening turn. Adding three more relics produced just one extra opening kill on the same 960 boards. The strongest risk is repeated direct attacks using Kingslayer and an extra move. In the live Street cohort both relics were present in 176/1,417 first attempts and accounted for 38/67 opening knockouts.

At four HP a boss can die in two Kingslayer hits, but at six HP the Crown requires three. With both relics the Street High Inquisitor died before a reply in 40/63 victories. The Crown did so in 2/45. In the Forgotten Aviary and Clockwork Belfry this happened in 38/78 and 35/64 victories respectively, and their phase-II special resolved in only 4/78 and 3/64 victories. Keep a separate eye on detours, since a six-district campaign average hides these encounters.

Combat already pauses for a phase sheet on nonterminal campaign transitions. All 67 live Street opening wins crossed the threshold in a separate action from the finishing blow, so a phase indicator can appear immediately before an easy finishing blow. A second pop-up would add a pause without a decision. If a captain still has a bonus move, show the boss's threatened squares and any escape tile on the board.

## What changes over a whole campaign?

Each rule set played all 256 full-shopping Street campaigns from the same starting seeds and captains. Unlike a single-fight replay, a changed result here can lead to a different next table, lost life, wound, inventory or draft. The first-attempt victory counts therefore vary. The last two columns count **first-attempt victories where the boss personally acted during phase II**.

| Boss behavior in II | Clears | Rescued / reversed vs current | Median considered minutes | Opening knockouts | Boss acted in II | Final Crown acted in II |
|---|---:|---:|---:|---:|---:|---:|
| Current −2 | 183 | — | 168.7 | 67/1,247 | 445/1,247 | 54/155 |
| Sidestep only | 182 | 0 / 1 | 168.8 | 40/1,236 | 455/1,236 | 55/153 |
| Neutral | 178 | 2 / 7 | 168.7 | 64/1,235 | 640/1,235 | 98/149 |
| Neutral + sidestep | 177 | 2 / 8 | 168.7 | 37/1,224 | 663/1,224 | 100/147 |
| +2 | 184 | 11 / 10 | 169.1 | 64/1,242 | 964/1,242 | 133/153 |
| **+2 and sidestep** | **183** | **11 / 11** | **169.3** | **37/1,232** | **993/1,232** | **135/151** |

The combined +2 rule took opening knockouts from 5.4% to 3.0% of first-attempt wins. It raised personal phase-II actions from 35.7% to 80.6%. A personal phase-II move or a resolved signature occurred in 1,048/1,232 victories (85.1%), up from 742/1,247 (59.5%). Equal total clears still mean 22 different outcomes. The paired campaigns that cleared both versions took an average of 12 seconds longer in the variant.

### Do high-damage builds still feel earned?

Another 15,360 fixed-board fights compared the Kingslayer + False start pair under the four initiative and sidestep policies. Below, each row uses 960 identical boards before and after the combined +2 and sidestep rule. Boss actions count all first attempts. The last column asks whether the player could still win that table even when the opener changed.

| Difficulty | Wins | Opening knockouts | Personal phase-II actions, fights | Original opening kills still won |
|---|---:|---:|---:|---:|
| Street | 724 → 685 | 315 → 158 | 169 → 500 | 274/315 |
| Rival | 621 → 582 | 158 → 81 | 145 → 432 | 145/158 |
| Ruthless | 493 → 452 | 15 → 4 | 153 → 474 | 10/15 |
| Black Crown | 401 → 376 | 0 → 0 | 161 → 471 | — |

The two-relic stress case costs 2.6–4.3 percentage points of table wins. The live full-shopping policy preserves its campaign clear rate in this sample. Check whether high-difficulty players can anticipate the escape on a small screen. If the new initiative proves too punishing, retest the step windows first, keeping the payoff for having a second attacker ready.
## Reproduction and limits

In `game/` run each mode in sequence on one worker. The explicit config limits Vitest to this QA file and inserts observation hooks only in its in-memory module graph. It fails if a required source location has changed. No source file is rewritten. The normal test suite excludes this study.

```sh
for mode in check live campaign compare builds journey stress
do
  ROOST_BOSSES=$mode pnpm exec vitest run --config src/components/Roost/bossStudy.config.ts \
    --disableConsoleIntercept > "/tmp/roost-boss-$mode.log" || break
done
```

* `live` follows the shipped boss rules for the first four seeds on Street (32 campaigns). The other modes remove the new boss-version field and reproduce the pre-change control, applying only the specified experimental adjustments. New campaigns opt into the rule via `winter.bossVersion = 2` and copy this value onto boss specs only. Existing saves continue under the rules they started with.
* `check` is a short rehearsal. `TOTAL` reports first attempts by policy, difficulty and district. All exposure counts in a total are for player victories. `BOSS` has one JSON record per attempt and `RUN` one per campaign. Use `ROOST_RAW=0` to suppress individual records. Pair within a difficulty by seed, hero and district. Do not count retries as independent openings.
* `campaign` uses the guard policy from [the matched trials](roost-balance.md), default captain formations, left lane, first three rules, controlled access to all eight captains and third evolution picks, no vault or detours. This synthetic profile bypasses the menu's difficulty unlocks. Street runs seeds 4100–4131, other difficulties 4100–4115. Each seed is shared by eight captains. Similar results on those eight tables are correlated.
* `full` buys preferred items and ordinary relics while available and reserves the Bell courier on first approach when affordable. The shop loop labeled `unlimited` in the old harness buys until the **actual live shelf** stops selling. This QA config restores the new market version and uses its real purchase limits, prices and courier. `single` buys at most one item per visit and skips the courier. `focus` repeats full spending with an absolute preference for attacking a visible boss. Guard already weights the boss square heavily.
* `compare` keeps every full Street first attempt, including the draft, inventory, opening cards, formation and RNG state. The QA variants replay only that fight, then the campaign resumes the original result. Their win differences measure immediate difficulty, not the knock-on effect of changed wounds, prices, lives and XP. In the removal tests the player has already paid, so there is no refund.
* `builds` uses 96 synthetic seeds in each of ten districts at levels 10, 20, 30, 40, 50, 60, 20, 40, 40, 50 in district-ID order. It rotates captains with the identical eight-bird fixture (bomb pawn, berserker knight), one courier charge and no opening consumables. Each seed and difficulty checks identical starting pieces, RNG, draft, hazard cells and terrain across all five kits. Difficulty can change enemy placement. The goal is to expose interactions even on late or hidden tables that few high-difficulty campaigns reach.
* `journey` repeats all 256 full Street campaigns for each of five variants and commits their battle results, allowing the run to change. The `both` group is neutral initiative plus the step. `duelist` is +2 initiative plus the step.
* `stress` repeats the fixed two-relic setup under the current selection score, neutral phase-II score, +2 and +2 with the sidestep. Reported numbers are simulations of deterministic policies. Eight captains seeing the same map do not constitute eight independently generated layouts. Verify the sidestep and the boss's movement cue with actual players on a small screen.
