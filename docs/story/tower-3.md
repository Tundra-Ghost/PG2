# Tower 3: The Fungal Board

**Status:** Built. Built: map with Overgrown Paths (section 3), pool and the Potting Shed with the Seed Packet (2, 6), opponents and the Pigeon gatekeeper (4), events (5), relics (7), the Fairy Ring drop roll (8), the Groundskeeper (9, checked by the balance run in balance-report.md). Screens built: Tower choice after a Tower 2 clear (the server checks it too), the map with Overgrown labels (the card shows with the Trowel) and the Hedge Maze Shortcut, the Potting Shed with the Seed Packet, card picks for Compost Day and Seed Swap, the boss strip (Season, row, ring, tramples), hedges, seedlings (planned rows as a dashed ring) and compost on the board, her dialogue and Season and planting lines, tips T3-1 to T3-5, the three achievements, and the Fungal Set, Glasshouse, Green Fingers and Basil clear rewards. Not built yet: the Groundskeeper's King, the Pick Your Plinth and Deep Roots Trinkets, the Madness 51+ event lines, Tower 3 music (it uses the menu tracks). Art built: map (garden theme), board frame and boss bed, seedling, hedge, compost and Fairy Ring art, cast avatars, Fungal Set and Glasshouse.
**Related:** [Story README](README.md) · [Tower 1 spec](tower-1.md) (the model) · [Tower 2 spec](tower-2.md) · [GDD section 2](../gdd.md#2-story-and-narrative) · [Modifier Bible](../modifier-bible.md) · [Characters](../characters.md) · [Progression](../progression.md) · [Music list](../audio/music-list.md)

Tower 3 is the middle of the climb. The board itself is alive. Terrain grows, spreads, rots and blocks, and the boss gardens the board while Viktor plays on it.

## 1. Theme

**Setting.** **The Old Palm House**, a Victorian glasshouse built sixteen floors high, now badly overgrown. Each floor is a different bed: the fern floor, the mushroom cellar (somehow on floor six), the allotments, the compost heap, the hedge maze, the potting shed. It is warm, damp and very quiet. The pigeons nest in the hanging baskets.

**The idea.** Growth and rot. In Tower 2 everything happened on schedule. In Tower 3 everything happens slowly, and then all at once. The boss, the Groundskeeper, thinks the chessboard is a garden bed. She is not wrong. Things grow on it.

**The theme shapes everything:**

| Part | How the theme shows |
|---|---|
| Modifiers | Spreading and growing terrain and armies: The Cordyceptic Spread, This Is My Swamp, Crop Circles, The Factory Must Grow, The Roomba, Minesweeper, Shake It Off, Dirt Hut, Get Off My Lawn, Hatchery, Zerg Rush. No fog. |
| Events | Compost day, a pigeon nesting in the potting shed, a prize marrow, a fairy ring, the sprinkler, a seed swap, the hedge maze. |
| Opponents | Gardeners, a forager, a beekeeper, a botanist, a mole-catcher, the allotment committee, and Pigeon the Street Theory Grandmaster as the gatekeeper. |
| Board look | Moss creeps along the frame. The squares are damp slate and pale stone, still clearly light and dark. Small ferns and mushrooms grow in the frame margins. Spores drift past outside the board edge only; they never cover a square or a piece. The boss board is the Groundskeeper's own bed: a wooden raised frame with a trowel and a watering can on the rim. |
| Map style | A vine climbing a trellis up the glass wall. Each node is a bud. Buds already passed are open flowers; the boss node is a large closed bud at the top. Condensation runs down the glass behind it (off with Reduce Motion). |
| Music | `tower-3` on the map, `tower-3-battle` in matches, `boss-groundskeeper-1` to `-3` in the boss fight (section 13). Low woodwinds and slow drips. |
| Dialogue | Everyone is calm about the mould. Viktor is not. |

## 2. Run settings

| Setting | Value |
|---|---|
| Floors | 16 (15 plus the boss); 13 on runs started before Dec 2026 (section 3, Longer map) |
| Expected length | About 85 minutes on the long map (55 to 80 on the old 13-floor map) |
| Viktor's colour | Seeded per match node. The boss is always White for Viktor. |
| Draft limits | Budget 10, max 4 cards, max 2 per category (README default) |
| Starting Composure | 3 (max 3) |
| Starting Feathers | 15 |
| Starting card | Pick 1 of 3 from the Tower 3 pool (no curses) |
| Bots | Pigeon at depth 1 and 2, seeded slips per NPC |
| Clock | None |

### Tower 3 card pool

| Category | Cards |
|---|---|
| A Board | The Cordyceptic Spread (4), This Is My Swamp (2), Crop Circles (2), The Factory Must Grow (3), The Roomba (2), Minesweeper (3), Shake It Off (4, curse 2), The Birds (2), Monument To Gerald (1) |
| B Cursed | Bless You (-1, curse 1), MINE! (-2, curse 2), Peer Pressure (-2, curse 2), Commitment Issues (-1, curse 1), Distracted Piece (-2, curse 2, events only) |
| C Abilities | Get Off My Lawn (3), Dirt Hut (3), YEET (3), Leap Of Faith (3), Wonderbread (3), Retaliatory Swipe (3), Freaky Friday (3) |
| D Fog | None |
| E Armies | Hatchery (4), Zerg Rush (4), Stonks (3), Crab Rave (3), Elephant In The Room (-3, curse 1) |

## 3. Node map

### Longer map (runs from Dec 2026)

New runs (`RunRecord.mapRules: 2`, [design](../design/story-longer-towers-and-upgrades.md)) have 16 floors, not 13. The floor numbers in this section are the short map's: every floor above 8 moves up by 3, and floor-limited events move with them. Floor 7 Landing, floor 8 gatekeeper (unchanged). Added: 9 open, 10 a second Landing Perch, 11 open.

| Short map | Long map |
|---|---|
| Tough window 5 to 11, at most 3 | 5 to 14, at most 4 |
| Roosts on 4 and 10 | 4 and 13 |
| Overgrown on 5, 6, 9, 11 | 5, 6, 9, 11, 12, 14 |
| Notebook on 9 or 11 | 12 or 14 |

### Fixed floors

| Floor | Fixed content |
|---|---|
| 1 | Match against Rowan Thistle or the Allotment Committee |
| 4 | **The Potting Shed** (Roost) is one of the nodes |
| 7 | **The Bench** (Landing Perch). Every node on this floor is a Perch. |
| 8 | **The Hedge Maze** gatekeeper: one Tough Match against Pigeon, plus one Match node beside it |
| 10 | **The Potting Shed** again (second Roost) |
| 12 | **The Perch** (the shady bench by the pond) |
| 13 | **Boss: The Groundskeeper** |

### Seeded floors

Floors 2, 3, 5, 6, 9 and 11 use README section 2's rules with these settings:

- Tough Matches on floors 5 to 11. At most 3 per map, counting the gatekeeper.
- At most 2 Roosts (floors 4 and 10). No Roost or Perch on two floors in a row.
- Open-floor weights: Match 55, Flock Event 30, Tough Match 15.
- The Groundskeeper's Notebook event appears at most once, on floors 9 or 11.
- **New node: Overgrown Path.** On floors 5, 6, 9 and 11, a node can be marked Overgrown (about 1 in 5 nodes). Its match is played with one extra board card from the Tower pool, picked by seed and shown on the node. It pays 10 extra Feathers. This is the Tower's "the board is alive" idea on the map.
  *Build note:* only Match and Tough Match nodes (never the gatekeeper) are Overgrown, from their own seed stream so the map never changes. The node shows "Overgrown"; its card is shown when the match starts, or on the map with the Trowel. The card is a Category A pool card, drawn in a seeded order, skipping any that clash with the opponent's cards or any card Viktor owns (`story/overgrown.ts`).

A typical run is 7 or 8 matches, 3 or 4 events, 2 Roosts, 2 Perches and the boss.

## 4. Matches and opponents

| Opponent | Who | Bot | Fixed cards | Points | Where |
|---|---|---|---|---|---|
| **Rowan Thistle**, 12 | Junior gardener. Waters everything, the board included. | Pigeon d1, 15% slips | This Is My Swamp | 2 | Floor 1, Match |
| **The Allotment Committee** | Three retirees in one chair. They vote on every move and it takes a while. | Pigeon d1, 10% slips | Crop Circles | 2 | Floor 1, Match |
| **Petunia Pottage** | Grows the prize marrow. Talks about it. | Pigeon d1, 10% slips | Stonks, Bless You | 2 | Match |
| **Ferdinand Fungus** | Mushroom forager. Will eat anything once. | Pigeon d1, 5% slips | The Cordyceptic Spread | 4 | Match |
| **Barry the Beekeeper** | In a full bee suit. Can't see the board well. Doesn't need to. | Pigeon d2, 15% slips | The Birds, Wonderbread | 5 | Match, floor 3+ |
| **Dr. Lichen** | Botanist. Speaks very slowly. Plays very fast. | Pigeon d2, 10% slips | The Factory Must Grow, Get Off My Lawn | 6 | Match, floor 5+ |
| **Mortimer Mole** | The mole-catcher. Has never caught a mole. Has dug a great many holes. | Pigeon d2, 5% slips | Minesweeper (Quirk: Big Board), Dirt Hut | 6 | Tough Match |
| **Professor Mycelia Spore** | Mycologist. Believes the fungus is the real player. | Pigeon d2, 5% slips | The Cordyceptic Spread, Leap Of Faith | 7 | Tough Match |
| **Pigeon**, Street Theory Grandmaster | Gatekeeper of the Hedge Maze. He followed Viktor from the bell tower. Nobody knows how. | Pigeon d2, 8% slips | The Birds, Hopscotch, YEET | 8 | Floor 8 Tough Match only |

*Changed 8 Dec 2026:* Pigeon left Lawrence Of Arabia behind (Hopscotch went from 2 to 3 points, which put him at 9; fixed loadouts fit 8). Runs started before then keep the old loadout for the whole run, so they replay and verify as played (`RunRecord.npcLoadouts`, `StoryNpc.before`).

**Rewards.** As Tower 2: Matches 20 Feathers and a card pick; Tough Matches 30 Feathers, a card pick and a relic pick (1 of 2); the gatekeeper 40 Feathers, a card, a relic and 2 extra Prestige. Overgrown nodes add 10 Feathers.

## 5. Flock Events

### Compost Day (fixed on floor 2 of the first Tower 3 run)
A sign: COMPOST DAY. BRING YOUR OLD THINGS.
- **Compost a card.** Remove 1 card (a curse counts) and gain 20 Feathers. *Rowan:* "It'll be soil by Thursday."
- **Take some compost.** Gain This Is My Swamp. *Viktor:* "It is warm. Why is it warm."
- **Walk past.** Nothing happens.

### A Pigeon in the Potting Shed
A pigeon has built a nest in a flowerpot. It is Gerald. He has decorated it with a bishop.
- **Let him stay.** Gain Distracted Piece (curse 2). Gain 35 Feathers. *Gerald:* (moves in permanently)
- **Trade him for the bishop.** Pay 10 Feathers. Gain Monument To Gerald. *Viktor:* "This is my bishop." *Gerald:* (it is now his bishop)
- **Close the shed door.** Nothing happens. *Gerald:* (taps on the glass until Viktor leaves)

### The Prize Marrow
Petunia's marrow sits on a velvet cushion. It is the size of a rook. It is the size of two rooks.
- **Admire it.** Gain 1 Composure. *Petunia:* "Fourteen pounds. Fourteen and a half after lunch."
- **Ask her secret.** Gain Zerg Rush. *Petunia:* "Talk to them. Tell them to grow. Firmly."
- **Say it looks like a cucumber.** Gain 30 Feathers. Gain Bless You (curse 1). *Petunia:* (silence) *Viktor:* (sneezes)

### The Fairy Ring
A perfect circle of mushrooms on the lawn. A pigeon sits in the middle, very still.
- **Step inside.** Gain Crop Circles and roll once for a Trinket (the Story drop pool, Tower 3 weighting). *Viktor:* "Nothing happened." (The pigeon is gone. Viktor is somewhere else on the lawn.)
- **Walk around it.** Gain 15 Feathers.
- **Count the mushrooms.** Gain 1 Composure. *Viktor:* "Thirty. Of course."

### The Sprinkler
The sprinklers come on. All of them. At once.
- **Run.** Lose 10 Feathers (you drop some). The next match's opponent cards are shown on the map (you ran past their table).
- **Stand still with dignity.** Gain 1 Composure. Gain Commitment Issues (curse 1). *Viktor:* "I am already wet. I am committed."
- **Take shelter in the shed.** Gain a random 2-point card from the pool.

### Seed Swap
A trestle table of paper envelopes. Take one, leave one.
- **Swap a card.** Pick one owned non-curse card. Lose it. Gain a random card from the pool with cost one higher (or the same if none). *Build note:* when no dearer card is available (built, not owned, not a curse), it swaps for one of the same cost; the pool has no 5-point card, so a 4 always swaps for another 4.
- **Take without leaving.** Gain a random 3-point card. Gain MINE! (curse 2). *A seagull:* (watches Viktor all the way home)
- **Leave without taking.** Gain 1 Composure.

### The Hedge Maze Shortcut (floor 7 or later)
A gap in the hedge, just big enough for a grandmaster who doesn't mind leaves.
- **Squeeze through.** Skip the next floor's choice: move to any node on the floor after next that the map links to. Lose 1 Composure. *Viktor:* (emerges. Leaves in his hair.)
  *Build note:* greyed out at 1 Composure ("Not enough Composure"), so it never ends a run. The skipped floor is not counted as cleared. Only floors 9 and 11 hold events, so the skip lands on floor 11 or on the boss.
- **Go the long way.** Gain 20 Feathers.

### The Groundskeeper's Notebook (floors 9 or 11, at most once)
A muddy notebook on a wheelbarrow. Inside: planting plans for a chessboard. One page is a list of names, with dates. Pigeons. Hundreds of them. One entry, circled: *"the World Championship lot. Lovely birds. Nervous."*
- **Read her plans.** In the boss fight her first planting is shown from the start of the fight, a round earlier than usual. *Viktor:* "She planted them. She planted the pigeons."
- **Take a page.** Gain the Almanac relic. Gain Peer Pressure (curse 2). *Viktor:* "This is evidence."
- **Put it back.** Gain 1 Composure. *Viktor:* "It is a garden. Pigeons come to gardens. It is nobody's fault." **(51+)** "It is everybody's fault."
*Build note: the Madness 51+ line is not built yet.*

## 6. The Roost: the Potting Shed

On floors 4 and 10 a pigeon in a straw hat sells things out of seed trays. Everything smells of tomato leaves.

| Item | Price |
|---|---|
| 3 cards from the Tower 3 pool (never curses, never owned cards) | 1 pt: 18 · 2 pt: 26 · 3 pt: 34 · 4 pt: 42 Feathers |
| **Seed Packet**: a card from the pool, cost hidden until bought | 22 Feathers |
| 1 relic from the Tower 3 relic pool | 45 Feathers |
| Remove a curse ("weeding") | 30 Feathers, +10 each time in the same run |
| Cup of tea on an upturned bucket: recover 1 Composure | 35 Feathers |
| Sell a card | Gain 10 Feathers. Curses cannot be sold. |

## 7. Relics

| Relic | Rule | Where |
|---|---|---|
| **Almanac** | Boss effects are announced one round earlier. In this fight: seedlings show one round before they are planted, and Fairy Rings two rounds ahead. | Tough Match only, Notebook event |
| **Wellington Boots** | The first time each match one of your pieces would be stopped or slowed by terrain (This Is My Swamp, Cordyceptic infection, compost, Tide water), it is not. *Changed from design:* built for the Swamp (any long move out, ability moves too, or a knight trapped), Tide water and the Groundskeeper's compost. One use covers the whole move, so a long step out of the Swamp onto Tide water is free once (Tide is not in the Tower 3 pool). Cordyceptic infection is left out: its slow grows per piece over time, so "the first time" has no clean moment. | Roost, Tough Match |
| **Watering Can** | The Perch's "recover Composure" option also gives 15 Feathers. | Roost, Tough Match |
| **Compost Bin** | Selling a card gives 20 Feathers, not 10. | Roost, Tough Match |
| **Garden Gnome** | +1 Composure now, and your max Composure is 1 higher this run (max 4, or 5 with Thick Skin). *Build note:* replacing it with another relic takes the 1 max Composure and 1 Composure back (never below 1). | Tough Match only |
| **Trowel** | Overgrown nodes pay 20 extra Feathers instead of 10, and you see the extra card before choosing the path. *Build note:* the card is picked against the cards Viktor owns, so a card shown for a node two or more floors ahead can change if he gains a clashing card first. | Roost, Tough Match |

Rule checks: Wellington Boots changes a match rule, so it lives in game-core, is shown in the panel and is seeded (no randomness needed). None touches a King, removes a piece or hides anything.

## 8. Trinket sources

Tower 3 is where Green (Ground) Trinkets live.

| Source | Trinket |
|---|---|
| Story drop after any Tower 3 win | Existing pool, plus Green Trinkets once built. |
| The Fairy Ring event | One extra drop roll, at run end. *Build note: the plain Story drop pool for now; Tower weighting is not built.* |
| First Groundskeeper clear | **Pick Your Plinth** (Monument To Gerald, Green): choose d4, e4, d5 or e5 for the statue at match start. Already designed in progression.md 1.5. Needs building. |
| Pigeon (gatekeeper), first win | **Deep Roots** (proposed, Crop Circles, Green): your crop circle lasts 4 rounds, not 3. One number, one step. Needs rules-keeper check. |

## 9. The boss: the Groundskeeper

### Who she is

**Hazel Moss, the Groundskeeper.** She has kept the city's parks for forty years, and fed every pigeon in them. She wears a gardening apron over a black evening gown, because she was on her way to the opera in 1986 and never quite got there. She is calm about the mould. She is calm about everything. She talks to her plants, and they listen.

Her notebook says she raised the flock that landed on Viktor's board at the World Championship. She does not think that was a bad thing. She thinks it was a good day for the birds.

- **Portrait:** a tall older woman, apron over velvet, secateurs on a ribbon round her neck, wellington boots, pearls. Soil on her gloves. A calm, kind face. A fat pigeon sits in a flowerpot on her lap.
- **Basil**, the pigeon in the flowerpot. He never leaves the flowerpot. His lines are stage directions.

### Setup

| Setting | Value |
|---|---|
| Bot | Pigeon at depth 2, 5% seeded slips (starting point) |
| Colour | The Groundskeeper plays Black. Viktor is White. |
| Fixed cards | **The Roomba** (named in the panel as "The Roomba: her mower"). It circles the board edge and pushes pieces inward, exactly as built. |
| Boss mechanic | **Pruning Season**: seedlings, hedges, compost and fairy rings, in three Seasons |
| Viktor's draft | Normal Tower 3 limits. Greyed out, with the reason "The Groundskeeper is using these": Crop Circles and This Is My Swamp (her Fairy Rings and compost use their code), and Viktor's own copy of The Roomba. Other board cards stay; seedlings avoid their squares. |

### Pruning Season

The Groundskeeper plants a row of hedges on the board. Viktor can see where, and he can stop them by stepping on them before they grow.

1. **Plant.** At the end of a round, she plants a row of **seedlings**: 2 or 3 sprouts on empty, side-by-side squares in one rank or one file. Ranks 3 to 6, files b to g (the mower uses the edge). Never on or next to a King, never on a square another card uses. Each seedling shows a sprout icon and a "grows in 1" counter.
2. **Trample.** Any piece, either side, that **lands** on a seedling tramples it: the seedling is gone. Pieces may pass over seedlings freely. A piece the mower pushes onto a seedling tramples it too.
3. **Grow.** At the start of the round after next (one full round of warning), every seedling still there grows into a **hedge**. A hedge blocks like the Gerald statue: nothing can land on it or cross it, either side. It cannot be captured, pushed or shoved. A seedling next to a King when it would grow wilts instead, so a hedge is never beside a King.
4. **Wilt.** A hedge lasts 3 rounds, then wilts and is gone. The next row is planted the round it wilts, so there is only ever one row on the board. That is her "pruning": the old row comes out as the new one goes in.
5. **One at a time.** Seedlings, the hedge row, its compost and a Fairy Ring are one boss effect in turn, never two at once.

**Why this is fair without a cancel button.** Every hedge is visible as a seedling a full round before it matters, and Viktor can remove it with a move. Hedges block both sides. Trampling is a real choice: a tempo spent, a piece moved off its best square, and, in Season terms, it annoys her (see Seasons).

### Season effects

| Effect | What it does | Lasts | Reuses |
|---|---|---|---|
| **Hedge row** | 2 seedlings (Spring, Mushroom) or 3 (Summer) that grow into hedges | Seedling 1 round, hedge 3 rounds | Gerald statue blocker (Monument To Gerald), Dirt Hut wall |
| **Compost** (Summer) | When a hedge row wilts, its squares become compost for 2 rounds: a piece that enters must stop there, and a knight on compost cannot move on its owner's next move | 2 rounds | This Is My Swamp's square rules |
| **Fairy Ring** (Mushroom Season) | A 3×3 ring of mushrooms on the middle ranks, announced a round ahead with its outline. Pieces inside cannot be captured. They can still move and capture out of it. | 2 rounds | Crop Circles |

### Seasons (phases)

| Season | Name | Starts | Planting |
|---|---|---|---|
| 1 | **Spring Planting** | Round 1. First row planted at the end of round 3. | Rows of 2 seedlings, every 5 rounds |
| 2 | **Summer Growth** | She has lost 8+ points, or Viktor has trampled 4 seedlings this Season, or round 16 | Rows of 3 seedlings, every 5 rounds. Wilted rows leave compost. |
| 3 | **Mushroom Season** | She has lost 16+ points, or Viktor has trampled 4 seedlings this Season, or round 30 | Every 5 rounds, alternating: a Fairy Ring, then a row of 2 seedlings |

- A Season only moves forward. If two triggers fire together, it goes to the higher Season. On a Season-change round nothing else happens; seedlings already planted still grow on time.
- **Trampling is the Margaret of this fight.** Viktor's trampling moves the Seasons on, so stepping on her seedlings is strong now and costly later. Only Viktor's trampling counts.
- The Notebook event's "Read her plans" shows the first row at the start of the fight.

### Build notes (`story/boss/groundskeeper.ts`, numbers in `groundskeeperData.ts`)

- **Timing.** Everything happens at the start of Viktor's turn. "Planted at the end of round 3" is the start of round 4; seedlings grow at the start of the next round, so each one is on the board for one full round (Viktor's move and hers) before it grows.
- **Cadence.** A new row (or ring) comes 5 rounds after the last one, and only once the board is clear of the last row, its hedges and its compost, so there is never more than one effect at a time. In Spring a row is planted at round 4, grows at 5, wilts at 8, and the next is planted at 9. In Summer compost holds the bed until round P + 6. *Changed from design:* "the next row is planted the round it wilts" would make Spring rows every 4 rounds; the build keeps "every 5 rounds" and the one-at-a-time rule.
- **Season rounds.** On a Season-change round nothing new is planted (a planned row waits a round); seedlings still grow and hedges still wilt on time. A planned row keeps the size it was planned with. Mushroom Season always opens with a Fairy Ring, once the board is clear.
- **Trampling.** Any piece that ends a move on a seedling tramples it. Tramples in Viktor's move count for him (4 in one Season moves it on); her moves and the mower do not. Passing over a seedling does nothing.
- **Hedges** are a new barrier kind (`hedge`), the same void square as a Dirt Hut wall. A seedling wilts instead of growing when it is next to a King, a piece stands on it, or the hedge would leave either side with no legal move. A hedge whose wilting would leave her King in check, or would check Viktor by happening, stays one more round; the row's other hedges wilt on time and the whole row still becomes compost in Summer. When a row or a Fairy Ring has nowhere to go (or a planned row finds every square taken), she says "Nowhere to plant" and tries again next round.
- **Compost** (Summer rows only): a piece may land on compost but not pass through it (sliders and a pawn's double step), and a knight that lands on it cannot move on its owner's next move (an extra turn counts). Kings are never slowed. It uses the move-rule rulings (`modifiers/move-rules.ts`): never in check, never the last legal move. Wellington Boots let Viktor's first move through it go, or keep his first knight that lands on it from getting stuck.
- **Fairy Ring:** a 3×3 block on ranks 3 to 6 (Crop Circles' blocks), announced a round ahead, up for 2 rounds; pieces inside cannot be captured (Crop Circles' ruling).
- **Warnings.** With the Almanac (or the Pocket Watch or Crayon of Truth) a row shows as "planned" one round before it is planted and a Fairy Ring two rounds ahead. "Read her plans" shows the first row as planned from the start of the fight (a hidden marker card, `BOSS-groundskeeper-notebook`). A planned square that is taken when planting time comes is left out.
- She keeps her 5% slips (the balance run did not need to change them).

### Rule details

- All squares are picked from the seeded random source when planted, and shown then.
- A seedling is only planted where the row fits on empty squares that follow the rules. If no row fits, nothing is planted that round, and the strip says "Nowhere to plant".
- A hedge never grows if it would leave a side with no legal move and not in check two rounds running (Rule 06 safety net); that seedling wilts instead. Core rule 4 still applies otherwise.
- A hedge that grows across a line of attack blocks it, the same as a statue. A hedge never gives check and never takes away a King's square.
- The mower waits before a hedge, as The Roomba already waits before a wall, flock or statue.

### Win, loss, draw

As Tower 1 and 2. Checkmate wins. A loss ends the run. A draw costs 1 Composure and replays with a new seed.

### Fairness check against the bible

| Rule | How the Groundskeeper passes |
|---|---|
| Core 1, the King is sacred | Hedges never grow on or next to a King. A Fairy Ring never changes check (Crop Circles' ruling). Compost never holds a King: Kings are not slowed by it. |
| Core 2 and 3 | Hedges block like the statue, which already follows these rules. |
| Core 4 and Rule 06 | Hedges last 3 rounds. The no-legal-move check above stops a hedge from making a double skip. |
| Core 6, seeded | All squares from the game seed. Replays rebuild every row. |
| Rule 03, legible | Seedlings show for a full round with a counter. Hedges, compost and rings each have their own icon and texture, not colour alone. One row at a time. |
| Boss rule 5, no cancel | Trampling is a move, not a cancel. It costs a tempo and speeds up the Seasons. |
| Pillar 2 | The balance run checks that Pruning Season moves the decent-player win rate by no more than 15 points against the same bot with only The Roomba. |

## 10. Dialogue script

The Groundskeeper is calm, warm and a little sad for Viktor. Viktor is a man in a greenhouse in a suit. Basil is silent.

### Arriving at Tower 3

> *A glasshouse, sixteen floors high. Every pane is fogged. A sign: THE OLD PALM HOUSE. PLEASE DO NOT TOUCH THE FUNGUS. THE FUNGUS WILL TOUCH YOU.*
> **Viktor:** "This is a greenhouse."
> **Rowan Thistle:** (watering a chessboard) "It's a chess club. The greenhouse is just where it grew."
> **Viktor:** "Why are you watering the board?"
> **Rowan:** "So it grows."

### Opponents

**Rowan Thistle**
> **Rowan:** "Careful in the middle. It's boggy."
> **Viktor:** "It is a chessboard."
> **Rowan:** "It's a boggy chessboard."
- Rowan loses: "Fair enough. I'll water it more next time."
- Rowan wins: "Told you it was boggy."

**The Allotment Committee**
> **Chair:** "Motion to move the knight."
> **Second:** "Seconded."
> **Third:** "Can we discuss the knight first?"
> **Viktor:** "It is your move."
> **Chair:** "Noted. Motion to discuss the knight."
- They lose: "Motion to request a rematch." "Seconded." "Can we discuss it first?"
- They win: "Carried unanimously."

**Petunia Pottage**
> **Petunia:** "Have you seen my marrow?"
> **Viktor:** "Yes."
> **Petunia:** "Have you seen it properly?"
- She loses: "Marrow's still bigger than your rook."
- She wins: "Fourteen and a half pounds of victory."

**Ferdinand Fungus**
> **Ferdinand:** "Found this on the board." (eats it)
> **Viktor:** "That was a pawn."
> **Ferdinand:** "Bit chewy."
- He loses: "I've had worse. I've eaten worse."
- He wins: "Spreads, doesn't it. The good stuff spreads."

**Barry the Beekeeper**
> **Barry:** (muffled, through the veil) "Don't mind the bees."
> **Viktor:** "Those are pigeons."
> **Barry:** "Are they?" (lifts the veil, looks, puts it back down) "Don't mind the bees."
- He loses: "They're very calm today. Must be you."
- He wins: "The bees did most of it."

**Dr. Lichen**
> **Dr. Lichen:** "Some... things... take... time."
> *Her move is instant.*
> **Viktor:** "That did not."
- She loses: "Slow... and... steady."
- She wins: "Mate." (fast)

**Mortimer Mole** (Tough Match)
> **Mortimer:** "Watch your step. I've been busy."
> **Viktor:** "Where are the holes?"
> **Mortimer:** "If I told you, they wouldn't be holes. They'd be directions."
- He loses: "Fell in my own one. Happens."
- He wins: "Mind the gap."

**Professor Mycelia Spore** (Tough Match)
> **Spore:** "You think you're playing me. You're playing the network."
> **Viktor:** "I am playing chess."
> **Spore:** "The network plays chess too. It's very patient."
- She loses: "The network will remember this."
- She wins: "The network thanks you for your contribution."

**Pigeon** (gatekeeper, floor 8)
> *The centre of the hedge maze. A stone table. Pigeon in his flat cap, setting up pieces without looking.*
> **Viktor:** "You were in the bell tower."
> **Pigeon:** "Coo."
> **Viktor:** "How did you get here before me?"
> **Pigeon:** (points up. There is a hole in the glass roof.)
- He loses: (picks up his cap, nods, leaves through the roof)
- He wins: (sets up the pieces again without being asked)

### Boss: arriving at the top bed

> *The top of the glasshouse. A single raised bed, the size of a chessboard, because it is one. A woman in an apron and pearls kneels beside it, planting something. A pigeon sits in a flowerpot on the rim.*
> **Groundskeeper:** "Mind your feet, dear. Don't step on the bishops. They've only just come up."
> **Viktor:** "Bishops do not come up."
> **Groundskeeper:** "Everything comes up if you're patient."
> **Viktor:** "Your notebook. You raised the pigeons. The ones at my championship."
> **Groundskeeper:** "Lovely birds. Nervous. They'd never seen so many people sitting so still."
> **Viktor:** "They cost me everything."
> **Groundskeeper:** (pats the soil) "Then let's see what grows back."
> **Basil:** (shifts in the flowerpot)

### Season lines

**Spring Planting** (fight start)
> **Groundskeeper:** "I'll just put a few things in while we play. You don't mind."
> **Viktor:** "I mind."
> **Groundskeeper:** "You'll like them when they're up."

**Summer Growth** (by material or round)
> *The glass roof opens a crack. Warm air. Everything on the frame leans toward the light.*
> **Groundskeeper:** "Oh, it's coming on now. Look at that."
> **Viktor:** "It is coming on to my side."
> **Groundskeeper:** "Plants don't have sides, dear."

**Summer Growth** (by trampling)
> **Groundskeeper:** (looking at the flattened seedlings for a long moment) "Four."
> **Viktor:** "They were in my way."
> **Groundskeeper:** "They were in their bed." (puts on her gloves, slowly)
> **Basil:** (sits up in the flowerpot for the first time)

**Mushroom Season**
> *The lights go amber. Mushrooms push up through the frame. Something smells of autumn.*
> **Groundskeeper:** "Everything goes over in the end, Viktor. And then the mushrooms come."
> **Viktor:** "I am not going over."
> **Groundskeeper:** "No. You're very stubborn. That's a good root."

### Planting lines

| Effect | Groundskeeper | Viktor |
|---|---|---|
| Hedge row planted | "A little hedge, just here. For privacy." | "Privacy from whom." · **(51+)** "Privacy from me. She wants privacy from me." |
| Hedge grows | "There. Isn't that nice." | "It is in front of my bishop." |
| Viktor tramples | "Oh." (one word, very quiet) | "It was an accident." (it was not) |
| Hedges wilt | "Out you come. Good job." | "Thank you." (to the hedge. He does not know why.) |
| Compost | "Back into the ground. Nothing wasted." | "My knight is stuck in compost." |
| Fairy Ring | "Don't step inside, dear. Or do. It's very safe." | "Nothing in this greenhouse is safe." |
| Nowhere to plant | "Hm. Full up." | "Good." |

### Boss win (Viktor wins)

> **Groundskeeper:** (sits back on her heels) "Well. That came up."
> **Viktor:** "I won."
> **Groundskeeper:** "You did. Despite the hedges. Despite the birds. Despite yourself, a bit."
> **Viktor:** "Why did you raise them? The pigeons."
> **Groundskeeper:** "Nobody else was feeding them." (hands Viktor a small pot with a seedling in it) "Water that once a week. Talk to it firmly."
> **Basil:** (climbs out of the flowerpot. Climbs into Viktor's coat pocket.)
> *Under the pot is an envelope sealed with mirrored wax. Viktor sees his own face in the seal. It bows to him.*
> **Viktor:** "...Of course it does."

### Boss loss (run ends)

> **Groundskeeper:** "There. Back to the soil. You'll come up again."
> **Viktor:** "I am not a plant."
> **Groundskeeper:** "Everyone's a bit of a plant, dear."
> **Viktor:** **(51+)** "...Which bit."

### Run end (lost before the boss)

> **Rowan:** "Same time next week? Bring boots."
> **Viktor:** "I own boots now."

## 11. Rewards

| Reward | When |
|---|---|
| Prestige Tokens | Every run |
| Tower 4 opens | First boss win |
| **Fungal Set** (`pieces:fungal`, Rare, already in the catalog) | First boss win |
| **The Glasshouse** board (`board:glasshouse`, new, Rare): mossy frame, damp slate squares, readable light and dark | First boss win |
| **The Groundskeeper's King** (single piece, Rare): a King whose cross is a sprouting seedling | Beat the Groundskeeper without trampling a single seedling |
| Basil as a pigeon companion cosmetic (he comes with a flowerpot) | First boss win |
| Profile title **Green Fingers** | First boss win |
| Trinket **Pick Your Plinth** (section 8) | First boss win |
| Mythic link: **Gilded Gerald** gets closer (the Glasshouse board counts toward "collect every board theme") | Existing Mythic |

## 12. Tutorial notes

| # | Where | Tip |
|---|---|---|
| T3-1 | First Overgrown node | "Overgrown: this match adds one more board card, shown here. It pays more." |
| T3-2 | First seedling | "She planted seedlings. In one round they grow into hedges that block everyone. Land on a seedling to trample it." |
| T3-3 | First hedge | "Hedges block both sides for 3 rounds, then wilt. They never grow next to a King." |
| T3-4 | First trample | "Trampling stops a hedge, but it annoys her. Trample 4 and the next Season starts." |
| T3-5 | First compost or Fairy Ring | One line each: what it does and how long. |

## 13. Music

| Id | Use | Style idea |
|---|---|---|
| `tower-3` | Map, events, Roost, Perch | The draft line in music-list.md: woodwinds, marimba, low strings, 80 bpm, damp, earthy. Slow drips as percussion. |
| `tower-3-battle` | Regular matches | Same theme, 95 bpm, pizzicato and marimba pulse |
| `boss-groundskeeper-1` | Spring Planting | Light flute and clarinet, plucked strings, gentle |
| `boss-groundskeeper-2` | Summer Growth | Fuller strings, warm horns, a low buzzing drone under it |
| `boss-groundskeeper-3` | Mushroom Season | Bassoon and tuba lead, low marimba, amber and slightly eerie, but still kind |

## 14. Balance targets

| Target | Value |
|---|---|
| Boss, decent player, first try | **45 to 55%** win. *Measured: 45% win, 4% draw (about 47% with draw replays); see balance-report.md.* |
| Boss, strong player | 60 to 70% |
| Boss, weak player | 25 to 35% |
| Mechanic effect (Pillar 2) | Pruning Season moves the decent-player rate by no more than 15 points against the same bot with only The Roomba. |
| Trampling | A decent player tramples 2 to 6 seedlings a fight. If no one tramples, seedlings are too costly to reach; if every seedling is trampled, rows are planted too close to the action. |
| Hedge stalls | No more than 5% of boss games hit the 200-move cap. |
| Regular matches | Decent player wins 65 to 75% of Matches, 50 to 60% of Tough Matches. Overgrown matches within 5 points of normal ones. |
| Full run | A decent player with a fair loadout clears Tower 3 in 30 to 40% of runs. |

## 15. Achievements

| ID | Name | Goal |
|---|---|---|
| `ach_tower_3` | Green Fingers | Beat the Groundskeeper. |
| `ach_light_footed` | Light Footed | Beat the Groundskeeper without trampling a seedling. |
| `ach_hedge_fund` | Hedge Fund | Win a Tower 3 boss fight in which 6 or more hedges grew. |

## 16. New engine hooks

| Hook | What it needs | Reuses |
|---|---|---|
| **Boss blockers** | Place and remove statue-like blockers on boss-chosen squares at boss-chosen times. | Monument To Gerald blocker, Dirt Hut wall |
| **Seedling and trample** | A marked square that is removed when any piece lands on it (move or slide). | Move hooks; the Lava "landed on" check |
| **Single-square swamp** | This Is My Swamp's square rules on any set of squares, for a set time. | This Is My Swamp |
| **One-shot crop circle** | Crop Circles' circle at a boss-chosen place and time. | Crop Circles |
| **Trample counter** | Counts Viktor's tramples per Season for the phase trigger. | Wren's phase triggers |
| **Overgrown node** | A map node flag that adds one seeded board card to the opponent's fixed cards for that match. The card must pass the conflict list with both loadouts, or another is drawn. | `generateMap`, NPC fixed cards |
| **Map rules** | Fixed floors 4, 7, 8, 10, 12; `maxRoosts: 2`. | Tower 2's `fixedFloors` |
| **Boss strip UI** | Seedling counter, hedge and compost textures, Fairy Ring outline, Season banner. Graphic artist and animator. | Wren's boss strip |

## 17. Build notes for this Tower

- Data files `tower3Npcs.ts`, `tower3Events.ts`, `groundskeeperData.ts`, copying Tower 1's shape.
- The graphic artist owns the moss frame, the Glasshouse board, the hedge, seedling, compost and ring textures (each with a pattern so colour is never the only cue), Hazel and Basil. The animator owns the sprout pop, the hedge growth (a 200 ms grow, instant with Reduce Motion) and the wilt. Reduce Motion never hides a seedling or its counter.
- Contrast check: hedges and compost must pass the contrast audit against both square colours and every piece set.

## 18. Questions for the owner

*Answered on issue #298 (PR #425): the owner approved the whole plan with every recommended answer. All five keep the defaults below.*

1. **The Groundskeeper's name, pronoun and lore.** Hazel Moss, *she*, with Basil in the flowerpot. Her notebook says she raised the flock that landed at Viktor's World Championship. Keep?
2. **Trampling speeds up the Seasons**, the same way capturing Margaret does in Tower 1. OK?
3. **Overgrown nodes** add one random board card to a match for extra Feathers. Keep, or leave the map plain?
4. **Pigeon as gatekeeper.** Tower 1's Tough Match Pigeon returns as the Tower 3 gatekeeper. OK?
5. **Hedge Maze Shortcut** skips a floor for 1 Composure. Too harsh with only 3 Composure?
