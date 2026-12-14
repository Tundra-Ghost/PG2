# Tower 1: The Beginner's Gauntlet

**Status:** Built. Tower 1 is playable start to end, and the server checks Tower 1 runs with `verifyStoryRun`.
**Issue:** #298
**Related:** [Story README](README.md) · [GDD section 2](../gdd.md#2-story-and-narrative) · [Modifier Bible](../modifier-bible.md) · [Characters](../characters.md)

Tower 1 is the first run and the tutorial. It must teach every run system once, stay gentle, and still be funny for a player who already knows chess.

## 1. Theme

**Setting.** An old school bell tower that now hosts the **Saturday Juniors** chess club. Eight floors of folding tables, nap mats, juice boxes and crayon drawings. The belfry at the top is where the pigeons live, and where the Prodigy plays.

**The idea.** Viktor, the most serious man in chess, has to climb through a room full of children who do not take chess seriously at all. At the top waits the one child who takes birds more seriously than Viktor takes chess.

**The theme shapes everything:**

| Part | How the theme shows |
|---|---|
| Modifiers | Simple, playful cards: pigeons, eggs, sideways pawns, sneezes, a statue of Gerald. No fog cards (fog is Tower 4's theme). |
| Events | Show and tell, nap time, a lost property box, crayon rules on the wall, the window where the pigeons watch. |
| Opponents | Club kids and their coach, each with one clear gimmick card. |
| Board look | The game's blue and white palette with a crayon layer: doodled stars and birds in the board frame margins, a gold star sticker on the move list. Crayon marks never touch squares or pieces. The boss board is the belfry: wooden beams above the frame with pigeons sitting on them. |
| Music mood | A toy piano and music box playing a calm classical theme, slightly too slow. In the belfry: the same theme with soft coos on the beat and a bell that rings once per phase change. |
| Dialogue | Children speak with total confidence about things that are not true. Viktor corrects them. Nobody listens. |

## 2. Run settings

| Setting | Value |
|---|---|
| Floors | 10 (9 plus the boss); 8 on the teaching map and on runs started before Dec 2026 |
| Viktor's colour | Always White |
| Draft limits | Budget 8, max 3 cards, max 2 per category |
| Starting Composure | 3 (max 3) |
| Starting Feathers | 10 |
| Starting card | Pick 1 of 3 from the Tower 1 pool (no curses) |
| Bots | Egg, Chick, Pigeon at depth 1 and 2 |
| Clock | None |

### Tower 1 card pool

Only these cards are offered in Tower 1 (plus Madness 51+ extras, see README section 6). Costs are the bible's Balance summary values today.

| Category | Cards |
|---|---|
| A Board | Monument To Gerald (1), The Birds (2), Vent Tiles (2), Winter Is Coming (2), This Is My Swamp (2) |
| B Cursed | Bless You (-1, curse 1), Conscientious Objector (-1, curse 1), Distracted Piece (-2, curse 2, events only) |
| C Abilities | Retaliatory Swipe (3), I've Been Waiting For This (2), Wonderbread (3), Freaky Friday (3), Did I Do That? (3) |
| E Armies | Lawrence Of Arabia (1), Twin Telepathy (2), Hopscotch (3), Crab Rave (3), Hatchery (4, Roost and events only) |
| D Fog | None |

## 3. Node map

### Longer map (runs from Dec 2026)

New runs (`RunRecord.mapRules: 2`, [design](../design/story-longer-towers-and-upgrades.md)) have 10 floors. The first-run teaching map stays at 8. The floor numbers in this section are the short map's. On the long map:

| Short map | Long map |
|---|---|
| Floors 1 to 4 (Tuck Shop on 4) | The same |
| (added) | Floor 5 open, floor 6 a Perch |
| Floors 5 and 6 | Floors 7 and 8 |
| Perch on 7, boss on 8 | Perch on 9, boss on 10 |
| Tough Matches on 4 to 6, at most 2 | 4 to 8, at most 3 |
| Margaret Is Watching on 5 or 6 | 7 or 8 |

### First run ever: the fixed teaching map

The first Tower 1 run uses this map, so each system is met once, in order. Floors with two nodes let the player choose a path.

From floor 5, Bartholomew leads to both floor 6 nodes and Coach Plover leads to Daisy only, so no two paths cross on the map (#1064; `RunRecord.teachingLinks` 2). Runs started before this keep every link.

| Floor | Nodes | Teaches |
|---|---|---|
| 1 | Match: Toby | The map, the loadout draft, a first match |
| 2 | Flock Event: Welcome to Saturday Juniors | Events and choices |
| 3 | Match: the Twins **or** Flock Event: Gerald Wants In | Paths; curses and Madness (if Gerald is chosen) |
| 4 | The Roost | Shopping, selling, curse removal |
| 5 | Match: Bartholomew **or** Tough Match: Coach Plover | Tough Matches and relics |
| 6 | Flock Event: Margaret Is Watching **or** Match: Daisy | Boss foreshadowing |
| 7 | The Perch | Resting and previews |
| 8 | Boss: The Prodigy | The boss framework and Pretend Rules |

### Later runs: seeded map

After the first run, the map is generated from the run seed using README section 2's rules, with these Tower 1 settings:

- Floor 1 is a Match against Toby or the Twins. Floor 7 is the Perch. Floor 8 is the boss.
- Floor 4 always has a Roost as one of its nodes (the tuck shop is on the fourth floor).
- Tough Matches only on floors 4 to 6. At most 2 per map.
- Margaret Is Watching appears at most once, on floors 5 or 6.

## 4. Matches and opponents

All regular opponents play Black. Their cards are fixed. Each has one gimmick, shown on the Draft screen with the card.

| Opponent | Who | Bot | Fixed cards | Points | Where |
|---|---|---|---|---|---|
| **Toby**, age 6 | Has brought a toy dinosaur. Insists it is a pigeon. | Egg | Monument To Gerald | 1 | Floor 1 |
| **Priya and Pim**, the Twins, age 7 | Finish each other's moves. | Chick | Twin Telepathy | 2 | Match |
| **Bartholomew Finch**, age 9 | Hall monitor. Very strict about rules he made up. | Chick | Wonderbread, Bless You | 2 | Match |
| **Daisy**, age 5 | Taught her pawns to dance. | Chick | Crab Rave | 3 | Match |
| **Oliver**, age 10 | Has read one chess book. Quotes it. | Pigeon, depth 1 | Did I Do That? | 3 | Match, floor 4+ |
| **Coach Dorothy Plover** | Runs the club. Kind, firm, unbeatable at snap. | Pigeon, depth 2 (first run: 20% slips) | Winter Is Coming, Retaliatory Swipe, Wonderbread (first run: Winter Is Coming, Wonderbread) | 8 (first run: 5) | Tough Match |
| **Pigeon**, Street Theory Grandmaster | Came in through the window. Nobody stopped him. | Pigeon, depth 2, 6% slips | The Birds, Hopscotch, Lawrence Of Arabia | 6 | Tough Match |

**First run:** Coach Plover goes easy on the teaching map. She brings only Winter Is Coming and Wonderbread, and about 1 move in 5 is a random legal move. The playtest (#347) lost to her twice on a first run.

**Rewards:** Matches pay 20 Feathers and a pick of 1 of 3 cards from the pool. Tough Matches pay 30 Feathers, a card pick and a pick of 1 of 2 relics.

## 5. Flock Events

Each event is a short scene in the dialogue box with 2 or 3 choices. Every choice shows its exact effect before it is picked ("Gain Distracted Piece (curse 2). Gain 30 Feathers."). Choices that cannot be paid for are greyed out with the reason.

### Welcome to Saturday Juniors (fixed, floor 2 of the first run)
Coach Plover hands Viktor a name sticker and a felt pen.
- **Write "Viktor Crumb, Grandmaster".** Pick 1 of 3 cards. *Plover:* "Lovely. Very long."
- **Write "Viktor".** Gain 15 Feathers. *Plover:* "Nice to meet you, Viktor. Juice is on the table."

### Gerald Wants In
Gerald taps on the window with one claw. He has been there a while.
- **Let him in.** Gain Distracted Piece (curse 2). Gain 30 Feathers. *Viktor:* "He will sit on my pieces." *Gerald:* (sits on the windowsill, then on Viktor's sleeve)
- **Feed him.** Pay 10 Feathers. Gain Monument To Gerald. *Viktor:* "They will build him a statue for this."
- **Close the curtain.** Nothing happens. *Viktor:* "Good."

### Show and Tell
A boy holds up a rock. He says it is a pigeon egg. It is a rock.
- **Clap politely.** Gain 10 Feathers.
- **Explain the Sicilian Defence.** Gain a random 2-point card from the pool. The children leave one by one.
- **Show your old tournament badge.** Gain 1 Composure. *Child:* "Is it chocolate?" *Viktor:* "It is not chocolate."

### Crayon Rules on the Wall
Someone has drawn new chess rules on the wall in crayon. They are signed "W".
- **Read all of them.** Gain Crab Rave. Gain Conscientious Objector (curse 1). *Viktor:* "Rule 4: pawns may dance. Rule 5: one pawn is a pacifist. Rule 6: no." (This foreshadows the boss.)
- **Wash the wall.** Pay 10 Feathers. Remove 1 curse. Only shown if Viktor has a curse.
- **Leave it.** Nothing happens.

### Bird Watching Window
Thirty pigeons stand in a line on the ledge, looking in.
- **Feed them.** Pay 15 Feathers. Gain Hatchery.
- **Count them.** Gain 1 Composure. *Viktor:* "Thirty. There are thirty. That is fine."
- **Close the window.** Gain 5 Feathers. *Pigeons:* (they do not leave)

### Lost Property Box
A cardboard box: one mitten, a juice box, a wooden pawn bent at the neck.
- **Take the bent pawn.** Gain The Bent Pawn. Gain Bless You (curse 1). *Viktor:* "It is dusty." (He sneezes.)
- **Take the juice box.** Gain 1 Composure.
- **Hand it in.** Gain 15 Feathers. *Plover:* "Thank you, Viktor. Nobody ever hands it in."

### Margaret Is Watching
A grey pigeon sits on the stairs. She has a small name tag: MARGARET, 1,400. She looks at Viktor's pieces, then at Viktor.
- **Bow.** Gain Margaret's Feather. *Margaret:* (bows back, very slightly)
- **Ignore her.** Gain 20 Feathers. In the boss fight, Margaret's first hop comes one round earlier. *Margaret:* (writes something down)

### Nap Time
Everyone lies down on mats. The lights go low.
- **Rest.** Gain 1 Composure.
- **Study.** The next match's opponent cards are shown on the map. Gain 10 Feathers. *Viktor:* (studies by the light of the exit sign)

## 6. The Roost: the Tuck Shop

On floor 4 a pigeon in a paper hat runs the tuck shop. It does not speak. It points.

| Item | Price |
|---|---|
| 3 cards from the Tower 1 pool (never curses, never owned cards) | 1 pt: 15 · 2 pt: 22 · 3 pt: 30 · 4 pt: 38 Feathers |
| 1 relic from the Tower 1 relic pool | 40 Feathers |
| Remove a curse | 25 Feathers, +10 each time in the same run |
| Juice box: recover 1 Composure | 30 Feathers |
| Sell a card | Gain 10 Feathers. Curses cannot be sold. |

Stock comes from the run seed. Bought items are gone until the next Roost.

## 7. Relics

Tower 1 relics. The core relics (The Bent Pawn, Margaret's Feather, The Crumpled Draw Offer) are in README section 5 and can also appear here.

| Relic | Rule | Where |
|---|---|---|
| Gold Star Sticker | +5 Feathers for every match you win. | Roost, Tough Match |
| Lunchbox | The first non-curse card you bring to each match costs 1 point less (minimum 0). | Roost, Tough Match |
| Toy Telescope | Opponent cards are always shown on the map. | Roost, Tough Match |
| Nap Mat | The Perch's "recover Composure" option recovers 2. | Roost, Tough Match |
| Crayon of Truth | Boss effects are announced two rounds ahead instead of one. | Tough Match only |
| Bottle of Glue | The first time each match a piece of yours would be frozen or held (Winter, Gerald, Freeze Tag), it is not. | Roost, Tough Match |

## 8. The boss: the Prodigy

### Who they are

**Wren, the Prodigy**, age 8. Loves birds more than anything, including chess. Has a wild imagination and does not believe the rules of chess apply to them. They are not being mean. They just think the game is better this way. They play with Margaret, their pigeon, who is rated 1,400 and takes the game very seriously.

The name Wren, age 8 and the pronoun *they* are owner decisions.

- **Portrait:** an 8-year-old in oversized formal wear covered in bird badges, a crayon behind one ear, binoculars round their neck. Bright, delighted face. Margaret sits on the board, concentrating.
- **Margaret:** a grey pigeon with a small name tag. She never speaks. Her lines are stage directions. She is the only one in the belfry who agrees with Viktor about anything, and she would never say so.

### Setup

| Setting | Value |
|---|---|
| Bot | Pigeon at depth 2, with a 10% seeded slip: about 1 move in 10 is a random legal move (`WREN_SLIP`). See [balance-report.md](../balance-report.md). |
| Colour | Wren plays Black |
| Fixed cards | Hatoful Gambit (Wren's knights become Pigeons). The Pigeon that starts on g8 is **Margaret** and has a nameplate. |
| Boss mechanic | **Make-Believe**: Pretend Rules, in three phases |
| Viktor's draft | Normal Tower 1 limits. Cards that conflict with The Floor Is Lava or The Birds are greyed out ("Wren's birds are using these squares"). Viktor's own copy of The Birds is greyed out for the same reason. |

### Make-Believe: Pretend Rules

Wren invents a new rule every few rounds. A Pretend Rule is a short, fixed effect drawn from a deck of 7, mostly reusing existing card code. Each one is drawn on a crayon card in the banner.

How a Pretend Rule works:

1. **Announce.** At the end of a round, Wren shouts the rule. The banner shows its name, the crayon icon and how long it lasts. Affected squares or pieces are marked on the board.
2. **Wait one full round.** Viktor sees it coming and can prepare. He cannot cancel it.
3. **Start.** The rule starts at the beginning of the next round and runs for its listed length. Then it ends with a short "The end!" line.
4. **One at a time.** A new rule is never announced while one is active. The same rule never comes twice in a row.

| Pretend Rule | Effect | Lasts | Reuses |
|---|---|---|---|
| **The Floor Is Lava!** | 3 empty squares on ranks 3 to 6 become Lava. A piece that lands there is lost, either colour. Kings are immune. | 2 rounds | The Floor Is Lava tiles |
| **Bird Friends!** | A flock lands on an empty 2×2 area of ranks 3 to 6. Nothing can land on or cross it. | 2 rounds | The Birds |
| **Queens Are Having Tea** | Neither Queen can capture. They still move and still give check. | 2 rounds | Conscientious Objector's capture block |
| **My Horse Can Fly** | One of Wren's Pigeons, named on the banner, may move like a rook on Wren's next move, and can capture. | Wren's next move | Did I Do That? |
| **Pawns Can Dance** | Wren's pawns may also step one square sideways onto an empty square. | 2 rounds | Crab Rave |
| **Freeze Tag** | One of Viktor's pieces (never the King or a pawn), marked on the banner, is "It" and cannot move for 1 of Viktor's moves. It still gives check. It cannot be shooed. | 1 of Viktor's moves | Gerald's hold |
| **Margaret's Turn** | Margaret announces a hop square now, and hops at the start of the rule. | Margaret's hop | Hatoful Gambit hop |

Rule details:

- All choices (squares, the named Pigeon, the frozen piece) come from the seeded random source when the rule is announced, and are shown then. They never change between the announcement and the start.
- Lava and the flock only use empty squares when announced. If a piece moves onto a marked square before the rule starts, that square is swapped for another empty square in the same area, as The Floor Is Lava does today.
- **Freeze Tag** picks only a piece that has a legal move at the time it is announced. If Viktor would have no legal moves, core rule 4 applies as normal.
- **My Horse Can Fly** and **Margaret's Turn** are skipped (and another rule drawn) if the Pigeon they need is gone. **Freeze Tag** is skipped the same way if Viktor has no piece it may pick.
- Margaret's hop follows Hatoful Gambit: it never takes a King or leaves a King in check, and if the square is no longer safe she stays put.

### No Objection

The owner removed Objection. Viktor cannot cancel a Pretend Rule. The fight is balanced for that instead:

- Every rule is announced a full round ahead, with its squares or pieces marked.
- Rules are short (at most 2 rounds) and come less often than in the first draft of this spec.
- Lava, Bird Friends and Tea bind Wren's pieces too.
- Freeze Tag holds one piece for one move and never picks a pawn or the King.
- Margaret's Feather cancels one of Margaret's regular Hatoful hops in the fight. It never cancels a Pretend Rule, Margaret's Turn included.

### Phases

Material lost is counted with standard values: pawn 1, knight, bishop and Pigeon 3, rook 5, queen 9.

| Phase | Name | Starts | Pretend Rules | Deck |
|---|---|---|---|---|
| 1 | Let's Play Pretend | Round 1 | First announced at the end of round 4, then every 7 rounds | The Floor Is Lava!, Bird Friends!, Queens Are Having Tea, Pawns Can Dance |
| 2 | Margaret's Game | Wren has lost 8+ points, or Margaret is captured in phase 1, or round 16 | Every 6 rounds. Margaret's own Hatoful hop comes every 4 rounds instead of 5. | All 7 |
| 3 | Everybirdy, Help! | Wren has lost 16+ points, or Margaret is captured in phase 2, or round 30 | Every 5 rounds, each lasting at most 2 rounds | All but Margaret's Turn (and My Horse Can Fly if no Pigeon is left) |

- If the Margaret Is Watching event was ignored, Margaret's first hop in phase 1 comes one round earlier.
- **Capturing Margaret** is allowed. She flies up to the beams and watches from there. It moves the fight on one phase at once (phase 1 to 2, or 2 to 3), only once per fight. This is a real choice: win material, but face a faster phase. (Changed after the #347 playtest: it used to start phase 3 at once, which skipped phase 2 in most games.)
- A phase can only move forward. If two triggers fire together, it goes to the higher phase.

### Built (game-core)

Make-Believe is built in `packages/game-core/src/story/boss/` (`prodigy.ts`, data in `prodigyData.ts`). It runs as a hidden card on Black, after Hatoful Gambit: `prodigyCards()` gives Wren's side of a match record, so replays rebuild the fight. Build readings:
- A rule is announced at the start of White's turn that follows the end of the round, and starts at the start of a later round (1 round of warning, 2 with Crayon of Truth).
- "Wren has lost N points" counts Wren's material on the board against the starting 39. A promoted pawn counts as its new piece.
- The phase 2 hop schedule (every 4 rounds) and the ignored-Margaret shift (one round early) apply to all of Wren's Pigeons, not only Margaret. Margaret's Feather stops only Margaret's regular hops.
- Lava never lets a piece land there if losing it would leave its own King in check.
- A rule whose target is gone when it starts (a captured Pigeon, a frozen piece that left, no room for the flock) does nothing and says so.
- A rule never checks or mates Viktor by starting. If it would (a flying Pigeon giving check, Tea or Freeze Tag taking his only answer to a check), nothing happens and the banner says so. Freeze Tag leaving him no move outside check still follows core rule 4 (the turn is skipped).
- On a phase-change round, a rule due to end ends one round later. Hatoful hops keep their own clock; a hop already announced lands on time, and the new pace starts after it.
- A flying Pigeon still hops like a knight. Its rook move is only for Wren's next move, but it threatens along the rook lines while it flies.
- Viktor's draft: pass `PRODIGY_DRAFT_BLOCKS` as `bossBlocks` to the loadout draft.

### Win, loss, draw

- **Checkmate** wins as normal. The Pretend Rules never change how check or mate work (core rules 2 to 4).
- **Viktor loses:** the run ends.
- **Draw:** costs 1 Composure and replays the fight with a new seed while Composure remains (README section 1).

### Fairness check against the bible

| Rule | How the Prodigy passes |
|---|---|
| Core 1, the King is sacred | No Pretend Rule moves, holds, captures or hides a King. Lava spares Kings. Freeze Tag never picks the King. |
| Core 2 and 3 | Every effect reuses card code that already skips self-check and keeps check by normal movement. |
| Core 4, no legal moves | Freeze Tag checks for a legal move when announced. Otherwise the core rule handles it. |
| Core 6, seeded | All choices from the game seed. Replays rebuild every rule. |
| Rule 03, legible | Every rule is announced a full round ahead with its name, a crayon icon and marked squares. One rule at a time. |
| Rule 06, no softlocks | Rules are short and time out. Tested with core rule 4. |
| Pillar 2 | The boss balance run must show the mechanic moves the Pigeon-vs-boss win rate by no more than 15 points against the same boss without Pretend Rules. Wren's own pieces are bound by Lava and Tea too. |

## 9. Dialogue script

Lines are short. Viktor is deadpan and serious. Wren is delighted. Margaret is silent; her lines are stage directions. Lines marked **(51+)** are the Unravelling Madness version of the line above.

### Prologue (run start, first time only)

> *A flea market. Rain. A chess board on a blanket. It coos.*
> **Viktor:** "That board is cooing."
> **Seller:** "It does that."
> **Viktor:** "How much?"
> **Seller:** "It's already yours. It chose you. Also it's three pounds."
> *Viktor places a pawn. Somewhere above him, wings.*
> **Viktor:** "Eleven years undefeated. One afternoon of pigeons. I will have it back."

### Arriving at Tower 1

> *A bell tower. A paper sign on the door: SATURDAY JUNIORS CHESS CLUB. ALL WELCOME. NO PIGEONS.*
> *Someone has crossed out NO.*
> **Viktor:** "A children's chess club."
> **Coach Plover:** "You must be our new member! Sticker's on the table."
> **Viktor:** "I am a grandmaster."
> **Coach Plover:** "Lovely. Shoes off on the mats, please."

### Opponents

**Toby**
> **Toby:** "This is my dinosaur. He's a pigeon."
> **Viktor:** "He is a dinosaur."
> **Toby:** "Pigeons ARE dinosaurs."
> **Viktor:** (a long pause) "...That is technically correct."
- Toby loses: "Good game! Can my dinosaur play next?"
- Toby wins: "My dinosaur says good game."

**Priya and Pim**
> **Priya:** "We share..."
> **Pim:** "...one brain."
> **Viktor:** "That is not how chess works."
> **Priya and Pim:** "It is now."
- They lose: **Pim:** "We'll think about it." **Priya:** "Together."
- They win: **Both:** "Good game." (in perfect unison)

**Bartholomew Finch**
> **Bartholomew:** "Hall pass, please."
> **Viktor:** "I do not have a hall pass."
> **Bartholomew:** "Then I'm afraid my pawn is holding your bread."
- He loses: "I'm writing this down."
- He wins: "Rules are rules."

**Daisy**
> **Daisy:** "My pawns can dance."
> **Viktor:** "Pawns do not dance."
> *A pawn steps sideways.*
> **Viktor:** "I see."

**Oliver**
> **Oliver:** "My book says knights are tricky."
> **Viktor:** "Your book is correct."
> **Oliver:** "My book also says my knight can move like a rook."
> **Viktor:** "Your book is wrong."
> **Oliver:** "Page forty."

**Coach Dorothy Plover** (Tough Match)
> **Coach Plover:** "I've watched you all morning, Viktor. You're very good."
> **Viktor:** "Thank you."
> **Coach Plover:** "You're also very tense. Let's loosen up, shall we?"
> *The home ranks frost over.*
- She loses: "Well played. Have a gold star."
- She wins: "Deep breaths. You'll get there."

**Pigeon** (Tough Match)
> *A pigeon in a flat cap walks in through the window and sits at the board.*
> **Viktor:** "No."
> **Pigeon:** "Coo."
> **Viktor:** "I learned in parks too, you know."
> **Pigeon:** (sets up the pieces without looking)

### In-match lines

In a Story match the opponent shows under their own name (Toby, Coach Plover, Wren...) and the player shows as **Viktor**, never the bot tier or profile name. The chat bubble speaks in the opponent's voice: one short line when they take a piece, lose one, or give check. Lines live in `packages/game-core/src/story/matchLines.ts` (`STORY_MATCH_LINES`), one set per opponent, picked by move number.

In Wren's fight the bubble also plays the phase 1 scene at the start. After each move it plays, in this order: the phase scene when the phase changes (the Margaret scene when her capture caused it); "The end!" when a rule ends; Wren's line and Viktor's reply when a Pretend Rule is announced (on the first or second announcement, seeded, Viktor objects instead); and a Margaret line when she hops without Wren moving her (Margaret's Turn included). Margaret's Turn and a rule that does nothing are over at once, so they skip "The end!". Lines are said once: after an undo, replayed moves stay quiet. On the first run, tips 14 and 15 (section 11) show in the bubble as a Tip, the first time a rule is announced and the first time the phase changes.

### Boss: arriving at the belfry

> *The top of the tower. Beams. Bells. Pigeons on every beam. A child sits at a chess board drawing on it with a crayon.*
> **Wren:** "You're the bird man!"
> **Viktor:** "I am Viktor Crumb. I am a grandmaster."
> **Wren:** "Everyone says you don't like birds."
> **Viktor:** "Birds cost me the World Championship."
> **Wren:** "Birds don't cost things. Birds are free."
> *A grey pigeon lands on g8. She folds her wings. She looks at Viktor's opening.*
> **Wren:** "This is Margaret. She's rated 1,400."
> **Viktor:** "That is not possible."
> **Wren:** "Margaret, say hello."
> **Margaret:** (does not say hello. Moves a pawn.)
> **Viktor:** "It is not your turn."
> **Wren:** "It is in my game."

### Phase lines

**Phase 1: Let's Play Pretend** (fight start)
> **Wren:** "Okay! The real rules are boring, so I made better ones."
> **Viktor:** "The real rules took fifteen hundred years."
> **Wren:** "Mine took this morning."

**Phase 2: Margaret's Game**
> *The bell rings once.*
> **Wren:** "You're good at the normal bits. Margaret, you're in charge now."
> **Margaret:** (straightens her name tag)
> **Viktor:** "Is she allowed to be in charge?"
> **Wren:** "She's in charge of me."

**Phase 3: Everybirdy, Help!** (by material)
> *The bell rings twice. Every pigeon on the beams leans in.*
> **Wren:** "Okay, everybirdy help! Everybirdy!"
> **Viktor:** "That is not a word."
> **Wren:** "It is now. I made it."

**Phase 2: Margaret's Game** (Margaret captured in phase 1)
> *Margaret flies up to the beams and settles. She is fine. She is watching.*
> **Wren:** "You took MARGARET?"
> **Viktor:** "It was a fair capture."
> **Wren:** "Fine. Margaret's in charge from up there."
> **Margaret:** (from the beams, a single slow nod. Professional respect.)

**Phase 3: Everybirdy, Help!** (Margaret captured in phase 2)
> *Margaret flies up to the beams and settles. She is fine. She is watching.*
> **Wren:** "You took MARGARET?"
> **Viktor:** "It was a fair capture."
> **Wren:** "EVERYBIRDY, HELP!"
> **Margaret:** (from the beams, a single slow nod. Professional respect.)

### Pretend Rule lines

Wren announces. Viktor replies.

| Rule | Wren | Viktor |
|---|---|---|
| The Floor Is Lava! | "The floor is LAVA! Starting next turn!" | "The floor is wood." · **(51+)** "Which floor. Which floor." |
| Bird Friends! | "My bird friends want to watch! Make room!" | "They are standing on my plan." |
| Queens Are Having Tea | "The queens are having tea. No fighting at tea." | "My queen does not drink tea." · **(51+)** "Milk first, then." |
| My Horse Can Fly | "My horse can fly now. Because it's a bird." | "It is a pigeon pretending to be a knight pretending to be a horse." |
| Pawns Can Dance | "Pawns can dance! It's a party!" | "It is a chess match." |
| Freeze Tag | "Freeze tag! Your bishop is IT!" (names the piece) | "That is not a chess rule." |
| Margaret's Turn | "Margaret, your turn!" | "She has had several turns." |

Rule ends: **Wren:** "The end!" (each time, with the same delight)

**A rule Viktor dislikes** (once per fight, on the first or second announcement, seeded)
> **Viktor:** "That is not a real rule."
> **Wren:** "It is in my game."

**Margaret's hops** (short lines, one picked by seed)
- **Margaret:** (looks at the square. Looks at Viktor. Hops.)
- **Margaret:** (adjusts her name tag first)
- **Wren:** "She's been planning that since Tuesday."

### Boss win (Viktor wins)

> **Wren:** "You won! Even with lava!"
> **Viktor:** "I won with lava. That is different."
> **Wren:** "Do you like birds now?"
> **Viktor:** "No."
> **Margaret:** (walks across the board and stands next to Viktor's King. Stays there.)
> **Viktor:** "...She may stay."
> **Wren:** "She likes you! Margaret never likes anyone."
> *A letter falls from the beams. Brass seal. A clock face. "Tower 2. You are expected. You were always expected."*
> **Viktor:** "Of course I was."

### Boss loss (run ends)

> **Wren:** "Good game! You can be a bird next time."
> **Viktor:** "I do not want to be a bird."
> **Wren:** "Everybody wants to be a bird."
> **Margaret:** (pats Viktor's hand once with a wing)
> **Viktor:** **(51+)** "...What kind of bird?"

### Run end (lost before the boss)

> **Coach Plover:** "Same time next Saturday, Viktor?"
> **Viktor:** "Yes."

## 10. Rewards

| Reward | When |
|---|---|
| Prestige Tokens (README section 7) | Every run |
| Tower 2 opens | First boss win |
| Margaret as a pigeon companion cosmetic (art direction 12) | First boss win |
| Profile title **Bird-Approved** | First boss win |
| Achievements: Bird-Approved, Professional Courtesy, The Long Way Up | See README section 10 |
| Margaret's Feather can be picked as a starting relic (with the Familiar Faces tree node) | First boss win |
| Skip tutorial option for Tower 1 | First run finished, win or lose |

No reward is for sale (GDD 10, iron rule).

## 11. Tutorial beats

Tower 1's first run doubles as the tutorial. It reuses the existing `TutorialCoach` and the `TutorialStep` format in `game/src/tutorial.ts` (screen, title, body, phone wording, action). New screens get new `Screen` ids. Coach Plover is the speaker for in-story beats; the coach panel is used for rules. Beats 14 and 15 happen mid-match, so they show in the chat bubble as a Tip.

Every beat can be skipped. "Skip tutorial" ends all beats but keeps the fixed map. After the first run, the beats never show again unless turned back on in Settings.

| # | Where | Beat |
|---|---|---|
| 1 | Story card | "Story is a run. Climb the tower, one floor at a time. Lose all your Composure and the run ends." |
| 2 | Starting pick | "Pick one card to start. You keep it for the whole run." |
| 3 | Map, floor 1 | "This is the tower. You can see every floor. Tap a node to go there." |
| 4 | Loadout draft vs Toby | "Bring cards from your loadout. Your budget is 8 points. Toby's card is shown here." |
| 5 | After the first win | "You earned Feathers. Now pick a new card, or skip it for more Feathers." |
| 6 | Floor 2 event | "Events are choices. Each choice shows what it does before you pick." |
| 7 | Floor 3 path | "Paths split. Choose your route. Some routes are riskier." |
| 8 | First curse gained | "Curses come to every match with you. They give you points but work against you. Your Madness rises." |
| 9 | Roost | "Spend Feathers here. You can also sell cards or pay to remove a curse." |
| 10 | Floor 5 Tough Match | "A Tough Match. Stronger opponent, bigger reward: a relic." |
| 11 | First relic | "Relics help all run. You can hold 3." |
| 12 | Perch | "Rest here before the boss. Recover, remove a curse, or scout ahead." |
| 13 | Boss draft | "Bosses have cards you cannot ban, and their own rules." |
| 14 | First Pretend Rule | "Wren announces a Pretend Rule one round before it starts. The marked squares show what it does. Plan around it." |
| 15 | First phase change | "The fight changed phase. Rules come faster now." |
| 16 | Run end | "Win or lose, you earn Prestige Tokens. Spend them on the Redemption Tree to make future runs easier." |

## 12. Build notes for this Tower

- Builders follow the README build plan. Tower 1 data (pool, opponents, events, relics, Pretend Rules, lines) lives in data files, not in screens, so later Towers copy the shape.
- Text ids for every line, so dialogue can change without code changes.
- The boss balance run (README PR 12) sets Wren's bot depth and the phase thresholds. Numbers in this spec are starting points; the build is the source of truth, and this file is updated to match.
- The graphic artist owns the crayon layer, Wren's and Margaret's portraits and the Pretend Rule icons. The animator owns the banner, the phase bell and Margaret's hop. Reduce Motion turns off the banner slide and the beam pigeons' idle loop, never the announcement itself.
