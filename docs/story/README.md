# Story Mode: Roguelike Runs Through the Towers

**Status:** Design. Nothing in this folder is built yet.
**Issue:** #298
**Related:** [GDD sections 2 and 5](../gdd.md) · [Tower 1 spec](tower-1.md) · [Modifier Bible](../modifier-bible.md) · [Characters](../characters.md) · [Art Direction](../art-direction.md)

## Owner decisions

These are final. Everything else in this folder is a default the build can change with the owner's OK.

- Story Mode is made of **roguelike runs**. The Viktor Crumb premise stays.
- **Every Tower and every boss has a strong theme.** The theme shapes its modifiers, events, board look, music mood and dialogue.
- **Tower 1's boss, the Prodigy, is a kid who loves birds,** has a wild imagination and ignores the rules of chess. Margaret, the Prodigy's pigeon, belongs in this fight.
- **Solo only for now.** Co-op is a later idea (see Later ideas).
- **Extra modes are on hold.** Endless, Puzzle Story and Daily Runs are not in this plan.

## Premise

Viktor Crumb was the most feared grandmaster in the world, unbeaten for eleven years. At the World Championship a flock of pigeons landed on the board and he made the wrong move. He lost everything.

Years later he buys a strange board at a flea market. It coos. When he places a piece on it, the pigeons come. To win his title back, Viktor must climb five Grandmaster Towers. Each Tower is one run. Each Tower ends with a boss.

Tone rule (GDD 2): Viktor takes chess desperately seriously. Everyone else treats the chaos as normal. The joke is the gap.

## 1. Run structure

A run is one climb of one Tower. It takes 20 to 40 minutes.

1. **Pick a Tower.** Tower 1 is open from the start. Beating a Tower's boss once opens the next.
2. **Run start.** Viktor has 3 Composure, 10 Feathers, no relics and an empty loadout. He picks 1 free card from 3 offered.
3. **Climb.** The map shows every floor. Viktor picks one node per floor along the paths.
4. **Matches.** Before each match he chooses which owned cards to bring. After a win he picks 1 of 3 new cards, or skips for Feathers.
5. **Boss.** The top floor is the boss. The boss has fixed modifiers that cannot be banned and a boss mechanic.
6. **Run end.** Win or lose, Viktor earns Prestige Tokens. Feathers, cards and relics are lost. Unlocks stay.

### When a run ends

- **Composure** is Viktor's life total. It starts at 3 (max 3).
  - A loss costs 1 Composure. A draw costs nothing but pays half the Feathers.
  - At 0 Composure the run ends.
  - Losing to the boss ends the run, whatever Composure is left.
  - A draw against the boss costs 1 Composure and replays the boss match once with a new seed. A second draw counts as a loss.
- **Resigning** a match counts as a loss.
- **Abandon run** is always in the pause menu. It ends the run and pays Prestige for the floors cleared.

Composure is new. It is not in the GDD's run loop, which never said how a run is lost. It ties to Viktor's portrait state "Composed". See Questions for the owner.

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

- A Tower has a fixed number of floors. Tower 1 has 8 (7 plus the boss). Later Towers have 10 to 12.
- The first floor is always a Match. The floor before the boss is always a Perch. The top floor is the boss.
- Each floor has 2 or 3 nodes. Each node links to 1 or 2 nodes on the next floor. Every node can reach the boss.
- At most one Roost per map, except where a Tower fixes a second one. No Roost or Perch on two floors in a row.
- Tough Matches start on the middle floor or later.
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
- **Losing cards:** selling at the Roost, some event choices.
- **Curses** in the loadout are **always** brought to every match. They cannot be left out. They still add their points to the budget, as in the normal draft. This is the cursed bargain: points now, a drawback every match until removed.

### Each Tower has a card pool

A Tower only offers cards that fit its theme, plus a small shared core of simple cards. The pool is listed in each Tower's spec. Only cards marked **Built** in the bible are ever offered. Prestige can add cards to every pool (section 7).

### How story reuses the draft

Before each match the **Draft screen** opens in a new **Loadout** mode. The rules are the existing draft code (`packages/game-core/src/draft/rules.ts`) with different inputs:

| Draft input | New Run vs bot (today) | Story (planned) |
|---|---|---|
| Pool | Every built card | The cards in Viktor's loadout |
| Who picks | Alternating, player first | Viktor only. The opponent's cards are fixed. |
| Budget, count, per category | `STANDARD_LIMITS` (8, 5, 2) | The Tower's `DraftLimits` |
| Pre-picked | Nothing | Every curse in the loadout, locked in |
| Match conflicts | Enforced | Enforced. A shared card that clashes with the opponent's cards is greyed out with the reason. |
| Shared cards | Only one player may draft each | Same. If the opponent has the card, Viktor's copy is greyed out: "Already in play". |
| Random button | Fills the budget | Removed. Story picks are deliberate. |

| Tower | Budget | Max cards | Max per category |
|---|---|---|---|
| 1 | 6 | 3 | 2 |
| 2 | 8 | 4 | 2 |
| 3 | 9 | 4 | 2 |
| 4 | 10 | 5 | 2 |
| 5 | 12 | 5 | 2 |

The GDD said "8 points, grows with the Tower". Tower 1 starts at 6 because it is the tutorial and opponents there bring 2 to 5 points. See Questions for the owner.

The opponent's cards are hidden on the map, and shown on the Draft screen once the match is chosen. A Perch preview or the Toy Telescope relic shows them on the map, before Viktor picks a path.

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
| Margaret's Feather | Once per match, cancel one pigeon interference: a Gerald landing, a flock landing or a pigeon hop. In a boss fight it also gives one extra Objection (section 8). |
| The Crumpled Draw Offer | Once per run, a lost match (not a boss match) counts as a draw instead. Then the relic is used up. |

Tower relics are in each Tower's spec.

## 6. The Madness Meter

Madness tracks how cursed Viktor's run is.

- **Madness = (total curse rating of curses in the loadout) × 10, capped at 100.** The GDD says "active modifiers". In a run, every loadout curse is active in every match, so the two agree.
- Madness changes only between matches, when the loadout changes. It is shown on the map and on Viktor's portrait.
- The five states and their looks are in art direction sections 2.3, 10 and 11: Composed, Unsettled, Unravelling, Lost, Full Flock. Madness never makes a piece or a legal move harder to read.
- **Dialogue:** every story line Viktor speaks has a Composed version. Key lines also have an Unravelling (51+) version. Writers can add more, but a missing version falls back to Composed.
- **Hidden cards:** at 51+ Madness, card rewards may offer one card from outside the Tower's pool (any built card). This is how a cursed run gets stranger.
- **Full Flock (100):** the secret "Full Flock" card triggers in every match until Madness drops. It is designed in a later Tower (Tower 5 is its home). Until it is designed, Madness caps its effects at Lost and shows the Full Flock look only.

## 7. Prestige and the Redemption Tree

Prestige Tokens are the meta currency. They are never lost and cannot be bought with money (GDD 10, iron rule).

| Earned for | Tokens |
|---|---|
| Each floor cleared | 1 |
| Each Tough Match won | 1 extra |
| Beating the boss | 5 |
| First clear of a Tower | 5 extra |

A Tower 1 run pays about 3 to 16 tokens.

Tokens buy nodes on the **Redemption Tree** (GDD 5). The first version of the tree is small, two nodes per branch, so it ships with Tower 1:

| Branch | Node | Cost | Effect |
|---|---|---|---|
| Tactician | Opening Theory | 10 | Pick your free starting card from 4, not 3. |
| Tactician | Deeper Pockets | 25 | +1 draft budget in every Tower. |
| Survivor | Thick Skin | 15 | Start runs with 4 Composure (max 4). |
| Survivor | Sweeping Up | 20 | Curse removal at the Roost costs 10 fewer Feathers. |
| Flock Whisperer | Bread in Pocket | 10 | Start runs with 25 Feathers. |
| Flock Whisperer | Familiar Faces | 25 | Unlock a Tower-themed starting relic choice (pick 1 of 2 at run start). |

Later Towers add deeper nodes. The tree screen replaces the "Redemption Tree" placeholder when it ships.

## 8. Bosses

Every boss uses one shared **boss framework** in game-core. A boss is:

- A **bot engine and depth** (Pigeon at a set depth until Magnus ships).
- **Fixed modifiers** that cannot be banned and that are listed on the Draft screen.
- A **boss mechanic**: a script that runs on round counts and board facts, split into **phases**.

### Fairness rules for every boss

A boss mechanic is held to the bible's core rules and design rules like any card. On top of that:

1. **Telegraphed.** Every boss effect is announced at least one full round before it happens, with a banner, an icon and the affected squares or pieces marked.
2. **One at a time.** At most one boss effect is active at once.
3. **The King is sacred.** No boss effect may capture, move, hold or hide either King.
4. **Seeded.** All boss choices use the game's seeded random source. A replay rebuilds the fight exactly.
5. **Viktor can push back.** Each phase gives Viktor one **Objection**. When an effect is announced, he can object to cancel it. Objecting is free and does not use his move. Unused Objections do not carry over to the next phase.
6. **Phases are readable.** A phase changes at the start of a round, with a short dialogue line and a banner. Nothing else happens on that round.
7. **Pillar 2.** With a fair loadout, a better player should still beat the boss more often. Each boss gets a balance harness run before it ships.

The Objection name is a nod to Viktor's tournament years. Each boss has its own name for its effects (the Prodigy calls them Pretend Rules).

## 9. Opponents and bots

Regular opponents are story characters (NPCs) that run on the existing bots.

| Bot | Status | Used for |
|---|---|---|
| Egg | Built | Tower 1 first floor |
| Chick | Built | Tower 1 Matches |
| Pigeon (depth 1 to 3) | Built | Tower 1 Tough Matches and boss; most of Towers 2 to 3 |
| Magnus | Planned (`available: false`) | Towers 4 and 5, later bosses |

- Each NPC is an `npc:<id>` opponent profile (`game/src/opponents.ts` already allows this) with a name, portrait, tagline, a bot engine and depth, and a **fixed loadout**.
- Fixed loadouts follow the same conflict rules as drafts. A test checks every NPC loadout against the draft's conflict list.
- Bots never draft in Story. They do not need new draft logic.
- NPC chat lines use the existing bot chat system (`game/src/botChat.ts`), with the `npc` dialogue theme.
- Each Tower's spec names which bot runs each NPC. Difficulty climbs inside a Tower by bot and depth, not by giving opponents more cards than Viktor can afford.

## 10. Achievements

The achievement system already knows a `story` scope (`packages/game-core/src/achievements/data.ts`).

**Fix needed first.** Today the menu's Play button (New Run vs bot) records matches as `matchMode: 'story'`, so **Tower Walker** (`ach_story_runner`, "Play 5 Story matches") counts quick bot games. When Story ships, New Run must record `quick`, and only real Story matches count for Tower Walker. Players keep progress they already earned.

New achievements for Story (names in the same pun style):

| ID | Name | Goal |
|---|---|---|
| `ach_story_runner` | Tower Walker | Play 5 Story matches. (Exists. Counting fixed as above.) |
| `ach_tower_1` | Bird-Approved | Beat the Prodigy. |
| `ach_objection_overruled` | Objection Overruled | Beat a boss without using an Objection. |
| `ach_margaret_respected` | Professional Courtesy | Beat the Prodigy without capturing Margaret. |
| `ach_composed` | Perfectly Composed | Clear a Tower with Madness at 0 the whole run. |
| `ach_full_flock` | Full Flock | Reach 100 Madness in a run. |
| `ach_crumb_hoarder` | Crumb Hoarder | Hold 100 Feathers at once. |
| `ach_first_run` | The Long Way Up | Finish a run, win or lose. |

Each needs a fact in `facts.ts` and a rule in `rules.ts`, with tests, like the existing ones.

## 11. Replays and saves

**Replays exist** (`packages/game-core/src/replay`). A match is kept as its seed, its cards and every action, then played again through the engine.

- Every Story match saves a replay like a bot match does. The record adds the run id, the floor and the opponent id, so the Replays list can group a run's matches.
- Boss mechanics, Pretend Rules and match relics live in game-core and use the seed, so replays rebuild them. **Objection** is a new replay action (`{ t: 'object' }`).
- A **run record** keeps the run seed and every run choice: path, card picks, event choices, purchases. Replaying a run record rebuilds the run's state exactly. This is what a "run summary" screen reads.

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
| Replays | Match replays built | Run id on records, Objection action, run record |
| Saved games | Saved bot games resume | Run save and resume |
| Main menu | Play card says "Play a bot" | A Story card |
| Run map, events, Roost, Perch | Nothing | All |
| Feathers, Composure, Madness, relics | Madness tints are specced in art direction only | All |
| Boss framework, the Prodigy | Nothing | All |
| Prestige, Redemption Tree | Nothing | All |
| Balance harness | Bot vs bot per card | A boss mode |

## 13. Towers 2 to 5: theme sketches

Short sketches only. Each gets its own spec before it is built. The bosses and themes are the GDD's, unless the owner changes them.

### Tower 2: The Clocktower
- **Theme:** time. Everything is late, early or already happened.
- **Boss: The Archivist.** An elderly pigeon-fancier behind stacks of chess books who plays every game as if it was already played. **Mechanic sketch, "It Is Written":** each phase he shows his next three moves in advance and plays them if they are still legal. If Viktor forces him off script, he is rattled and the next script is shorter. Objection strikes out one written move.
- **Card lean:** 50 First Moves, Ctrl+Z, Bullet Time, Tide Goes In, Night Shift, Speedrun Any% (only if Story gets a clock).
- **Events:** a stopped clock, a library fine due in 1987, a pigeon delivering yesterday's newspaper.
- **Board look:** brass, clock-face frame ring, the round count shown as an hour hand.
- **Music mood:** harpsichord over a slow tick that drifts out of time.
- **Dialogue taste:** *Archivist:* "You will play knight to f3." *Viktor:* "I was going to." *Archivist:* "Yes."

### Tower 3: The Fungal Board
- **Theme:** growth and rot. The board is alive.
- **Boss: The Groundskeeper.** Gardening apron over formal wear, calm about the mold. **Mechanic sketch, "Pruning Season":** each phase a hedge grows across one marked line and the boss prunes one hedge elsewhere. Hedges block like statues and never touch a King.
- **Card lean:** The Cordyceptic Spread, This Is My Swamp, Crop Circles, The Factory Must Grow, The Roomba, Hatchery.
- **Events:** compost day, a pigeon nesting in the potting shed, a prize marrow.
- **Board look:** moss on the frame, damp tiles, spores that never cover a piece.
- **Music mood:** low woodwinds and slow drips.
- **Dialogue taste:** *Groundskeeper:* "Don't step on the bishops. They've only just come up."

### Tower 4: The Mirror Palace
- **Theme:** information. Fog, masks, lies and deals.
- **Boss: The Diplomat.** Bows before every move. Face hidden, hands always visible. **Mechanic sketch, "Terms":** each phase the Diplomat offers a deal on screen (for example, "I return your rook; you lose castling"). Accepting or refusing are both shown with their exact cost. Objection rejects terms without the refusal cost.
- **Card lean:** fog cards (It's Dark And I'm Scared, Sus, Poker Face, Shell Game, Masquerade, Camouflage). Tower 1 has no fog cards, so fog is new here.
- **Events:** a masked ball, a forged invitation, a pigeon ambassador.
- **Board look:** mirrored frame, cool tones, fog stays the only cyan and teal (art direction 2.5).
- **Music mood:** string quartet in a ballroom, one instrument always slightly out of view.
- **Dialogue taste:** *Diplomat:* "A small concession. Your dignity, for my bishop." *Viktor:* "Absolutely not." *Diplomat:* "Noted."

### Tower 5: The Pigeon Sanctum
- **Theme:** pure absurd chaos. Every category at once.
- **Boss: The Flock.** Twelve pigeons in a grid, voting on every move (names in [characters.md](../characters.md)). One is Gerald. **Mechanic sketch, "The Vote":** the board shows the live tally. Each phase a bloc of voters with a known lean (aggressive, cowardly, bread-focused) takes the majority. Objection recounts one vote.
- **Card lean:** any built card. Full Flock lives here.
- **Events:** the council meets, a breadcrumb trail, a pigeon who claims to be Viktor's opponent from the World Championship.
- **Board look:** feathers on every surface, iridescent sheen, the Full Flock look by default.
- **Music mood:** a choir of coos, played completely straight.
- **Dialogue taste:** *The Flock:* "Coo." *Viktor:* "Is that a yes?" *Gerald:* (abstains)

## 14. Later ideas (not in this plan)

- **Co-op runs:** two players share one run, taking turns as Viktor, or one plays and one drafts. Note only. Owner says solo for now.
- **Endless Gauntlet, Daily Runs, Puzzle Story:** on hold (owner decision).
- **Story clock:** Story is untimed. A timed option would open Speedrun Any% for Story pools.

## 15. Questions for the owner

1. **Losing a run:** is Composure (3 lives, boss loss ends the run) the right fail rule?
2. **Tower 1 budget:** 6 points and 3 cards, or keep the GDD's 8?
3. **The Prodigy's name and pronouns:** this spec calls the Prodigy **Wren**, age 8, and uses *they*. Keep, or pick another name or pronouns?
4. **Tower 2 to 5 bosses:** keep the GDD's four bosses, or retheme them like the Prodigy?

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

8. **Boss framework.** Phases, triggers (round count, material lost, piece captured), announced effects, one-at-a-time, Objection as a game action and replay action. Tests: telegraph is always one full round, King never targeted, replay exact, Objection cancels and is not a move, no softlock with core rule 4.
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
18. **Boss match UI.** Pretend Rule banner, marked squares, Objection button, phase banners. Graphic artist and animator review; Reduce Motion respected.
19. **Story dialogue.** Script lines from `tower-1.md` wired to scenes, matches and the boss.
20. **Story tutorial.** Tower 1 beats in `tutorial.ts` on the new screens. Tests like `tutorial.test.ts`.
21. **Save and resume runs.**
22. **Run end screen, Prestige and the first Redemption Tree.**
23. **Story achievements and replays grouping.**

Each UI PR runs the contrast audit and is checked at phone (392×800) and desktop (1300×850) sizes. Each rules PR runs the rules-keeper and reviewer agents before merge.
