# Pigeon Chess: Modifier Design Bible

**Ref:** PC-MOD-001 · **Version:** 0.4 · **Status:** Draft, pre-production
**Related:** [GDD](gdd.md) · [TDD](tdd.md) · [Art Direction](art-direction.md) · [Hook model](modifier-hook-model.md)

102 modifiers in 5 categories: 20 each, plus Whack-A-Mole (B021) and Respawn (E021). 102 built, 0 designed. Max curse 3. Max cost 6 pts (Slay Queen and Moneyball; a card never costs more than the 8-point draft budget).

| Code | Category | What it does |
|---|---|---|
| A | Board Mutations | Tiles that change, move, or destroy |
| B | Cursed | Negative effects that grant points |
| C | Active Abilities | Cooldown powers on piece types |
| D | Fog of War | Information and visibility variants |
| E | Asymmetric Armies | Non-standard piece configurations |

## Change log

**Rules: Ctrl+Z (2026-12-14)**
- Bug fix (#1220). Ctrl+Z (C015), rules version 2: after an undo the move list matches the board; before, the opponent's reply before the undone round dropped out of the list. No cost change. Older replays keep version 1.

**Balance: They Were The Traitor (2026-12-14)**
- They Were The Traitor (B006), rules version 4: the search for a traitor starts again only once; a second hesitation ends the curse. 33% to 40% (160 games). Cost stays -3, the curse floor. Manager ruling. Older replays keep version 3.

**Rules: Spoiler Alert (2026-12-14)**
- Owner request ("it's just not fun and it feels tedious"). Spoiler Alert (D019), rules version 2: a mark is owed only when your Spoiler fires. Each side's chance starts at 10%, grows by 5 points after each turn it misses and resets to 10% when it fires; the roll is seeded, and the server rolls online. Both chances show under the board, and the feed announces a Spoiler. Older replays keep version 1 (every move marks). The card binds far less often now, so the balance analyst should recheck its cost (3).

**Rules: Crop Circles (2026-12-14)**
- Crop Circles (A019), rules version 2: a Vent or portal jump never captures inside a circle. From the card audit, manager ruling. Older replays keep version 1.

**Rules: Bandersnatch Protocol (2026-12-14)**
- Bandersnatch Protocol (A008), rules version 3: the echo must be legal under every other card, or there is none. From the card audit, manager ruling. Older replays keep version 2.

**Rules: I Hereby Declare (2026-12-14)**
- I Hereby Declare (C001), rules version 2: enemy abilities are blocked only when a piece they move lands on or crosses the line. From the card audit, manager ruling. Older replays keep version 1.

**Rules: This Is My Swamp (2026-12-14)**
- This Is My Swamp (A006), rules version 2: abilities that leave the piece in place work from the Swamp at any range. From the card audit, manager ruling. Older replays keep version 1.

**Rules: Conscientious Objector (2026-12-14)**
- Conscientious Objector (B007), rules version 2: the pacifist attacks nothing (no check, no guarding). From the card audit, manager ruling. Older replays keep version 1.

**Rules: They Were The Traitor (2026-12-14)**
- They Were The Traitor (B006), rules version 3: never defects into a check on its old King. From the card audit, manager ruling. Older replays keep version 2.

**Rules: Hatoful Gambit (2026-12-14)**
- Hatoful Gambit (E001), rules version 2: a Pigeon hop never gives check. From the card audit, manager ruling. Older replays keep version 1.

**Rules: Moneyball (2026-12-14)**
- From Builder 97's card audit. Minor rule fix, no cost change. Older replays keep version 2.
- Moneyball (E008), rules version 3 (manager ruling): a Token for each of your pieces the enemy takes, however it takes it. Pieces taken by a Berserker or Reject Queen extra capture, a Pigeon hop, a vent jump or an enemy cannon shot now count. A piece your own side takes (your own cannon shot, a sacrifice, your own vent jump) earns nothing. Before, only the move's own capture counted, whoever made it.

**Rules: Known Unknowns (2026-12-14)**
- From Builder 97's card audit. Minor rule fix, no cost change. Older replays keep version 1.
- Known Unknowns (D004), rules version 2: at a shift both Blind Spots move. Before, only Black's had to; White's could stay put.

**Rules: What's In The Cloud, Bro (2026-12-14)**
- From Builder 97's card audit. Minor rule fix, no cost change. Older replays keep version 1.
- What's In The Cloud, Bro (D003), rules version 2: timed clouds take turns, Black first. Before, each timed cloud went to the side that had just moved, nearly always Black.

**Text: card audit (2026-12-14)**
- The card text was matched to the code for A001, A003-A008, A015, A018, B001, B003-B007, B013, B018, C001-C003, C005, C006, C018, C019, D002-D006, D008, D009, D013, D016, D017, E001-E006, E009-E013, E019 and E020. No rules changed.

**Rules: Death And Taxes, MINE! (2026-12-14)**
- From Builder 97's card audit. Minor rule fixes, no cost change. Older replays keep version 1.
- Death And Taxes (B013), rules version 2: the tax ends en passant only when it takes the pawn that just stepped two squares. Before, any tax ended en passant, even when another pawn had made the double step.
- MINE! (B017), rules version 2: the seagull ends en passant only when it carries the pawn that just stepped two squares. Before, any carry ended en passant in the same way.

**Draft: bots skip cards they ignore (2026-12-14)**
- Manager ruling: bots don't draft cards they can't use or can't feel. The bot never drafts Recalculating… (D007), Commitment Issues (B015), Speedrun (B009), No, I Don't Think I Will (B003) or 50 First Moves (B005), nor the boons it never uses: Footprints (D011), Flashlight (D012) and Crystal Ball (D017). This applies to the bot's picks in vs-bot drafts (Random included), the 2v1 bot seat and the balance harness's point fills: the bot is never fooled by fake dots, never touches, has no timer, never sees a flip and never reads the move list, so those drafts would cost it nothing or almost nothing, or hurt only the person, and the boons would waste its points. A person may still draft them, and Practice's Give may still hand one to the bot. Ctrl+Z was already human only. Story Reflections still copy Viktor's cards as before, and Story opponents keep their set cards (Barnaby's 50 First Moves, Crystal Ball for Hindsight and one Tower 5 opponent). Balance recheck of Recalculating… under rules version 2 and plausible fakes: keep cost 3 and Curse 1 (manager ruling).

**Text: Recalculating… fake dots (2026-12-14)**
- Display only: fake dots now follow the piece's own move shape (manager ruling), so they look like moves that are blocked or not allowed right now, and a piece with no such square shows none. Picking one on purpose to pass is allowed. This changes only where the dots are drawn, not what a pick does, so it needs no new rules version.

**Rules: Recalculating… (2026-12-14)**
- Recalculating… (D007), rules version 2 (owner request): picking a fake dot costs the turn; it passes and counts as the move. While a pass is forbidden (in check, a touched piece, Spoiler Alert, a move demand) the player still chooses again. Cost stays 3. Bots are not fooled, so the balance analyst should recheck the cost.

**Text: The Floor Is Lava (2026-12-08)**
- The card's full rules still described v0.2 (every 10 turns, rotating). They now match the rules above and the engine: lava moves every 3 moves, counting both players. Type line "Rotating" is now "Moving". No rule change.

**Overseas Hire to Tier B; Story runs keep their Tiers (2026-12-08)**
- Overseas Hire (E013) Tier A to B, to match its lower cost (Phase 2 costs). No rule change. Manager approved.
- Story runs now keep the card Tiers they started with, like their costs (`story/tiers.ts`). Tower 5 draws Roost and reward offers by Tier, and some Tower 5 events give a card of a Tier, so a Tier change would change the offers of a run in progress and its proof would no longer check out.
- Runs recorded before Tiers were kept play Overseas Hire at Tier A, and Hopscotch at Tier B when they started before it went to A (a record with no costs, or with Hopscotch at its old cost of 2). New runs always keep Tiers: a run the server starts for an old cached client keeps the Tiers that client knows (Overseas Hire A).

**Balance: Phase 2 curses (2026-12-08)**
- From the full 1v1 sweep (`docs/balance-report.md`), manager approved. Rechecks: "Phase 2 rechecks: curses".
- Lunch Break (B016), rules version 2: only the rooks (and the Chancellor, Cannon and Grasshopper, which replaced a rook) go to lunch. The Queen keeps working. Cost stays -2. It read 32%; the harness test and the recheck read 43%.
- They Were The Traitor (B006), rules version 2: the traitor is a knight, bishop or other light piece (never the Queen, a rook or the Bodyguard); a pawn only if none is left, as before. Fairy pieces: the rook stand-ins (Chancellor, Cannon, Grasshopper), an Amazon and the Bodyguard never defect; the other non-king, non-pawn pieces (Pigeons, the Archbishop, Camels, Elephants, Nightriders, Royal Guards) can. Cost stays -3. It read 34%; the harness test read 44%, the recheck 45%.
- Main Character Syndrome (B010), rules version 2: the Queen must move at least once every 3 of your moves (was 4). Cost stays -1. It read 70%; the harness test and the recheck read 52%.
- Peer Pressure (B019): cost -2 to -3. No rule change; curse rating stays 2. It read 37%; 39% at -3. Off the curse pricing table, like Imposter Syndrome and Rubber Banding.
- Lunch Break and Main Character Syndrome on the same side: the Queen now works through lunch, so a Queen demand on a lunch move binds (only Queen moves).
- Replays: games played before this change play Lunch Break, They Were The Traitor and Main Character Syndrome under the old rules (rules version 1, `docs/replays.md`). Story runs need no old costs: Peer Pressure got cheaper, and runs use the lower of the old and new cost.

**Balance: Phase 2 costs (2026-12-08)**
- From the full 1v1 sweep (`docs/balance-report.md`), manager approved. Cost changes only, no rule changes. Rechecks (160 games each): "Phase 2 rechecks: costs".
- Overseas Hire (E013) 3 to 1 (41%). Hatoful Gambit (E001) 5 to 4 (50%). Wonderbread (C013) 2 to 3 (44%). BOY. (E006) 4 to 5 (57%). Gotta Go Fast (C020) 2 to 4 (46%). Zerg Rush (E018) 3 to 4 (57%). Retaliatory Swipe (C004) 2 to 3 (63%, watch: cost 4 read 49% in 1v1 but put 2v1 friends at 36%, under the 38% line; the 2v1 bot pick weight stays).
- Story: runs keep the costs they started with. Runs recorded before costs were kept play the cards made dearer at their old cost (Wonderbread 2, BOY. 4, Gotta Go Fast 2, Zerg Rush 3, Retaliatory Swipe 2); the cards made cheaper play at today's cost.
- Story opponents (loadouts 2): The Feral Choir brings Run, Forrest, Run instead of Gotta Go Fast (9 points to 7), and "Blitz" Bertrand drops Run, Forrest, Run (9 points to 7). Runs started on earlier loadouts keep the old ones for the whole run.

**Balance: Phase 2 pieces (2026-12-08)**
- From the full 1v1 sweep (`docs/balance-report.md`), manager approved. Rechecks: "Phase 2 rechecks: pieces".
- Equivalent Exchange (E004), rules version 2: the Chancellor's knight move lands only on an empty square. It never captures, never gives check and threatens no square, like Slay Queen's Amazon and Holy Knight's Archbishop. Its rook moves capture as usual. Under fog it jumps only to squares it can see. Cost stays 5. It read 67% at cost 5, and 62% at both 6 and 7, so cost alone could not fix it.
- Bullet Time (C016), rules version 2: 1 use a game (was 2). Cost stays 4. It read 62%; earlier cost tests did not move it. The Slow Motion Trinket still adds one use (2 a game). Story boss grants (Second Hand) are unchanged: no use limit.
- Replays: games played before this change play Equivalent Exchange and Bullet Time under the old rules (rules version 1, `docs/replays.md`).
- Rechecks (160 games each): Equivalent Exchange 58% at cost 5 (was 67%), Bullet Time 54% at cost 4 (was 62%). Both in band; Equivalent Exchange sits at the top edge.

**Balance: ability cards (2026-12-08)**
- From the full 1v1 sweep (`docs/balance-report.md`), manager approved. Rechecks: "Phase 1 rechecks: ability cards".
- Moneyball (E008), rules version 2: at most 2 drops a game; after the second, no more Mercenary Tokens. Cost 4 to 6 (approved 5, plus the one extra point the manager allowed: at 5 it read 60.3%, at 6 it reads 50%). It read 90%: the bot bought back about 7 pieces a game.
- Rubber Banding (B018), rules version 2: the lag comes every 12th move (was every 7th), and the piece never snaps back if the snap itself would leave one of your pieces free to take (YOU DIED's check; a piece free either way does not count). The move then stands and that lag is skipped, with a feed line. Cost -2 to -3 (manager decision); curse rating stays 2. A known break from the curse pricing table, like Imposter Syndrome: priced by the balance run. It read 14%; with the new rule 33% at -2 and 48% at -3.
- Did I Do That? (C003), rules version 2: the rook move lands only on an empty square, so it can no longer capture. Cost stays 3. It read 76%; cost 6 alone still read 71%; with the rule it reads 57% at cost 3.
- Replays: games played before this change play Rubber Banding, Moneyball and Did I Do That? under the old rules (rules version 1, `docs/replays.md`).

**Ranked follows each card's Modes line (2026-12-08)**
- The Ranked draft now keeps out every card whose Modes line leaves out Ranked. Newly kept out: Gravitational Anomaly, Bandersnatch Protocol, YOU DIED, 50 First Moves, They Were The Traitor, Recalculating…, Equivalent Exchange, Moneyball, Slay Queen and Holy Knight (with Respawn and Whack-A-Mole, as before). A test checks the Ranked list against the Modes lines.
- In a Ranked draft, "All except Ranked S1" cards read "Not in Ranked yet."; "No Ranked" and "Casual, Story" cards read "Not in Ranked.".

**Hidden-piece cards (2026-12-08)**
- Camouflage, rules version 2: only one of your pieces is hidden at a time, a piece must stand still for 6 of your moves (was 4), and a hidden piece also shows when an enemy piece you can see attacks it. At the end of your move, if none is hidden, the piece that has stood still longest (at least 6 of your moves, not under attack, and not shielding your King) blends in; a tie is a seeded random pick. Cost stays 3. The full 1v1 sweep read 99%. Older replays keep version 1.
- Shell Game cost 3 to 5. No rule change. The full 1v1 sweep read 72%.
- Rechecks (160 games): Camouflage 78% as shipped (6 still moves; 73% with 4; was 99%), Shell Game 72% at cost 5 (was 72% at 3). Both still above 60% against a bot that never looks for hidden pieces; the manager ships both and watches them with real-player data. Numbers: `docs/balance-report.md`, "Phase 1 rechecks".

**Balance: piece cards (2026-12-08)**
- From the full 1v1 sweep (`docs/balance-report.md`, "Full 1v1 sweep of every live card (2026-12-08)"), manager approved. Rechecks: "Phase 1 rechecks: piece cards".
- Yeah, There Are Three Of Them (E003), rules version 2: the owner keeps their Queen and gets one Royal Guard on their third rank (e3/e6, or the nearest free square to the centre). Before, the Queen became a Guard and a second Guard was added. Win rate was 5%. New conflict (same player): The Small Council, which fills the third rank.
- The Small Council (E002), rules version 2: the owner keeps their bishops; only the knights go. 10 pawns: 8 on the third rank and 2 behind them on b and g. Before, knights and bishops went, for 12 pawns. Win rate was 14%.
- Slay Queen (E009), rules version 2: the Amazon's knight jump only lands on an empty square. It never captures and never gives check. Cost 5 to 6. Win rate was 79%.
- Holy Knight (E010), rules version 2: the Archbishop's knight move only lands on an empty square. It never captures and never gives check, like Slay Queen. Cost 4 to 5. Win rate was 76% (72% at cost 7 with the old rule, so cost alone could not fix it).
- Older replays, saves and Story proofs keep version 1 of each changed card (`docs/replays.md`). Story runs keep the costs they started with; runs recorded before costs were kept play Slay Queen at 5 and Holy Knight at 4.
- Rechecks (160 games each): Three Of Them 53%, The Small Council 44%, Slay Queen 45% at cost 6, Holy Knight 53% at cost 5 with its new rule, all in band. Holy Knight first read 72% at cost 7 with no rule change, so the manager approved the Slay Queen rule for it and cost 5.
- Fix: a Berserker (BOY.) chain could take the enemy King when its first capture gave check. A chain never takes a King the rules protect now (rules version 2 of BOY.; in 2v1 a friend's spare King can still be taken, as before). Older replays keep version 1.

**Hopscotch keeps the rook (2026-12-08)**
- Hopscotch (E012): the Grasshopper keeps all its rook moves and can also hop. Before, it could only hop, which made it weaker than the rook it replaced. Manager decision after the Wren probe (`docs/balance/wren-armies-loadout-2026-12-08.jsonl`). The 1v1 row read 72% at cost 2, so its cost goes 2 to 3 and its tier B to A, like Overseas Hire (59% at cost 3). Numbers: `docs/balance-report.md`, "Hopscotch keeps the rook".
- Replays: games played before this change play back under the old rule (rules version 1, `docs/replays.md`).

**Rules fix (2026-12-08)**
- Bandersnatch Protocol, rules version 2: the mirrored move no longer ticks the 50-move clock a second time. Before, every bot game was drawn by the 50-move rule after about 45 moves in all. It still resets the clock when the echo takes a piece or moves a pawn forward. Older replays keep version 1.

**Balance (2026-12-08)**
- Imposter Syndrome cost -1 to -2 (curse rating stays 1). The 1v1 balance run with curses spending their points read 36% at -1 and 42% at -2. Tailor's Choice was tested at 7 rounds (58%, was 59%) and stays at 8. Numbers: `docs/balance-report.md`, "Imposter Syndrome cost and Tailor's Choice length".

**2v1 bot pick weight (2026-12-07)**
- 2v1 only, owner decision. Retaliatory Swipe is not held: the bot may still draft it, at a quarter of the usual pick weight. Friends' drafts are unchanged. No cost change. Data: `TWO_VS_ONE_BOT_PICK_WEIGHTS` in `draft/rules.ts`. Numbers: `docs/balance-report.md`, "Rechecks with the new bots".

**Open Vents (2026-12-06)**
- Vent Tiles: a used Vent no longer turns into a shaft that blocks moves. It stays open and shown to both players. Pieces may cross it or stop on it, and every non-king piece that moves onto it jumps to the opposite square. Owner's note. Cards that pass over void squares (Let It Go, Leap Of Faith, GET OVER HERE, Hopscotch, Overseas Hire) now pass over open Vents. Rules version 2: older games replay with the shaft.

**Abilities never take the King (2026-12-05)**
- Fix: Retaliatory Swipe (a pawn swiping backwards) and Did I Do That? (a knight moving like a rook) could capture the enemy King, which pawns and knights do not normally attack there. An ability that moves onto its target can no longer land on an enemy King (`checkAbilityMove` in `engine/abilities.ts`), in every mode.

**2v1 balance holds (2026-12-05)**
- 2v1 only, owner approved. No cost changes, and every other mode is unchanged. Data: `TWO_VS_ONE_BALANCE_HOLDS` in `draft/rules.ts`. Numbers: `docs/balance-report.md`, "2v1 cards with one bot queen".
- The bot may not draft: Did I Do That?; Camouflage; Crab Rave; Forgive Me, For I Have Moved; Knight Rider; Wonderbread; Lawrence Of Arabia; Leap Of Faith. Friends still may.
- Off in 2v1 for every seat until a rules check: Holy Knight; Shell Game; Sus; Overseas Hire; It's Dark And I'm Scared; Night Shift; Masquerade; I'm Literally Right Here. Cat Mode too, as it needs one of the two dark cards first.

**Tailor's Choice built (2026-12-04)**
- Tailor's Choice (Invisibility Cloak Quirk) is built. The player picks the cloaked piece at the end of the draft, before the board is shown, from the pieces the base card may pick (usually knights, bishops and rooks; never the King). The cloak lasts 8 rounds. The server checks the pick. Replays and Story proofs keep it. The opponent sees the Quirk, never the piece. Bots play base cards.

**YOU DIED (2026-12-04)**
- YOU DIED (B001): the random move never leaves a piece to be taken for free when it can avoid it, and it comes every 12th move instead of every 7th. Win rate 9% to 39% at bot depth 2. Still just under 40%, so it gets no Quirks yet.
- Replays: games played before this change play back under the old rule (rules version 1, `docs/replays.md`).

**Short Cloak dropped (2026-12-04)**
- Short Cloak, Long Shadow is removed (owner's answer). Two Cloaks is the Cloak's only playable Quirk for now; Tailor's Choice is still held back.

**Quirk choices in a match (2026-12-04)**
- Flag It and Carrier Pigeon are built with the in-match picker (design 6.3): a button in the ability bar or on the piece, marked squares, then Confirm or Cancel. Each is an ability move, so the server checks it and replays keep it.
- Tailor's Choice stays held back: a swap during the match would hide a piece the opponent has already seen (Quirk rule 2.2). It needs a pick before the board is shown.

**Whack-A-Mole (2026-12-04)**
- Whack-A-Mole (B021) built. Only offered where the capture streak is on: not Ranked, Practice or 2v1. No conflicts.

**Modifier upgrades (2026-12-04)**
- Quirks (Mastery 4) and Styles (Mastery 2) for The Floor Is Lava, Minesweeper, YEET, Invisibility Cloak and Hatoful Gambit. Data in `packages/game-core/data/upgrades.json`. Core rule 8 added.
- Held back: Flag It, Tailor's Choice and Carrier Pigeon (need the in-match picker), and Short Cloak, Long Shadow (needs a real upside). YOU DIED gets none until its base is in band; Second Bonfire is cut.

**Respawn (2026-12-04)**
- Respawn (E021) built, the first card after the first 100. Conflict (match): Death And Taxes. Not offered in Ranked rooms or 2v1 yet.

**Balance (2026-12-03)**
- Bullet Time: 2 uses a game instead of an 8-turn cooldown (74% to 59% at bot depth 2). Cost stays 4.

**Batch 15 (2026-11-27)**
- Everyone Has A Price built. Conflict (same player): Yeah, There Are Three Of Them.
- Jump Scare built. No conflicts.
- Spoiler Alert built. No conflicts.
- Masquerade built. Conflicts (match): Sus, Shell Game, Main Character Syndrome, Imposter Syndrome, BOY., Everyone Has A Price.

**Batch 14 (2026-11-27)**
- Tide Goes In and Crop Circles count rounds, not turns, like Shake It Off and Night Shift.
- Speedrun Any% built, local games only (online rooms have no clock). No conflicts.
- Rubber Banding built. No conflicts.
- Ctrl+Z built. No conflicts. Bots never draft it.
- Bullet Time built. Conflicts (same player): Lawrence Of Arabia, Knight Rider, Hatoful Gambit, The Small Council.

**Batch 13 (2026-11-27)**
- Let It Go built. Conflicts: This Is My Swamp, Thinking With Portals, Tide Goes In.
- Shake It Off built. Conflict: Gravitational Anomaly.
- Minesweeper built. Conflicts: Vent Tiles, Let It Go, Thinking With Portals.
- Night Shift built. Conflict: It's Dark And I'm Scared. Cat Mode, Footprints and Flashlight are offered with it too.

**Batch 12 (2026-11-27)**
- Board-moving cards share one rule set (engine/conveyor.ts): they move pieces once per round, after Black moves; never capture; never put a King in check or add a second checker; reveal a hidden piece that blocks them, and never point at a hidden piece's new square; and turn off en passant for that turn when a pawn slides.
- The Factory Must Grow built.
- The Magic Roundabout built. Conflicts: This Is My Swamp, Tide Goes In, Crop Circles, The Factory Must Grow, Monument To Gerald.
- The Roomba built. No conflicts.
- One Way Street built, as a move rule. Conflict: Bandersnatch Protocol.

**Batch 11 (2026-11-27)**
- Hidden pieces (shared code in engine/visibility.ts): a hidden piece looks like an empty square to its opponent. A move it blocks is a bump: it reveals the piece and the player moves again. A hidden piece that gives check is always revealed.
- Invisibility Cloak built.
- Camouflage built. Conflict (same player): Invisibility Cloak.
- Poker Face built (display only). No conflicts: it hides no pieces.
- Shell Game built. Conflicts (same player): Sus, Yeah, There Are Three Of Them, Main Character Syndrome, Imposter Syndrome, BOY. Death And Taxes never taxes a cup.

**Batch 10 (2026-11-25)**
- Footprints, Flashlight, Crystal Ball and Tells built.

**Batch 9 (2026-11-22)**
- Match conflicts: some shared cards use the same squares, so only one of each pair may be in a match, whoever drafts it. The draft hides the second card and says why.
- Thinking With Portals built. Conflicts: Vent Tiles, The Birds.
- Bless You built.
- Crop Circles built. Conflicts: This Is My Swamp, The Magic Roundabout, The Birds, Tide Goes In.
- Tide Goes In, Tide Goes Out built. Conflicts: This Is My Swamp, The Magic Roundabout, Thinking With Portals, The Birds.

**Balance round 2 (2026-11-17)**
- New prices from the balance harness (#150): Elephant In The Room -1 to -3, Roll For Initiative -2 to -3 (curse 3), Stonks 2 to 3, Hatchery 3 to 4.
- Zerg Rush: en passant only against a normal two-square move from the starting rank, not a two-square move from any other rank.
- Fog and hops (#157): Hopscotch and Overseas Hire can hop only when the whole path is in view, like Leap Of Faith.

**v0.4 (2026-11-14)**
- 60 new design cards, 12 per category (A009 to E020), for 100 in all. None were built at the time; cards built since are marked **Built**. Design cards show in the Collection and under "Show upcoming" in the draft, and the draft never offers them until they are built.
- Each new card was checked against the design rules: legible at a glance (Rule 03), skill still decides (Pillar 2), the King is never removed or hidden (Rule 04), no softlocks (Rule 06), curses priced by moves lost (Rule 08). The rulings under each card record how.
- Three new support cards (Footprints, Flashlight, Crystal Ball) and Tells are gated in the draft like Cat Mode, so they are never dead picks.
- New conflicts to enforce when built: The Magic Roundabout with This Is My Swamp, and Night Shift with It's Dark And I'm Scared (one of each pair per match). Both are now enforced.

**v0.3 (2026-10-30)**
- Converted from HTML to Markdown.
- Built cards now describe the rules the game actually plays. The build is the source of truth. Each changed card has a "Changed from v0.2" note.
- Added the glossary below. Every timer now says *moves* or *rounds*.
- Added a **Scope** line to every card (Shared or Owner).
- Added the Core Rules section (no legal moves, check with modifiers).
- 7/10 — Too Many Pieces now costs 0 and has curse 0. It had no gameplay effect, so it was free points.
- Cat Mode is only offered once a fog card is in the draft.
- Added the curse pricing method and the balance test plan.

**v0.2** Pop-culture retheme. Names and flavor rewritten. Mechanics unchanged from v0.1.

## Glossary

These words mean the same thing in every Pigeon Chess doc and in the code.

| Word | Meaning |
|---|---|
| **Move** | One action by one player: a piece move, an ability, a sacrifice, shooing Gerald, or picking a Recalculating… fake dot. Chess calls this a ply. |
| **Round** | One move by White and one move by Black. |
| **Your move** | A move made by the card's owner. "Every 3 of your moves" ignores the opponent's moves. |
| **Owner** | The player who drafted the card. |
| **Scope: Shared** | The card affects the whole board and both players. Only one player can draft it. |
| **Scope: Owner** | The card affects only its owner. A curse hurts the owner. An ability helps the owner. Both players may draft their own copy. |
| **Built** | Playable in the current build. |
| **Design** | Not built yet. Rules may change when built. |

Older text that says "turn" should be read as "round" unless it says "your turn".

## Core rules for all modifiers

These rules apply to every card. A card can never break them.

1. **The King is sacred.** No modifier may capture, remove, freeze in place forever, or hide the real King. Kings are immune or spared wherever a card would remove pieces.
2. **No self-check.** A move that leaves your own King in check is always illegal. Modifier moves (autonomous moves, slides, chains) skip any option that would do this.
3. **Check uses normal movement.** A piece gives check by its normal chess movement, even when a modifier stops it from moving. A knight stuck in the Swamp or a piece held by Gerald still gives check. The exceptions are pieces a card says attack nothing: Ghost Pieces (D002) and the Conscientious Objector's pacifist (B007, rules version 2).
4. **No legal moves.** If modifiers block every move for the side to play:
   - In check: that side is checkmated.
   - Not in check: the turn is skipped and the event shows in the feed.
   - If both sides are skipped back to back, the game is a draw (stalemate).
5. **Shooing Gerald in check is not allowed.** It would pass the turn while in check.
6. **Seeded randomness.** Every random choice by a modifier uses the game's seeded random number generator, so replays stay exact.
7. **Trinkets change one number by one step.** They follow these rules too, are shown on the card in the match, and never reach ranked, which always uses the base rules (docs/progression.md).
8. **Quirks are side-grades picked at Mastery 4.** They follow these rules too, are shown on the card in the match (labelled by side), share the Trinket clamp on any number both change, and never reach ranked or 2v1. On a Shared card the drafter's Quirk applies to both players (docs/design/modifier-upgrades.md).

## Category A: Board Mutations

The board physically changes mid-match. Tiles spread, burn, sink, freeze, or flip.

### MOD-A001 · The Cordyceptic Spread
*Ref: The Last of Us / Cordyceps* · **Tier S** · Cost 4 · Curse 1 · Scope: Shared · Modes: All · **Built**

Every 5 rounds, one random empty tile becomes Infected. A piece standing on an Infected tile loses 1 square of movement for each round it stays still (minimum 1). A Bishop or Queen clears every Infected square it crosses or lands on. Each round, an Infected tile has a 25% chance to infect one adjacent tile.

*The mushroom is patient. The mushroom always wins eventually.*

- Synergy: It's Dark And I'm Scared. Hidden infected tiles are catastrophic.
- Conflict: The Floor Is Lava. Infection cannot spread onto Lava.
- Ruling: rooks, bishops, queens, chancellors, archbishops and cannons lose reach. A chancellor, archbishop or Amazon at reach 1 also loses its knight jump. Pawns lose their double step. Knights, kings, leapers (Pigeons, Elephants, Camels) and Nightriders are not slowed. A Grasshopper is slowed like a Cannon (Hopscotch rules v2; under v1 it was not slowed). Moving the piece resets its count. The slowed piece shows its reach on its square.
- Ruling: the reach badge follows what the viewer sees, so it never gives a disguise away. A Sus piece shows the reach of its shown type; an enemy Shell Game cup or Masquerade mask shows none. A piece hidden from the viewer (fog, hiding cards, the Jump Scare dark round) shows none either.
- Ruling: lava burns infection away.

### MOD-A002 · The Floor Is Lava
*Ref: "The floor is lava" meme* · **Tier A** · Cost 3 · Curse 1 · Scope: Shared · Modes: All · **Built**

Four tiles are Lava. A piece that lands on Lava is lost, either colour. Kings are immune. Lava moves every 3 moves (counting both players). The next 4 spots are shown with a dashed amber outline. If a piece stands on a shown spot when lava moves, that spot is swapped for a random empty square. When a piece burns, its square flashes.

*Everyone knows the floor is lava. Nobody is handling it well.*

- Synergy: Vent Tiles. A piece ejected onto Lava burns.
- Conflict: The Cordyceptic Spread. Lava cannot become Infected.
- Changed from v0.2: moves every 3 moves, not every 10 rounds. Kings are immune.
- Quirks (the drafter's, for both players): Slow Burn (moves every 4 moves, 5 tiles), Rising Heat (3 tiles, 4 after round 15), Cool Shoes (the first piece of each side to land on lava lives; that tile goes out until the lava next moves). Story, bot games with Upgraded Cards on, and casual online when both players agree; never ranked or 2v1 (docs/design/modifier-upgrades.md).

### MOD-A003 · Vent Tiles
*Ref: Among Us / Fall Guys traps* · **Tier B** · Cost 2 · Curse 0 · Scope: Shared · Modes: All · **Built**

Three hidden Vents spawn on ranks 3 to 6. A non-king piece that lands on a Vent jumps to the opposite square and captures whatever is there, either colour. Once used, the Vent is shown to both players and stays open: pieces may slide across it, and every non-king piece that lands on it jumps again. Kings may stand on a Vent and never jump. A Vent jams if the exit holds a King or the jump would expose your King; a hidden Vent that jams stays hidden.

*Nobody saw what happened. Nobody is talking about it.*

- Synergy: I'm Literally Right Here. Decoys can trigger Vents.
- Synergy: It's Dark And I'm Scared. Nobody can track Vents in fog: an open Vent on a fogged square is hidden too.
- Changed from v0.2: Vents only spawn on ranks 3 to 6. Kings never trigger them. Jam rule added.
- Changed (2026-12-06, owner's note): a used Vent no longer becomes a shaft that blocks moves. It stays open and shown, and works for every later piece. Rules version 2; games played before keep the shaft when replayed.
- Ruling: only a piece that moves onto a Vent jumps. A piece put there by another card (gravity, a conveyor, a push or pull, the Roomba, an ice slide) or targeted there by an ability just stands on it.
- Ruling: a pawn that double-steps onto a Vent and jumps leaves no en passant square.
- Ruling: a Vent also jams on a void exit (wall, flock, statue, storm) or a Sticky Feet piece.
- Conflict: Thinking With Portals. Only one of the two may be in a match, whoever drafts it.
- Conflict: Minesweeper. Only one may be in a match, whoever drafts it.
- Interaction: Moneyball. A vent jump that takes an enemy piece earns that piece's owner a Mercenary Token. A jump onto your own piece earns nothing (Moneyball rules version 3).

### MOD-A004 · Winter Is Coming
**Subtitle:** To Your Pieces · *Ref: Game of Thrones* · **Tier B** · Cost 2 · Curse 0 · Scope: Shared · Modes: All · **Built**

Ranks 1 to 3 and 6 to 8 are Frozen. A piece that enters a Frozen zone from ranks 4 or 5 must wait one of its owner's moves before moving again. Castling is blocked. The zone shows as a light tint and frozen pieces show a snowflake.

*The cold is very real.*

- Synergy: Heavy Is The Crown. A slow King in the cold is nearly stuck.
- Conflict: The Small Council. 10 pawns on home rows risk gridlock.
- Changed from v0.2: only pieces entering from the middle ranks freeze. Pieces that start in the zone are free. "Pawns freeze before promoting" is dropped.

### MOD-A005 · The Storm Closes In
*Ref: Fortnite storm / Minecraft world border* · **Tier A** · Cost 3 · Curse 1 · Scope: Shared · Modes: All · **Built**

Every 8 rounds the storm takes part of the outer ring: corners first, edge middles last. The board is a full 6×6 after round 32. Squares about to go are striped 2 rounds ahead. Pieces caught by the storm are lost. Kings are spared until they step off. Nothing can enter or cross storm squares.

Promotion: once the square ahead of a pawn is storm, that pawn promotes on the last open rank.

*Get to the circle. Stay in the circle.*

- Synergy: The Floor Is Lava. The shrinking board pushes pieces toward Lava.
- Synergy: Gravitational Anomaly. Gravity can push pieces into the storm.
- Conflict: The Small Council. Very crowded endgame. Softlock test required.
- Changed from v0.2: corners first, 6×6 by round 32 (not 40), kings spared, last-open-rank promotion.

### MOD-A006 · This Is My Swamp
*Ref: Shrek* · **Tier B** · Cost 2 · Curse 0 · Scope: Shared · Modes: All · **Built**

The four centre squares (d4, d5, e4, e5) are the Swamp. A piece that starts its move in the Swamp moves only 1 square, captures included. Pieces may still slide through. A knight or other leaper (Pigeon, Camel, Nightrider, Grasshopper) that lands in the Swamp is stuck for 2 of its owner's moves, then leaps out normally (a Nightrider with a single jump). A Grasshopper counts as a leaper only when it hops (Hopscotch rules v2): its rook moves follow the 1-square rule and do not trap it. Swamp pieces still give check at full range (Core rule 3).

*The Swamp is contested. The Swamp is disgusting. The Swamp is strategically essential.*

- Synergy: I Hereby Declare. A decree through the Swamp makes a wall.
- Conflict: Did I Do That? From the Swamp the rook move goes only 1 square.
- Changed from v0.2: pieces can pass through; the limit only applies when starting in the Swamp.
- Conflict: Tide Goes In, Tide Goes Out. Both use ranks 4 and 5; only one may be in a match, whoever drafts it.
- Conflict: Crop Circles. Both use the middle ranks; only one may be in a match, whoever drafts it.
- Conflict: The Magic Roundabout. Both use the centre; only one may be in a match, whoever drafts it.
- Conflict: Let It Go. It sits on the ice; only one may be in a match, whoever drafts it.
- Changed (2026-12-14): rules version 2 (manager ruling). Abilities that leave the piece where it is (FOR THE EMPEROR, Forgive Me, GET OVER HERE!, and any that act from a distance) are not limited by the 1-square rule. A piece stuck in the mud still cannot act. Older replays keep version 1.

### MOD-A007 · Gravitational Anomaly
**Subtitle:** Don't Think About It · *Ref: Interstellar / Gravity Falls* · **Tier S** · Cost 5 · Curse 2 · Scope: Shared · Modes: All except Ranked S1 · **Built**

Every 12 rounds gravity pulls sideways, east then west, back and forth. Every piece slides one square that way if the square is free, with a warning one round before. Pieces pushed off the edge are lost. Kings slide too, but never off the edge or into a void. Pawns keep their direction. A pawn pushed onto its last rank becomes a queen. Castling is gone after the first shift.

*Nobody ordered this. It happened anyway.*

- Synergy: The Storm Closes In. Gravity can push pieces into the storm.
- Conflict: Winter Is Coming. Frozen pieces still slide, because gravity is a force, not a move (manager ruling).
- Changed from v0.2: sideways only. No flip to a new "bottom". Pawns do not re-orient. Kings slide, but never off the edge or into a void.
- Conflict: Shake It Off. Both shove the whole board on a timer; only one may be in a match, whoever drafts it.

### MOD-A008 · Bandersnatch Protocol
*Ref: Black Mirror* · **Tier A** · Cost 3 · Curse 1 · Scope: Shared · Modes: Casual, Story · **Built**

The board is split by an invisible axis. A move on one half is mirrored on the other half. Kings are exempt. Both players are affected equally.

*Every choice echoes.*

- Synergy: I'm Literally Right Here. Mirrored decoys add confusion.
- Balance flag: needs edge case tests with castling.
- Open question: which piece mirrors? The design text says "for that piece", which is unclear. Define before building.
- Built: the mirror twin moves. When a piece moves, the own piece on the mirror of its start square (across the d/e line, same rank) makes the mirrored move if it is legal for it, and it can capture. Kings, castling and abilities never mirror, and a mirrored pawn that reaches the last rank becomes a Queen. Two pieces can never land on the same square, so the swap rule is not needed. A cyan line marks the axis. A move and its echo count as one move for the 50-move rule; the clock resets if either takes a piece or moves a pawn forward (rules version 2).
- Conflict: One Way Street. Mirrored moves along the c- and f-files would go against the arrows; only one may be in a match, whoever drafts it.
- Changed (2026-12-14): rules version 3 (manager ruling). The mirrored move must be legal under every other card (Winter, the Swamp, Tide, the infection, Crop Circles and the rest). If not, there is no echo, and the feed says so. Before, only normal piece movement was checked. Older replays keep version 2.

### MOD-A009 · The Birds
**Subtitle:** Hitchcock Mode · *Ref: The Birds (1963)* · **Tier B** · Cost 2 · Curse 0 · Scope: Shared · Modes: All · **Built**

Every 6 rounds a flock lands on a random empty 2×2 area of ranks 3 to 6. Nothing can land on or cross those squares for 2 rounds. The landing spot is shown one round ahead.

*The pigeons have chosen a spot. It is the spot Viktor needed. This is not a coincidence.*

- Ruling: the flock only lands on empty squares, so it never removes a piece.
- Synergy: The Storm Closes In. Fewer open lanes on a shrinking board.
- Safety: a flock never lands on a square that would leave a King with no legal move.
- Built: the flock lands at the start of rounds 7, 13, 19 and so on, and flies off 2 rounds later. The spot is picked with the game seed and marked with grey stripes one round ahead.
- Built: if a piece steps into the marked spot, the flock picks another open 2×2 when it lands. If no 2×2 is open, it skips that landing.
- Built: a flock square works like a Dirt Hut wall: sliders stop before it, nothing lands on it, and it blocks check. Knights still jump over it. A flock that shields the waiting King from check stays until it no longer does.
- Conflict: Thinking With Portals. Only one of the two may be in a match, whoever drafts it.
- Conflict: Tide Goes In, Tide Goes Out. Both use ranks 4 and 5; only one may be in a match, whoever drafts it.
- Conflict: Crop Circles. Both use the middle ranks; only one may be in a match, whoever drafts it.

### MOD-A010 · The Factory Must Grow
*Ref: Factorio* · **Tier A** · Cost 3 · Curse 1 · Scope: Shared · Modes: All · **Built**

Ranks 4 and 5 are conveyor belts. At the end of each round, every piece on rank 4 slides one square right and every piece on rank 5 slides one square left. A piece stops at the board edge or behind another piece. Arrows show the belt direction.

*Viktor placed his knight on the belt. The knight is now somewhere else. The factory is pleased.*

- Ruling: belts never capture. A blocked piece stays put.
- Ruling: a King rides the belt only if the new square is safe. Otherwise it stays.
- Conflict: This Is My Swamp. Pieces may ride into the Swamp. Intended.
- Conflict: The Magic Roundabout. Only one may be in a match, whoever drafts it.
- Built: the belts run once per round, after Black moves. The front piece moves first, so a line of pieces moves together. A piece also stays before a wall, flock, statue, storm or Lava square. No slide may put any King in check: a King rides only to a safe square, and a piece shielding its King stays. Belts stop while Tide Goes In floods ranks 4 and 5. A belt never uses a portal (Thinking With Portals): only normal moves do. Whenever a pawn slides, en passant is off for that turn.
- Built: a hidden piece (Invisibility Cloak, Camouflage) that blocks a belt slide is revealed, like a bump on a normal move.
- Built: a stuck piece (This Is My Swamp) rides the belt like any other. Once it is carried off the Swamp it is no longer stuck. A piece that rides into the Swamp is not trapped: only a move into it traps.

### MOD-A011 · Thinking With Portals
*Ref: Portal* · **Tier B** · Cost 2 · Curse 0 · Scope: Shared · Modes: All · **Built**

A blue portal sits on c4 and an orange portal on f5. A non-King piece that ends its move on one portal steps out of the other, if that square is empty. Portals never capture and stay all match.

*Viktor's rook entered on the left. It left on the right. Viktor is still on the left.*

- Ruling: if the exit is occupied, the piece simply stays on the entry portal.
- Ruling: the jump may not leave its own King in check; if it would, it does not happen.
- Not Vent Tiles: portals are visible, permanent and never capture.
- Built: only a normal move (a capture too) that ends on a portal uses it. Abilities and pieces pushed or slid there by other cards do not. A pawn that double-steps onto a portal and jumps cannot be taken en passant.
- Conflict: Vent Tiles and The Birds. A vent or a flock could land on a portal, so only one of the three may be in a match, whoever drafts it.
- Conflict: Tide Goes In, Tide Goes Out. Both use ranks 4 and 5; only one may be in a match, whoever drafts it.
- Conflict: Let It Go. It sits on the ice; only one may be in a match, whoever drafts it.
- Conflict: Minesweeper. Only one may be in a match, whoever drafts it.

### MOD-A012 · Let It Go
*Ref: Frozen* · **Tier A** · Cost 3 · Curse 1 · Scope: Shared · Modes: All · **Built**

The central 4×4 squares are ice. A rook, bishop or queen that moves onto ice keeps sliding the same way until it reaches the edge of the ice or the square before a piece. It may still capture the piece it was moving to.

*The queen stepped onto the ice. The queen is now on the other side of the ice. The queen did not plan this.*

- Ruling: knights, pawns and kings are not affected. They have good shoes.
- Ruling: a slide that would leave its own King in check stops on the first legal square.
- Not Winter Is Coming: winter stops pieces, ice keeps them going.
- Built: the ice is c3 to f6. Only a normal move that ends on ice without capturing slides; abilities, castling and pieces moved by other cards do not. The piece slides one square at a time and stops before a square that is off the ice, holds a piece or anything a piece cannot land on (statue, wall, flock, Lava, storm), or would leave its own King in check. The slide is part of the move, so it may give check. A hidden piece of either side that stops a slide is revealed.
- Conflict: This Is My Swamp, Thinking With Portals and Tide Goes In, Tide Goes Out. The Swamp, both portals and the water sit on the ice and change how far a piece may go there. Only one of each pair may be in a match, whoever drafts it.
- Interaction: One Way Street. c3 to c6 and f3 to f6 are both ice and one-way. A slide goes the way the piece moved, so it follows the arrow whenever the move did.
- Interaction: Winter Is Coming. Only the square the move ends on counts, so a piece that slides into the Frozen zone is not frozen.
- Conflict: Minesweeper. Only one may be in a match, whoever drafts it.

### MOD-A013 · The Magic Roundabout
*Ref: Swindon's Magic Roundabout* · **Tier B** · Cost 2 · Curse 0 · Scope: Shared · Modes: All · **Built**

The four centre squares are a roundabout. At the end of each round, pieces on d4, e4, e5 and d5 move one step clockwise around it, if the next square is free.

*Viktor entered the roundabout in round 6. He is still deciding where to exit.*

- Conflict: This Is My Swamp. Both use the centre; only one may be in a match, whoever drafts it.
- Ruling: a King rotates only if the new square is safe.
- Ruling: rotation never captures. A blocked piece waits.
- Conflict: Tide Goes In, Tide Goes Out. Both use ranks 4 and 5; only one may be in a match, whoever drafts it.
- Conflict: Crop Circles. Both use the middle ranks; only one may be in a match, whoever drafts it.
- Conflict: The Factory Must Grow and Monument To Gerald. The belts move the same squares at the same time, and the statue would jam the roundabout. Only one of each pair may be in a match, whoever drafts it.
- Built: clockwise as White sees it: d5 to e5 to e4 to d4. A piece whose next square empties during the turn follows, so a queue of three turns together; with all four squares full nothing moves. It uses the shared slide rules (Batch 12): no King is put in check or gains a checker, and a hidden piece that blocks a turn is revealed.

### MOD-A014 · Minesweeper
*Ref: Minesweeper* · **Tier A** · Cost 3 · Curse 1 · Scope: Shared · Modes: All · **Built**

Four hidden mines sit on ranks 3 to 6, two on each half of the board. When a piece stops next to a mine, its square shows how many mines touch it, like the classic game. The first non-King piece to land on a mine is lost and the mine is used up.

*Viktor has studied the numbers. Viktor believes the mine is on f5. Viktor sends a pawn to check.*

- Ruling: Kings never trigger mines and mines are never placed next to a starting King.
- Skill: the numbers turn a random loss into a deduction puzzle.
- Not Vent Tiles: vents relocate pieces, mines remove them, and mines give clues.
- Built: the mines are placed with the game seed, two on ranks 3 and 4 and two on ranks 5 and 6, never under a piece and never next to a King. Only the piece that makes a normal move sets one off, on the square its move ends on; abilities and pieces moved by other cards (or moved on by another card after the move) do not. A clue counts live mines touching the square (0 to 8), stays after the piece leaves, and updates when a mine is used. A King on a mine leaves a clue too, so the mine is not given away.
- Ruling: a mine that would leave its own side's King in check (the piece was blocking a line) stays hidden, and the piece stays.
- Hidden information: online, the mines are never sent. A clue left by a hidden piece (Invisibility Cloak, Camouflage) or on a square in fog is not shown to the opponent; they keep seeing the older number on that square. Clues a piece left while hidden appear when it is revealed. A hidden piece that steps on a mine is not named.
- Conflict: Vent Tiles. Both hide squares on ranks 3 to 6. Conflict: Let It Go and Thinking With Portals. Ice and portals move a piece on after it stops, so which square a mine checks would depend on draft order. Only one of each pair may be in a match, whoever drafts it.
- Quirks (the drafter's, for both players): Big Board (6 mines, 3 a half; a passed square shows a clue that counts itself too; passing never sets a mine off), Late Bloom (mines placed at the start of round 7, never under a piece or next to a King). Flag It, the drafter's only: once a match, spend your move to flag a square on ranks 3 to 6 that is not a void tile and has no piece you can see on it; a mine there is removed and its clues update; both players see the answer in the feed after the move. A piece hidden from you (a cloak or fog) does not block the flag, and the feed line names the square in its text only. Flagging starts from your King but never reveals it. An unused flag never counts as a legal move for stalemate or touch-move. Story, bot games with Upgraded Cards on, and casual online when both players agree; never ranked or 2v1 (docs/design/modifier-upgrades.md).

### MOD-A015 · The Roomba
*Ref: Robot vacuum videos* · **Tier B** · Cost 2 · Curse 0 · Scope: Shared · Modes: All · **Built**

A robot vacuum travels clockwise around the outer ring of the board, one square per round. When it reaches a piece, it pushes that piece one square inward if that square is empty. Otherwise it waits.

*It has bumped into Viktor's rook four times. It will bump into it again. It has no other plans.*

- Ruling: the Roomba never captures and never pushes a King into check.
- Synergy: The Storm Closes In. Once the storm takes the edge, the Roomba parks itself.
- Built: it starts on a4 or h5, picked with the game seed, and moves once per round after Black moves. Clockwise as White sees it: up the a-file, along rank 8, down the h-file, back along rank 1. It never blocks a piece and cannot be taken; a piece may stand on it. From a corner it pushes diagonally inward. It uses the shared slide rules (Batch 12): no King is put in check or gains a checker. It also waits before a wall, flock, statue or Lava. A hidden piece it bumps is revealed.

### MOD-A016 · Monument To Gerald
*Ref: Pigeons and statues, forever* · **Tier B** · Cost 1 · Curse 0 · Scope: Shared · Modes: All · **Built**

A statue of Gerald stands on e4. Nothing can land on it or pass through it. A piece moving into it from an adjacent square pushes it one square the same way, if that square is empty. The push is the whole move.

*They built him a statue. Gerald has been sitting on it since the ribbon was cut.*

- Ruling: the statue cannot be captured. Like any piece, it blocks lines, including lines of check.
- Ruling: a piece pushes only along a line it moves on: King, Queen and Royal Guard any way, Rook, Chancellor, Cannon and Grasshopper straight, Bishop and Archbishop diagonally, a pawn only straight ahead. Knights and other leapers cannot push it. (A Grasshopper under Hopscotch rules v1 could not push it.)
- Ruling: if e4 is taken at the start, the statue stands on d4, e5 or d5 instead.
- Ruling: the pushing piece stays where it is. The statue cannot be pushed onto a piece, Lava, the storm or off the board.
- Ruling: a push may not leave your King in check. A piece Gerald (Distracted Piece) is holding, or a frozen or stuck piece, cannot push.
- Ruling: castling cannot pass through the statue. Gravity cannot move it; a piece that slides into it stops. The storm swallows it if it is caught on a storm square.
- Ruling: where the statue stands is part of the position for repetition.
- Ruling: Bandersnatch Protocol and Twin Telepathy do not copy a push. Only real piece moves are mirrored.
- Ruling: a confessing piece (Forgive Me) that picks the statue square only declares it; nothing is pushed that move.
- Synergy: Distracted Piece. Gerald is now in two places. Nobody can explain this.
- Conflict: The Magic Roundabout. The statue would jam the roundabout; only one may be in a match, whoever drafts it.

### MOD-A017 · Tide Goes In, Tide Goes Out
*Ref: "You can't explain that" meme* · **Tier A** · Cost 3 · Curse 1 · Scope: Shared · Modes: All · **Built**

Every 8 rounds the tide comes in and ranks 4 and 5 become water for 4 rounds. Pieces may cross water but only knights and Kings may stop on it. A piece already on water when the tide arrives may only move off it. A warning shows the round before.

*The tide came in. The tide went out. Viktor cannot explain that.*

- Ruling: a King caught by the tide may still move normally. The King is sacred.
- Conflict: The Factory Must Grow. Belts stop while flooded.
- Built: water on rounds 9 to 12, 17 to 20, and so on. It counts rounds, so an extra turn never brings the tide before Black has moved. Kings ignore the water: they may stop on it too. A pawn whose every step lands on water (a white pawn on rank 3 or 4, a black pawn on rank 6 or 5) waits for the tide to go out. Water is not a wall, so lines of check cross it. Abilities that act from a distance are not affected.
- Conflict: This Is My Swamp, The Magic Roundabout, Thinking With Portals and The Birds all use ranks 4 and 5. Only one of each pair may be in a match, whoever drafts it.
- Conflict: Crop Circles. Both use the middle ranks; only one may be in a match, whoever drafts it.
- Conflict: Let It Go. It sits on the ice; only one may be in a match, whoever drafts it.

### MOD-A018 · Shake It Off
*Ref: Taylor Swift* · **Tier S** · Cost 4 · Curse 2 · Scope: Shared · Modes: All · **Built**

Every 10 rounds an earthquake moves every non-King piece one square in a random direction, if that square is empty. Each piece shows its arrow one round ahead, so both players can prepare.

*The ground is shaking. Viktor's pieces are shaking. The pigeons are dancing.*

- Ruling: no piece is ever shaken off the board, onto another piece, onto Lava, or into a square that leaves its King in check.
- Skill: the one-round warning is the point. A prepared player gains from the quake.
- Built: the arrows are picked with the game seed at the start of round 10 (20, 30 and so on), one per non-King piece, never pointing off the board or a pawn onto rank 1 or 8. The quake comes once Black has moved in that round; it counts rounds, so an extra turn never brings it early. If a piece moves during round 10 so its arrow would point off the board, the arrow goes and the piece stays. It uses the shared slide rules (Batch 12): never a capture, no King is put in check or gains a checker, and a hidden piece that blocks a shake is revealed. A piece whose square is freed by another shake in the same quake follows it. A pawn never lands on rank 1 or 8. Pieces that reach the board after the arrows are picked stay put. Arrows on hidden or fogged enemy pieces are not shown, and online they are not sent.
- Conflict: Gravitational Anomaly. Both shove the whole board on a timer; only one may be in a match, whoever drafts it.

### MOD-A019 · Crop Circles
*Ref: Signs / The X-Files* · **Tier B** · Cost 2 · Curse 0 · Scope: Shared · Modes: All · **Built**

Every 8 rounds a 3×3 crop circle appears on the middle ranks for 3 rounds. Pieces inside it cannot be captured. They can still move and capture out of it.

*Something made these patterns overnight. Viktor's bishop is inside one. It feels safe. It has not asked why.*

- Ruling: a King in the circle is still in check normally. Safe zones never break check.
- Synergy: FOR THE EMPEROR. The cannonball passes over circle pieces.
- Built: circles appear on rounds 9 to 11, 17 to 19, and so on (counted in rounds, so an extra turn never brings one early), on a 3×3 block inside ranks 3 to 6 picked with the game seed. The spot is marked one round ahead, so both players can plan. Berserker chains cannot take a circle piece either.
- Conflict: This Is My Swamp, The Magic Roundabout, The Birds and Tide Goes In, Tide Goes Out all use the middle ranks. Only one of each pair may be in a match, whoever drafts it.
- Changed (2026-12-14): rules version 2 (manager ruling). A Vent or portal jump never captures a piece inside an active circle: the jump jams instead. (A Bandersnatch echo cannot either: since its rules version 3 the echo obeys the circle.) Older replays keep version 1.

### MOD-A020 · One Way Street
*Ref: Every city centre* · **Tier B** · Cost 2 · Curse 1 · Scope: Shared · Modes: All · **Built**

The c-file runs north only and the f-file runs south only. A piece moving along one of those files may only move in its arrow's direction. Crossing the file sideways is allowed.

*Viktor's rook wished to go home. The sign said no.*

- Ruling: Kings ignore the signs. They have a motorcade.
- Ruling: arrows only limit movement along the file, never captures that happen to cross it.
- Built: a move that starts and ends on the c-file must go north; on the f-file, south. Pawns follow the signs too, so a black pawn on the c-file and a white pawn on the f-file cannot step forward, though they can still capture. It is a move rule (see Move rules under Category B): it never takes away the last legal move and does not apply in check. Abilities and Freaky Friday swaps are not limited.
- Interaction: The Factory Must Grow. c4, c5, f4 and f5 show both arrows. Belts move pieces sideways, which the signs allow.
- Conflict: Bandersnatch Protocol. It mirrors the c-file onto the f-file, so every copied move along them would go against the arrow. Only one may be in a match, whoever drafts it.
- Interaction: BOY. A chain capture along a one-way file follows the signs too.

## Category B: Cursed

Negative effects that grant extra point budget. Curses fill the Madness Meter. All curses are Scope: Owner.

### Move rules

Some cards limit which move you may make this turn: One Way Street (A020), Peer Pressure, Main Character Syndrome, Roll For Initiative, Case Of The Mondays, Lunch Break and Imposter Syndrome. They share one set of rulings:

- In check, none of them apply. Any legal move is allowed.
- A move rule only applies when at least one legal move keeps it. It never takes away your last move.
- When two apply to one side, they are checked in this order: One Way Street, Lunch Break, Case Of The Mondays, Imposter Syndrome, Peer Pressure, Main Character Syndrome, Roll For Initiative. A later rule only applies if some legal move keeps every earlier one too.
- Rules that demand a move ("you must move X") also forbid shooing Gerald. Rules that only forbid some moves do not.
- Two rules that demand different pieces on the same move cannot be drafted by one side (see each card's conflicts).

### Curse pricing

A curse should give back about as much as it takes away (Rule 08). Price each curse by how many moves it costs its owner in a normal 40-round game:

| Moves lost per game | Points granted |
|---|---|
| 0 (cosmetic only) | 0 |
| 1 to 3 | -1 |
| 4 to 8 | -2 |
| 9 or more, or a lost piece | -3 |

Under this method, Distracted Piece is likely under-priced at -2 (Gerald can cost many moves). Keep current prices until the balance test run (see Balance below) gives data.

Priced by the balance run, not this table: YOU DIED, Imposter Syndrome, Rubber Banding, Peer Pressure.

### MOD-B001 · YOU DIED
**Subtitle:** But A Piece Did · *Ref: Elden Ring / Dark Souls* · **Tier S** · Cost -3 · Curse 3 · Scope: Owner · Modes: No Ranked · **Built**

Every 12th move of the owner is played for them: a random legal move, never one that leaves the King in check. It never leaves one of the owner's pieces to be taken for free, if any move avoids that. It counts as their move. Abilities are never used.

*The piece appears confident. It is not.*

- Conflict: Active Abilities. Autonomous moves never use abilities.
- Future: +2 Feathers per match in runs.
- Changed from v0.2: counts the owner's moves, not rounds.
- Changed from design (balance, 2026-12-04): was every 7th move, any random legal move (9% win rate at bot depth 2). Now every 12th move, and the move is picked only from moves after which none of the owner's pieces can be taken for free: undefended, or attacked by a cheaper piece (a King only takes undefended pieces). It judges only what the owner can see, and Ghost decoys do not count. If every legal move leaves a piece like that, it picks from all of them. Cost stays -3: priced by the balance run, not the curse pricing table (about 3 forced moves a game would give -1, but at -3 it still wins only 39%).
- Ruling: Ctrl+Z can undo a move this card played for you, but the same move is played again (the seed is kept).

### MOD-B002 · Distracted Piece
*Ref: "Distracted Boyfriend" meme* · **Tier A** · Cost -2 · Curse 2 · Scope: Owner · Modes: All · **Built**

At the start of the owner's move, if no piece is held, Gerald the pigeon lands on a random non-king piece. That piece cannot move for 2 of the owner's moves. Click Gerald to shoo him off. That costs your move and is not allowed in check.

*Gerald always returns.*

- Synergy: Forgive Me, For I Have Moved. Reveals Gerald's next target early.
- Conflict: Gerald will not sit on Pigeon pieces (professional courtesy).
- Not built yet: Gerald's personal leaderboard.
- Balance: likely under-priced. See Curse pricing.

### MOD-B003 · No, I Don't Think I Will
*Ref: "No, I don't think I will" meme* · **Tier B** · Cost -1 · Curse 1 · Scope: Owner · Modes: All · **Built**

For the owner's first 5 moves, every piece moves in the opposite direction to the click. Forward becomes backward, left becomes right. Moves still have to be legal.

- Synergy: Winter Is Coming. Inverted moves near frozen zones are risky.
- Open question: what is the "opposite" of a knight jump or a castle? Define before building.
- Built: clicks are flipped across the centre of the board (e4 ↔ d5), not through the piece. Flipping through the piece would send every opening move off the board, so the owner could not move at all. This works the same for knights and castling. Picking up a piece is not flipped, and the highlights show where to click. A ⇅ mark counts your flipped moves. An event says when the 5 moves are over. Bots are not affected.
- Bots never draft it: the flip is input only, so it would give the bot points for nothing. A person may still draft it in a bot game.

### MOD-B004 · Heavy Is The Crown
**Subtitle:** Uneasy Lies · *Ref: "Heavy is the head"* · **Tier A** · Cost -2 · Curse 2 · Scope: Owner · Modes: All · **Built**

The owner's King moves at half speed. Moving the King takes two moves: choose on the first, confirm on the second. During the wait the King glows and the opponent can see the destination. Castling takes 2 moves.

- Conflict: Winter Is Coming. A frozen slow King is near softlock.
- Conflict: Run, Forrest, Run. A run would skip the order step, so one side cannot draft both.
- Conflict: The Bodyguard. A swap would skip the order step too, so one side cannot draft both.
- Built: select the King and press Order move to pick a square. That costs the turn. Make the move on any later turn. The ordered square shows a dashed gold frame.
- Ruling: when the owner's turn starts in check, the order is dropped however the check is answered (King move, block or capture), and the King moves freely.
- Changed: castling takes two turns like any King move, not three.

### MOD-B005 · 50 First Moves
*Ref: 50 First Dates / Memento* · **Tier A** · Cost -2 · Curse 2 · Scope: Owner · Modes: No Ranked · **Built**

From move 6, and every 6 moves after, the owner's move history is hidden for 3 moves, including the last-move highlight. En passant cannot be taken during a blackout.

*Every game is the first game.*

- Conflict: I've Been Waiting For This. A banked en passant is lost in a blackout.
- Changed from v0.2: hides only the owner's view.
- Bots never draft it: the bot never reads the move list or the last-move highlight, so the curse would cost it almost nothing (only the rare en passant ban bites). A person may still draft it in a bot game.

### MOD-B006 · They Were The Traitor
**Subtitle:** 1 Impostor Remains · *Ref: Among Us ejection screen* · **Tier S** · Cost -3 · Curse 3 · Scope: Owner · Modes: No Ranked · **Built**

From move 11 on, each of the owner's moves has a 1 in 4 chance to pick a traitor: a random knight, bishop or other light piece of theirs (never the Queen, a rook or the Bodyguard). If none is left, a random pawn. It is marked with "!" and defects at the start of the owner's next move. If the marked piece is traded off first, the search starts again. Happens once per match. A marked piece that would check its old King stays loyal; the search starts again once, and a second time the curse ends.

*It does not say sorry.*

- Moneyball ruling: a defected piece that is later captured can be bought back.
- Changed from v0.2: the 1 in 4 roll replaces "a random turn after turn 10".
- Changed in balance round 3: the traitor is a random non-king piece, not the most valuable one. Cost stays -3.
- Ruling: pawns are picked only when no knight, bishop or other light piece is left, so a home-rank pawn rarely defects one step from promoting. Eggs and Ghosts are never picked.
- Ruling (rules version 2), fairy pieces: a "light piece" is every piece that is not the King, a heavy piece, the Bodyguard or a pawn. Heavy pieces never defect: the Queen (an Amazon is still a Queen) and rooks, with the pieces that replaced a rook (the Chancellor, the Cannon, the Grasshopper), as for Lunch Break. The Bodyguard never defects either: it is the King's guard, and its turning would surprise players. Everything else can: knights, bishops, Pigeons, the Archbishop, Camels, Elephants, Nightriders and Royal Guards. The pick uses the real piece, so under Sus a disguised rook never defects; the warning still names what the opponent sees.
- Ruling: King safety. The King is never picked. With only the King, heavy pieces, the Bodyguard and no pawns left, nothing is picked and the search goes on.
- Changed from design (balance, 2026-12-08, rules version 2): the traitor was any non-king, non-pawn piece, so the Queen or a rook often defected (34% win rate at bot depth 2 with curses spending their points). Now only knights, bishops and other light pieces (never the Bodyguard); pawns as before when none is left. The harness test read 44%, the recheck with the built code 45%. Cost stays -3. Games from before the change replay with the old rule (rules version 1).
- Ruling: the warning names the piece as the opponent sees it, so it never gives away a Sus disguise.
- Changed (2026-12-14): rules version 3 (manager ruling, King rule). A traitor never defects into a check on the King it served: such a piece is not picked, and a marked one that would give check stays loyal while the search starts again (the feed says it hesitates). Before, a defection at the start of your turn could check or mate you. Older replays keep version 2.
- Changed (2026-12-14): rules version 4 (balance, manager ruling). The search starts again only once: the second time a marked piece would defect into check, it stays loyal and the curse ends. Version 3 restarted every time and read 33% (out of band); version 4 reads 40%, at the band's floor (160 games, depth 2). Option "the first hesitation ends it" read 44% but let a player park the King to dodge the curse for good. Watch it with real-player data. Older replays keep version 3.

### MOD-B007 · Conscientious Objector
*Ref: pacifist protest memes* · **Tier B** · Cost -1 · Curse 1 · Scope: Owner · Modes: All, 2v1 · **Built**

One random pawn will not capture. It moves, blocks and promotes normally. If it promotes, the new piece is also a pacifist.

*This is not a glitch. This is its truth.*

- Conflict: Retaliatory Swipe. The Objector cannot use it.
- Changed (2026-12-14): rules version 2 (manager ruling). The pacifist attacks nothing: it never gives check, cannot mate, and guards no square from the enemy King. Before, only its captures were blocked. Older replays keep version 1.

### MOD-B008 · 7/10 — Too Many Pieces
*Ref: IGN "too much water" review* · **Tier B** · Cost 0 · Curse 0 · Scope: Owner · Modes: All, 2v1 · **Built**

After each of the owner's moves, the pigeon critic Reginald Beak reviews it in the match feed. No gameplay effect. The card is free but uses a draft slot.

*"1/10. My grandmother could have done this and she is a pigeon."*

- Content: about 30 review lines written. Target 150.
- Changed from v0.2: cost 0 and curse 0 (was -1 / 1). A curse with no downside was free points. If Reginald ever gets a small gameplay effect, re-price it.

### MOD-B009 · Speedrun Any%
*Ref: Speedrunning* · **Tier A** · Cost -2 · Curse 2 · Scope: Owner · Modes: Local · **Built**

You have 15 seconds for each move. If the timer runs out, a random legal move is played for you. The timer pauses while any popup is open.

*Viktor has never been rushed. Viktor is being rushed. Viktor finds it invigorating and upsetting.*

- Modes: not in correspondence-style online games.
- Ruling: the random move never leaves your King in check.
- Pricing: a fast player loses almost nothing, a slow one a lot. Skill matters.
- Bots never draft it: the bot has no timer, so the curse would cost it nothing. A person may still draft it in a bot game.
- Built: a bar above the board counts 15 seconds on each of the owner's moves and starts again at 15 for the next move. It pauses while a popup is open (promotion or drop choice, bot dialogue, Settings, leave dialog, profile, survey, tutorial) and while the tab is hidden. On a timeout the move is picked with the game seed from every legal normal move (never an ability, never an extra turn, never one that leaves the King in check) and logged as "ran out of time". The engine only accepts a timed-out move that is exactly the seeded pick, so saved games replay it the same. Leaving, resuming or reloading keeps the time left on that move. A bot that drafts it is not timed.
- Changed from design: online rooms are all correspondence-style (no clock, played over days), so the card is not offered in online drafts at all; the server's draft rules refuse it. When live timed rooms exist, the server should run this clock.
- Ruling: Ctrl+Z can undo a timed-out move; you then choose the move yourself.

### MOD-B010 · Main Character Syndrome
*Ref: Social media* · **Tier B** · Cost -1 · Curse 1 · Scope: Owner · Modes: All · **Built**

Your Queen must move at least once every 3 of your moves. If you skip her too long, your next move must be a Queen move if she has one.

*The queen would like to remind everyone that this is her story.*

- Built: after 2 of your moves in a row without a Queen move, your 3rd must be one. The feed warns you after the 2nd. Selecting another piece says why it cannot move.
- Changed from design (balance, 2026-12-08, rules version 2): was every 4 of your moves (70% win rate at bot depth 2 with curses spending their points: the bot moved her often anyway and banked the point). Now every 3: 52%. Cost stays -1. Games from before the change replay with the old rule (rules version 1).
- Built: her ability (such as Quiet Quitting) counts as a Queen move. Shooing Gerald does not, and is not allowed while she is owed and has a move. Sacrificing her with This Is Necessary does not count either.
- Ruling: in check, you may make any legal move. The demand waits.
- Ruling: if she has no legal move, any move is allowed and she stays owed until she can move.
- Ruling: once you have no Queen (captured or defected), the curse ends for good. A Queen from a later promotion is not bound.
- Ruling: never a softlock. The demand only binds when she has a legal move.
- Several queens: any of your queens moving counts.
- Conflict: Peer Pressure. Both demand a piece on the same move, so one side cannot draft both.
- Conflict: Roll For Initiative. Same reason.
- Conflict: Yeah, There Are Three Of Them. Kept from rules version 1, when the Queen became a Guard; the Queen now stays, so this can be reviewed.
- Interaction: Commitment Issues. While she is owed and has a move, only a Queen can be touched.
- Interaction: Lunch Break (rules version 2). The Queen keeps working at lunch, so a Queen demand on a lunch move still binds: only Queen moves are allowed. (In rules version 1 she was at lunch too, so the demand waited.)
- Conflict: Shell Game. Her forced moves would give the cup away, so one side cannot draft both.
- Conflict: Masquerade masks every piece, so the two may not be in the same match, whoever drafts it.

### MOD-B011 · Case Of The Mondays
*Ref: Office Space / Garfield* · **Tier B** · Cost -1 · Curse 1 · Scope: Owner · Modes: All · **Built**

For your first 6 moves, none of your pieces may move more than 2 squares.

*It is round one. Viktor's bishop has not had its coffee.*

- Ruling: knights are unaffected; a knight jump counts as 2 squares.
- Ruling: castling is allowed. The King moves 2 squares, which is fine.
- Built: a move's length is counted like a King walks: the larger of files and ranks crossed. A camel leap is 3, so it waits until Tuesday. An elephant jump is 2, so it is fine.
- Built: abilities are not limited. They are not ordinary moves.
- Built: the feed says when Monday is over, at the start of your 7th move. Your moves include passes and skipped turns.
- Ruling: in check, any legal move is allowed.
- Ruling: never a softlock. If no short move exists, any legal move is allowed.
- Interaction: Forgive Me. A confession is made by tapping a normal move, so on Monday it can only declare a square up to 2 away.
- Interaction: Main Character Syndrome and Peer Pressure. Mondays is checked first, so a Queen demand asks for a short Queen move. Pawn captures are always 1 square.

### MOD-B012 · Bless You
*Ref: Sneezing, universally* · **Tier B** · Cost -1 · Curse 1 · Scope: Owner · Modes: All · **Built**

Every 8th move you make with a rook, bishop or queen, the piece sneezes and stops one square short. A counter on the piece shows when the next sneeze is due.

*The bishop sneezed. The bishop is very sorry. The bishop is one square short of where it meant to be.*

- Ruling: if stopping short is illegal (it leaves your King in check), the move happens in full.
- Ruling: a one-square slide cannot sneeze. It does not have room.
- Built: rook, bishop and queen moves are counted together per side; abilities do not count. A sneeze that cannot happen (a one-square move, an Amazon's knight move, or a stop that is not allowed, such as one that leaves your King in check or lands on Tide water) is spent, not saved. A sneezing capture stops short, so it captures nothing. The counter shows on every one of your rooks, bishops and queens, turning red when the next move sneezes.

### MOD-B013 · Death And Taxes
*Ref: Benjamin Franklin* · **Tier S** · Cost -3 · Curse 3 · Scope: Owner · Modes: All · **Built**

Every 10 of your moves, the tax office collects one of your pawns: the one furthest back. You are warned one move before. Once you have no pawns, the curse ends.

*Viktor has filed his return. The pawn has been seized. Viktor is told this is normal.*

- Pricing: costs about 4 pawns in a 40-round game, so it grants the full 3 points.
- Ruling: the tax never takes a pawn that is shielding your King from check; it takes the next one.
- Built: the feed warns at the start of your 10th, 20th, ... move and marks the pawn. The tax is taken right after that move from the board as it then stands, so moving the marked pawn forward can shift the tax to another pawn. On a tie, the pawn nearest the a-file goes first.
- Built: online, the opponent sees the mark only while that pawn is in sight (fog, hidden pieces, Jump Scare's dark round). Which pawn is taxed does not change.
- Built: if tax day is a pass or skipped turn, the tax is taken after your next real move, so passing never dodges it.
- Built: "pawn" means what your opponent sees. Under Sus, a disguised pawn is never taken, and a piece disguised as a pawn is taxed like one, so the tax never gives a disguise away.
- Built: the warning is always posted on tax day while you have pawns, even when none can be taken yet (for example, you are in check).
- Built: the tax is removal, not a capture, so it never feeds capture cards such as Moneyball.
- Ruling (rules version 2): a taxed pawn that just stepped two squares can no longer be taken en passant. Taxing any other pawn leaves en passant open, so the opponent keeps an en passant capture on the pawn that did double-step. Before (rules version 1), any tax ended en passant. Games from before the change replay with the old rule.
- Interaction: MINE!. Both may hit on your 40th move: the seagull moves first, then the tax is taken.
- Conflict: The Small Council (one side). Its 10 pawns would make the curse cheap.
- Conflict: Respawn. Cannot be in a match with Respawn, whoever drafts it. It would hand back the pawns the tax takes.
- Ruling: under Shell Game, a cup is never taxed while it is a cup.

### MOD-B014 · Imposter Syndrome
*Ref: Every new job* · **Tier B** · Cost -2 · Curse 1 · Scope: Owner · Modes: All, 2v1 · **Built**

After your Queen captures, she doubts herself. Her next move can only be one square, like a King.

*She took the rook. She is not sure she deserved to take the rook. She will take one small step now.*

- Changed from design: the doubt shows as a … badge on the Queen, not a cloud (the cloud mark is Smoke's).
- Changed from design (balance, 8 Dec): cost -2, was -1. At -1 the drafter won 36% in the 1v1 balance run (out of band); at -2, 42%. This is a known break from the curse pricing table (a one-square Queen step costs fewer than 4 moves): the price comes from harness data, as the Distracted Piece note allows. The curse rating stays 1: Story runs replay with today's curse ratings, so changing it would change runs in progress.
- Synergy: Main Character Syndrome. She must move, but only a little. Character development.
- Ruling: the doubt lasts until her next move, however long she waits. If she captures with that one-square move, she doubts again.
- Ruling: it is a move rule (see Move rules above): it does not apply in check, and never takes away your last move. Abilities that keep her in place (Quiet Quitting, GET OVER HERE!) do not count as her move.
- Ruling: a Freaky Friday swap is an ability, so it does not count as her move; she keeps her doubt. Her doubt follows her if another card moves her (a Berserker chain, a vent).
- Ruling: only a Queen that was a Queen when she captured. A pawn that captures and promotes to a Queen does not doubt.
- Ruling: under Sus, a disguised Queen never shows the badge to the opponent, and her doubt is not announced in the feed.
- Conflict: Yeah, There Are Three Of Them (one side). Kept from rules version 1, when the Queen became a Guard; the Queen now stays, so this can be reviewed.
- Conflict: Shell Game (one side). Her doubt would mark the cup.
- Conflict: Masquerade masks every piece, so the two may not be in the same match, whoever drafts it.

### MOD-B015 · Commitment Issues
*Ref: The touch-move rule* · **Tier B** · Cost -1 · Curse 1 · Scope: Owner · Modes: All · **Built**

Touch-move rules apply to you. Once you select a piece that has a legal move, you must move that piece.

*Viktor touched the knight. The knight looked at him. They both knew what had to happen.*

- Built: the touch is part of the game state. Online, the client reports every select, and once a touch is reported the server enforces it. The touched piece wears a T and stays selected. Tapping another piece says why it cannot move.
- Built: the touched piece may move or use its ability. Shooing Gerald is not allowed after a touch.
- Ruling: selecting a piece with no legal moves does not count.
- Ruling: never a softlock. Only a piece with a legal move can be touched, so you always have a move.
- Phones: hold-to-read never counts as touching. Only a tap selects. This holds on every square, even one with nothing to read.
- Bots do not touch. A bot that owns the card (given to it in Practice, or a Story Reflection) picks one piece and moves it, which already keeps the rule.
- Interaction: Main Character Syndrome. While the Queen is owed and has a move, only a Queen can be touched.
- Interaction: Lunch Break. At lunch a rook cannot be touched (in rules version 1, the Queen too).
- Interaction: Recalculating… A piece whose dots are all fake cannot be touched, so no T appears on it. A careful player can use this to spot fakes. A touched piece's fake dot never costs the turn: you choose again.
- Balance: bots never touch, so for a bot the curse costs nothing, and bots never draft it. A person may still draft it in a bot game. The balance harness cannot measure this card; leave it out of the 40% to 60% flags.

### MOD-B016 · Lunch Break
*Ref: Union rules* · **Tier A** · Cost -2 · Curse 2 · Scope: Owner · Modes: All · **Built**

Every 10 of your moves, your rooks go on lunch. On your next move they cannot move. Your Queen keeps working. A sign shows the round before.

*The rooks have gone to lunch. The queen stayed to work. They did not invite Viktor either.*

- Ruling: in check, lunch is cancelled. Everyone works.
- Not Quiet Quitting: this is a curse on a schedule, not a choice.
- Built: lunch is your 11th, 21st, 31st move and so on. The sign goes up in the feed at the start of the move before (your 10th, 20th, ...). Your moves include passes and skipped turns.
- Built: at lunch, rooks cannot move or use their abilities, and you cannot castle, because the rook would move. The Queen moves and uses abilities as normal. Shooing Gerald is still allowed.
- Ruling: never a softlock. If only rooks could move, lunch is waived.
- Built: the Chancellor (Equivalent Exchange), the Cannon (Overseas Hire) and the Grasshopper (Hopscotch) replaced a rook, so they go to lunch too. An Amazon is a Queen, so she keeps working.
- Built: the sign marks only the pieces at lunch. With no rook (or stand-in) left, there is no sign.
- Changed from design (balance, 2026-12-08, rules version 2): the rooks and the Queen went to lunch (32% win rate at bot depth 2 with curses spending their points). Now only the rooks: 43%. Cost stays -2. Games from before the change replay with the old rule (rules version 1). The Archivist's Closing Time and the flock's Lunch Recess (Story) are their own rules and still stop rooks and Queens.
- Built: the feed says so again at the start of the lunch move.
- Interaction: Moneyball. A drop is the King's ability, so you may drop a rook at lunch. It does not move until after lunch.
- Interaction: Commitment Issues. At lunch a rook cannot be touched.
- Interaction: Main Character Syndrome. Lunch is checked first, but the Queen is not at lunch, so her demand still binds: on that move only Queen moves are allowed.
- Interaction: Roll For Initiative. Lunch is checked first, so a rook roll waits and you choose freely. A Queen roll binds as usual.

### MOD-B017 · MINE!
*Ref: Finding Nemo* · **Tier A** · Cost -2 · Curse 2 · Scope: Owner · Modes: All · **Built**

Every 8 of your moves, a seagull swoops in and carries your most advanced pawn one square back toward your side, if that square is empty.

*The seagull took the pawn. The seagull said mine. Viktor disagrees about whose it was.*

- Ruling: the seagull never lands a pawn on rank 1 or 8 and never exposes your King.
- Built: the seagull comes right after your 8th, 16th, ... move. On a tie for most advanced, it takes the pawn nearest the a-file. If that pawn cannot go back (blocked, Lava, a wall, flock, storm or statue, or it would expose your King), nothing happens that time.
- Built: if the 8th move is a pass or skipped turn (shooing Gerald, no legal move), the seagull comes right after your next real move instead, so passing never dodges it.
- Built: a pawn carried back to its start rank may double-step again.
- Ruling (rules version 2): a pawn carried back right after its double step can no longer be taken en passant. Carrying any other pawn leaves en passant open. Before (rules version 1), any carry ended en passant. Games from before the change replay with the old rule.
- Built: "pawn" means what your opponent sees. Under Sus, a pawn disguised as another piece is skipped, and if a piece disguised as a pawn is in the lead, the seagull does nothing that time. Either way the disguise is never given away.
- Conflict: The Small Council (one side). Its 10 pawns would make the curse cheap.
- Lore: the seagull is not a pigeon. The pigeons are embarrassed for it.

### MOD-B018 · Rubber Banding
*Ref: Online game lag* · **Tier A** · Cost -3 · Curse 2 · Scope: Owner · Modes: All · **Built**

Every 12th move you make lags: the piece moves, then snaps back to where it started. The move still counts as your turn. It never snaps back if the snap itself would leave one of your pieces free to take. A ping counter shows when the next lag is due.

*Viktor moved the bishop. The bishop moved back. Viktor blames his internet. Viktor does not have internet.*

- Ruling: captures never lag, and a move out of check never lags.
- Skill: the counter is visible, so you can spend the lag on a move you did not need.
- Built: your 12th, 24th, 36th ... move lags. It uses the every-N counter of the Batch 5 curses (Death And Taxes): a move that cannot lag (a capture, castling, a promotion, an ability, or any move made while in check) does not use the lag up, so it lands on your next move that can. The piece moves, every other card reacts to it (a mine, a vent, a portal), then it snaps back; the turn passes and it counts as your move. It snaps after the other cards whatever the draft order. Castling rights come back and a snapped double step gives no en passant. A piece moved or removed on the way (vents, lava, a mine) does not snap back, and a snap that would leave your King in check does not happen; the lag then waits. Lags that wait are never merged: each one still comes. The snap gives back your castling rights, gives no en passant and does not reset the 50-move count. The feed names the piece as your opponent sees it (Sus, Shell Game). Passing (shooing Gerald) never uses it. The ping counter sits in the status bar under the board, for each side that has the card.
- Ruling (rules version 2): no snap if it would leave one of your pieces free to take that would not be free if the move stood. Free means undefended, or attacked by a cheaper piece (a King only takes undefended pieces): YOU DIED's check. It looks at every piece, not only the one that moved, judges only what you can see, and never counts your King or Ghost decoys. A piece that is free either way does not count, so leaving a piece hanging does not dodge the lag; moving a threatened piece to safety on the lag move does keep it there, which is the point of the rule. The move then stands, the feed says "lag was skipped: the snap would have left a piece free to take" (no squares, so it points at nothing hidden), and that lag is skipped: the counter moves on to your next multiple of 12. (A capture, castling or a move in check is different: that lag waits for your next move. In the balance run a waiting lag read 35%, a skipped one 41%.)
- Ruling: King safety. The snap never leaves your King in check, and a lag move must be legal like any move.
- Changed from design (balance, 2026-12-08): was every 7th move, and the snap did not care what it left hanging (14% win rate at bot depth 2). Now every 12th move, and never a snap that itself leaves a piece free to take (that lag is skipped). 33% at bot depth 2 at cost -2, below the band, so the cost goes -2 to -3 (manager decision): 48%. The curse rating stays 2 (Story runs read curse ratings live). This is a known break from the curse pricing table (curse 2 would price at -2): the price comes from harness data, like Imposter Syndrome and YOU DIED. The lag now comes about 3 times a game. Games from before the change replay with the old rule (rules version 1).

### MOD-B019 · Peer Pressure
*Ref: Checkers* · **Tier A** · Cost -3 · Curse 2 · Scope: Owner · Modes: All · **Built**

If one of your pawns can capture, you must make a pawn capture. Your opponent can use this to drag your pawns out of position.

*All the other pawns were capturing. This pawn did not want to. This pawn captured.*

- Built: only a fully legal pawn capture counts, after every other card has had its say. En passant counts. If several pawns can capture, you pick one.
- Built: while a pawn capture is forced, abilities, Moneyball drops and shooing Gerald are not allowed either. Selecting another piece shows why it cannot move.
- Ruling: in check, any legal move is allowed.
- Ruling: never a softlock. The card only binds you when a legal pawn capture exists, so you always have a move.
- Ruling: pawn abilities do not count as the capture. Retaliatory Swipe and I've Been Waiting For This are blocked while a normal pawn capture is forced.
- Ruling: under fog, only captures onto squares you can see force you, so the card never gives away a hidden piece.
- Synergy: Conscientious Objector. The pacifist pawn is exempt and very smug about it.
- Interaction: Crab Rave. A sideways step onto an empty square is not a capture, so it never forces you and never counts as the forced capture.
- Conflict: Main Character Syndrome. Both demand a piece on the same move, so one side cannot draft both.
- Conflict: Roll For Initiative. Same reason.
- Changed from design (balance, 2026-12-08): cost -3, was -2. No rule change. At -2 it read 37% at bot depth 2 with curses spending their points; the recheck at -3 reads 39%, still under the band, so the manager watches it. This is a known break from the curse pricing table, like Imposter Syndrome and Rubber Banding: curse 2 prices at -2; -3 is set by the balance run. The curse rating stays 2 (Story runs read curse ratings live).

### MOD-B020 · Roll For Initiative
*Ref: Dungeons & Dragons* · **Tier A** · Cost -3 · Curse 3 · Scope: Owner · Modes: All · **Built**

On every 4th move you make, a die picks a piece type. You must move a piece of that type if you can. If you cannot, you choose freely.

*The die says knight. Viktor wanted the queen. The die does not care what Viktor wanted.*

- Ruling: in check, any legal move is allowed.
- Ruling: the die only rolls types you still have. If none of that type can move, you choose freely.
- Built: the die rolls at the start of your 4th, 8th, 12th move and so on, using the seeded generator. The feed says what it rolled. Selecting another piece says why it cannot move.
- Built: the faces are every type you still have, the King included (eggs cannot move, so they are not a face). Each type has the same chance.
- Built: a piece of that type may move or use its ability. Sacrificing it with This Is Necessary does not count.
- Ruling: if no piece of that type has a legal move, any move is allowed. While the die binds you, you cannot shoo Gerald.
- Ruling: never a softlock. The die only binds when a piece of that type has a legal move.
- Note: the die rolls at the start of the turn. If every move is blocked and the turn is skipped (Core rule 4), the roll is used up and the feed still shows it.
- Changed in balance round 3: the die rolls every 4th move (was every 3rd). Cost stays -3.
- Conflict: Peer Pressure and Main Character Syndrome. Each demands a piece on the same move, so one side cannot draft the die with either.
- Interaction: Commitment Issues. While the die binds you, only a piece of that type can be touched.
- Interaction: Lunch Break wins. A rook roll at lunch leaves you free. The Queen works through lunch (rules version 2), so a Queen roll still binds.
- Changed in balance round 2: cost -2 to -3 and curse 2 to 3. It won 12% of harness games at -2 (#150).

### MOD-B021 · Whack-A-Mole
*Ref: the arcade game* · **Tier A** · Cost -3 · Curse 3 · Scope: Owner · Modes: No Ranked, no Practice, not 2v1 yet. Only offered in games with the capture streak on. · **Built**

Every 3rd enemy piece you capture, your opponent gets a pawn. It appears on the first empty square of their second rank, from the d-file outward.

*Viktor took the bishop. A pawn popped up. Viktor took the pawn. Another pawn popped up. Viktor is beginning to understand the problem.*

- Built: a capture is any enemy piece that leaves the board on your move, the same as for the capture streak (docs/design/tactical-nuke.md section 1): normal captures, ability shots, chain captures, shoves onto Lava. It runs after every other card on the move, so a burn on the same move counts.
- Ruling: Ghost captures do not count toward "every 3rd". A bribed or defected piece stays on the board, so it is not a capture.
- Ruling: the new pawn never gives check (the Respawn rule). Squares tried: d, e, c, f, b, g, a, h on their second rank, never on Lava, a wall, a portal, ice, water or a closed square. If none works, no pawn appears that time, and the feed says so.
- Ruling: the pawn counts as a normal enemy piece. Capturing it adds to your streak, and to the count here.
- Ruling: both players may draft it. Each copy counts its owner's captures and feeds the other side.
- Pricing: it gives your opponent about 4 pawns in a normal game. Giving away material is priced like a lost piece, so -3 (curse table). It also feeds the streak, so it is not a pure curse. The balance analyst prices it with the streak on and tests -2 and -1. That is why it is only offered where the streak is on: one card, one price.
- Rules check: King untouched. Pawns only, so no sudden queen. Can never stop the game: no captures, no pawns.

## Category C: Active Abilities

Cooldown powers on piece types. Select a piece, press the ability button. Using an ability costs your move. Cooldowns count the owner's moves and are tracked per piece. Bullet Time is the exception: it has no cooldown and counts uses per side. All abilities are Scope: Owner.

### MOD-C001 · I Hereby Declare
**Subtitle:** Executive Move · *Ref: "I hereby declare" meme* · **Tier S** · Cost 4 · Curse 0 · King · Cooldown 8 · Modes: All · **Built**

Select the King and press the ability button, then click a square on the King's rank or file. The King closes only his own row or column. For 3 of the opponent's moves, enemy pieces cannot land on that line or move across it. Pieces can still attack across it. Pigeons ignore it. The line shows in gold.

*The decree is binding. The pigeons have not been briefed.*

- Synergy: This Is My Swamp. Decree a line through the Swamp.
- Conflict: Heavy Is The Crown. A slow King delays the decree.
- Changed from v0.2: the line must pass through the King's square. Attacks still cross it.
- Changed (2026-12-14): rules version 2 (manager ruling). An enemy ability is judged by where pieces end up: it is blocked only if a piece it moves (its own, or one it pulls, such as GET OVER HERE!) lands on or crosses the line. A FOR THE EMPEROR shot across the line, a Sacrifice, a bribe and other abilities that move nothing pass. Before, any enemy ability aimed at or across the line was refused. Older replays keep version 1.

### MOD-C002 · Forgive Me, For I Have Moved
*Ref: Confession Bear* · **Tier A** · Cost 3 · Curse 0 · Bishop · Cooldown 5 · Modes: All, 2v1 (friends only: the bot may not draft it, balance hold) · **Built**

Target one enemy piece. For 2 of the opponent's moves, that piece must show its destination one move early. A ghost outline shows where it will go.

- Synergy: fog cards. The confession reveals the target through fog and shows if it is a decoy or Sus.
- Built: the target is the first piece on one of the bishop's diagonals, if it is an enemy and not a King. The bishop does not move. For the target side's next 2 turns, the target's first move only declares the square: the turn is spent, an event names the square, and a dashed violet ring marks it. It can then only move to that square. In check it moves freely. Both squares are revealed through fog.
- Conflict: Elephant In The Room. It turns every bishop into an Elephant, so one side cannot draft both.
- Interaction: Leap Of Faith. A confessed bishop cannot leap away from its declared square.

### MOD-C003 · Did I Do That?
**Subtitle:** Oops · *Ref: Urkel* · **Tier A** · Cost 3 · Curse 0 · Knight · Cooldown 6 · Modes: All, 2v1 (friends only: the bot may not draft it, balance hold) · **Built**

The knight moves like a rook this move, onto an empty square: it cannot capture. From the Swamp it moves only 1 square.

*The Knight has no regrets.*

- Synergy: The Storm Closes In. Escape the edge in one move.
- Built: Pigeons (Hatoful Gambit), Camels (Lawrence Of Arabia) and Nightriders (Knight Rider) can use it too.
- Changed (balance, 2026-12-08, rules version 2): the rook move can no longer capture; it lands only on an empty square. It read 76% at bot depth 2 at cost 3, and still 71% at cost 6 with captures, so cost was not the lever. With the rule it reads 57% at cost 3, so the cost stays 3. The 2v1 bot hold stays until a 2v1 recheck. Games from before the change replay with captures (rules version 1).
- Ruling: King safety. The rook move never lands on the enemy King (it lands only on empty squares) and may not leave your own King in check.

### MOD-C004 · Retaliatory Swipe
**Subtitle:** Look What You Made Me Do · *Ref: Taylor Swift, Reputation* · **Tier B** · Cost 3 · Curse 0 · Pawn · Cooldown 4 · Modes: All, 2v1 (the bot drafts it less often, pick weight) · **Built**

The pawn captures one square diagonally backwards (never the King). No promotion from this capture.

- Conflict: Conscientious Objector cannot use it.
- Synergy: The Small Council. 10 pawns with backward capture.

### MOD-C005 · Quiet Quitting
**Subtitle:** Zone Of Control · *Ref: Quiet quitting trend* · **Tier S** · Cost 5 · Curse 0 · Queen · Cooldown 10 · Modes: All · **Built**

Press the ability button, then click the Queen. She stays put. For 2 of the opponent's moves, enemy pieces cannot move into the 3×3 around her and cannot capture her. The zone ends early if she moves.

*She is doing exactly what is required of her, no more, no less.*

- Synergy: I Hereby Declare. Zone plus decree makes a fortress.
- Changed from v0.2: enemies are blocked from entering instead of pushed back.
- Ruling: an enemy ability aimed into the zone is blocked too (a cannon shot, a Sacrifice by an enemy piece inside). An ability that acts from a distance (a shove, a pull, a bribe) still works (manager ruling: blocking the zone is the card's point).

### MOD-C006 · FOR THE EMPEROR
**Subtitle:** Rook Fires · *Ref: Warhammer 40K* · **Tier A** · Cost 4 · Curse 1 · Rook · Cooldown 7 · Modes: All · **Built**

Press the ability button, then click the target. The rook stays put and destroys the first piece on its rank or file, either colour. Kings are never hit: a King in the way stops the shot.

*Nobody asked where the rook got a cannon.*

- Synergy: BOY. A Berserker rook with a cannon is very strong.
- Interaction: Moneyball. A shot that destroys an enemy piece earns its owner a Mercenary Token. Shooting your own piece earns nothing (Moneyball rules version 3).

### MOD-C007 · This Is Necessary
**Subtitle:** The Snap · *Ref: Thanos snap* · **Tier A** · Cost 4 · Curse 0 · Any non-king piece · Once per piece · Modes: All · **Built**

Select a non-king piece and press Sacrifice. It leaves the board and you gain a Tempo Token (max 2). That costs your move. Later, press Extra move under the board before a move: you move again right after. A move that gives check cannot use a token.

*Was this necessary? Yes. Was it worth it? Ask the knight.*

- Interaction: Moneyball. A sacrificed piece earns no Mercenary Token: only a piece the enemy takes does.
- Changed from v0.2: added the "no check with a token" rule against double-move mates.

### MOD-C008 · I've Been Waiting For This
**Subtitle:** En Passant Banked · *Ref: revenge thriller trope* · **Tier B** · Cost 2 · Curse 0 · Pawn · Cooldown 3 · Modes: All · **Built**

When an enemy pawn double-steps from its starting rank past your pawn, your pawn banks the en passant. For 3 of your moves, select it and press the ability button to take it, as long as both pawns stay put.

- Conflict: 50 First Moves. A banked capture is lost in a blackout.
- Changed from v0.2: both pawns must stay put.
- Ruling: a Zerg Rush two-square move from any other rank is not banked.

### MOD-C009 · YEET
*Ref: The internet* · **Tier A** · Cost 3 · Curse 0 · Scope: Owner · Rook · Cooldown 6 · Modes: All, 2v1 · **Built**

Your rook shoves an adjacent enemy piece one square straight away from it, if that square is empty. The rook stays put. Uses your move.

*The rook did not ask. The bishop is now somewhere else.*

- Ruling: cannot shove a King, and cannot shove a piece off the board or into a capture.
- Synergy: The Floor Is Lava. Yes. That is what it is for.
- Ruling: "adjacent" means the 4 squares straight next to the rook (rook lines). The piece moves one square further along that line.
- Ruling: the landing square must be empty and on the board (not void or storm). Lava is allowed, and the piece burns. A pawn is never shoved onto rank 1 or 8.
- Ruling: the shove may not leave your own King in check. In check, it is only allowed if it ends the check.
- Ruling: under fog, only pieces you can see, onto squares you can see, so the button reveals nothing.
- Ruling: under Sus, the pawn rule follows what the rook's owner sees, so a disguise is never given away.
- Ruling: the rook acts from a distance and enters no square. Quiet Quitting does not stop the shove, but a piece is never shoved into a zone of the other side.
- Ruling: a rook shoved out of its corner has moved, so castling on that side ends.
- Ruling: the rook then waits 6 of your moves (the cooldown on the card).
- Trinket: Warm Up makes the cooldown 5. Story, and bot games with Upgraded Cards on; never ranked (docs/progression.md).
- Quirks: Long Throw (2 squares when the second is open and in view; lava on the first stops it there; cooldown 7, which Warm Up cancels), Follow Through (the rook steps into the square the piece left; no shove if it cannot), Side Arm (1 square sideways, toward the middle if it can; never onto lava). Story, bot games with Upgraded Cards on, and casual online when both players agree; never ranked or 2v1 (docs/design/modifier-upgrades.md).

### MOD-C010 · Leap Of Faith
*Ref: Assassin's Creed* · **Tier A** · Cost 3 · Curse 0 · Scope: Owner · Bishop · Cooldown 5 · Modes: All, 2v1 (friends only: the bot may not draft it, balance hold) · **Built**

Your bishop jumps over the first piece on one of its diagonals and lands on the empty square right behind it. No capture. Uses your move. Then it waits 5 of your moves.

*The bishop jumped. There was a haystack. There is always a haystack.*

- Ruling: the landing square must be empty and the jump may not leave your King in check.
- Built: an ability on any of your bishops (tap the bishop, then the ability button). The first piece on the diagonal can be either colour, however far away. It never jumps a void square (the Statue, the Storm). It waits 5 of your moves before it can leap again.
- Changed from design: the design gave no cooldown; the build uses 5 of your moves.
- Built: a leap may block a check if it lands in the line of the check.
- Ruling: under fog, a leap is only offered when you can see its whole path: the squares before the jumped piece, the piece and the landing square.
- Ruling: a confessed bishop (Forgive Me) cannot leap away from its declared square.
- Ruling: infection. A bishop slowed by The Cordyceptic Spread cannot leap, and a leap clears no infection.
- Ruling: a bishop that starts in the Swamp cannot leap; a leap is always at least 2 squares.
- Ruling: the move list names only squares (c1↷e3), so a Sus disguise is not given away by the letter.
- Interaction: Twin Telepathy. The twin bishop mirrors the leap as a normal slide in the same direction, stopping before any piece.
- Conflict: The Small Council and Elephant In The Room. Elephant In The Room leaves no bishops, so one side cannot draft both. The Small Council: kept from rules version 1, when the card took the bishops; they now stay, so this can be reviewed.
- Trinket: Running Start makes the cooldown 4. A Story drop; Story, and bot games with Upgraded Cards on; never ranked (docs/progression.md).

### MOD-C011 · GET OVER HERE!
*Ref: Mortal Kombat* · **Tier S** · Cost 4 · Curse 0 · Scope: Owner · Queen · Cooldown 8 · Modes: All, 2v1 · **Built**

Your Queen pulls the first enemy piece on one of her lines to the square next to her. Uses your move. The piece is not captured, but now it is very close.

*The queen threw a chain. Nobody knows where she got the chain.*

- Ruling: cannot pull a King, and the pull may not leave your own King in check.
- Balance: the pulled piece may defend itself next move. The pull sets up, it does not win.
- Ruling: "her lines" are the 8 queen directions. The first piece on a line must be an enemy at least two squares away; it moves to the square next to her on that line. Void squares (storm, statue) end a line.
- Ruling: the landing square may not be Lava (the pull never captures). A pawn is never pulled onto rank 1 or 8; under Sus this follows what the Queen's owner sees.
- Ruling: under fog, the whole line up to the piece must be in view, so the button reveals nothing.
- Ruling: the Queen acts from a distance and enters no square. Quiet Quitting does not stop the pull, but a piece is never pulled into a zone of the other side.
- Ruling: a rook pulled out of its corner has moved, so castling on that side ends.
- Conflict: Yeah, There Are Three Of Them (one side). Kept from rules version 1, when the Queen became a Guard; the Queen now stays, so this can be reviewed.
- Ruling: the Queen then waits 8 of your moves (the cooldown on the card).
- Trinket: Short Chain makes the cooldown 7. Story, and bot games with Upgraded Cards on; never ranked (docs/progression.md).

### MOD-C012 · Freaky Friday
*Ref: Freaky Friday* · **Tier B** · Cost 3 · Curse 0 · Any non-king piece · Cooldown 7 · Scope: Owner · Modes: All, 2v1 · **Built**

Select a piece and press Swap, then pick one of your pieces next to it. The two swap places. Neither may be your King. Uses your move. Then both pieces wait 7 of your moves.

*The knight is the bishop now. The bishop is the knight. They are learning a lot about each other.*

- Ruling: a pawn may not be swapped onto rank 1 or 8.
- Ruling: the swap may not leave your King in check.
- Ruling: neighbours include diagonals. A swap keeps the same squares filled, so it never answers a check: in check it is not offered.
- Ruling: a piece that cannot move (held by Gerald, stuck in the Swamp, frozen by Winter) cannot be swapped either way. Eggs cannot be swapped.
- Ruling: a rook swapped out of its corner has moved, so castling on that side ends.
- Ruling: a pawn may not be swapped back onto its start rank, so it never wins its double step again.
- Ruling: a piece that has confessed (Forgive Me, For I Have Moved) cannot be swapped.
- Ruling: both pieces count as moved. A piece swapped into the Winter zone freezes, a knight swapped into the Swamp is stuck, and infection rot resets on both.
- Ruling: the feed names the squares, not the pieces, so a Sus disguise stays hidden.
- Changed from design: the design gave no cooldown; the build uses 7 of your moves, on both pieces.
- Trinket: Quick Change makes the cooldown 6. A Story drop; Story, and bot games with Upgraded Cards on; never ranked (docs/progression.md).

### MOD-C013 · Wonderbread
*Ref: Wonder Bread / "Hold my beer" meme* · **Tier B** · Cost 3 · Curse 0 · Scope: Owner · Pawn · Cooldown 6 · Modes: All, 2v1 (friends only: the bot may not draft it, balance hold) · **Built**

A pawn guards an adjacent friendly piece. That piece cannot be captured during your opponent's next move. Uses your move.

*The pawn handed the bishop the Wonderbread. The bishop held the bread. The bishop survived.*

- Ruling: cannot shield your King. Check is check.
- Ruling: "adjacent" means the 8 squares around the pawn. Any piece of yours but the King.
- Ruling: the shield lasts for your opponent's next move only, and stops every capture of that piece: normal moves, en passant and abilities that would remove it. The piece shows a ◇ badge while guarded.
- Ruling: it does not change the board, so it is never allowed in check.
- Ruling: chain captures (the Berserker, Reject Queen's chain) skip a guarded piece. The shield ends after the opponent's first move, even if This Is Necessary gives them another.
- Ruling: the pawn then waits 6 of your moves (the cooldown on the card).
- Trinket: Fresh Loaf makes the cooldown 5. A Story drop; Story, and bot games with Upgraded Cards on; never ranked (docs/progression.md).

### MOD-C014 · Run, Forrest, Run
*Ref: Forrest Gump* · **Tier B** · Cost 2 · Curse 0 · King · Cooldown 10 · Scope: Owner · Modes: All, 2v1 · **Built**

Select your King and press Run. It runs two squares in a straight line, if both squares are empty and safe. Uses your move. Then your King waits 10 of your moves.

*Viktor's king just felt like running.*

- Ruling: allowed in check, as long as it ends out of check. It may not run through an attacked square.
- Ruling: any straight line: rank, file or diagonal. No capture. It cannot enter or cross storm squares.
- Ruling: running ends castling rights, like any King move.
- Ruling: a King slowed by The Cordyceptic Spread cannot run.
- Conflict: Heavy Is The Crown. A run would skip the order step, so one side cannot draft both.
- King review: the King only gains movement. Core rule 1 holds.
- Changed from design: the design gave no cooldown; the build uses 10 of your moves.

### MOD-C015 · Ctrl+Z
*Ref: Every computer ever* · **Tier S** · Cost 4 · Curse 0 · Scope: Owner · Modes: All · **Built**

Once per match, before your move, undo the last round: your last move and your opponent's reply both go back. Then you move again.

*Viktor pressed undo. The universe complied. The pigeons noticed.*

- Ruling: random events of that round (lava, storm, gravity) are not rerolled. The seed is kept, so the world repeats.
- Ruling: cannot undo a round that ended the game.
- Built: a Ctrl+Z button sits with the ability buttons; tap it twice (bigger on phones). At the start of each of your turns the game is saved (engine hook onTurnReady, after turn-start effects); Ctrl+Z puts back the save from the start of your previous turn, seed and all, and you move again. So free abilities used that turn (Flashlight) are undone too, and it does not cost your move. A move YOU DIED plays for you is played again the same way (same seed); a Speedrun timeout is undone and you choose the move yourself. An extra turn (tempo token) is part of the same turn: you cannot undo halfway through it, and the undo takes back both moves and gives the token back. A turn the game skipped (no legal move) does not count, so the undo goes back to your last real turn. You cannot undo while you must move a touched piece (Commitment Issues). If both sides have the card, each keeps its own undo. Bots never draft it. Saved games record it as an action and replay it. Online, the server keeps the saves and the players only learn whether the undo is ready.
- Ruling (rules version 2, bug fix #1220): after an undo the move list matches the board. The save made at the start of your turn now includes the move just played, so the opponent's reply before the undone round stays in the list. Before (rules version 1) it dropped out of the list while staying on the board, so cards that count moves from the list (Hatoful Gambit's hops, timed clouds, Known Unknowns' shifts) could count one short after an undo. Games from before the change replay with the old rule.

### MOD-C016 · Bullet Time
*Ref: The Matrix* · **Tier A** · Cost 4 · Curse 0 · Knight · 1 use a game · Scope: Owner · Modes: All · **Built**

Your knight makes two jumps in one move. The first jump cannot capture. The second can. 1 use a game.

*Everything slowed down. The knight did not.*

- Ruling: neither jump may leave your King in check, and the knight cannot give check with the first jump.
- Built: an ability (Knight · 1 use a game, as on the card's type line). Select a knight, press Bullet Time, then pick where it ends. The first jump lands on an empty square, and with the knight there neither King is in check (discovered checks count). The second jump may capture, may give check, and may not end where the knight started. If several first jumps work, the first one in a fixed order is used and the move list shows it (N b1-c3-e4). Neither jump may stop on a void square or the statue. The first jump must be a square you can see (fog), and it is picked on the board you see: if a hidden piece is really there, the move is a bump. Otherwise only the end square counts for tiles and zone cards (water, swamps, mines), like any ability that moves its piece. Each side gets 1 use a game, shared by all its knights; the button shows whether it is left. A bump spends no use. Bots may use it.
- Changed from design (2026-12-03): it had an 8-turn cooldown. At bot depth 2 it won 74%, and cost or cooldown changes could not bring it under 60%. With 2 uses a game it wins 59% (320 games, docs/balance-report.md).
- Changed (2026-12-08, rules version 2): 1 use a game (was 2). The full 1v1 sweep read 62% with 2 uses, and cost changes did not move it. Cost stays 4. Games played before keep 2 uses in replays.
- Ruling (2v1): uses count per colour, so the two partners share their side's 1 use a game.
- Story bosses that lend Bullet Time for one move (Second Hand) are not limited and spend no use. Their knight still rests 8 turns after the jump, as before.
- Conflict: Lawrence Of Arabia, Knight Rider, Hatoful Gambit and The Small Council leave no knights, so one player may not draft Bullet Time with any of them.
- Trinket: Slow Motion gives 2 uses a game instead of 1 (3 instead of 2 before rules version 2; it was cooldown 8 to 7 before that). A Story drop; Story, and bot games with Upgraded Cards on; never ranked (docs/progression.md).

### MOD-C017 · Get Off My Lawn
*Ref: Gran Torino* · **Tier B** · Cost 3 · Curse 0 · King · Cooldown 8 · Scope: Owner · Modes: All, 2v1 · **Built**

Select your King, press Get off my lawn, then tap the King. Every enemy pawn next to it is pushed one square back toward its own side, if that square is empty. Uses your move. Then your King waits 8 of your moves.

*Viktor's king has asked the pawns to leave. The pawns have left. They will be back.*

- Ruling: allowed in check only if the push ends the check.
- Ruling: "next to" means the 8 squares around the King. Pawns move straight back. A pawn whose square behind is taken, Lava, storm or its own back rank stays put. Only offered when at least one pawn would move.
- Ruling: a pawn pushed back onto its start rank may double-step again. They will be back.
- Ruling: under Sus, the King pushes what its owner sees as pawns, so a disguise is never given away.
- Ruling: pawns the owner cannot see (fog, blind spots) are never pushed, so the button reveals nothing.
- Changed from design: the design gave no cooldown; the build uses 8 of your moves.

### MOD-C018 · Dirt Hut
*Ref: Minecraft* · **Tier A** · Cost 3 · Curse 0 · Rook · Cooldown 6 · Scope: Owner · Modes: All · **Built**

Your rook places a wall on an empty square next to it. Nothing can land on or slide through the wall for 4 rounds; leapers jump it. Uses your move.

*Viktor built a wall. It is made of dirt. It is the best wall he has ever built.*

- Ruling: a wall never cuts off the last legal move of either King.
- Safety: at most 2 walls of yours at a time.
- Built: select a rook, press Build wall, then tap an empty square next to it (any of the 8). Then that rook waits 6 of your moves.
- Built: a wall is a void square, like Gerald's statue. Sliders stop before it, nothing lands on it, and it blocks check. Knights and other leapers still jump over it.
- Built: the wall crumbles at the start of your move 4 rounds later. Walls cannot go on Lava or storm squares. Gerald's statue cannot be pushed onto a wall, and Gravitational Anomaly slides stop at it.
- Built: a wall that shields the waiting King from check stays up until it no longer does, so a crumbling wall never leaves a King in check off its turn.
- Built: under fog, a wall can only go on a square you can see. A vent whose exit is a wall stays shut.
- Changed from design: the design gave no cooldown; the build uses 6 of your moves.

### MOD-C019 · Everyone Has A Price
*Ref: Every heist movie* · **Tier S** · Cost 5 · Curse 0 · Queen · Cooldown 12 · Scope: Owner · Modes: All, 2v1 · **Built**

An enemy pawn next to your Queen accepts a bribe and joins your side. It must be on its own half of the board, and not on its own second rank. Uses your move.

*Viktor offered bread. The pawn accepted bread. Loyalty is a matter of bread.*

- Ruling: a bribed pawn may not give check on the move it changes sides.
- Balance: on its own half only, so the bribe cannot buy a pawn about to promote.
- Built: an ability (Queen · Cooldown 12). Select your Queen, press Bribe, then pick an enemy pawn on one of the 8 squares next to her. It changes colour where it stands, keeps its id, and moves as your pawn from then on. The bribe may not put either King in check (discovered checks count), and like any move it may not leave your own King in check. It resets the 50-move clock and clears en passant. A pawn you cannot see (fog, hidden), a Sus pawn shown as another type and a Shell Game cup cannot be bribed. A Sus piece shown as a pawn can be picked: it refuses, its disguise drops, and the move and the cooldown are spent. A bribed pawn's Camouflage still-time starts again at 0. Bots may use it.
- Interaction: Zerg Rush. If the briber has it, a pawn could double-step to promote, so only a pawn on rank 4 (White) or 5 (Black) can be bribed.
- Changed from design: a pawn on its own second rank (rank 2 for White, 7 for Black) cannot be bribed. A pawn changes direction when it changes sides, so from there it would promote on the next move, which the balance note rules out. The design gave no cooldown; the build uses 12 of your turns.
- Conflict: Yeah, There Are Three Of Them, so one player may not draft both. Kept from rules version 1, when the Queen became a Guard; the Queen now stays, so this can be reviewed.
- Conflict: Masquerade. A refused bribe would name a masked piece's type, so the two may not be in the same match, whoever drafts it.

### MOD-C020 · Gotta Go Fast
*Ref: Sonic the Hedgehog* · **Tier B** · Cost 4 · Curse 0 · Pawn · Cooldown 4 · Scope: Owner · Modes: All, 2v1 · **Built**

Select a pawn and press Dash. It moves two squares forward from any rank, if both squares are empty. No capture. Then that pawn waits 4 of your moves.

*The pawn has been told about promotion. The pawn is in a hurry.*

- Ruling: no en passant can be taken against a dash. I've Been Waiting For This does not bank it either.
- Ruling: the dash may not leave your King in check. It may block a check.
- Ruling: in the Swamp a pawn moves only 1 square, so it cannot dash out.
- Ruling: a pawn slowed by The Cordyceptic Spread has lost its double step, so it cannot dash.
- Ruling: under The Storm Closes In, the last open rank counts as the last rank.
- Changed from design: a dash cannot reach the last rank, so it never promotes. The design gave no cooldown; the build uses 4 of your moves.

## Category D: Fog of War

Information is power. These cards restrict, corrupt, or weaponise visibility. They apply to both players unless stated. All fog cards need per-player views. Online, the server must never send hidden pieces to a player (see TDD).

### MOD-D001 · It's Dark And I'm Scared
*Ref: Minecraft night* · **Tier S** · Cost 4 · Curse 1 · Scope: Shared · Modes: All; not in 2v1 for now (balance hold) · **Built**

Both players see only within 2 squares of their own pieces. The rest is dark. Pigeon pieces are always visible.

- Built: dark squares are drawn as fog. Enemy moves that land in the dark show as "moves in the dark" in the log. Bots plan with the same fog, but always know where the enemy King is.
- Synergy: Forgive Me, For I Have Moved. Reveals the target through fog.
- Synergy: Vent Tiles. Hidden Vents, and open ones on fogged squares, are invisible in fog.
- Interaction: Footprints and Flashlight. Footprints show in this fog, and a Flashlight sees through it.
- Conflict: Night Shift. This card is already always night; only one may be in a match, whoever drafts it.

### MOD-D002 · I'm Literally Right Here
*Ref: invisible man memes* · **Tier A** · Cost 3 · Curse 0 · Scope: Owner · Modes: All; not in 2v1 for now (balance hold) · **Built**

Only the drafter gets 2 Ghost knights or bishops, placed at random on their third rank. They look real to the opponent. A Ghost goes away only when it is captured: an enemy that captures one finds nothing there. Ghosts attack nothing. The owner sees their Ghosts clearly.

- Conflict: YOU DIED never picks a Ghost.
- Ruling: Ghosts attack nothing. They never give check or capture (manager ruling: intended).
- Built: the 2 Ghosts are knights or bishops placed at random on the owner's empty third-rank squares. They move like their type and block lines like real pieces, but never capture and never give check. An enemy that captures a Ghost lands normally and an event says it was a Ghost. The owner sees them faded. Sus never picks a Ghost.

### MOD-D003 · What's In The Cloud, Bro
*Ref: smoke cloud memes* · **Tier B** · Cost 2 · Curse 0 · Scope: Shared · Modes: All · **Built**

Every 10 rounds, and on each capture, a 2×2 smoke cloud appears there for 3 rounds. Pieces inside are hidden from the opponent of whoever made the cloud. Movement through smoke is normal.

- Built: a capture cloud covers the capture square (shifted to stay on the board). The timed cloud lands in the middle of the board. Both sides see the smoke itself. Bots plan with the same fog, but always know where the enemy King is.
- Ruling (rules version 2): timed clouds take turns. The 1st, 3rd, 5th... timed cloud is Black's, the 2nd, 4th... White's. Before (rules version 1), each timed cloud belonged to the side that had just moved, and that was nearly always Black (a timed cloud comes after every 20th ply). Games from before the change replay with the old rule.
- Interaction: Footprints and Flashlight. Footprints show in this fog, and a Flashlight sees through it.

### MOD-D004 · Known Unknowns
**Subtitle:** The Rumsfeld · *Ref: Rumsfeld press conference* · **Tier B** · Cost 2 · Curse 1 · Scope: Shared · Modes: All · **Built**

Each player has a 2×2 Blind Spot they cannot see into. Blind Spots differ per player and move every 15 rounds. Players see the outline of their own Blind Spot.

- Built: spots sit in ranks 3-6 and never overlap. Your own pieces inside your spot stay visible. Bots plan with the same fog, but always know where the enemy King is.
- Ruling (rules version 2): at a shift both spots move: each lands on a corner other than its own old one. Before (rules version 1), only Black's had to move, and White's could land where it already was. Games from before the change replay with the old rule.
- Interaction: Footprints and Flashlight. Footprints show in this fog, and a Flashlight sees through it.

### MOD-D005 · Sus
**Subtitle:** One Of These Is Lying · *Ref: Among Us* · **Tier A** · Cost 3 · Curse 0 · Scope: Owner · Modes: All; not in 2v1 for now (balance hold) · **Built**

One of the owner's pieces looks like a different type to the opponent. It moves like its true self. The King can never be Sus.

- Built: the Sus piece is picked at random from the owner's pieces, and its fake type from pawn, knight, bishop, rook and queen. The opponent's move log shows the fake piece too. The owner sees a "?" badge on it. The disguise ends, with an event, when the piece is captured or promotes.
- Interaction: Tells. A disguised piece's tell follows the type the opponent sees, so it never gives the disguise away.
- Interaction: The Cordyceptic Spread. A disguised piece's infected reach follows the type the opponent sees, so it never gives the disguise away.
- Conflict: Shell Game. One player may not draft both.
- Conflict: Masquerade masks every piece, so the two may not be in the same match, whoever drafts it.

### MOD-D006 · Cat Mode
**Subtitle:** Night Vision · *Ref: cat night vision* · **Tier B** · Cost 1 · Curse 0 · Scope: Owner · Modes: All; not in 2v1 for now (needs a dark card, which is held) · **Built**

Adds 1 square to the owner's view range in It's Dark And I'm Scared or Night Shift. Cat Mode is only offered in the draft once one of those two is already picked, so it is never a dead pick. It cannot see into a Blind Spot.

- Changed from v0.2: draft gating added.
- Built: It's Dark And I'm Scared and Night Shift (at night) have a view range, so the draft waits for one of them (picked by either side). The owner sees 3 squares instead of 2. Blind Spots and smoke still hide.

### MOD-D007 · Recalculating…
**Subtitle:** Move Hints Corrupted · *Ref: GPS rerouting* · **Tier A** · Cost 3 · Curse 1 · Scope: Shared · Modes: No Ranked · **Built**

When a player selects a piece, up to 2 fake legal-move dots appear, on squares the piece could reach if the way were clear. Picking a fake one shows "RECALCULATING…" and the player's turn passes. Real moves are always shown.

- Note: banked en passant hints are never faked.
- Built: fake dots sit on the piece's own move shape (the squares it reaches on an empty board, a pawn's diagonals included), within 3 squares, never on your own pieces. So a fake looks like a move that is blocked, pinned or not allowed right now, never like a jump the piece cannot make. A piece with no such square (a knight whose free jumps are all real) shows no fake dot. They stay the same while the piece is selected. Bots are not fooled.
- Bots never draft it: in a bot game only the person could lose turns. A person may still draft it in a bot game; the card says bots are not fooled.
- Ruling: the pass counts as the player's move for clocks and move counters (Lunch Break, You Died and the like), as a Gerald shoo does.
- Ruling: in check, a fake dot does not cost the turn: the player chooses again, since a pass would leave the King in check (like Lunch Break's check ruling).
- Ruling: the same when a card forbids passing (a touched piece under Commitment Issues, a Spoiler Alert mark, a "must move" demand): the player chooses again. Anything that stops a Gerald shoo stops this pass.
- Ruling: in 2v1 the player chooses again, as in version 1, for now: 2v1's team rooms have no fake-dot action yet.
- Ruling: a player may pick a fake dot on purpose to pass. This is allowed (manager ruling, 2026-12-14; owner to confirm): fakes follow the piece's move shape, so spotting one takes reading the board, and the pass costs a tempo.
- Built: online, the server accepts a fake dot only if it is one that seat was shown (worked out from the seat's own view of the board). A fake dot on a square where a hidden piece could really be taken still passes: the player picked what they were shown. Coach lessons keep "choose again".
- Changed (2026-12-14): rules version 2 (owner request: a curse card should cost something). Before, a fake dot cost nothing and the player chose again. Older replays, saves and Story proofs play version 1 (`docs/replays.md`). Bots are still not fooled, so this widens the gap between a human and a bot under this card. Rechecked 2026-12-14 with plausible fakes in: keep cost 3 and Curse 1 (manager ruling).

### MOD-D008 · Big Beak Is Watching
*Ref: Big Brother* · **Tier B** · Cost 2 · Curse 0 · Scope: Shared · Modes: All · **Built**

One tile is the Surveillance Square, a golden eye both players see. Any piece that moves within 1 square of it is shown to both players for 3 rounds, through any fog.

- Built: the eye sits in the middle 4×4 and does not move. Moving onto the eye counts. Each sighting is announced in the log, so the card still does something without a fog card. Ability moves do not trigger it.

### MOD-D009 · Invisibility Cloak
*Ref: Harry Potter* · **Tier A** · Cost 3 · Curse 0 · Scope: Owner · Modes: All, 2v1 · **Built**

At match start, one of your knights, bishops, rooks or fairy pieces is picked at random. It is invisible to your opponent for the first 10 rounds, or until it captures, gives check, promotes or uses an ability. It is also shown when it blocks a check. You see a hollow circle badge on it.

*Viktor's bishop is wearing a cloak. Viktor's opponent is very confused about the missing bishop.*

- Ruling: enemy pieces still cannot move through it. They bump into it and it is revealed.
- Bots: bots play with the same blindness, so it works against them too.
- Conflict: Camouflage. One player may not draft both.
- Changed from design: the piece is picked at random (seeded) from the owner's knights, bishops and rooks (or another minor piece in a changed army, never the Queen; with none of those, any non-King piece but an Egg), not chosen. The base card picks at random; the Tailor's Choice Quirk lets the owner pick.
- Built: the opponent sees an empty square and is offered moves as if it were empty. A move that the hidden piece blocks (a slide through it, a pawn push into it, a move it pins) is a bump: the piece is revealed with a "Bump!" event and the same player moves again, so no move is lost. A move that lands on the hidden piece captures it. The cloak ends when the piece captures, gives check, promotes, uses an ability, or after 10 rounds. Its moves read "moves in the dark" in the opponent's log and leave no last-move highlight. The owner sees a small hollow circle badge (○) on it. If the opponent has no move on the board they see, every hidden piece is revealed, so no turn is ever stuck.
- Ruling: a move is checked on the board its player sees first, so a pawn cannot "capture" an empty-looking square to find the piece. A hidden piece that blocks a check on the opponent's King is revealed at the start of their turn, so they never see a false check. Ability targets come from the board the player sees too. Everything is shown once the game ends.
- Interaction: Big Beak Is Watching. The eye spots a hidden piece and reveals it. Tells never shows a tell on a hidden piece.
- Trinket: Long Cloak makes it 12 rounds. Story, and bot games with Upgraded Cards on; never ranked (docs/progression.md).
- Quirks: Two Cloaks (two pieces for 5 rounds; any move one makes on its turn, castling included, shows it). Tailor's Choice (the player picks the cloaked piece at the end of the draft, before the board is shown; 8 rounds). A pick that names no allowed piece falls back to the base card's seeded pick. Short Cloak, Long Shadow was dropped (owner, 4 Dec). Story, bot games with Upgraded Cards on, and casual online when both players agree; never ranked or 2v1 (docs/design/modifier-upgrades.md).

### MOD-D010 · Night Shift
*Ref: Minecraft day and night* · **Tier A** · Cost 3 · Curse 1 · Scope: Shared · Modes: All; not in 2v1 for now (balance hold) · **Built**

Every 8 rounds night falls for 4 rounds. At night, each player sees only within 2 squares of their own pieces. The sky in the header shows the time of day.

*It is night. The pigeons have gone to sleep. Viktor has not. Viktor cannot sleep during a match.*

- Conflict: It's Dark And I'm Scared. Already always night. Only one may be in a match.
- Synergy: Cat Mode. Works at night too.
- Built: night on rounds 9 to 12, 17 to 20, and so on, with dusk the round before. It counts rounds, so night falls once Black has moved and an extra turn never moves it. At night each side sees exactly what It's Dark And I'm Scared shows (Pigeons too), with the same fogged moves, bot fog and online rules. The header shows the time of day and how many rounds are left.
- Interaction: Footprints, Flashlight and Cat Mode count it as a fog card, so the draft offers them with it.

### MOD-D011 · Footprints
*Ref: CSI* · **Tier B** · Cost 1 · Curse 0 · Scope: Owner · Modes: All · **Built**

When an enemy piece moves out of your sight, it leaves footprints on the square it left for 2 rounds. Only offered once a fog card is in the draft.

*Something walked through here. It had small feet. Viktor suspects a pawn.*

- Draft: gated like Cat Mode, so it is never a dead pick.
- Built: the fog cards are It's Dark And I'm Scared, Known Unknowns, What's In The Cloud, Bro and Night Shift (at night). Footprints mark the square the piece left when it lands on a square you cannot see. They show even in the fog, and both rounds count from that move.
- Ruling: only a piece that leaves its square leaves prints. Drops, shoves and pulls leave none. Your own moves never leave prints for you.
- Bots never draft it: the prints are only drawn on the board, and the bot never reads them.

### MOD-D012 · Flashlight
*Ref: Five Nights at Freddy's* · **Tier B** · Cost 2 · Curse 0 · Scope: Owner · Modes: All · **Built**

Once every 4 of your moves, shine a light on any 3×3 area. You see through fog, smoke and blind spots there for 1 round. It does not use your move. Only offered once a fog card is in the draft.

*Viktor shone the light. Something was there. It was a knight. It was so much worse than a knight.*

- Draft: gated like Cat Mode.
- Built: select your King and press Flashlight, then tap the middle of the area (never an edge square, so the area is always 3×3). You see through every fog card there through your move and the opponent's reply. The feed tells both players where you shone it. Then it waits 4 of your moves.
- Ruling: it does not use your move. It is not a move for stalemate, for Commitment Issues, for Roll For Initiative or other must-move cards, or for the move list, and no every-N-moves card counts it. It may be used in check. Bots do not use it.
- Bots never draft it: the bot never uses free abilities.

### MOD-D013 · Poker Face
*Ref: Lady Gaga* · **Tier B** · Cost 1 · Curse 0 · Scope: Owner · Modes: All, 2v1 · **Built**

Your opponent's move log shows only the squares your pieces moved to, not which piece moved.

*Viktor's face reveals nothing. It never has. That is not the card. That is just Viktor.*

- Ruling: the board itself is unchanged. This only hides the bookkeeping.
- Why: punishes players who read the log instead of the board.
- Built: display only, in game-core (getShownNotation), so online play and bots read the same text. The opponent's move list and match feed show only the square, such as "e5", or "e5+" with check (the board shows check anyway). No "x", no piece letter. Your own view of your moves is unchanged. Castling shows only the King's square; a promotion shows only the square (the board shows the new piece). An ability keeps its squares ("a4*f4") but drops the piece letter.
- Ruling: only move lines are hidden. Event lines from other cards (a cannon shot, a banked en passant) still name pieces, since they describe the board. In local pass-and-play the log follows whoever's turn it is, as with Sus.
- Changed from design: there is no captured-pieces tray in this build, so there is nothing else to hide. If a tray is added, it must hide the owner's captures from the opponent.

### MOD-D014 · Shell Game
*Ref: The cups and ball trick* · **Tier A** · Cost 5 · Curse 0 · Scope: Owner · Modes: All; not in 2v1 for now (balance hold) · **Built**

Your Queen and two other pieces from her rank look like cups to your opponent. Each cup shows its true piece the first time it moves or is attacked.

*Three cups. One queen. Viktor's opponent is watching very carefully. It will not help.*

- Ruling: the King is never disguised. Core rule 1.
- Not Sus: Sus fakes one piece forever; the shell game hides three until they move.
- Changed from design: the two decoys are random pieces (seeded) from the Queen's own rank, not pawns, so her back-rank square never gives her away. With too few, pawns fill in.
- Built: a cup is lifted, with an event naming the piece, when its piece moves or is moved by any card, gives check, or an enemy piece the owner can see attacks its square (checked after every move and at every turn start). The opponent's move dots can still trace the Queen's lines (squares their King may not enter). Captures and checks follow the real piece. Bots read a cup as a pawn. The owner sees a "U" badge on their cups. Built on the Sus disguise code (getShownType reads a cup as a pawn). Tells and Big Beak never give a cup away; a few other cards' feed lines may call a cup a pawn just before it is lifted.
- Interaction: Death And Taxes. A cup is never taxed while it is a cup.
- Changed (2026-12-08): cost 3 to 5 (balance). The full 1v1 sweep read 72% at cost 3. No rule change.
- Conflict: Sus (it could disguise the same piece), Yeah, There Are Three Of Them (kept from rules version 1, when it had no Queen), Main Character Syndrome, Imposter Syndrome and BOY. (they mark the Queen in plain sight). One player may not draft Shell Game with any of them.
- Conflict: Masquerade masks every piece, so the two may not be in the same match, whoever drafts it.

### MOD-D015 · Camouflage
*Ref: Predator* · **Tier A** · Cost 3 · Curse 0 · Scope: Owner · Modes: All, 2v1 (friends only: the bot may not draft it, balance hold) · **Built**

One of your non-King pieces at a time can blend in: after it stays still for 6 of your moves, it turns invisible to your opponent. It reappears when it moves, gives check, is attacked, or is touched by an enemy move.

*The rook has been very still. The rook is part of the board now. The rook has achieved peace.*

- Ruling: enemy moves still bump into hidden pieces, revealing them.
- Skill: rewards patient, planned ambushes.
- Built: uses the shared hidden-piece rules of Invisibility Cloak. Pawns count. A piece moved by any card counts as moved. After it shows (a move, a check, a bump, Big Beak, blocking a check on the enemy King, or the enemy having no move it can see) it must stay still for 6 more of your moves (4 under rules version 1).
- Ruling: a piece that shields its own King from a line attack never hides (for both hiding cards), so the opponent never sees an open line with no check. The owner sees a small hollow circle badge (○) on hidden pieces.
- Ruling (rules version 2): only one of your pieces is hidden at a time. At the end of your move, if none is hidden, the piece that has stood still longest (at least 6 of your moves, not under attack, and not shielding your King from a line attack) blends in; on a tie the game picks one with the seeded generator. The others keep counting and wait: when the hidden piece shows, the next one blends in at the end of your next move (or of the same move, when the hidden piece is the one you moved). In 2v1 each friend who drafted it has their own one piece.
- Ruling (rules version 2): the shield check uses the true board, like the engine's shared shield rule. So a still piece pinned by an attacker its owner cannot see (cloaked or in fog) does not blend in, which can hint that an unseen line attacker is there. A hidden piece that comes to shield its King (an enemy opens the line) is shown by the engine and no longer holds the slot: if another still piece blends in at the end of your move, it loses its hidden mark and its still-time starts again.
- Ruling (rules version 2): a hidden piece shows, with an event, when an enemy piece attacks its square (checked after every move and at every turn start), and a piece under attack does not blend in. Only enemy pieces the owner can see count, so a reveal never gives away a hidden or fogged enemy. Like any reveal, the piece must then stay still for 6 more of your moves. Since a slide that would run into a hidden piece already attacks it, bumps now come mostly from pawn pushes and castling paths.
- Changed (2026-12-08): rules version 2 (balance). Before, every piece that stood still for 4 moves hid, and attacks did not show them; the full 1v1 sweep read 99%. Version 2 also needs 6 still moves (manager's decision after the first recheck read 73% with 4). Cost stays 3. Older replays and Story proofs play version 1 (`docs/replays.md`).
- Conflict: Invisibility Cloak. Both hide your pieces, so one player may not draft both.

### MOD-D016 · Jump Scare
*Ref: Five Nights at Freddy's* · **Tier B** · Cost 2 · Curse 1 · Scope: Shared · Modes: All · **Built**

Every 10 rounds the lights go out for one round. Both players make one move with every piece hidden except the two Kings. A warning flickers the round before.

*The lights went out. Viktor moved his knight from memory. The knight was not where Viktor remembered.*

- Ruling: illegal blind moves are rejected and you pick again. No move is lost.
- Skill: the warning gives a round to memorise the board.
- Built: counted in rounds, like Night Shift. The lights flicker in round 10 (event and status chip) and go out for round 11, then 20 and 21, and so on. In the dark round every piece except the two Kings uses the shared hidden-piece rules (engine/visibility.ts): the opponent sees an empty square, a move it blocks is a bump that reveals it and you move again, a hidden piece giving check or shielding its King from a line attack shows, and bots and online play see only what the player sees (online, hidden pieces are never sent; a bot still remembers where its own pieces are, as a player can by tapping). Your own pieces are hidden from you too (the square looks empty); you can still tap one and see its moves. Pieces shown by a bump stay shown for the rest of the round. While the lights are out, the opponent's earlier moves with hidden pieces also read as moves in the dark; the whole move list shows again once the lights come back.
- Interaction: other hiding cards (Invisibility Cloak, Camouflage, Shell Game) keep their own rules; in the dark round their pieces are simply hidden too. No conflicts.
- Ruling: if you cannot see a piece, you do not see its marks. In the dark round a hidden piece shows none of its own marks: its infected reach (The Cordyceptic Spread), the Death And Taxes mark, the Forgive Me mark on the confessing piece, the Spoiler Alert ring, and a Pigeon's hop ring (Hatoful Gambit), which sits on the hop square but belongs to the Pigeon. Marks that belong to a square stay, such as the square a Forgive Me piece declared.

### MOD-D017 · Crystal Ball
*Ref: Fortune tellers* · **Tier B** · Cost 1 · Curse 0 · Scope: Owner · Modes: All · **Built**

You see every timed event two rounds earlier than normal: lava moves, storm waves, gravity shifts, pigeon hops, tides and the like.

*The ball shows lava. The ball always shows lava. This time it is right.*

- Draft: only offered once a card with timed events is in the draft.
- Built: squares where a timed event lands within the next 2 rounds wear a small violet ball, for you only. Hold the square to see which event and when. Timed cards: The Floor Is Lava, Storm Closes In, Gravitational Anomaly, Hatoful Gambit, The Birds, Tide Goes In and Crop Circles.
- Ruling: The Cordyceptic Spread and What's In The Cloud, Bro are left out, since infection and clouds follow the moves players make. Known Unknowns is left out too: its blind spots are not a board event.
- Changed from design: instead of moving each card's own warning earlier, the ball plays the next 2 rounds ahead on a copy of the game with stand-in moves and the same seed. It shows what happens if nothing changes, so a real move can change it. It never marks a square you cannot see.
- Bots never draft it: the forecast is only shown on screen, and the bot never reads it.

### MOD-D018 · Tells
*Ref: Poker* · **Tier B** · Cost 1 · Curse 0 · Scope: Owner · Modes: All · **Built**

You see a glow on every enemy piece whose ability is ready to use, and the number of turns left on the rest.

*The rook twitched. Viktor knows what a twitching rook means.*

- Draft: only offered once your opponent has an ability card.
- Built: an enemy piece in sight glows blue when its ability is off cooldown and has a target; otherwise it wears a badge with the turns left. Hold it to read the tell.
- Ruling: a Sus piece is judged by the type you see, so the tell never gives the disguise away. A ready ability with nothing to aim at (a Moneyball King with no token) shows nothing.

### MOD-D019 · Spoiler Alert
*Ref: Spoilers, everywhere* · **Tier A** · Cost 3 · Curse 1 · Scope: Shared · Modes: All · **Built**

Each turn a side may get a Spoiler. The chance starts at 10% and grows by 5 points each turn it misses; when it fires it goes back to 10%, and that move must mark the piece the player will move next. Both players see the mark. In check, the mark is cancelled.

*Viktor has been told the ending. He is disappointed. He will still play the move.*

- Ruling: if the marked piece has no legal move, any move is allowed.
- Ruling (rules version 2, owner request, 2026-12-14): a mark is owed only when your Spoiler fires. Each side has its own chance. At the start of each of its turns it rolls with the match's seeded randomness (the server rolls online, so replays and both players agree): 10% at first, 5 points more after each roll that misses, back to 10% when one fires. A fired Spoiler is announced in the feed, and that move must mark a piece; the mark binds the side's next move only, then it is used up. A side that owes a mark keeps owing it when its turn is skipped or when it passes (shooing Gerald, the streak payoff, a Recalculating… fake dot), and it does not roll again until it has marked. Both chances show under the board. Everything else is as before: check cancels the mark, a marked piece with no legal move gives way, demand cards are judged first, bots mark their busiest piece, and fog hides an enemy mark out of sight. Before (rules version 1), every move marked the next piece; old replays, saves and Story proofs keep it.
- Not Forgive Me: that card targets one enemy piece; this binds both players when their Spoiler fires. They interact as below.
- Ruling: a non-free ability is a move, so the mark sent with it is kept. A Forgive Me declaration also counts as a move: its mark is kept, and the confessing piece can be marked (#238).
- Built: the mark is part of the move (Move.spoiler, the marked piece's square before the move; the card then tracks that piece), so saved games replay it (#233) and online it travels with the move. After you pick a move the board shows your piece on its new square (nothing else changes in the preview, so it gives no hidden or random result away) and you tap one of your pieces; Cancel takes the move back. Only a piece already on the board can be marked, not one the move places (a Moneyball drop). The step does not pause the Speedrun clock. Both players see an amber ring on each marked piece. The next move by that side must start from the marked piece (a normal move or one of its abilities). The mark is cancelled while that side is in check, and gives way when the marked piece has no legal move or is gone. Free abilities (Flashlight) need no mark. Bots mark the piece with the most moves after their move. Takeovers (YOU DIED) and Speedrun timeouts mark the piece that moved. Castling counts as a King move, so a marked rook does not allow castling. Under fog or hidden pieces, an enemy mark you could not see is not shown, and online it is not sent (enemy moves are sent without their mark).
- Interaction: cards that demand a piece (Peer Pressure, Main Character Syndrome, Roll For Initiative, Commitment Issues, Heavy Is The Crown) are judged first. If the marked piece has no move they allow, the mark gives way, so the two never leave a side with no move. No conflicts.

### MOD-D020 · Masquerade
*Ref: The Phantom of the Opera* · **Tier S** · Cost 4 · Curse 2 · Scope: Shared · Modes: All; not in 2v1 for now (balance hold) · **Built**

For the first 6 rounds, every piece except the Kings wears the same mask, for both players. Pieces still move as themselves. Remember your setup.

*Everyone is wearing a mask. Viktor is wearing a mask. Viktor's mask has a better jawline.*

- Ruling: moves are legal by true type; selecting a piece still shows its real moves to its owner.
- Skill: a memory test that the stronger player wins.
- Built: counted in rounds. While the round number (cycles in 2v1) is 1 to 6, every piece on the board but the Kings (a real King under Three Of Them too) is drawn as a mask for both players, with a status chip counting down. Rules use true types. Wherever the opponent needs a type, a masked piece is read as a pawn, like a Shell Game cup: bots, Tells, ability targets and online play, where the true type is never sent (the redacted state carries "pawn", and status marks tied to a type are dropped). The move list shows only the squares of a masked enemy move (like Poker Face), for the opponent only. A captured piece shows as itself. A pawn that promotes stays masked. The masks come off when round 7 starts, with an event; from then the whole move list reads normally.
- Ruling: as with Sus and Shell Game cups, card rules that look at an enemy piece's type read a mask as a pawn, so no card gives a mask away: Get Off My Lawn pushes any masked enemy next to the King, Death And Taxes and MINE! pick from what the opponent sees as pawns, and pushes and pulls (YEET, GET OVER HERE!, conveyors) never put a mask on rank 1 or 8. Event text calls a masked piece a "masked piece".
- Online: a masked piece is sent as a pawn with no type marks or ability timers, and a masked move is sent without its ability, promotion or en passant fields; the 50-move clock and castling rights are blanked as under fog. A masked piece giving check is sent as itself, like a fogged checker, so the board shows the check. Other illegal moves the masks hide (a pin by a masked piece) are refused by the server with the reason.
- Conflict: Sus and Shell Game disguise pieces, Main Character Syndrome, BOY. and Imposter Syndrome mark a piece type in plain sight, and a refused bribe (Everyone Has A Price) would name a type, so none of them may be in a match with Masquerade, whoever drafts it.

## Category E: Asymmetric Armies

Non-standard piece setups. Both players see both armies before the match.

### MOD-E001 · Hatoful Gambit
**Subtitle:** The Flock Army · *Ref: Hatoful Boyfriend / pigeon chess meme* · **Tier S** · Cost 4 · Curse 0 · Scope: Owner · Modes: All · **Built**

Both of the owner's knights become Pigeons. Pigeons move like knights. Every 5 rounds each Pigeon announces, one move ahead, a square it will hop to on its own, and then hops there. Hops can capture. Both players see the destination.

- Built: the hop square shows as a dashed teal ring. A hop never takes a King or leaves a King in check. If the square is no longer safe, the Pigeon stays put.
- Ruling: a Pigeon the viewer cannot see, or sees only as a cup or mask, shows no hop ring. In the Jump Scare dark round your own Pigeon's ring hides too. The hop itself still happens.
- Ruling: only Pigeons on a side that drafted this card hop. A Pigeon from Hatchery hops only with this card, and a Pigeon that defects (They Were The Traitor) stops hopping.
- Gerald will not sit on Pigeons.
- Synergy: Did I Do That? Pigeons can use the rook move.
- Conflict: Lawrence Of Arabia. It turns every knight into a Camel, so one side cannot draft both.
- Conflict: Knight Rider. It turns every knight into a Nightrider, so one side cannot draft both.
- Synergy: Stonks. The extra knight changes too.
- Conflict: Bullet Time. It needs knights, so one side cannot draft both.
- Quirks: Homing (hops every 4 rounds; a hop never ends further from its own back rank), Lone Bird (only the queen-side knight becomes a Pigeon; it hops every 4 rounds). Each side's flock keeps its own pace. Carrier Pigeon (every 8 rounds; hops never capture. The hop is announced with a seeded square when its owner is next to move, one ply early when needed, and the owner may choose another square from its knight moves on their turn before the opponent's last move. The choices come from the board the owner sees, so a hidden or fogged piece is never given away; if one stands on the chosen square, the Pigeon stays put. Choosing does not use the move and both players see it in the feed. A chosen square that is no longer open when the hop comes means the Pigeon stays put). Story, bot games with Upgraded Cards on, and casual online when both players agree; never ranked or 2v1 (docs/design/modifier-upgrades.md).
- Changed (2026-12-14): rules version 2 (manager ruling). A hop never gives check: the Pigeon announces another square, or stays put if its announced square would now give check. Before, a hop could check, even mate, the side about to move (only Black's Pigeons could, since hops fall on Black's moves). Older replays keep version 1.
- Note: the Story boss Margaret's Pigeons use the same hop rule, so they never check you either (King rule).
- Interaction: Moneyball. A piece this takes counts as lost: it goes on its owner's buy-back list and earns a Mercenary Token (Moneyball rules version 3).

### MOD-E002 · The Small Council
**Subtitle:** Do You Hear The Pawns Sing · *Ref: Les Misérables* · **Tier A** · Cost 3 · Curse 0 · Scope: Owner · Modes: All · **Built**

The owner has no knights. They keep their bishops, and start with 8 pawns on their third rank and 2 more behind them on b and g, the files the knights left (10 pawns total). Pawns on the third rank cannot double step (unless you also have Zerg Rush).

- Setup (White; Black mirrors): King e1, Queen d1, Rooks a1 and h1, Bishops c1 and f1, pawns a3 to h3 and b2, g2. b1, g1 and the rest of rank 2 are empty.
- Changed (2026-12-08, rules version 2): the bishops stay and only the knights go, for 10 pawns instead of 12. Before, the card also took the bishops and put 4 pawns behind the line on b, c, f and g (14% win rate). Games played before keep the old setup in replays.
- Changed from v0.2: 8 pawns on rank 3 and 4 behind, instead of all 12 on rank 3.
- Conflict: The Storm Closes In. Crowded endgame.
- Conflict: Holy Knight. One side cannot draft both. Kept from rules version 1, when the card took the bishops; they now stay, so this can be reviewed.
- Conflict: Elephant In The Room. It turns every bishop into an Elephant, so one side cannot draft both. Kept from rules version 1, when the card took the bishops; they now stay, so this can be reviewed.
- Conflict: Lawrence Of Arabia. It turns every knight into a Camel, so one side cannot draft both.
- Conflict: Knight Rider. It turns every knight into a Nightrider, so one side cannot draft both.
- Conflict: Stonks. Both rebuild your army, so one side cannot draft both.
- Conflict: Hatchery. Its pawns fill the third rank, leaving no nest, so one side cannot draft both.
- Conflict: Leap Of Faith. One side cannot draft both. Kept from rules version 1, when the card took the bishops; they now stay, so this can be reviewed.
- Conflict: The Bodyguard. This card rebuilds the pawns, so whether the Bodyguard survives would depend on which card goes first. One side cannot draft both.
- Conflict: MINE!. Its 10 pawns would make the curse cheap, so one side cannot draft both.
- Conflict: Death And Taxes. Its 10 pawns would make the curse cheap, so one side cannot draft both.
- Conflict: Bullet Time. It needs knights, so one side cannot draft both.
- Conflict: Yeah, There Are Three Of Them. Its pawns fill your third rank, leaving no square for the Guard, so one side cannot draft both.

### MOD-E003 · Yeah, There Are Three Of Them
**Subtitle:** Royal Guard · *Ref: John Wick* · **Tier A** · Cost 3 · Curse 0 · Scope: Owner · Modes: All · **Built**

The owner keeps their Queen and gets one Royal Guard on their third rank. The Guard steps one square like a King and never castles. It can be captured like any piece. Only the real King matters for check.

- Built: the Guard starts on e3 (e6 for Black). If that square is taken, it takes the nearest free square to the centre of that rank: d, f, c, g, b, h, then a. If the whole rank is full, there is no Guard (the draft keeps The Small Council, which fills it, off the same side). The Guard writes G in the move list.
- Changed (2026-12-08, rules version 2): the Queen stays and one Guard is added. Before, the Queen became a Guard and a second Guard was added (5% win rate). Games played before keep the old setup in replays.
- Changed from v0.2: Guards are captured normally instead of being "checkmated".
- Conflict: Slay Queen. One side cannot draft both. Kept from rules version 1, when the Queen became a Guard; the Queen now stays, so this can be reviewed.
- Conflict: Main Character Syndrome. One side cannot draft both. Kept from rules version 1, when the Queen became a Guard; the Queen now stays, so this can be reviewed.
- Conflict: GET OVER HERE!. One side cannot draft both. Kept from rules version 1, when the Queen became a Guard; the Queen now stays, so this can be reviewed.
- Conflict: Everyone Has A Price. One side cannot draft both. Kept from rules version 1, when the Queen became a Guard; the Queen now stays, so this can be reviewed.
- Conflict: Imposter Syndrome. One side cannot draft both. Kept from rules version 1, when the Queen became a Guard; the Queen now stays, so this can be reviewed.
- Conflict: Shell Game. One side cannot draft both. Kept from rules version 1, when the Queen became a Guard; the Queen now stays, so this can be reviewed.
- Conflict: The Small Council. It fills your third rank, leaving no square for the Guard, so one side cannot draft both.

### MOD-E004 · Equivalent Exchange
**Subtitle:** The Chancellor · *Ref: Fullmetal Alchemist* · **Tier S** · Cost 5 · Curse 0 · Scope: Owner · Modes: All except Ranked S1; 2v1 ready · **Built**

One random rook becomes The Chancellor. Each move it moves like a rook, or jumps like a knight to an empty square. That side loses castling on the Chancellor side.

- Changed from v0.2: the rook is picked at random. Castling on that side is lost.
- Built: the Chancellor's knight jumps leap over pieces but land only on empty squares: a jump never captures, never gives check and threatens no square, so an enemy King may stand on (or castle through) a square it could only jump to. Its rook moves capture and give check as usual. Under fog it jumps only to squares it can see, so a jump never shows whether a hidden square is empty. Every Chancellor follows this rule, a bought-back one too.
- Changed (2026-12-08, rules version 2): the knight move cannot capture, like Slay Queen and Holy Knight. Cost stays 5. Before, the jump captured and gave check like a knight: 67% at cost 5, and 62% at both 6 and 7. Games played before keep the old rule in replays.
- Conflict: Overseas Hire and Hopscotch. Each changes a random rook, so one side cannot draft two of them.

### MOD-E005 · Twin Telepathy
**Subtitle:** We Share One Brain · *Ref: twin telepathy trend* · **Tier B** · Cost 2 · Curse 0 · Scope: Shared · Modes: All · **Built**

When a bishop moves, the owner's other bishops slide the same way, up to the same distance, whatever their square colour. Each stops before any piece, never captures, and stays put if blocked by a modifier or if the slide would expose its King.

- Changed from v0.2: same distance, never captures.
- Interaction: Leap Of Faith. The twin mirrors a leap as a normal slide in the same direction, stopping before any piece.

### MOD-E006 · BOY.
**Subtitle:** The Berserker · *Ref: God of War* · **Tier A** · Cost 5 · Curse 0 · Scope: Owner · Modes: All, 2v1 · **Built**

The game picks the Berserker, never a King or pawn. After it captures, it takes exactly one more capture automatically if one exists: the most valuable target. Never more. It skips any capture that would leave its King in check. If the Berserker is captured, the title passes to a random surviving piece, pawns included. Chain squares flash red.

- Conflict: The Floor Is Lava. A chain cannot land on Lava.
- Changed from v0.2: one extra capture, not an endless chain.
- Conflict: Shell Game (one side). The B badge would mark the Queen's cup.
- Ruling (rules version 2, 2026-12-08): the extra capture never takes a King the rules protect, even when the first capture gave check. In 2v1 a friend's spare King is an ordinary piece and can be taken; the bot's King and a friend's last King cannot. Older replays keep version 1.
- Conflict: Masquerade masks every piece, so the two may not be in the same match, whoever drafts it.
- Interaction: Moneyball. A piece this takes counts as lost: it goes on its owner's buy-back list and earns a Mercenary Token (Moneyball rules version 3).

### MOD-E007 · Reject Queen, Embrace Knight
**Subtitle:** The Underpromoter · *Ref: "Reject modernity" meme* · **Tier B** · Cost 2 · Curse 1 · Scope: Owner · Modes: All, 2v1 · **Built**

The owner's pawns promote to knight, bishop or rook only. The promoted piece chains one extra capture on its first capture after promotion.
- Ruling (2v1): a revive judges the promotion as the promoting friend's. The piece goes to the partner with the chain if the promoter holds the card.
- Interaction: Moneyball. A piece this takes counts as lost: it goes on its owner's buy-back list and earns a Mercenary Token (Moneyball rules version 3).

### MOD-E008 · Moneyball
**Subtitle:** We'll Buy Them Back · *Ref: Moneyball* · **Tier A** · Cost 6 · Curse 0 · Scope: Owner · Modes: All except Ranked S1 · **Built**

Each of the owner's pieces an enemy captures gives a Mercenary Token (max 1). Spend the Token (costs your move) to drop a captured piece onto an empty square in your first three ranks, as your own. No drop may give check. No pawn drops on rank 1 or 8. At most 2 drops a game: after the second, no more Tokens.

- Built: select your King and press Buy back, pick a square, then pick the piece. Drops show as N@d3 in the move list.
- Ruling: only captures earn tokens. Pieces lost to lava, storm, gravity or a mine do not.
- Ruling (rules version 3, manager ruling): a Token for each of your pieces the enemy takes, however it takes it. A piece taken by a Berserker extra capture (BOY.), a Reject Queen chain capture, a Pigeon hop (Hatoful Gambit), a vent jump (Vent Tiles) or the enemy's FOR THE EMPEROR shot goes on the buy-back list and earns a Token, like the move's own capture. A piece your own side takes earns nothing: your own FOR THE EMPEROR shot on your own piece, your own vent jump onto your own piece, a This Is Necessary sacrifice. Before (rules versions 1 and 2), only the move's own capture counted, and it counted whoever made it. Games from before the change replay with the old rule.
- Ruling: a defected Traitor piece that is captured can be bought back. (Not built yet: the build counts the piece's colour when it is captured.)
- Balance flag: the drop-check guard is critical.
- Changed in balance round 3: max 1 token (was 3), and drops land only on the owner's first three ranks (was any empty square). Cost stays 4.
- Changed (balance, 2026-12-08): at most 2 drops a game, then no more Tokens, and cost 4 to 6. It read 90% at bot depth 2: the bot bought back about 7 pieces a game. With the cap it read 60.3% at cost 5 and 50% at cost 6. After the second drop the ability shows "no drops left"; lost pieces still go on the list (Back From Lunch reads it). Games from before the change replay with no cap (rules version 1).
- Ruling: King safety. A drop is a move like any other: it may not leave your own King in check, so in check only a drop that blocks it is allowed.

### MOD-E009 · Slay Queen
**Subtitle:** The Amazon · *Ref: Fairy chess Amazon* · **Tier S** · Cost 6 · Curse 0 · Scope: Owner · Modes: All except Ranked S1; 2v1 ready · **Built**

Your Queen can also jump like a knight, but only to an empty square.

*She can go anywhere. She has decided to go everywhere.*

- Built: the Amazon wears a ♞ badge (A is taken by the Archbishop in the move list). Her knight jumps leap over pieces but land only on empty squares: a jump never captures, never gives check and threatens no square, so an enemy King may stand on a square she could only jump to. Her queen moves capture and give check as usual. Under fog (Smoke Cloud, Known Unknowns and the like) she jumps only to squares she can see, so a jump never shows whether a hidden square is empty.
- Changed (2026-12-08, rules version 2): the knight jump cannot capture. Cost 5 to 6. Before, the jump captured and gave check like a knight (79% win rate). Games played before keep the old rule in replays.
- Ruling: only your starting Queen is the Amazon. A queen you promote or buy back later is a normal queen.
- Conflict: Yeah, There Are Three Of Them. One side cannot draft both. Kept from rules version 1, when the Queen became a Guard; the Queen now stays, so this can be reviewed.
- Interaction: They Were The Traitor. An Amazon is a Queen, so she never defects (rules version 2). In old games (rules version 1) she could, and stayed an Amazon for her new side.
- Interaction: This Is My Swamp. In the Swamp she moves one square like any queen, with no knight jump.
- Interaction: The Cordyceptic Spread. Infection slows her like any queen. A knight jump counts as 2 squares, so at 1 square of reach she cannot jump.
- Interaction: Sus. A piece disguised as a queen wears the ♞ badge too, so the badge never gives the disguise away.
- Interaction: BOY. A Berserker Amazon chains only with queen moves, never with a knight jump.
- Balance: the strongest piece in fairy chess. Full cost, no discount.

### MOD-E010 · Holy Knight
**Subtitle:** The Archbishop · *Ref: Capablanca chess* · **Tier A** · Cost 5 · Curse 0 · Scope: Owner · Modes: All except Ranked S1; not in 2v1 for now (balance hold) · **Built**

One of your bishops becomes an Archbishop. Each move, it moves like a bishop or jumps like a knight to an empty square.

*The bishop prayed for more options. The prayer was answered. The answer had a horse in it.*

- Built: the bishop is picked at random with the seeded generator. The Archbishop has its own piece art (a knight head on a bishop, with a cross) and writes A in the move list.
- Ruling: the Archbishop is not a bishop for other cards. Twin Telepathy does not move it, it cannot Confess (Forgive Me), it cannot Leap (Leap Of Faith), and it does not clear infection.
- Ruling: it never picks a Ghost bishop (I'm Literally Right Here).
- Interaction: The Cordyceptic Spread. Infection slows it like a bishop. A knight jump counts as 2 squares, so at 1 square of reach it cannot jump.
- Interaction: This Is My Swamp. In the Swamp it moves one square, with no knight jump. It is not stuck the way a knight is.
- Conflict: The Small Council. One side cannot draft both. Kept from rules version 1, when the card took the bishops; they now stay, so this can be reviewed.
- Pair: the bishop-side twin of Equivalent Exchange.
- Changed (2026-12-08, rules version 2): the knight move lands only on an empty square. It never captures, never gives check and threatens no square; its bishop moves capture as usual. Under fog it jumps only to squares it can see. Cost 4 to 5. Before, it read 76% at cost 4 and still 72% at cost 7. Games played before keep the old rule in replays.
- Conflict: Elephant In The Room. It turns every bishop into an Elephant, so one side cannot draft both.

### MOD-E011 · Lawrence Of Arabia
*Ref: Lawrence of Arabia* · **Tier B** · Cost 1 · Curse 0 · Scope: Owner · Modes: All, 2v1 (friends only: the bot may not draft it, balance hold) · **Built**

Your knights become Camels. A Camel leaps three squares one way and one square the other, jumping over pieces.

*The camel has crossed the desert. The desert was the queenside. Nobody was ready.*

- Balance: a Camel stays on one square colour, like a bishop. Cheap trade, real tradeoffs.
- Built: Camels have their own piece art and write L in the move list (C is the Chancellor).
- Ruling: only your starting knights become Camels. A knight you promote to later is a normal knight. A captured Camel bought back with Moneyball is still a Camel.
- Ruling: Ghost knights become Ghost Camels, and a Sus disguise shows a Camel instead of a knight.
- Ruling: infection does not slow a Camel, like a knight.
- Interaction: Did I Do That? A Camel can use the rook move, like a knight.
- Interaction: This Is My Swamp. A Camel is trapped for 2 turns like a knight, then leaps out.
- Conflict: Hatoful Gambit and The Small Council. Each one replaces or removes the knights, so one side cannot draft them with this card.
- Conflict: Knight Rider. It turns every knight into a Nightrider, so one side cannot draft both.
- Synergy: Stonks. The extra knight changes too.
- Conflict: Bullet Time. It needs knights, so one side cannot draft both.

### MOD-E012 · Hopscotch
*Ref: Fairy chess Grasshopper* · **Tier A** · Cost 3 · Curse 0 · Scope: Owner · Modes: All, 2v1 · **Built**

One of your rooks becomes a Grasshopper. It still moves like a rook. It can also hop along any queen line: over exactly one piece, landing on the square right behind it and capturing an enemy there. That side loses castling on the Grasshopper side.

*It can walk. It just does not want to. It is always looking for something to jump over.*

- Ruling: it gives check both ways, by a rook line or by a hop.
- Changed (2026-12-08, manager decision): it keeps its rook moves, and costs 3 (was 2, Tier B). Before, it could only hop and could not move with nothing to hop over. Rules version 2; games played before replay with the hop-only Grasshopper.
- Built: one random rook becomes the Grasshopper (seeded). That side loses castling on the Grasshopper side. Ghost rooks are never picked.
- Built: it hops the first piece of either colour on the line, however far away, and lands on the very next square. It captures an enemy there and cannot land on its own piece. It never hops a void square (the Statue, the Storm). Under rules v1 it could not push the Statue; under v2 it pushes it straight like a rook.
- Built: a hop that leaves your King in check is illegal (Core rule 2).
- Ruling: under fog, a hop is legal only when its whole path is in view: the squares before the screen, the screen and the landing square. This matches Leap Of Faith, so a move never gives a hidden piece away (#157). Its rook moves follow fog like any rook's. Check and threats still use the real board.
- Conflict: Equivalent Exchange and Overseas Hire. Each changes a random rook, so one side cannot draft two of them.

### MOD-E013 · Overseas Hire
**Subtitle:** The Cannon · *Ref: Xiangqi, Chinese chess* · **Tier B** · Cost 1 · Curse 0 · Scope: Owner · Modes: All; not in 2v1 for now (balance hold) · **Built**

One of your rooks becomes a Cannon. It moves like a rook, but captures only by jumping over exactly one piece on its line to take the next one. That side loses castling on the Cannon side.

*The cannon arrived from abroad. It brought its own rules. It is very proud of them.*

- Ruling: the Cannon gives check only through a screen piece, like in xiangqi.
- Built: one random rook becomes the Cannon (seeded). That side loses castling on the Cannon side. Ghost rooks are never picked.
- Built: the screen can be any piece of either colour. Only the next piece behind it can be taken, and only if it is an enemy. It never hops two screens and never hops a void square (the Statue, the Storm).
- Built: the Cannon threatens the squares past a screen, not the squares it can only slide to. A King may not step onto a threatened square or castle through one, and moving a piece onto the line between an enemy Cannon and your King is illegal when it makes a screen.
- Built: a capture or slide that leaves your King in check is illegal (Core rule 2).
- Ruling: under fog, a capture is legal only when its whole path is in view, as for Hopscotch (#157). Slides work like a rook's. Check still uses the real board.
- Conflict: Equivalent Exchange and Hopscotch. Each changes a random rook, so one side cannot draft two of them.

### MOD-E014 · Crab Rave
*Ref: Crab Rave* · **Tier A** · Cost 3 · Curse 0 · Scope: Owner · Modes: All, 2v1 (friends only: the bot may not draft it, balance hold) · **Built**

Your pawns can also step one square sideways onto an empty square. They still capture only diagonally forward.

*The pawns have learned to walk sideways. The pawns will not stop walking sideways.*

- Ruling: a sideways step is not a double step and gives no en passant.
- Ruling: a sideways step onto the en passant square is a plain step. It never takes en passant.
- Ruling: a sideways step may not leave your King in check. It may block a check.
- Ruling: with I've Been Waiting For This, a banked en passant ends once either pawn moves, even sideways and back.
- Ruling: the move list writes a sideways step with its start square, like d4-e4.
- Ruling: a sideways step never promotes, even next to the Storm or a closed square.
- Ruling: a pawn that steps sideways along its start rank may still make its two-square first move.
- Ruling: a sideways step can be undone, so it does not reset the 50-move count. Back-and-forth steps end in a repetition draw (Rule 06).
- Interaction: Peer Pressure. A sideways step is not a capture, so it never forces you and never counts as the forced capture.

### MOD-E015 · Stonks
*Ref: Stonks meme* · **Tier B** · Cost 3 · Curse 0 · Scope: Owner · Modes: All · **Built**

Start the match with two fewer pawns (the a- and h-pawns) and an extra knight on b3.

*Viktor sold two pawns. Viktor bought a horse. The market reacted.*

- Balance: two pawns are worth about one knight. The trade buys tempo, not material.
- Ruling: if b3 is taken by another card's piece, the knight takes the next free square on that rank (c3, a3, d3 and so on).
- Synergy: Hatoful Gambit, Lawrence Of Arabia and Knight Rider. The new knight changes with the others.
- Ruling: if Sus disguised a sold pawn, the disguise moves to the new knight.
- Ruling: the knight never lands on a closed or off-board square.
- Interaction: I'm Literally Right Here. The knight on b3 is public, so a piece there is always real. The Ghosts still bluff on the other squares.
- Conflict: The Small Council. Both rebuild your army, so one side cannot draft both.
- Changed in balance round 2: cost 2 to 3. It won 76% of harness games at 2 (#150).

### MOD-E016 · Hatchery
*Ref: Pigeons, and their eggs* · **Tier A** · Cost 4 · Curse 0 · Scope: Owner · Modes: All · **Built**

A pigeon Egg sits on your d3 square. It cannot move. If it survives 10 rounds, it hatches into a Pigeon, which moves like a knight.

*Viktor is guarding an egg. The egg is the most important piece on the board. The egg disagrees.*

- Ruling: the Egg can be captured like a pawn, and it blocks like any piece.
- Synergy: Hatoful Gambit. Your flock grows to three.
- Built: Black's Egg sits on d6. If the square is taken, the Egg goes to the nearest empty square on the same rank. The Egg shows how many of your moves are left, and it hatches right after your 10th move, so a new Pigeon can only check the side about to move. The Egg gives no check.
- Changed from design: the count is 10 of your moves, not 10 rounds. A turn spent on a This Is Necessary tempo token counts twice, and a skipped turn does not count.
- Ruling: the Egg never hatches on a tempo-token extra move. It waits for your next normal move, so a new Pigeon never gives check while you still have a move to play.
- Ruling: the Egg is never placed on lava or another tile effect.
- Ruling: Gerald, the Berserker, Sus, They Were The Traitor and Forgive Me never pick the Egg, since it cannot move. It cannot be sacrificed with This Is Necessary.
- Ruling: Gravitational Anomaly still slides the Egg, and can push it off the board like any piece.
- Ruling: the Egg's count is part of the position, so waiting for it is not a threefold repetition. An Egg that changes sides keeps counting for its new side.
- Ruling: an Egg bought back with Moneyball starts a fresh 10-move count.
- Ruling: a hatched Pigeon only hops on its own if its side drafted Hatoful Gambit.
- Ruling: King and Egg against a lone King is a draw, since the Pigeon it becomes cannot mate alone.
- Conflict: The Small Council. Its pawns fill your third rank, so one side cannot draft both.
- Changed in balance round 2: cost 3 to 4. It won 72% of harness games at 3 (#150).

### MOD-E017 · The Bodyguard
*Ref: The Bodyguard (1992)* · **Tier A** · Cost 3 · Curse 0 · Scope: Owner · Modes: All · **Built**

A Bodyguard replaces your g-pawn. It moves like a King. As its move, it may swap places with your King if they are next to each other.

*He will take the check for the King. He has said this many times. Nobody asked.*

- Ruling: a swap may not leave your King in check, and a swap out of check is allowed if it ends the check.
- King review: the King only gains a way out. Core rule 1 holds.
- Built: the g-pawn on g2 (g7 for Black) starts as the Bodyguard. It steps one square any way, can be captured (losing it does not lose the game) and never castles. It writes Bg in the move list.
- Built: the swap uses Freaky Friday's swap. It counts as a King move, so castling is lost for good. No cooldown.
- Ruling: the King must be free to move. A King frozen by Winter or under a Confession cannot be swapped. Touch-move (Commitment Issues) and the move-rule curses judge the Bodyguard, the piece you chose. Winter and the Swamp apply to the King's new square as if it had moved there.
- Conflict: The Small Council. It rebuilds the pawns, so whether the Bodyguard survives would depend on which card goes first. One side cannot draft both.
- Conflict: Heavy Is The Crown. A swap would let the King skip its order step, so one side cannot draft both.

### MOD-E018 · Zerg Rush
*Ref: StarCraft* · **Tier A** · Cost 4 · Curse 0 · Scope: Owner · Modes: All, 2v1 · **Built**

Your pawns may move two squares forward from any rank, if both squares are empty. They capture normally.

*The pawns are coming. All of them. Right now.*

- Ruling: en passant may be taken only against a normal two-square move from the pawn's starting rank. A Zerg Rush two-square move from any other rank cannot be taken en passant, and I've Been Waiting For This cannot bank it.
- Ruling: a two-square move may reach the last rank and promote. The promoted piece cannot be taken en passant.
- Ruling: a two-square move may not leave your King in check. It may block a check.
- Ruling: a pawn slowed by The Cordyceptic Spread still loses its two-square move.
- Not Gotta Go Fast: that is one pawn on a cooldown; this is all of them, always.
- Changed in balance round 2: en passant used to work against every two-square move, from any rank. It won 25% of harness games at 3 (#150), so two-square moves from other ranks are now safe from en passant. Cost stays 3.

### MOD-E019 · Knight Rider
*Ref: Knight Rider (KITT)* · **Tier A** · Cost 4 · Curse 0 · Scope: Owner · Modes: All, 2v1 (friends only: the bot may not draft it, balance hold) · **Built**

Your knights may repeat the same L-jump in a straight line, as long as each landing square is empty, stopping on or capturing at the last.

*The knight has a talking car. The knight will not stop talking about the talking car.*

- Ruling: known in fairy chess as the Nightrider.
- Built: your starting knights become Nightriders. They have their own piece art (a knight with speed lines) and write NN in the move list. One jump is a normal knight move. A piece on any landing square ends the line; pieces between landing squares do not matter.
- Ruling: a void square (the Storm) on a landing square ends the line, like a piece.
- Ruling: it gives check down its whole line, so a piece on a landing square in between blocks the check.
- Ruling: a knight you promote to later is a normal knight. A captured Nightrider bought back with Moneyball is still a Nightrider.
- Ruling: Ghost knights become Ghost Nightriders, and a Sus disguise shows a Nightrider instead of a knight.
- Interaction: This Is My Swamp. Landing in the Swamp traps it for 2 turns like a knight. Then it leaves with a single jump, since a piece in the Swamp moves only one step.
- Interaction: The Cordyceptic Spread. Infection does not shorten its ride. A ride is at most 3 jumps on an 8x8 board, so this was kept simple.
- Interaction: Did I Do That? A Nightrider can use the rook move, like a knight.
- Conflict: Hatoful Gambit, The Small Council and Lawrence Of Arabia. Each one replaces or removes the knights, so one side cannot draft them with this card.
- Synergy: Stonks. The extra knight changes too.
- Conflict: Bullet Time. It needs knights, so one side cannot draft both.

### MOD-E020 · Elephant In The Room
*Ref: Xiangqi elephants* · **Tier B** · Cost -3 · Curse 1 · Scope: Owner · Modes: All, 2v1 · **Built**

Your bishops become Elephants. An Elephant moves one or two squares diagonally. The two-square move jumps over the square between.

*Nobody is talking about the elephants. The elephants are fine with this.*

- Pricing: a weaker piece, so the card pays back points, like a curse.
- Changed in balance round 3: an Elephant may also step one square diagonally (was exactly two). It can now reach every square of its colour and step in to block checks. Cost stays -3.
- Built: Elephants have their own piece art (an elephant head) and write E in the move list. Unlike a xiangqi elephant, nothing on the square between can block the jump.
- Ruling: only your starting bishops become Elephants. A bishop you promote to later is a normal bishop. A captured Elephant bought back with Moneyball is still an Elephant.
- Ruling: an Elephant is not a bishop for other cards. Twin Telepathy does not move it and it does not clear infection. Infection does not slow it.
- Interaction: This Is My Swamp. Since balance round 3 an Elephant can step 1 square, so the Swamp does not trap it. In the Swamp it moves only 1 square, like other pieces.
- Ruling: Ghost bishops (I'm Literally Right Here) become Ghost Elephants, so they still look like the rest of your army.
- Conflict: Holy Knight, The Small Council, Forgive Me, For I Have Moved and Leap Of Faith. Each needs a bishop, so one side cannot draft them with this card. (The Small Council keeps its bishops since rules version 2; the conflict is kept for now.)
- Interaction: Sus. A disguise never shows a bishop, since you have none. It shows an Elephant instead.
- Note: an Elephant stays on its colour and reaches only the 32 squares of that colour, so it can never give mate alone.
- Changed in balance round 2: cost -1 to -3. It won 11% of harness games at -1 (#150).

### MOD-E021 · Respawn
*Ref: every online shooter* · **Tier B** · Cost 2 · Curse 0 · Scope: Shared · Modes: All except Ranked S1 (one season in Casual first, Rule 09). Not 2v1 until it is made 2v1 ready. · **Built**

Every 8 rounds, each side that has lost a pawn gets one back. It appears on the first empty square of its second rank, in this order: d, e, c, f, b, g, a, h. Each side respawns at most 4 pawns a game. The square is shown one round ahead.

*The pawn is back. The pawn does not remember what happened. The pawn is ready.*

- Built: pawns come back at the start of rounds 9, 17, 25 and so on, before White moves. Both sides are checked each time. The marker (a white ring with a plus) shows during the round before.
- Ruling: "lost a pawn" means any pawn you had left your army: captured, burned, taxed, bribed or defected. A pawn that promoted and was then lost counts too. A pawn already given back pays for one loss. Ghosts never count.
- Ruling: if the shown square is taken by then, the pawn uses the next free square in the order.
- Ruling: a respawned pawn never gives check. If the only free squares would give check, no pawn respawns that time, and the feed says so.
- Ruling: never on Lava, a mine, a wall, a vent, a portal, ice, water or any closed square.
- Ruling: a respawned pawn may make its two-square first move like any pawn on its start rank.
- Why Shared: it adds targets for both sides equally, so it is fair at a glance.
- Conflict: Death And Taxes. Respawn would hand back the taxed pawns and make the curse cheap, so the two may not be in the same match, whoever drafts them.
- Ranked: not offered in a Ranked room's draft. A room that turns casual (a guest sits down) offers it again.
- Interaction: The Small Council. Its pawns fill the third rank and b and g of the second, so a lost pawn comes back on any gap in the second rank.
- Ruling: the server works out the shown squares at the start of each turn, from the real board. Online, a player only sees the marks on squares they can see.
- Balance: not yet run through the harness. Cost 2 is the design price until the balance analyst checks it.
- Rules check: King untouched (Rule 04). Cannot stop the game ending, since the cap of 4 stops endless respawns (Rule 06). Shown a round ahead (Rule 03).

## Secret cards

Not drafted and not in any pool. They count toward no "N of 100 built" total.

### Full Flock (STORY-full-flock) · Secret · Built
**Scope:** Owner (Viktor) · **Cost:** 0 · **Curse rating:** 0 (it is the Madness itself)
**Summary:** At Madness 100, a flock lands every 8 rounds and a pigeon holds a piece.
**Rules (as built):** Announced on rounds 8, 16, 24 and so on; lands the next round on a 2×2 block of empty squares on ranks 3 to 6 that cuts no King off (The Birds' rules), for 1 round. The same round a pigeon sits on one marked piece of Viktor's (never the King, never his only mover): it cannot move on his next move and still gives check. Move-rule rulings apply (not in check, never the last legal move). If the announced block is no longer empty, the flock does not land. Only in Tower 5 matches, never the boss fight. Each match won with it pays 10 extra Feathers. Paused in boss fights. Seeded; replays rebuild it (`StoryMatchSetup.viktorExtra`).
*"They are not on the board. They ARE the board."*

## Balance summary

Values the game uses today. "Built" cards match the build. Story runs keep the costs and Tiers they started with.

| ID | Name | Cat | Tier | Cost | Curse | Scope | Status |
|---|---|---|---|---|---|---|---|
| A001 | The Cordyceptic Spread | A | S | 4 | 1 | Shared | Built |
| A002 | The Floor Is Lava | A | A | 3 | 1 | Shared | Built |
| A003 | Vent Tiles | A | B | 2 | 0 | Shared | Built |
| A004 | Winter Is Coming | A | B | 2 | 0 | Shared | Built |
| A005 | The Storm Closes In | A | A | 3 | 1 | Shared | Built |
| A006 | This Is My Swamp | A | B | 2 | 0 | Shared | Built |
| A007 | Gravitational Anomaly | A | S | 5 | 2 | Shared | Built |
| A008 | Bandersnatch Protocol | A | A | 3 | 1 | Shared | Built |
| B001 | YOU DIED | B | S | -3 | 3 | Owner | Built |
| B002 | Distracted Piece | B | A | -2 | 2 | Owner | Built |
| B003 | No, I Don't Think I Will | B | B | -1 | 1 | Owner | Built |
| B004 | Heavy Is The Crown | B | A | -2 | 2 | Owner | Built |
| B005 | 50 First Moves | B | A | -2 | 2 | Owner | Built |
| B006 | They Were The Traitor | B | S | -3 | 3 | Owner | Built |
| B007 | Conscientious Objector | B | B | -1 | 1 | Owner | Built |
| B008 | 7/10 — Too Many Pieces | B | B | 0 | 0 | Owner | Built |
| C001 | I Hereby Declare | C | S | 4 | 0 | Owner | Built |
| C002 | Forgive Me, For I Have Moved | C | A | 3 | 0 | Owner | Built |
| C003 | Did I Do That? | C | A | 3 | 0 | Owner | Built |
| C004 | Retaliatory Swipe | C | B | 3 | 0 | Owner | Built |
| C005 | Quiet Quitting | C | S | 5 | 0 | Owner | Built |
| C006 | FOR THE EMPEROR | C | A | 4 | 1 | Owner | Built |
| C007 | This Is Necessary | C | A | 4 | 0 | Owner | Built |
| C008 | I've Been Waiting For This | C | B | 2 | 0 | Owner | Built |
| D001 | It's Dark And I'm Scared | D | S | 4 | 1 | Shared | Built |
| D002 | I'm Literally Right Here | D | A | 3 | 0 | Owner | Built |
| D003 | What's In The Cloud, Bro | D | B | 2 | 0 | Shared | Built |
| D004 | Known Unknowns | D | B | 2 | 1 | Shared | Built |
| D005 | Sus | D | A | 3 | 0 | Owner | Built |
| D006 | Cat Mode | D | B | 1 | 0 | Owner | Built |
| D007 | Recalculating… | D | A | 3 | 1 | Shared | Built |
| D008 | Big Beak Is Watching | D | B | 2 | 0 | Shared | Built |
| E001 | Hatoful Gambit | E | S | 4 | 0 | Owner | Built |
| E002 | The Small Council | E | A | 3 | 0 | Owner | Built |
| E003 | Yeah, There Are Three Of Them | E | A | 3 | 0 | Owner | Built |
| E004 | Equivalent Exchange | E | S | 5 | 0 | Owner | Built |
| E005 | Twin Telepathy | E | B | 2 | 0 | Shared | Built |
| E006 | BOY. | E | A | 5 | 0 | Owner | Built |
| E007 | Reject Queen, Embrace Knight | E | B | 2 | 1 | Owner | Built |
| E008 | Moneyball | E | A | 6 | 0 | Owner | Built |
| A009 | The Birds | A | B | 2 | 0 | Shared | Built |
| A010 | The Factory Must Grow | A | A | 3 | 1 | Shared | Built |
| A011 | Thinking With Portals | A | B | 2 | 0 | Shared | Built |
| A012 | Let It Go | A | A | 3 | 1 | Shared | Built |
| A013 | The Magic Roundabout | A | B | 2 | 0 | Shared | Built |
| A014 | Minesweeper | A | A | 3 | 1 | Shared | Built |
| A015 | The Roomba | A | B | 2 | 0 | Shared | Built |
| A016 | Monument To Gerald | A | B | 1 | 0 | Shared | Built |
| A017 | Tide Goes In, Tide Goes Out | A | A | 3 | 1 | Shared | Built |
| A018 | Shake It Off | A | S | 4 | 2 | Shared | Built |
| A019 | Crop Circles | A | B | 2 | 0 | Shared | Built |
| A020 | One Way Street | A | B | 2 | 1 | Shared | Built |
| B009 | Speedrun Any% | B | A | -2 | 2 | Owner | Built |
| B010 | Main Character Syndrome | B | B | -1 | 1 | Owner | Built |
| B011 | Case Of The Mondays | B | B | -1 | 1 | Owner | Built |
| B012 | Bless You | B | B | -1 | 1 | Owner | Built |
| B013 | Death And Taxes | B | S | -3 | 3 | Owner | Built |
| B014 | Imposter Syndrome | B | B | -2 | 1 | Owner | Built |
| B015 | Commitment Issues | B | B | -1 | 1 | Owner | Built |
| B016 | Lunch Break | B | A | -2 | 2 | Owner | Built |
| B017 | MINE! | B | A | -2 | 2 | Owner | Built |
| B018 | Rubber Banding | B | A | -3 | 2 | Owner | Built |
| B019 | Peer Pressure | B | A | -3 | 2 | Owner | Built |
| B020 | Roll For Initiative | B | A | -3 | 3 | Owner | Built |
| B021 | Whack-A-Mole | B | A | -3 | 3 | Owner | Built |
| C009 | YEET | C | A | 3 | 0 | Owner | Built |
| C010 | Leap Of Faith | C | A | 3 | 0 | Owner | Built |
| C011 | GET OVER HERE! | C | S | 4 | 0 | Owner | Built |
| C012 | Freaky Friday | C | B | 3 | 0 | Owner | Built |
| C013 | Wonderbread | C | B | 3 | 0 | Owner | Built |
| C014 | Run, Forrest, Run | C | B | 2 | 0 | Owner | Built |
| C015 | Ctrl+Z | C | S | 4 | 0 | Owner | Built |
| C016 | Bullet Time | C | A | 4 | 0 | Owner | Built |
| C017 | Get Off My Lawn | C | B | 3 | 0 | Owner | Built |
| C018 | Dirt Hut | C | A | 3 | 0 | Owner | Built |
| C019 | Everyone Has A Price | C | S | 5 | 0 | Owner | Built |
| C020 | Gotta Go Fast | C | B | 4 | 0 | Owner | Built |
| D009 | Invisibility Cloak | D | A | 3 | 0 | Owner | Built |
| D010 | Night Shift | D | A | 3 | 1 | Shared | Built |
| D011 | Footprints | D | B | 1 | 0 | Owner | Built |
| D012 | Flashlight | D | B | 2 | 0 | Owner | Built |
| D013 | Poker Face | D | B | 1 | 0 | Owner | Built |
| D014 | Shell Game | D | A | 5 | 0 | Owner | Built |
| D015 | Camouflage | D | A | 3 | 0 | Owner | Built |
| D016 | Jump Scare | D | B | 2 | 1 | Shared | Built |
| D017 | Crystal Ball | D | B | 1 | 0 | Owner | Built |
| D018 | Tells | D | B | 1 | 0 | Owner | Built |
| D019 | Spoiler Alert | D | A | 3 | 1 | Shared | Built |
| D020 | Masquerade | D | S | 4 | 2 | Shared | Built |
| E009 | Slay Queen | E | S | 6 | 0 | Owner | Built |
| E010 | Holy Knight | E | A | 5 | 0 | Owner | Built |
| E011 | Lawrence Of Arabia | E | B | 1 | 0 | Owner | Built |
| E012 | Hopscotch | E | A | 3 | 0 | Owner | Built |
| E013 | Overseas Hire | E | B | 1 | 0 | Owner | Built |
| E014 | Crab Rave | E | A | 3 | 0 | Owner | Built |
| E015 | Stonks | E | B | 3 | 0 | Owner | Built |
| E016 | Hatchery | E | A | 4 | 0 | Owner | Built |
| E017 | The Bodyguard | E | A | 3 | 0 | Owner | Built |
| E018 | Zerg Rush | E | A | 4 | 0 | Owner | Built |
| E019 | Knight Rider | E | A | 4 | 0 | Owner | Built |
| E020 | Elephant In The Room | E | B | -3 | 1 | Owner | Built |
| E021 | Respawn | E | B | 2 | 0 | Shared | Built |

102 of 102 built.

### Balance test plan

Rule 07 needs win-rate data, but there are no live players yet. Until there are:

1. Run bot-vs-bot games offline with the Pigeon bot on both sides.
2. For each built card, play a few hundred games with that card on one side only.
3. Log the win rate of the side with the card. Flag any card outside 40% to 60%.
4. Also log skipped turns and draws, to catch softlock risks (Rule 06).

The harness is built: `pnpm --filter @pigeon-chess/game-core balance` plays the games and writes `docs/balance-report.md`. It uses Pigeon at depth 1 so a full run finishes in minutes. It is cost-aware: a card's cost is budget its owner cannot spend elsewhere, so each game gives the other side 1 extra pawn per cost point (a curse gives its owner 1 pawn per point instead). Extra pawns start on a3, h3, b3, g3, a4, h4 (mirrored for Black), so they block no piece's first moves. Shared cards get no compensation, since they change the game for both sides. A fairly priced card lands near 50%. Set `BALANCE_COST_AWARE=0` for the old one-card-versus-plain-chess numbers. Settings are environment variables (see `packages/game-core/scripts/balance.run.ts`).

### Known balance watch list

- **Distracted Piece:** likely under-priced (see Curse pricing).
- **YOU DIED + Traitor:** together they give 6 points. The draft caps (max 5 cards, max 2 per category) limit abuse. Watch it.
- **Cat Mode:** gated in the draft so it is never a dead pick.

## Modifier design rules

**Rule 01. The Laugh Test.** Every modifier must make a player laugh, groan, or say "what?" at least once per match. Frustration without delight means rewrite.

**Rule 02. The Rematch Test.** After losing with a modifier active, the loser should want to play again. If it makes players want to quit, nerf or remove it.

**Rule 03. The Legibility Rule.** Every effect must be clear at a glance. If it needs a tooltip mid-game, simplify it. Every built card shows its real rules in the draft.

**Rule 04. The King Is Sacred.** See Core rule 1. Every King-touching card needs a second review.

**Rule 05. Server Authority.** In online games, all modifier logic runs on the server. Offline games (bots, practice, local) run the same game-core code in the browser.

**Rule 06. No Softlocks.** Any interaction that could stop the game from ending must be tested. Core rule 4 is the safety net. Softlock risk means the pair is banned or a forced-draw rule is added.

**Rule 07. Balance Patch Cadence.** Costs change in 0.5 pt steps. No card above 60% or below 40% win rate in its bracket after 2 weeks of data.

**Rule 08. Curse Must Pay.** Every curse must grant enough points that a skilled player can build around it. A curse with no downside grants 0.

**Rule 09. Ranked Pool Curation.** Not every card enters Ranked every season. New cards spend one season in Casual first.

**Rule 10. Interactions Are Features.** Surprising combos are content, not bugs. Document them. Only patch combos that break Rule 04 or Rule 06.
