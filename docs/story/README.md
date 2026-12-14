# Story Mode: Roguelike Runs Through the Towers

**Status:** All five Towers are playable end to end (Story card on the main menu). Each Tower opens after the one before is cleared, on the server too. Built: run core (Track A), match relics, the boss framework and Wren's fight (Track B), Tower 1 NPCs, the Story screen with map, loadout, rewards, relics, events, Roost, Perch, run end and dialogue (Track C). The boss balance run is done (docs/balance-report.md). The Redemption Tree screen is built (section 7). Still to build: replay grouping and art and motion passes. Towers 2 to 5 are built (specs in tower-2.md to tower-5.md, section 13).

Build notes for the first playable version:
- A Story match is kept by the run, not in Ongoing games. Closing the tab mid-match replays that match from its start; leaving it from the menu or the result card counts as a loss, like resigning.
- Tutorial beats show as tips on the first run's screens (tower-1.md section 11), not through the TutorialCoach yet.
- The boss strip (phase, round, the announced or running Pretend Rule and its squares) sits with the result card under the board.
**Issue:** #298
**Related:** [GDD sections 2 and 5](../gdd.md) · [Tower 1 spec](tower-1.md) · [Modifier Bible](../modifier-bible.md) · [Characters](../characters.md) · [Art Direction](../art-direction.md)

## Owner decisions

These are final. Everything else in this folder is a default the build can change with the owner's OK.

- Story Mode is made of **roguelike runs**. The Viktor Crumb premise stays.
- **Every Tower and every boss has a strong theme.** The theme shapes its modifiers, events, board look, music mood and dialogue.
- **Tower 1's boss, the Prodigy, is a kid who loves birds,** has a wild imagination and ignores the rules of chess. Margaret, the Prodigy's pigeon, belongs in this fight.
- **Solo only for now.** Co-op is a later idea (see Later ideas).
- **Extra modes are on hold.** Endless, Puzzle Story and Daily Runs are not in this plan.
- **Composure:** 3 lives. A loss costs 1. A boss loss ends the run.
- **No Objection.** Viktor cannot cancel a boss effect. Boss effects are still announced a full round ahead. Bosses are balanced without a cancel button.
- **Tower 1 draft:** 8 points, up to 3 cards.
- **The Prodigy is Wren**, age 8, pronoun *they*.
- **Towers 2 to 5** keep the GDD's bosses.

## Premise

Viktor Crumb was the most feared grandmaster in the world, unbeaten for eleven years. At the World Championship a flock of pigeons landed on the board and he made the wrong move. He lost everything.

Years later he buys a strange board at a flea market. It coos. When he places a piece on it, the pigeons come. To win his title back, Viktor must climb five Grandmaster Towers. Each Tower is one run. Each Tower ends with a boss.

Tone rule (GDD 2): Viktor takes chess desperately seriously. Everyone else treats the chaos as normal. The joke is the gap.

## 1. Run structure

A run is one climb of one Tower. Tower 1 takes 40 to 55 minutes; later Towers are longer, up to about 110 minutes for Tower 5 (owner decision: longer sessions; [longer Towers](../design/story-longer-towers-and-upgrades.md)). A run saves after every node.

1. **Pick a Tower.** Tower 1 is open from the start. Beating a Tower's boss once opens the next.
2. **Run start.** Viktor has 3 Composure, 10 Feathers, no relics and an empty loadout. He picks 1 free card from 3 offered.
3. **Climb.** The map shows every floor. Viktor picks one node per floor along the paths.
4. **Matches.** Before each match he chooses which owned cards to bring. After a win he picks 1 of 3 new cards, or skips for Feathers.
5. **Boss.** The top floor is the boss. The boss has fixed modifiers that cannot be banned and a boss mechanic.
6. **Run end.** Win or lose, Viktor earns Prestige Tokens. Feathers, cards and relics are lost. Unlocks stay.

### When a run ends

- **Composure** is Viktor's life total. It starts at 3 (max 3).
  - A loss costs 1 Composure. A draw (stalemate or any other draw) also costs 1 Composure and pays half the Feathers. The Story screen says why: "Draw by stalemate. A draw costs 1 Composure." A loss that The Crumpled Draw Offer turns into a draw costs nothing.
  - **Stalemate rematch** (owner, 8 Dec 2026; runs with `RunRecord.stalemateRematch: 1`). A match that ends in stalemate is played again: same opponent, colour, cards, House Rules and Quirk, a new seed, and no Composure lost. Viktor brings the same cards, Trinkets and Quirks (the run check enforces it). The result card says "Stalemate. Rematch?" with a Rematch button, and the pre-match screen shows "Stalemate. Rematch 1 of 2." At most 2 rematches per match; the next stalemate is a draw as above. Other draws (repetition, 50 moves, too little material) are never rematched. It applies to boss fights too. A rematched stalemate gives no Mastery XP and no achievements (only the deciding game does), its Breadcrumb Trail crumbs are still paid, and it never moves a later win's Trinket drop roll. A start choice (Tailor's Choice) is made again, since the new seed can move the pieces. Rematched games do not count toward the run check's match limit. Older runs keep stalemate as a draw.
  - At 0 Composure the run ends.
  - Losing to the boss ends the run, whatever Composure is left.
  - A draw against the boss costs 1 Composure and replays the boss match with a new seed, as long as Composure remains. At 0 Composure the run ends, and the end screen says so.
- **Resigning** a match counts as a loss.
- **Abandon run** is always in the pause menu. It ends the run and pays Prestige for the floors cleared.

Composure ties to Viktor's portrait state "Composed".

## 2. The node map

The map is a short climb: one column of floors, two or three nodes per floor, paths between them. The whole map is visible from the start. It never scrolls sideways on a phone.

| Node | Icon | What happens |
|---|---|---|
| Match | Crossed pieces | A match against one of the Tower's regular opponents |
| Tough Match | Crossed pieces with a crown | A stronger opponent. Pays more Feathers and a relic choice. |
| Flock Event | Feather | A story scene with 2 or 3 choices |
| The Roost (Shop) | Bread roll | Spend Feathers on cards, relics, curse removal and Composure |
| The Perch (Rest) | Branch | Pick one: recover 1 Composure, remove 1 curse, or preview the next opponent |
| Boss | The boss portrait | The Tower's last match |

### Map rules

- A Tower has a fixed number of floors. Tower 1 has 10 (9 plus the boss). Towers 2 to 5 have 15 to 18, so later runs are longer (section 13).
- **Longer maps (Dec 2026).** Runs started since then add floors in the top half: Tower 1 adds floors 5 and 6, Towers 2 to 5 add three floors after the gatekeeper. The middle added floor is a second Landing Perch (Tower 1: floor 5 open, floor 6 a Perch); every fixed floor above moves up. Older runs (`RunRecord` without `mapRules: 2`) and Tower 1's teaching map keep the old counts: 8, 12, 13, 14 and 15. Details: [docs/design/story-longer-towers-and-upgrades.md](../design/story-longer-towers-and-upgrades.md).
- The first floor is always a Match. The floor before the boss is always a Perch. The top floor is the boss.
- Each floor has 2 or 3 nodes, except Perch floors (the Landing and the floor before the boss) and the boss floor. Each node links to 1 or 2 nodes on the next floor. Every node can reach the boss.
- Paths never cross: nodes are drawn left to right in order, and a link from a node further left never goes further right than a link from a node to its right. The one exception is Tower 1's teaching map on runs from before `RunRecord.teachingLinks` 2, kept so they replay as played.
- At most one Roost per map, except where a Tower fixes a second one. No Roost or Perch on two floors in a row.
- Tough Matches start on the middle floor or later, unless the Tower's spec sets its own floors (all five do).
- Weights for the open floors: Match 50, Flock Event 25, Tough Match 15, Roost 10.
- The map comes from the **run seed** and the Tower's map rules. The same seed always gives the same map.

Tower 1's first run ever uses a **fixed map** that teaches each node in order (see [tower-1.md](tower-1.md#3-node-map)).

## 3. Feathers

Feathers are the run currency. They start at 10 and are lost at run end.

| Source | Feathers |
|---|---|
| Win a Match | 20 |
| Win a Tough Match | 30 |
| Draw | Half, rounded down |
| Lose | 5 |
| Skip a card reward | 8 |
| Events | Varies |
| Sell a card at the Roost | 10 |

Spending is at the Roost. Prices per Tower are in each Tower's spec. Feathers show as a number with a feather icon, never as colour alone (art direction 13).

## 4. Cards, the loadout and the draft

### The loadout

The loadout is the set of cards Viktor owns in this run. It has no size limit. He owns at most one copy of each card.

- **Gaining cards:** the free starting pick, match rewards (pick 1 of 3), events and the Roost.
- **Fresh offers (2026-12-06):** card offers (rewards, card events, rerolls) show cards not offered yet this run first, the starting pick included. Only when the pool runs out do seen cards come back, the ones shown longest ago first. Seeded from the run, so a save and the server rebuild the same offers. Runs started before this keep the old offers (`RunRecord.offerRules`).
- **Fresh Roost shelf (2026-12-07, #812):** the Roost's card shelf, and a Scribble reroll of it, draw the same way: unseen cards first. Shelf cards count as offered, so the next reward does not show them straight back. The hidden Seed Packet card does not count, since it is never shown. New runs use `RunRecord.offerRules` 3; runs on 2 keep the old shelf.
- **Losing cards:** selling at the Roost, some event choices.
- **Curses** in the loadout are **always** brought to every match. They cannot be left out. They still add their points to the budget, as in the normal draft. They do not use a card slot or a category slot, so a cursed run can still bring its full count. This is the cursed bargain: points now, a drawback every match until removed.

### Each Tower has a card pool

A Tower only offers cards that fit its theme, plus a small shared core of simple cards. The pool is listed in each Tower's spec. Only cards marked **Built** in the bible are ever offered. Prestige can add cards to every pool (section 7).

### How story reuses the draft

Before each match the **Draft screen** opens in a new **Loadout** mode. The rules are the existing draft code (`packages/game-core/src/draft/rules.ts`) with different inputs:

| Draft input | New Run vs bot (today) | Story (planned) |
|---|---|---|
| Pool | Every built card | The cards in Viktor's loadout |
| Who picks | Alternating, player first | Viktor only. The opponent's cards are fixed. |
| Budget, count, per category | `STANDARD_LIMITS` (8, 5, 2) | The Tower's `DraftLimits` |
| Pre-picked | Nothing | Every curse in the loadout, locked in, outside the count and category caps |
| Match conflicts | Enforced | Enforced. A shared card that clashes with the opponent's cards is greyed out with the reason. |
| Shared cards | Only one player may draft each | Same. If the opponent has the card, Viktor's copy is greyed out: "Already in play". |
| Random button | Fills the budget | Removed. Story picks are deliberate. |

| Tower | Budget | Max cards | Max per category |
|---|---|---|---|
| 1 | 8 | 3 | 2 |
| 2 | 9 | 4 | 2 |
| 3 | 10 | 4 | 2 |
| 4 | 11 | 5 | 2 |
| 5 | 12 | 5 | 2 |

Tower 1's row is an owner decision. Towers 2 to 5 are defaults that each Tower's spec can change.

Tower 1 uses the normal 8 points (owner decision) but caps the count at 3 cards, so a tutorial match stays readable. Opponents there bring 1 to 6 points.

The opponent's cards are hidden on the map, and shown on the Draft screen once the match is chosen. A Perch preview or the Toy Telescope relic shows them on the map, before Viktor picks a path. Since the Perch is always the floor before the boss, its Scout choice shows a scouting report on the boss: the boss's fixed cards and its rules in plain words (Tower 1: Hatoful Gambit, when Pretend Rules start, and which rules each phase can use).

Card text on the starting pick, rewards, the loadout draft and the Roost is one short line (the first sentence of the card). "Full rules" under each card opens the whole rules text.

### Colours

In Tower 1 Viktor always plays White, so a new player learns one side. From Tower 2 the colour is seeded per match node and shown on the node.

## 5. Relics

A relic is a passive item for one run. Viktor holds at most 3. A fourth replaces one of his choice, or is refused.

- Relics come from Tough Matches (pick 1 of 2), events and the Roost.
- Each Tower has a relic pool. A few relics (the **Core relics** below) can appear in any Tower.
- Relics change run numbers or add a small match rule. A relic that changes match rules lives in game-core, uses seeded randomness and is shown in the match's modifier panel with its own icon, so the match is still legible and replayable.
- No relic may touch a King, remove a piece directly, or hide anything from the opponent.

Core relics (from the GDD, made exact):

| Relic | Rule |
|---|---|
| The Bent Pawn | Your pawns promote when they reach the 7th rank (2nd rank for Black). |
| Margaret's Feather | Once per match, cancel one pigeon interference: a Gerald landing, a flock landing or a pigeon hop. In a boss fight it cancels one of Margaret's regular Hatoful hops, never a boss effect such as a Pretend Rule. |
| The Crumpled Draw Offer | Once per run, a lost match (not a boss match) counts as a draw instead. Then the relic is used up. |

**Built (match relics).** The match reads Viktor's relics from `GameState.relics` (`engine/relics.ts`), so replays rebuild them. Changed from design, the simplest reading that keeps them legible:
- **Margaret's Feather** fires on its own, no button. It stops the first Gerald landing on your piece, the first flock landing, or the first pigeon hop that would capture your piece, whichever comes first. A hop onto an empty square does not spend it.
- **Bottle of Glue** goes first when both relics could stop the same Gerald landing. Its Freeze Tag hook comes with the Prodigy (Track B).
- A flock blocks both sides, so if both hold the Feather the side to move uses theirs.
- Boss effects are never cancelled: the Prodigy's Pretend Rules use their own code, not these hooks.
- The match screen lists the relics in the modifier panel once Story matches have a UI (Track C).
- A pawn move that carries a promotion piece is only legal on a promotion square, so a record made with The Bent Pawn does not replay without it.

Tower relics are in each Tower's spec.

## 6. The Madness Meter

Madness tracks how cursed Viktor's run is.

- **Madness = (total curse rating of curses in the loadout) × 10, capped at 100.** The GDD says "active modifiers". In a run, every loadout curse is active in every match, so the two agree.
- Madness changes only between matches, when the loadout changes. It is shown on the map and on Viktor's portrait.
- The five states and their looks are in art direction sections 2.3, 10 and 11: Composed, Unsettled, Unravelling, Lost, Full Flock. Madness never makes a piece or a legal move harder to read.
- **Dialogue:** every story line Viktor speaks has a Composed version. Key lines also have an Unravelling (51+) version. Writers can add more, but a missing version falls back to Composed.
- **Hidden cards:** at 51+ Madness, card rewards may offer one card from outside the Tower's pool (any built card). This is how a cursed run gets stranger.
- **Full Flock (100):** the secret "Full Flock" card triggers in every match until Madness drops. Built for Tower 5 (tower-5.md section 9): at Madness 100 Viktor carries Full Flock in every match except the boss fight. In Towers 1 to 4, Madness caps its effects at Lost and shows the Full Flock look only.

## 7. Prestige and the Redemption Tree

Prestige Tokens are the meta currency. They are never lost and cannot be bought with money (GDD 10, iron rule).

| Earned for | Tokens |
|---|---|
| Each floor cleared | 1 |
| Each Tough Match won | 1 extra |
| Beating the boss | 5 |
| First clear of a Tower | 5 extra |

A Tower 1 run pays 0 to 23 tokens (10 floors, up to 3 Tough Matches, the boss and a first clear; 8 floors and 20 tokens on the teaching map and older runs).

Tokens buy nodes on the **Redemption Tree** (GDD 5). The first version of the tree is small, two nodes per branch, so it ships with Tower 1:

| Branch | Node | Cost | Effect |
|---|---|---|---|
| Tactician | Opening Theory | 10 | Pick your free starting card from 4, not 3. |
| Tactician | Deeper Pockets | 25 | +1 draft budget in every Tower. |
| Survivor | Thick Skin | 15 | Start runs with 1 more Composure and max Composure (4 of 4 in every Tower today). |
| Survivor | Sweeping Up | 20 | Curse removal at the Roost costs 10 fewer Feathers. |
| Flock Whisperer | Bread in Pocket | 10 | Start runs with 15 more Feathers. (Changed from "start with 25", which Tower 5 already gives.) |
| Flock Whisperer | Familiar Faces | 25 | Pick 1 of 2 starting relics at run start (from the Tower's Tough Match relics, shared ones included). |

Later Towers add deeper nodes.

**Built (Dec 2026, [design](../design/story-longer-towers-and-upgrades.md) section 2):** `story/redemption.ts` and the Redemption Tree screen (Upgrades, on the Story hub and the run end screen). The second node of a branch needs the first. Buying is permanent, with no refunds. A run copies the upgrades owned when it starts into `RunRecord.bonuses`, so buying never changes a run in progress. Familiar Faces offers 2 of the Tower's Tough Match relics after the starting card (Viktor may refuse both). Guests spend this device's Prestige. Signed-in players spend their account's Prestige (`POST /api/story/tree`), and the server builds a checked run's bonuses from the account's tree, so a browser cannot claim upgrades it does not own.

## 8. Bosses

Every boss uses one shared **boss framework** in game-core. A boss is:

- A **bot engine and depth** (Pigeon or Magnus at a set depth).
- **Fixed modifiers** that cannot be banned and that are listed on the Draft screen.
- A **boss mechanic**: a script that runs on round counts and board facts, split into **phases**.

### Fairness rules for every boss

A boss mechanic is held to the bible's core rules and design rules like any card. On top of that:

1. **Telegraphed.** Every boss effect is announced at least one full round before it happens, with a banner, an icon and the affected squares or pieces marked.
2. **One at a time.** At most one boss effect is active at once.
3. **The King is sacred.** No boss effect may capture, move, hold or hide either King.
4. **Seeded.** All boss choices use the game's seeded random source. A replay rebuilds the fight exactly.
5. **No cancel button.** Viktor cannot cancel a boss effect (owner decision). He answers it with his moves. So every effect must be short, must bind the boss's own pieces where it can, and must leave Viktor a sensible reply.
6. **Phases are readable.** A phase changes at the start of a round, with a short dialogue line and a banner. Nothing else happens on that round.
7. **Pillar 2.** With a fair loadout, a better player should still beat the boss more often. Each boss gets a balance harness run before it ships.

Each boss has its own name for its effects (the Prodigy calls them Pretend Rules).

## 9. Opponents and bots

Regular opponents are story characters (NPCs) that run on the existing bots.

| Bot | Status | Used for |
|---|---|---|
| Egg | Built | Tower 1 first floor |
| Chick | Built | Tower 1 Matches |
| Pigeon (depth 1 to 3) | Built | Tower 1 Tough Matches and boss; most of Towers 2 to 3 |
| Magnus | Built (`getMagnusBotMove`, `bot: 'magnus'` for Story NPCs) | Tower 5's gatekeeper |

- Each NPC is an `npc:<id>` opponent profile (`game/src/opponents.ts` already allows this) with a name, portrait, tagline, a bot engine and depth, and a **fixed loadout**.
- Fixed loadouts follow the same conflict rules as drafts. A test checks every NPC loadout against the draft's conflict list.
- Bots never draft in Story. They do not need new draft logic.
- NPC chat lines use the existing bot chat system (`game/src/botChat.ts`), with the `npc` dialogue theme.
- Each Tower's spec names which bot runs each NPC. Difficulty climbs inside a Tower by bot and depth, not by giving opponents more cards than Viktor can afford.

## 10. Achievements

The achievement system already knows a `story` scope (`packages/game-core/src/achievements/data.ts`).

**Fix needed first.** Today the menu's Play button (New Run vs bot) records matches as `matchMode: 'story'`, so **Tower Walker** (`ach_story_runner`, "Play 5 Story matches") counts quick bot games. When Story ships, New Run must record `quick`, and only real Story matches count for Tower Walker. Players keep progress they already earned.

Story achievements (built). All count Story matches only. Each is judged from the match board and the run's own choices (`story/runFacts.ts`), worked out the same way in the browser and in `verifyStoryRun`, so a server-checked run unlocks them exactly as a local one does. None of them pays for repeating easy matches: each asks for one good run or one good fight.

| ID | Name | Goal |
|---|---|---|
| `ach_story_runner` | Tower Walker | Play 5 Story matches. |
| `ach_tower_1` | Bird-Approved | Beat Wren, the Prodigy, at the top of Tower 1. Also gives the Bird-Approved title on a device without the Story save. |
| `ach_margaret_respected` | Professional Courtesy | Beat Wren without capturing Margaret. |
| `ach_playing_along` | Playing Along | Checkmate Wren while one of their Pretend Rules is in play. |
| `ach_not_a_scratch` | Not a Scratch | Beat any Tower boss with all 16 of your pieces still on the board. Boss effects that remove a piece count as a loss too. |
| `ach_window_shopping` | Window Shopping | Clear a Tower without stopping at its shop (any Roost node: the Clock Shop, Potting Shed, Cloakroom and Bread Stall too). |
| `ach_composed` | Perfectly Composed | Clear a Tower with Madness at 0 the whole run. |
| `ach_empty_pockets` | Empty Pockets | Clear Tower 5 without bringing a Trinket to any match of the run. |
| `ach_utterly_cuckoo` | Utterly Cuckoo | Reach 100 Madness in a Story run. (Planned as "Full Flock"; renamed so it does not share a name with the Full Flock card and Madness state.) |
| `ach_crumb_hoarder` | Crumb Hoarder | Hold 100 Feathers at once in a Story run. Checked when a match ends. |
| `ach_first_run` | The Long Way Up | Play a Story run through to its last match, win or lose. A run that ends in an event or is abandoned does not count. |

The Tower 2 to 5 boss achievements are in each Tower's section 15. "Hear every coo meaning with Subtitles on" was considered and left out: Subtitles is a setting on the player's device, so a server-checked run cannot judge it.


## 11. Replays and saves

**Replays exist** (`packages/game-core/src/replay`). A match is kept as its seed, its cards and every action, then played again through the engine.

- Every Story match saves a replay like a bot match does. The record adds the run id, the floor and the opponent id, so the Replays list can group a run's matches.
- Boss mechanics, Pretend Rules and match relics live in game-core and use the seed, so replays rebuild them. Boss effects need no new replay action: they are rebuilt from the seed and the moves.
- A **run record** keeps the run seed and every run choice: path, card picks, event choices, purchases. Replaying a run record rebuilds the run's state exactly. This is what a "run summary" screen reads.
- **Checked runs.** A match choice in a run record can keep the match's proof: the cards Viktor brought, his Trinkets and every action (`StoryMatchProof`). `verifyStoryRun` (`story/verify.ts`) plays the whole run again: each choice through the run rules, and each match through the engine from the seed the run gave it. Moves are rebuilt from the board, so castling and en passant always come from the position. A run fails if its opening (id, seed, map, rules version, bonuses, built cards) is not the one the server started, a choice does not apply, a match has no proof, brings cards the loadout could not, brings Trinkets the checker does not allow, does not replay, or replays to a different result. A bot never resigns, offers a draw or runs out of time, so a match that ends that way fails too. Runs are capped (380 choices, 30 matches, 15,000 match actions), and runs from all five Towers can be checked. Old records without proofs still rebuild locally. The checker cannot confirm that the opponent's moves were the bot's own choices, only that every move was legal.
- **What a checked run pays** (`storyRunRewards`): a Trinket drop for each match won (`storyDrop`, by the run seed and match number), and at the run's end its Prestige, the Tower's clear items on a first clear, and Viktor's Monocle when the boss was beaten with every boss match played at Madness 100 (`monocleEarned`).
- **Server-checked runs** for signed-in players (start, sync, what they pay): see docs/progression.md section 10, "Server-checked Story runs".
- **Leaving a match.** A Story match left after a move counts as a loss, like resigning. One left before any move starts again from the run.

**Saves.** A run is saved locally after every node and during matches (the existing saved bot game code already resumes a match). Closing the tab never loses a run. One run in progress per Tower.

## 12. What exists and what needs building

| Piece | Exists today | Needs building |
|---|---|---|
| Chess engine, modifiers, seeded random | All 100 cards built, `prng.ts` | Nothing |
| Draft rules | `draft/rules.ts`, `DraftLimits`, conflicts | Loadout mode: pool from loadout, locked curses, fixed opponent cards, per-Tower limits |
| Draft screen | Built | Loadout mode UI, no Random button, opponent cards shown |
| Bots | Egg, Chick, Pigeon (depth option) | Magnus (later Towers) |
| NPC opponents | `npc:` ids and NPC chat theme exist | Profiles, portraits, lines, fixed loadouts |
| Dialogue box | `DialogueBox` component | Story scene player (lines, portraits, choices) |
| Tutorial coach | `TutorialCoach`, `tutorial.ts` (first match vs Chick) | Story beats on new screens (map, event, Roost, Perch, boss) |
| Achievements | System built, `story` scope, Tower Walker | Match mode fix, new achievements |
| Replays | Match replays built | Run id on records, run record |
| Saved games | Saved bot games resume | Run save and resume |
| Main menu | Play card says "Play a bot" | A Story card |
| Run map, events, Roost, Perch | Nothing | All |
| Feathers, Composure, Madness, relics | Madness tints are specced in art direction only | All |
| Boss framework, the Prodigy | Nothing | All |
| Prestige, Redemption Tree | Nothing | All |
| Balance harness | Bot vs bot per card | A boss mode |

## 13. Towers overview

Each Tower has its own spec, written in the same shape as Tower 1: [Tower 2](tower-2.md) · [Tower 3](tower-3.md) · [Tower 4](tower-4.md) · [Tower 5](tower-5.md). The GDD bosses stay (owner decision). Towers 2 to 5 are built.

### The five Towers at a glance

| | Tower 1 | Tower 2 | Tower 3 | Tower 4 | Tower 5 |
|---|---|---|---|---|---|
| Name | The Beginner's Gauntlet | The Clocktower | The Fungal Board | The Mirror Palace | The Pigeon Sanctum |
| Theme | Make-believe | Time | Growth and rot | Information and deals | Pure chaos |
| Boss | Wren (the Prodigy) and Margaret | The Archivist (Ignatius Ledger) and Folio | The Groundskeeper (Hazel Moss) and Basil | The Diplomat and Envoy | The Flock (twelve pigeons, Gerald abstains) |
| Boss mechanic | Pretend Rules | **It Is Written:** he shows his next 3 moves and a Footnote; break the Script to strike the Footnote | **Pruning Season:** seedlings grow into hedges; land on a seedling to trample it | **Terms:** Treaties with a shown Accept and Refuse outcome; Viktor picks one | **The Vote:** the bloc with most pigeons left leads, sets the lean and the Motions |
| What drives the phases | Capturing Margaret | Breaking Scripts | Trampling seedlings | Refusing Treaties | Wiping out a bloc |
| Floors | 10 | 15 | 16 | 17 | 18 |
| Run length | 40 to 55 min | About 75 min | About 85 min | About 95 min | About 110 min |
| Draft | 8 pts, 3 cards | 9 pts, 4 cards | 10 pts, 4 cards | 11 pts, 5 cards | 12 pts, 5 cards |
| New on the map | Every node type | Mid-tower Perch, gatekeeper, second Roost, both colours | Overgrown nodes | Masked nodes, fog cards | Old Friends, every card |
| Regular bots | Egg, Chick, Pigeon d1 to d2 | Pigeon d1 to d2 | Pigeon d1 to d2 | Pigeon d1 to d2 | Pigeon d1 to d2, Magnus gatekeeper (d4, 28% slips) |
| Boss bot (start point) | Pigeon d2, 10% slips | Pigeon d2, 5% slips | Pigeon d2, 5% slips | Pigeon d2, no slips | Pigeon d2, no slips, bloc lean |
| Boss first try, decent player | 55 to 70% (measured 56%) | 50 to 60% | 45 to 55% | 40 to 50% | 35 to 45% |
| Boss first try, strong player | 68% measured | 65 to 75% | 60 to 70% | 55 to 65% | 50 to 60% |
| Full run clear, decent player | 45 to 55% | 35 to 45% | 30 to 40% | 25 to 35% | 20 to 30% |
| Clear reward | Crayon Set, Wren's Playroom | Clockwork Set, Clock Face | Fungal Set, Glasshouse | House Parchment, Hall of Mirrors | The Ink Murmuration, The Sanctum, the epilogue |

**The difficulty curve.** Each Tower's boss is about 5 points harder on a first try than the one before, so a decent player meets a coin flip around Tower 3 and a real climb at Tower 5. Draws replay, so the real chance is a little higher. Difficulty comes from the bot (slips go away), the boss mechanic and longer runs, not from giving opponents more points than Viktor can afford. Every boss keeps the Pillar 2 limit: its mechanic moves the decent-player rate by no more than 15 points against the same bot without it.

**The story arc.** Each boss holds one piece of the World Championship. The Archivist wrote the losing move down. The Groundskeeper raised the pigeons. The Diplomat won the hearing that let the result stand. The Flock landed on the board. Each boss win leaves a letter for the next Tower: a clock face, a seed packet, a mirrored seal, a grey feather.

**Shared from Tower 2 on** (each spec has the detail):
- A **Landing** Perch in the middle of the Tower, and a **second Roost**, because runs are longer. Still 3 Composure (owner decision).
- A **gatekeeper** floor: one named Tough Match that pays 2 extra Prestige.
- Viktor's colour is seeded per match node. The boss is always White for Viktor.
- One "Crayon of Truth" style relic per Tower (one round earlier warning), only from Tough Matches or the boss-foreshadowing event.
- A boss-foreshadowing event late in each Tower that can shift the boss fight a little.
- Each Tower is home to one Trinket colour: Blue in Tower 2, Green in 3, Grey in 4, White and Gold in 5.

### Build plan for Towers 2 to 5

Small PRs, each with tests, each mergeable on its own. One Tower at a time, in order, so each boss gets a balance run before the next is built. Shared hooks come first. Each rules PR runs the rules-keeper and reviewer agents; each UI PR runs the contrast audit at phone (392×800) and desktop (1300×850) sizes.

**Track D: shared hooks (before Tower 2)**
1. **Map rules v2.** *(Built.)* `fixedFloors`, per-floor weights, `maxRoosts: 2`, new floor counts (12, 13, 14, 15) in `towers.ts`. Tests: 1,000 seeds per Tower pass the rules.
2. **Seeded colour per node.** *(Built: `MapNode.color`, its own seed stream so maps never change; the classic map shows "You play White/Black"; `verifyStoryRun` replays Black matches.)* Node colour from the run seed, shown on the node; boss always White. Tests: same seed same colours.
3. **One-shot card effects.** *(Built: `story/boss/oneShot.ts` — flood, closing time, one pendulum turn, snap-back, double jump, marked-pawn tax.)* Run a card's effect once (or for N rounds) at a boss-chosen time on boss-chosen targets, for one or both sides. Start with the effects Tower 2 needs. Tests per effect, reusing each card's tests.
4. **Bot hooks.** *(Built.)* `searchLine` (the bot's principal line: its own next N moves and the replies it expects, seeded, no time limit), bot lean (`lean`, `leanMargin`: among moves within the margin, play the leaned one), scripted moves (`scriptedMove` hook, played first by `storyBotMove`, never a slip), and **boss choices**: a `bossChoice` replay action that stores a choice made outside the rules (a Script from the bot's search, a Treaty answer). The boss says what it waits for (`bossChoicePending`), replays refuse a move while one waits, and `verifyStoryRun` replays the stored choice without searching. `bossChoice` (Track G item 17) is built here.
5. **Generic boss strip.** Phase banner, effect chip with countdown, marks. Wren moves onto it. Graphic artist and animator review.

**Track E: Tower 2, the Clocktower**
5. *(Built.)* Tower 2 pool, prices, relics and events data. Tests like Tower 1's. New run actions: `repair` (Clock Shop), `perch.second` (Grandfather's Key), `choose.cardId` (sell a card). Bookmark replays a lost match; Early Bird Alarm counts Viktor's moves from the match proof.
6. *(Built.)* Tower 2 NPCs, fixed loadouts, chat lines, Reginald gatekeeper (40 Feathers, 2 extra Prestige). Tests: loadouts pass conflict checks. `verifyStoryRun` replays Tower 2 runs (the boss comes with item 8).
7. *(Built with Track D.)* Bot principal line and the scripted move override. Tests: script stored in boss state, replay exact without search.
8. *(Built.)* The Archivist: Scripts, Rattled, Footnotes, Chapters. Tests per Footnote; King never touched; no Footnote checks Viktor.
9. *(Built.)* The Prophecy. Tests: Underlined Footnote survives a break.
10. *(Done.)* Boss balance run (Archivist mode), results in `balance-report.md`, tune the spec. Scripts are 2 moves; 47% first try plus draw replays.
11. *(Built.)* Tower 2 screens: Script arrows, Footnote strip, dialogue, tutorial tips, rewards, achievements. Tower 2 opens after a Tower 1 clear, on the server too.

**Track F: Tower 3, the Fungal Board**
12. *(Built.)* Tower 3 data: pool, events, relics, Roost (Seed Packet), Overgrown nodes. Tests: an Overgrown card always passes the conflict list. New run actions: `buyPacket` (Seed Packet); Seed Swap and Compost Day reuse `choose.cardId`; the Hedge Maze Shortcut lets the next `go` skip a floor (`canGo`). Wellington Boots is a match relic in the Swamp and Tide rules.
13. *(Built.)* Tower 3 NPCs and the Pigeon gatekeeper (40 Feathers, 2 extra Prestige). `verifyStoryRun` replays Tower 3 runs up to the boss.
14. *(Built.)* Boss blockers (a `hedge` barrier kind), seedlings and trampling, compost squares (a move rule), one-shot crop circle (the Fairy Ring). Tests: hedges never next to a King, no double skip.
15. *(Built.)* The Groundskeeper: Seasons and the trample counter (`story/boss/groundskeeper.ts`). Tests per Season.
16. *(Built.)* Boss balance run (45% win, 4% draw, the mechanic moves the rate 9 points; no tuning), then Tower 3 screens, tips, rewards, achievements. Tower 3 opens after a Tower 2 clear, on the server too.

**Track G: Tower 4, the Mirror Palace**
17. *(Built with Track D.)* Boss choice action (`bossChoice`) in the match record. Tests: replays rebuild the answer.
18. *(Built.)* Tower 4 data: pool, events, relics, Roost (Change of coat: a `recoat` run action), Masked nodes. The Secret Passage lets the next `go` reach any node on the next floor (`canGo`); the Masked Ball scouts two matches. Opera Glasses widen radial fog by 1 in game-core.
19. *(Built.)* Tower 4 NPCs and the Reflection loadout (`reflectionCards`, rebuilt from Viktor's picks by `matchOpponentCards`). Tests: owner cards copied, shared cards not. `verifyStoryRun` replays Tower 4 runs up to the boss.
20. *(Built.)* The Diplomat: Treaties, Noted, Sessions, the Final Offer (`story/boss/diplomat.ts`). Viktor's answer is a player `bossChoice`; simulated runs and the balance run answer with `diplomatProxyAnswer` (`resolvePlayerChoice`). Tests per Treaty; no Treaty clashes with cards in play.
21. *(Built.)* Boss balance run (15% slips, 48% win, Terms moves the rate 4 points), the Treaty card at phone width (the boss strip answers with a player `bossChoice`), screens, tips, rewards, achievements. Tower 4 opens after a Tower 3 clear, on the server too.

**Track H: Tower 5, the Pigeon Sanctum**
22. *(Built.)* Tower 5 data: all-card pool with Tier weights (`tierWeights`; a run keeps its Tiers (story/tiers.ts)), events, relics, Roost (Invite the Flock: an `invite` run action), Old Friends node, Overgrown and Masked nodes (never both). At Madness 51+ one reward card is a curse that pays 15 Feathers.
23. *(Built.)* Tower 5 NPCs (`tower5Npcs.ts`, each opponent once per map), their coo lines with Subtitles versions (`StoryLine.sub`, `subsOnly`), floor asides; Magnus gatekeeper (`bot: 'magnus'`, 50 Feathers, 2 extra Prestige). `verifyStoryRun` replays Tower 5 runs up to the boss.
24. *(Built.)* Voters, tally and bot lean (`story/boss/flock.ts`: `flockTally`, `leadingBloc`, `flockLean`; `storyBotMove` uses the Flock's lean). Tests: tally follows captures and promotion; each bloc's lean.
25. *(Built.)* The Flock: Motions and Sittings (`flockData.ts`). Tests per Motion. Boss balance run done: 2% slips, 42% first try, the Vote moves the rate 2 points.
26. *(Built.)* The Full Flock card (`story/fullFlock.ts`, a hidden card the match setup adds outside the loadout: `viktorExtra`). Tests: added at Madness 100, paused in boss fights, 10 extra Feathers; in the bible's Secret cards.
27. *(Built.)* Tower 5 screens: the Subtitles setting (Settings, Accessibility; off by default), coo lines through it, the Flock's boss strip (tally with badges, lean line, Bread square, Motion, Sitting), floor asides on the map, the programme at the Gallery Steps, Invite the Flock at the Bread Stall, the epilogue after the first win, tips, music ids. Rewards: The Ink Murmuration, The Sanctum board, the World Champion title; achievements World Champion, Quorum, Gerald Votes. Tower 5 opens after a Tower 4 clear, on the server too. Since built: the Full Flock board frame, the murmuration map, the Flock's portraits and the credits. Gerald's Crown (the Quorum reward) and the companion skins are unlockable. Still open: the Souls Farm and Pigeon Patron Trinkets (art and progression).

Audio tracks for each Tower (`tower-N`, `tower-N-battle`, three boss tracks) are added to `docs/audio/music-list.md` as each Tower's screens PR lands.

## 14. Later ideas (not in this plan)

- **Co-op runs:** two players share one run, taking turns as Viktor, or one plays and one drafts. Note only. Owner says solo for now.
- **Endless Gauntlet, Daily Runs, Puzzle Story:** on hold (owner decision).
- **Story clock:** Story is untimed. A timed option would open Speedrun Any% for Story pools.

## 15. Questions for the owner

Tower 1's questions are all answered (issue #298). See Owner decisions at the top.

Open questions for Towers 2 to 5. Each spec ends with its own list; these cover all of them.

1. **Run length.** Towers grow to 12, 13, 14 and 15 floors (about 50 to 100 minutes), with a mid-tower Perch and a second Roost. Is that the right amount longer? *(Answered: the owner asked for longer still. Since Dec 2026 new runs have 15 to 18 floors, about 75 to 110 minutes; see section 2.)*
2. **Difficulty curve.** Boss first-try targets for a decent player fall from 50 to 60% (Tower 2) to 35 to 45% (Tower 5). Is Tower 5 hard enough, or too hard?
3. **Boss names.** Ignatius Ledger (the Archivist, he), Hazel Moss (the Groundskeeper, she), the Diplomat (nameless, they). Keep?
4. **Story arc.** Each boss holds one piece of the World Championship, and the Flock is the flock that landed. Margaret casts the deciding vote at the end. Keep?
5. **Treaties and no Objection.** The Diplomat makes Viktor pick between two outcomes. Does that fit the no-Objection rule?
6. **Magnus.** *(Decided: build Magnus before Tower 5; Story wins over him count toward Giant Slayer. Built.)*
7. **Full Flock.** Tower 5 section 9 designs the secret card. Is that the effect you want?

## 16. Build plan

Small PRs, each with tests, each mergeable on its own. Game-core first, UI after. Builders take PRs in order inside a track; tracks can run side by side once PR 1 is merged.

### Track A: run core (game-core, no UI)

1. **Run state and seeds.** `packages/game-core/src/story/` with `RunState` (Tower, seed, floor, Composure, Feathers, loadout, relics, Madness). Pure reducers for "start run", "finish match", "end run". Tests: same seed gives the same state; Composure and run-end rules; Madness formula and cap.
2. **Node map generator.** Seeded map from a Tower's map rules, plus Tower 1's fixed first-run map. Tests: every node reaches the boss, first floor Match, Perch before boss, Roost limits, same seed same map, 1,000 seeds pass the rules.
3. **Loadout draft.** `DraftLimits` per Tower, pool from loadout, locked curses, fixed opponent cards, "already in play" for shared cards. Tests in `draft/rules.test.ts`.
4. **Rewards and the Roost.** Card reward offers (seeded, pool, Madness 51+ rule), Feathers table, shop stock and prices, sell and curse removal. Tests: prices, stock never offers owned or unbuilt cards, seeded stock.
5. **Events.** Data-driven events: text ids, choices, effects, conditions. Tower 1 event data. Tests: every effect applies, conditions hide choices, no event offers an unbuilt card.
6. **Relics.** Relic data and effects. Run-number relics first; then match relics (The Bent Pawn) as an engine hook. Tests per relic, including replay of a match with The Bent Pawn.
7. **Run record.** Record every run choice and rebuild the run from it. Tests: rebuild equals the live state after a scripted run.

### Track B: bosses (game-core, no UI)

8. **Boss framework.** Phases, triggers (round count, material lost, piece captured), announced effects, one-at-a-time. Tests: telegraph is always one full round, King never targeted, replay exact, no softlock with core rule 4.
9. **Pretend Rules, part 1.** The Floor Is Lava!, Bird Friends!, Queens Are Having Tea. Tests per rule, reusing the card code paths.
10. **Pretend Rules, part 2.** My Horse Can Fly, Pawns Can Dance, Freeze Tag, Margaret's Turn. Tests per rule.
11. **The Prodigy.** Boss data, phases, schedule, fixed cards, Margaret. Tests: phase changes, Margaret captured triggers phase 3, fixed cards cannot be dropped.
12. **Boss balance.** Add a boss mode to the balance harness. Run it, write results to `docs/balance-report.md`, tune numbers in the spec.

### Track C: content and UI

13. **Story menu card and match mode fix.** Story card on the main menu, New Run records `quick`, Tower Walker counts real Story matches only. Tests: achievement counting.
14. **NPC opponents for Tower 1.** Profiles, fixed loadouts, chat lines. Tests: loadouts pass conflict checks.
15. **Run map screen.** Map, node icons, path choice, Composure, Feathers, Madness. Phone and desktop.
16. **Event, Roost and Perch screens.** Using `DialogueBox` for scenes.
17. **Loadout mode on the Draft screen.**
18. **Boss match UI.** Pretend Rule banner, marked squares, phase banners. Graphic artist and animator review; Reduce Motion respected.
19. **Story dialogue.** Script lines from `tower-1.md` wired to scenes, matches and the boss.
20. **Story tutorial.** Tower 1 beats in `tutorial.ts` on the new screens. Tests like `tutorial.test.ts`.
21. **Save and resume runs.**
22. **Run end screen, Prestige and the first Redemption Tree.**
23. **Story achievements and replays grouping.**

Each UI PR runs the contrast audit and is checked at phone (392×800) and desktop (1300×850) sizes. Each rules PR runs the rules-keeper and reviewer agents before merge.
