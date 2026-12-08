# Tower 2: The Clocktower

**Status:** Being built. Built: map (section 3), pool and Clock Shop (2, 6), opponents (4), events (5), relics (7), the Time Capsule drop roll (8), the Archivist (9, tuned by the balance run in balance-report.md). Screens built: Tower choice after a Tower 1 clear, the clockwork map (art in #434) with each node's colour, the Clock Shop with Repair, the Landing, Grandfather's Key, the Time Capsule's card pick, matches as Black, the Archivist's strip with numbered Script arrows and the dashed Prophecy (drawn one by one, at once under Reduce Motion), his dialogue, tips T2-1 to T2-6, the three achievements, and the Clockwork Set, Clock Face, On Schedule and Folio clear rewards. Not built yet: Autosave, Annotated, the Archivist's King, and Tower 2 music (it uses the menu tracks).
**Related:** [Story README](README.md) · [Tower 1 spec](tower-1.md) (the model) · [GDD section 2](../gdd.md#2-story-and-narrative) · [Modifier Bible](../modifier-bible.md) · [Characters](../characters.md) · [Progression](../progression.md) · [Music list](../audio/music-list.md)

Tower 2 is the first "real" Tower. Tower 1 taught every system. Tower 2 is longer, plays Viktor as both colours, and gives him a boss he can out-think by reading ahead.

## 1. Theme

**Setting.** The **Municipal Clocktower and Chess Archive**, a Victorian clock tower that also holds the national chess library. Twelve floors: the winding room, the bell loft, reading rooms, the stacks, the escapement, the clock face itself. Everything is a little early, a little late, or has already happened. The pigeons live behind the clock face and come out on the hour.

**The idea.** Time. In Tower 1 nobody followed the rules. Here everybody follows them exactly, and they follow a schedule nobody else can see. The boss, the Archivist, keeps the official record of every game ever played, including Viktor's lost World Championship game. He believes every game is already written down somewhere. He is only reading it out.

**The theme shapes everything:**

| Part | How the theme shows |
|---|---|
| Modifiers | Timers, delays, undo, repeats, things that happen every N rounds: Ctrl+Z, Bullet Time, Tide Goes In, Lunch Break, The Magic Roundabout, I've Been Waiting For This, Crystal Ball. No fog (fog is Tower 4's theme). |
| Events | A stopped clock, a library fine due in 1987, yesterday's newspaper, daylight saving, a time capsule, the archive copy of Viktor's lost game. |
| Opponents | Clock-winders, librarians, a night watchman, a historian, a speed-chess hustler, and Reginald Beak as the gatekeeper. Each plays on a schedule. |
| Board look | Brass and dark walnut. A clock-face ring around the board frame with twelve hour marks. An hour hand in the frame shows the round count (one hour per round, then it goes round again). Gears turn slowly behind the frame margin. Nothing ever moves over a square or a piece. The boss board is the back of the great clock face: light comes through the numerals onto the frame, never onto the squares. |
| Map style | The map is drawn up the inside of a pendulum case. Each floor is an hour mark: floor 1 is one o'clock, the boss is twelve. A brass pendulum swings slowly at the bottom (off with Reduce Motion). The path is a chain of gears. It scrolls up only, never sideways. |
| Music | `tower-2` on the map, `tower-2-battle` in matches, `boss-archivist-1` to `-3` in the boss fight (section 13). Harpsichord over a slow tick that drifts out of time. |
| Dialogue | Everyone speaks as if they have read the script. They finish Viktor's sentences, and they are right. |

## 2. Run settings

| Setting | Value |
|---|---|
| Floors | 15 (14 plus the boss); 12 on runs started before Dec 2026 (section 3, Longer map) |
| Expected length | About 75 minutes on the long map (50 to 70 on the old 12-floor map). The run saves after every node. |
| Viktor's colour | Seeded per match node and shown on the node (README section 4). The boss is always White for Viktor. |
| Draft limits | Budget 9, max 4 cards, max 2 per category (README default) |
| Starting Composure | 3 (max 3) |
| Starting Feathers | 15 |
| Starting card | Pick 1 of 3 from the Tower 2 pool (no curses) |
| Bots | Pigeon at depth 1 and 2, with a seeded slip rate per NPC (the `slip` field Tower 1 already uses) |
| Clock | None. Story is untimed, so Speedrun Any% is not in the pool. |

### Tower 2 card pool

Only built cards. Costs are the bible's Balance summary values today.

| Category | Cards |
|---|---|
| A Board | Tide Goes In, Tide Goes Out (3), The Magic Roundabout (2), The Storm Closes In (3), Gravitational Anomaly (5, Roost only), Monument To Gerald (1) |
| B Cursed | 50 First Moves (-2, curse 2), Case Of The Mondays (-1, curse 1), Lunch Break (-2, curse 2), Rubber Banding (-3, curse 2), Death And Taxes (-3, curse 3, events only), Heavy Is The Crown (-2, curse 2) |
| C Abilities | Ctrl+Z (4), Bullet Time (4), I've Been Waiting For This (2), This Is Necessary (4), Forgive Me, For I Have Moved (3), Gotta Go Fast (4), Run, Forrest, Run (2), Retaliatory Swipe (3), Wonderbread (3) |
| D Fog | Crystal Ball (1), Tells (1). Both are "see more" cards that hide nothing, so they fit before fog arrives in Tower 4. |
| E Armies | Twin Telepathy (2), Zerg Rush (4), Lawrence Of Arabia (1) |

Shared core cards from Tower 1 that return: Monument To Gerald, Retaliatory Swipe, Wonderbread, Twin Telepathy, Lawrence Of Arabia.

## 3. Node map

### Longer map (runs from Dec 2026)

New runs (`RunRecord.mapRules: 2`, [design](../design/story-longer-towers-and-upgrades.md)) have 15 floors, not 12. The floor numbers in this section are the short map's: every floor above 7 moves up by 3, and floor-limited events move with them. Floor 6 Landing, floor 7 gatekeeper (unchanged). Added: 8 open, 9 a second Landing Perch, 10 open. The Clocktower map shows them as quarter hours (VII¼, VII½, VII¾), so the Archivist still waits at XII.

| Short map | Long map |
|---|---|
| Tough window 5 to 10, at most 3 | 5 to 13, at most 4 |
| Roosts on 4 and 9 | 4 and 12 |
| Archive Stacks on 8 to 10 | 11 to 13 |

### Fixed floors

| Floor | Hour | Fixed content |
|---|---|---|
| 1 | One o'clock | Match against Penny Farthing or Tick and Tock |
| 4 | Four o'clock | **The Clock Shop** (Roost) is one of the nodes |
| 6 | Half past (the Landing) | **The Landing** (Perch). Every node on this floor is a Perch. New in Tower 2: a mid-tower rest, because the run is longer. |
| 7 | Seven o'clock | **The Reading Room** gatekeeper: one Tough Match against Reginald Beak, plus one normal Match node beside it. Reginald pays double Prestige (2 extra). |
| 9 | Nine o'clock | **The Clock Shop** again (second Roost) |
| 11 | Eleven o'clock | **The Perch** (the bell loft) |
| 12 | Midnight | **Boss: The Archivist** |

### Seeded floors

Floors 2, 3, 5, 8 and 10 use README section 2's rules and weights, with these Tower 2 settings:

- Tough Matches on floors 5 to 10. At most 3 per map, counting Reginald.
- At most 2 Roosts (floors 4 and 9 already hold them, so no other Roost appears).
- No Roost or Perch on two floors in a row. Floors 5 and 8 and 10 can't be Roost or Perch; they draw from Match 55, Flock Event 30, Tough Match 15.
- The Archive Stacks event appears at most once, on floors 8 to 10 (boss foreshadowing; floor 9's non-Roost nodes count).
- Each floor has 2 or 3 nodes, so every floor is a choice except floor 6.

A typical run is 6 or 7 matches, 3 events, 2 Roosts, 2 Perches and the boss.

## 4. Matches and opponents

Every NPC has a fixed loadout, a seeded colour per node, and one gimmick shown on the Draft screen. Slips are seeded per game and ply, like Wren's. A test checks every loadout against the draft's conflict list.

| Opponent | Who | Bot | Fixed cards | Points | Where |
|---|---|---|---|---|---|
| **Penny Farthing**, 15 | The bell-ringer's apprentice. Always running, always late. | Pigeon d1, 15% slips | Gotta Go Fast | 4 | Floor 1, Match |
| **Mr. Tick and Mr. Tock** | Two clock-winders. They have disagreed about the time since 1974. | Pigeon d1, 10% slips | The Magic Roundabout | 2 | Floor 1, Match |
| **Agatha Overdue** | Head librarian. Collects late fees. Whispers everything. | Pigeon d1, 10% slips | Gotta Go Fast, Lunch Break | 2 | Match |
| **Barnaby Snooze** | Night watchman. Asleep for most of the match. Wakes up sharp. | Pigeon d1, 5% slips | Bullet Time, 50 First Moves | 2 | Match |
| **Dr. Wendell Hindsight** | Historian. Predicts the past with total accuracy. | Pigeon d2, 15% slips | Tide Goes In, Tide Goes Out, Crystal Ball | 4 | Match, floor 3+ |
| **The Carrier** | A pigeon in a postman's cap. Delivers yesterday's mail. | Pigeon d2, 10% slips | Wonderbread, Run, Forrest, Run | 5 | Match, floor 5+ |
| **Madame Horologe** | Master clockmaker. Hears every tick. Hates a slow move. | Pigeon d2, 5% slips | Bullet Time, Gotta Go Fast, Case Of The Mondays | 7 | Tough Match |
| **"Blitz" Bertrand** | A park hustler. No clock here. It makes him itch. | Pigeon d2, 5% slips | Gotta Go Fast, Retaliatory Swipe | 7 | Tough Match |
| **Reginald Beak**, Chief Critic | Gatekeeper of the Reading Room. Reviews every move. His face does not change. | Pigeon d2, no slips | 7/10 — Too Many Pieces, Bullet Time, I Hereby Declare | 8 | Floor 7 Tough Match only |

*Changed 8 Dec 2026 (Phase 2 costs):* Bertrand left Run, Forrest, Run behind (Gotta Go Fast went from 2 to 4 points; fixed loadouts fit 8). Runs started on earlier loadouts keep the old one for the whole run, so they replay and verify as played (`RunRecord.npcLoadouts` 2, `StoryNpc.loadoutV1`).

*Changed 8 Dec 2026 (no Ctrl+Z):* no bot can press Ctrl+Z, so two opponents carried a dead 4-point card. Agatha brings Gotta Go Fast instead; her gimmick reads "Her pawns rush the overdue books back. Her rooks take lunch." Reginald brings I Hereby Declare instead; his gimmick reads "The gatekeeper. Reviews every move and closes a line by decree. Pays 2 extra Prestige." Same points. New runs use loadouts 3 (`RunRecord.npcLoadouts` 3). Runs on loadouts 1, 2 or unset keep Ctrl+Z for the whole run (`StoryNpc.loadoutV2`), so they replay and verify as played.

**Rewards.** Matches pay 20 Feathers and a pick of 1 of 3 cards. Tough Matches pay 30 Feathers, a card pick and a pick of 1 of 2 relics. Reginald pays 40 Feathers, a card pick, a relic pick and 2 extra Prestige.

**Colour.** Viktor is Black in about half the matches. The node shows a small white or black pawn, plus the word "White" or "Black" on the node's detail card (never colour alone).

## 5. Flock Events

Same rules as Tower 1: every choice shows its exact effect, unaffordable choices are greyed with the reason, and nothing offers an unbuilt card.

### The Stopped Clock (fixed on floor 2 of the first Tower 2 run)
*Build note: on the first run the left node of floor 2 becomes this event. The run start passes "first Tower 2 run" in its `teachingMap` field (set when Tower 2 opens).*
A grandfather clock on the landing. It says ten to two. It has said ten to two for some time.
- **Wind it.** Gain 1 Composure. The clock ticks once and stops again. *Viktor:* "Progress."
- **Set it to the right time.** Pick 1 of 3 cards. *Mr. Tock:* (from upstairs) "That's MY clock!"
- **Leave it.** Gain 15 Feathers. *Viktor:* "It is right twice a day. That is more than most people."

### A Library Fine, Due 1987
Agatha Overdue slides a card across the desk. *Bobby Fischer's Games*, borrowed by V. Crumb, age 11. Never returned.
- **Pay it.** Pay 20 Feathers. Gain the Library Card relic. *Agatha:* "Thank you. Shh."
- **Say you returned it.** Gain 30 Feathers. Gain 50 First Moves (curse 2). *Agatha:* "Then you won't mind forgetting the rest."
- **Say you are still reading it.** Gain Crystal Ball. *Viktor:* "Chapter four is very dense."

### Yesterday's Newspaper
The Carrier drops a newspaper at Viktor's feet. It is dated yesterday. The sports page reports a match that has not happened yet.
- **Read the sports page.** The next match's opponent cards are shown on the map. Gain 10 Feathers.
- **Do the crossword.** Gain a random 2-point card from the pool. *Viktor:* "Seven down. 'Bird, unwelcome.' Six letters."
- **Tip the pigeon.** Pay 5 Feathers. Gain 1 Composure. *The Carrier:* (salutes)

### Daylight Saving
A notice: THE CLOCKS GO BACK ONE HOUR TONIGHT.
- **Take the extra hour.** Gain 1 Composure.
- **Spend it studying.** Your next card reward offers 4 cards, not 3.
- **Spend it at the Clock Shop.** Gain 25 Feathers. *Viktor:* "An hour well spent is an hour sold."

### The Cuckoo
A cuckoo clock. On the hour the doors open. The bird inside is a pigeon. It does not say cuckoo.
- **Wait for the hour.** Gain Monument To Gerald. *Pigeon:* "Coo." *Viktor:* "Close enough."
- **Take the pigeon out.** Gain 30 Feathers. Gain Lunch Break (curse 2). *Viktor:* "He is on his break. He has been on his break since 1950."
- **Close the doors.** Nothing happens.

### A Postcard from Margaret
Only after the Prodigy has been beaten. A postcard of the bell tower. On the back, one muddy footprint.
- **Keep it.** Gain Margaret's Feather. *Viktor:* "She writes very little. She means all of it."
- **Write back.** Pay 10 Feathers. Gain 1 Composure and Remove 1 curse (if any). *Viktor:* "Dear Margaret. The pigeons here are worse. Regards."

### The Time Capsule
A tin box under the floorboards, marked OPEN IN 2025. It is later than that.
- **Open it.** Gain a random 3-point card from the pool and 1 Trinket roll (the Story drop pool; a duplicate turns into Mastery XP as today).
- **Add something.** Sell one non-curse card for 25 Feathers instead of 10.
- **Bury it again.** Gain 1 Composure. *Viktor:* "Someone else's problem. In the future."

### The Archive Stacks (floors 8 to 10, at most once)
*Build note: the Madness 51+ line is not built yet.*
Rows of boxes. One is labelled with Viktor's name and the year of the World Championship. Inside is the score sheet of his last game. Someone has already written the final move in ink.
- **Read the last move.** Gain Rubber Banding (curse 2). Pick 1 of 3 cards (3 or 4 points). *Viktor:* "I know how it ends." **(51+)** "I know how it ends. I know how it ends."
- **Correct the score sheet.** Gain the Bookmark relic. *Viktor:* (crosses out the last move. Writes it again, the same.)
- **Put it back.** Gain 1 Composure. In the boss fight the Archivist's first script is one move shorter. *Archivist:* (from somewhere above) "It was in the wrong box."

## 6. The Roost: the Clock Shop

On floors 4 and 9 a pigeon in a jeweller's loupe runs a shop full of clocks. Every clock shows a different time. It points at prices with a tiny screwdriver.

| Item | Price |
|---|---|
| 3 cards from the Tower 2 pool (never curses, never owned cards) | 1 pt: 18 · 2 pt: 26 · 3 pt: 34 · 4 pt: 42 · 5 pt: 50 Feathers |
| 1 relic from the Tower 2 relic pool | 45 Feathers |
| Remove a curse | 30 Feathers, +10 each time in the same run |
| Tea at four o'clock: recover 1 Composure | 35 Feathers |
| **Repair a card** (new): swap one owned non-curse card for a random card from the pool with the same cost | 15 Feathers |
| Sell a card | Gain 10 Feathers. Curses cannot be sold. |

Stock comes from the run seed. The second shop rolls new stock. Bought items are gone until the next Roost.

## 7. Relics

The core relics (README section 5) can appear here too.

| Relic | Rule | Where |
|---|---|---|
| **Pocket Watch** | Boss effects are announced one round earlier. In this fight: Footnotes in phase 3 come two rounds ahead. (The same hook as Crayon of Truth; the two do not stack.) | Tough Match only |
| **Library Card** | Card rewards offer 4 cards instead of 3. | Roost, Tough Match, event |
| **Grandfather's Key** | At each Perch, pick two different options instead of one. | Roost, Tough Match |
| **Early Bird Alarm** | Win a match in 30 of your moves or fewer: gain 10 extra Feathers. | Roost, Tough Match |
| **Oil Can** | Your Category C cards with a cooldown of 5 or more recharge one turn faster. *Changed from design:* abilities start every match ready, so "1 turn already counted" did nothing; the build takes 1 off each cooldown instead (never below 1). | Roost, Tough Match |
| **Bookmark** | Once per run, after you lose a match before the boss, replay it with a new seed instead. You lose Composure only if you lose the replay. Then it is used up. Used before The Crumpled Draw Offer. | Archive Stacks event only |

Rule checks: none touches a King, removes a piece or hides anything. Oil Can is a match relic in game-core, seeded and shown in the panel.

## 8. Trinket sources

Tower 2 is where Blue (Tempo) Trinkets live.

| Source | Trinket |
|---|---|
| Story drop after any Tower 2 win (1 in 6, existing roll) | Existing pool. In Tower 2 the roll favours **Slow Motion** (Bullet Time) 2 to 1. *Built: `TOWER_DROP_FAVOURITE` in `collection/drops.ts` counts it twice in the pool; the 1 in 6 chance is the same.* |
| The Time Capsule event | One extra drop roll |
| First Archivist clear | **Autosave** (Ctrl+Z, White slot): the undo button shows which moves it will take back. Already designed in progression.md 1.5. Needs building. |
| Reginald Beak, first win | **Annotated** (proposed, 7/10 — Too Many Pieces, White slot): Reginald's review line also names the best move he saw. Cosmetic in effect. Needs rules-keeper check. |

## 9. The boss: the Archivist

### Who he is

**Ignatius Ledger, the Archivist.** An elderly pigeon-fancier who has kept the official record of every championship game for fifty years. He sits behind towers of chess books with a pigeon on each tower. He does not think he is cheating. He thinks the game was played long ago and he is reading it back. He was the arbiter's recorder at Viktor's World Championship. He wrote down the losing move. He has never been wrong about a move.

- **Portrait:** half-moon spectacles, a cardigan with leather elbow patches, ink on every finger, a fountain pen behind one ear. A large ledger open in front of him. A pigeon on his shoulder wears a tiny green eyeshade.
- **Voice:** calm, kind, slightly bored. He reads Viktor's moves aloud a moment before Viktor makes them.
- **The pigeon on his shoulder** is **Folio**. Folio turns the pages. Folio's lines are stage directions.

### Setup

| Setting | Value |
|---|---|
| Bot | Pigeon at depth 2, **no slips** (the boss balance run set it, from a 5% start; balance-report.md). Scripted moves are never slips. |
| Colour | The Archivist plays Black. Viktor is White. |
| Fixed cards | **Forgive Me, For I Have Moved** (his bishop makes one of Viktor's pieces announce its next move) and **Heavy Is The Crown** (his own King must announce its move a turn ahead). Both are the theme: everything is announced. |
| Boss mechanic | **It Is Written**: Scripts and Footnotes, in three Chapters |
| Viktor's draft | Normal Tower 2 limits. No cards are greyed out: both fixed cards are owner cards. Viktor's Heavy Is The Crown and Run, Forrest, Run still follow the normal own-conflict rule. |

### It Is Written: Scripts and Footnotes

The Archivist writes his next moves down before he plays them. Viktor can read them.

1. **Reveal a Script.** At the start of one of Viktor's turns, the Archivist shows his next **2 moves** as numbered arrows (1, 2) and as text in the boss strip ("1. ...Nf6 2. ...Bc5"). They are his own moves from the bot's best line at that moment, after the move the bot expects from Viktor. *Changed by the balance run:* 3-move Scripts moved the fight 30 points in Viktor's favour (Pillar 2 allows 15); 2 moves keep it at 14.
2. **Reveal its Footnote.** With the Script he names a **Footnote**: a short time effect that happens at the start of the round after his last scripted move. The Footnote's name and marked squares or pieces show at once. That is a round of warning per scripted move, and never less than one round. The same Footnote never comes twice in a row; one with nothing to mark (no knight for Second Hand, no rook or Queen for Closing Time) is skipped and another is drawn.
3. **Play the Script.** On each of his turns, if the next scripted move is legal, he plays it, even if it is now a bad move. "It is written."
4. **Break the Script.** If a scripted move is illegal when its turn comes (the piece was captured, the path is blocked, the square is taken by his own piece, he is in check and the move does not answer it), the Script is **broken**. The Footnote is struck out and never happens. He plays a normal move instead, and is **Rattled**: his next Script is one move shorter (2, then 1). Completing a Script puts the length back to 2.
5. **Rest.** After a Script ends (completed or broken) the next one is revealed 5 rounds later (4 in Chapter 2). *Changed by the balance run* (was 2 and 1).
6. **One at a time.** A Script and its Footnote are the only boss effect. A new Script never starts while a Footnote is running.

**Why this is fair without a cancel button.** Viktor sees everything the boss will do, three moves early. His answer is chess: attack a scripted piece, block a scripted line, give check at the right moment. A better reader breaks more Scripts. That is Pillar 2 as a boss.

### Footnotes

Each Footnote reuses card code and lasts at most 2 rounds.

| Footnote | Effect | Lasts | Reuses |
|---|---|---|---|
| **Already Happened** | Ranks 4 and 5 flood. Only knights and Kings may stop there. | 1 round | Tide Goes In, Tide Goes Out |
| **Closing Time** | Every rook and Queen, both sides, cannot move. Cancelled for a side in check. | 1 round | Lunch Break (both sides) |
| **Rewind** | One of Viktor's pieces (never the King or a pawn), marked at the reveal with a ghost on its square, snaps back to that square if it is empty. | Instant | Rubber Banding snap-back |
| **The Pendulum** | Pieces on d4, e4, e5 and d5 turn one step clockwise, once. A King turns only if the new square is safe. | Instant | The Magic Roundabout (one turn) |
| **Second Hand** | One of his knights, marked, may make two jumps on his next move, capturing only on the second. | His next move | Bullet Time |
| **Overdue** | Each side loses its rearmost pawn, both marked at the reveal. Kings are never touched. | Instant | Death And Taxes (both sides) |

Footnote details:
- All choices (the Rewind piece and ghost square, the Second Hand knight, the Overdue pawns) come from the seeded random source at the reveal and never change.
- If a marked piece is gone when the Footnote happens, that part does nothing and says so. If Overdue's marked pawn is gone, the side's new rearmost pawn is **not** picked; nothing happens for that side.
- A Footnote never checks or mates Viktor by happening. If it would (a Rewind or Pendulum that opens a line to Viktor's King, or one that leaves him in check with no answer), it does nothing and the strip says so. Closing Time and the flood never bind a side in check.
- Rewind never moves a piece onto a square that leaves either King in check.

### The Prophecy (Chapter 2)

From Chapter 2, each Script also shows one **Prophecy**: a grey arrow for Viktor's next move, with the line "You will play Nf3." It is the bot's best move for Viktor at that moment.

- If Viktor plays exactly that move, the Archivist says "Yes." and the Footnote is **Underlined**: breaking this Script no longer strikes it out. It happens at the start of the next round instead, and the break still Rattles him and counts toward the Chapter trigger.
- If Viktor plays anything else, nothing happens. The Archivist writes something in the margin.

This is the dialogue joke from the GDD made into a choice: play the best move and let fate stand, or play the second-best move and keep the right to break the Script. A strong player can judge when the second-best move is good enough.

### Chapters (phases)

Material lost uses the standard values (pawn 1, knight and bishop 3, rook 5, queen 9), counted like Wren's.

| Chapter | Name | Starts | Scripts | Footnote deck |
|---|---|---|---|---|
| 1 | **First Edition** | Round 1. First Script at the start of round 4. | 2 moves, 5 rounds rest | Already Happened, Closing Time, Rewind, The Pendulum |
| 2 | **The Annotated Edition** | Archivist lost 8+ points, or 2 Scripts broken in Chapter 1, or round 16 | 2 moves, 4 rounds rest, with a Prophecy | All 6 |
| 3 | **The Last Page** | Archivist lost 12+ points, or 2 Scripts broken in Chapter 2, or round 24 (*changed by the balance run*, was 16 and 30) | **No more Scripts.** He improvises. A Footnote comes every 5 rounds, announced 1 round ahead, lasting at most 1 round. | Already Happened, Closing Time, The Pendulum, Overdue |

- A Chapter only moves forward. If two triggers fire together it goes to the higher Chapter.
- On a Chapter-change round nothing else happens (fairness rule 6). A Script in progress is closed: its Footnote is struck out. A Footnote due to end that round ends quietly.
- He plays with no slips all fight (the balance run's setting). In Chapter 3 he is losing his place in the book, and he is angry about it. This is the hardest chess of the fight, but by then he is usually behind on material.
- The Archive Stacks event's "Put it back" choice makes his first Script 1 move, not 2.

### Win, loss, draw

- Checkmate wins as normal. Scripts and Footnotes never change how check or mate work.
- Viktor loses: the run ends.
- Draw: costs 1 Composure and replays the fight with a new seed while Composure remains (README section 1).

### Fairness check against the bible

| Rule | How the Archivist passes |
|---|---|
| Core 1, the King is sacred | No Footnote captures, holds or hides a King. The Pendulum moves a King only to a safe square, as The Magic Roundabout already does. Overdue only takes pawns. |
| Core 2 and 3 | Every Footnote reuses card code that already skips self-check. A scripted move that would leave his King in check is illegal, so it breaks the Script. |
| Core 4 | Closing Time is cancelled for a side in check (Lunch Break's rule). Core rule 4 handles anything else. |
| Core 6, seeded | Scripts come from the bot's search on the seeded position; Footnote picks use the game seed. Replays rebuild every Script, because the bot's search is deterministic at a fixed depth. |
| Rule 03, legible | The Script is numbered arrows and text. The Footnote is shown at least one round early (a round per scripted move) with its squares marked. One effect at a time. |
| Rule 06, no softlocks | Footnotes last at most 2 rounds. Chapter 3 has a fixed timer. |
| Boss rule 1, telegraphed | Footnotes: a round per scripted move in Chapters 1 and 2 (an Underlined break: 1 round), 1 round in Chapter 3 (2 with the Pocket Watch or the Crayon of Truth). |
| Pillar 2 | Reading Scripts is the skill. The balance run checks that the mechanic moves the decent-player win rate by no more than 15 points against the same bot with no mechanic. |

**Replay note (built).** The Script is always stored in the match record as a `bossChoice` action, written by the bot in the app's worker. Replays and the server's check apply the stored Script and never run the search.

## 10. Dialogue script

Lines are short. The Archivist is calm and certain. Viktor is offended by being predicted. Folio is silent.

### Arriving at Tower 2

> *A clock tower in the rain. The great clock face shows ten to midnight. A brass plaque: MUNICIPAL CHESS ARCHIVE. ALL GAMES RECORDED.*
> *A letter arrives by pigeon. Viktor opens it. It describes him opening it.*
> **Viktor:** "Of course."
> **Penny Farthing:** (running past) "Sorry, sorry, I'm late, you're early, sorry!"
> **Viktor:** "I am exactly on time."
> **Penny:** "That's what early people say."

### Opponents

**Penny Farthing**
> **Penny:** "Okay, quick game, I have to ring the bell at two."
> **Viktor:** "It is ten to two now."
> **Penny:** "Then it'll be a VERY quick game."
- She loses: "Oh no. Oh no, the bell." *The bell rings anyway.*
- She wins: "Ha! And with four minutes to spare."

**Mr. Tick and Mr. Tock**
> **Mr. Tick:** "Your move. It's three o'clock."
> **Mr. Tock:** "It's five past."
> **Mr. Tick:** "Three."
> **Viktor:** "Does it matter?"
> **Both:** "YES."
- They lose: **Tick:** "Well, it was three when we started." **Tock:** "Five past."
- They win: **Both:** "Right on time." (they look at each other, horrified to agree)

**Agatha Overdue**
> **Agatha:** (whispering) "Silence in the reading room, please."
> **Viktor:** (whispering) "I have not said anything."
> **Agatha:** (whispering) "And yet."
- She loses: (whispering) "That one's overdue."
- She wins: (stamps the score sheet) "Returned."

**Barnaby Snooze**
> *Barnaby is asleep at the board.*
> **Viktor:** "Excuse me."
> **Barnaby:** (without opening his eyes) "Knight to f6."
> **Viktor:** "I have not moved yet."
> **Barnaby:** "I know." (snores)
- He loses: "Wake me for the rematch."
- He wins: (still asleep) "Mate."

**Dr. Wendell Hindsight**
> **Hindsight:** "I've studied this game very closely."
> **Viktor:** "We have not played it yet."
> **Hindsight:** "I'm a historian. I'll study it closely afterwards. Same thing."
- He loses: "Ah. Of course. In hindsight."
- He wins: "I could have told you that. I will, later."

**The Carrier**
> *A pigeon in a postman's cap drops an envelope on the board. It is addressed to Viktor. It says "You lost."*
> **Viktor:** "This is dated tomorrow."
> **The Carrier:** (taps the date. Taps the board.)
- It loses: (delivers a second envelope. It says "Never mind.")
- It wins: (delivers a receipt)

**Madame Horologe** (Tough Match)
> **Horologe:** "Every move you take, I hear it tick."
> **Viktor:** "There is no clock."
> **Horologe:** "There is always a clock, Monsieur. Yours is slow."
- She loses: "Precise. I hate it. Well done."
- She wins: "Tick. Tock. Next."

**"Blitz" Bertrand** (Tough Match)
> **Bertrand:** "No clock? No clock?! How do you know when you've lost?"
> **Viktor:** "Checkmate."
> **Bertrand:** "Weird. Okay. Let's go, let's go, let's go."
- He loses: "Rematch. Rematch. Rematch."
- He wins: "Good game, good game, good game." (already setting up the next one)

**Reginald Beak** (gatekeeper, floor 7)
> *The Reading Room. A long table. At the far end, a pigeon in a waistcoat with a notebook. His face does not change.*
> **Viktor:** "You review games."
> **Reginald:** "I review everything."
> **Viktor:** "What did you think of my last one?"
> **Reginald:** "Seven out of ten. Too many pieces."
- He loses: "Eight out of ten. Too few pieces." (writes it down)
- He wins: "Six out of ten. You'll want to see the notes." (there are forty pages)

### In-match lines

As in Tower 1, each NPC has one short line for taking a piece, losing one and giving check, in `STORY_MATCH_LINES`. Reginald's lines are reviews ("A capture. Derivative.").

### Boss: arriving at the clock face

> *The top of the tower. The back of the great clock face. Light through the numerals. Stacks of books, a pigeon on each stack. An old man writes in a ledger.*
> **Archivist:** "Viktor Crumb. Every floor. Every minute. On schedule."
> **Viktor:** "You were expecting me."
> **Archivist:** "I was the recorder at your World Championship. I wrote your last move down. I have been expecting you since."
> **Viktor:** "That move was a mistake."
> **Archivist:** "It was written."
> *Folio turns a page.*
> **Archivist:** "Shall we? You'll play e4."
> **Viktor:** "I was going to."
> **Archivist:** "Yes."

### Chapter lines

**Chapter 1: First Edition** (fight start)
> **Archivist:** "I'll read you my moves as I go. It's only polite."
> **Viktor:** "You are telling me your plan."
> **Archivist:** "I am telling you what happens. It isn't a plan if it's already happened."

**Chapter 2: The Annotated Edition** (by material or round)
> *The clock strikes. Folio flips to the back of the book.*
> **Archivist:** "You're making a mess of the margins, Viktor. Let me write you in."
> **Viktor:** "I write my own moves."
> **Archivist:** "Then you'll enjoy reading them first."

**Chapter 2: The Annotated Edition** (by broken Scripts)
> **Archivist:** (crossing something out, hard) "That is the second time."
> **Viktor:** "The book was wrong."
> **Archivist:** "The book is never wrong. The book is being revised."

**Chapter 3: The Last Page**
> *The clock strikes twelve. The ledger is full. Folio turns the last page. It is blank.*
> **Archivist:** "There's nothing written here."
> **Viktor:** "Then we play."
> **Archivist:** (puts the pen down, very slowly) "Then we play."

### Script and Footnote lines

On reveal the Archivist reads the Script. Viktor replies to the Footnote.

| Footnote | Archivist | Viktor |
|---|---|---|
| Already Happened | "And then the tide came in. It always does on page twelve." | "The tower is dry." · **(51+)** "My feet are wet. Are my feet wet?" |
| Closing Time | "And then the rooks went home. The library closes at five." | "It is not five." |
| Rewind | "And then your bishop went back where it was. It always regretted leaving." | "My bishop regrets nothing." |
| The Pendulum | "And then the middle turned, as it does." | "Nothing in chess turns." |
| Second Hand | "And then my knight moved twice. Look, it's underlined." | "That is two moves." |
| Overdue | "And then we each paid a pawn. Late fees." | "I have no late fees." · **(51+)** "I have so many late fees." |

**Script broken** (one picked by seed)
- **Archivist:** "That's not what it says here." **Viktor:** "Then it says it wrong."
- **Archivist:** (licks a finger, turns back three pages, reads again) "Hm."
- **Folio:** (very slowly tears out a page)

**Script completed**
- **Archivist:** "As written."
- **Folio:** (stamps the page)

**Prophecy** (Chapter 2)
- Revealed: **Archivist:** "You will play Bf4." (names the move)
- Viktor plays it: **Archivist:** "Yes." **Viktor:** "I was going to anyway." **Archivist:** "Yes."
- Viktor plays something else: **Archivist:** (writes in the margin) **Viktor:** "What did you write?" **Archivist:** "'Sulked.'"

### Boss win (Viktor wins)

> **Archivist:** (looks at the board for a long time) "That isn't in the book."
> **Viktor:** "Then write it down."
> *He does. Carefully. The ink is very black.*
> **Archivist:** "Viktor Crumb, winner. I'll file it beside the other one."
> **Viktor:** "Throw the other one away."
> **Archivist:** "I don't throw games away. Not even yours. Especially not yours."
> *Folio hands Viktor a seed packet. On the back, in green ink: "Tower 3. Wipe your feet."*
> **Viktor:** "...I do not garden."

### Boss loss (run ends)

> **Archivist:** "As written."
> **Viktor:** "Next time it will be written differently."
> **Archivist:** "I'll leave a space."
> **Viktor:** **(51+)** "Leave two."

### Run end (lost before the boss)

> **Agatha:** (whispering) "Your card expires at closing. Come back tomorrow."
> **Viktor:** "I will."

## 11. Rewards

| Reward | When |
|---|---|
| Prestige Tokens (README section 7) | Every run |
| Tower 3 opens | First boss win |
| **Clockwork Set** (piece set, `pieces:clockwork`, Rare, already in the catalog) | First boss win |
| **Clock Face** board (`board:clock_face`, new, Rare): brass rim, hour marks in the frame, plain readable squares | First boss win |
| **The Archivist's King** (single piece, Rare): a King with a fountain pen for a cross | Beat the Archivist after breaking 3 or more Scripts in the fight |
| Folio as a pigeon companion cosmetic | First boss win |
| Profile title **On Schedule** | First boss win |
| Trinket **Autosave** (section 8) | First boss win |
| Achievements (section 15) | See there |
| Mythic link: **Viktor's Monocle** can be earned here (clear the Tower with Madness 100 for the whole final floor; any Tower counts) | Existing Mythic |

No reward is for sale (GDD 10, iron rule).

## 12. Tutorial notes

Tower 2 adds four new things. Each gets one tip, shown once, the first time it happens, in the same format as Tower 1's beats (skippable, off after the first run).

| # | Where | Tip |
|---|---|---|
| T2-1 | First match node as Black | "From Tower 2 you play both colours. The node shows which one." |
| T2-2 | Floor 6 | "The Landing: a rest in the middle of the tower. Longer towers need one." |
| T2-3 | Floor 7 | "A gatekeeper. Tougher than a Tough Match, and worth more." |
| T2-4 | First Script | "The Archivist shows his next 3 moves. He plays them if he can. Make one impossible to break the Script and strike out the Footnote." |
| T2-5 | First Footnote | "A Footnote happens after his last scripted move. You can see it coming three rounds ahead." |
| T2-6 | First Prophecy | "He predicts your move. Play it and the Footnote can't be struck out. Play something else and it can." |

## 13. Music

From [music-list.md](../audio/music-list.md). Make `tower-2` first and the others as Covers of it, as with Tower 1.

| Id | Use | Style idea |
|---|---|---|
| `tower-2` | Map, events, Roost, Perch | The draft line in music-list.md: clockwork baroque, harpsichord, ticking, 100 bpm. The tick drifts slightly out of time with the melody. |
| `tower-2-battle` | Regular matches | Same theme, faster, pizzicato under the harpsichord |
| `boss-archivist-1` | Chapter 1: First Edition | Harpsichord minuet, a page-turn sound every 8 bars, calm |
| `boss-archivist-2` | Chapter 2: The Annotated Edition | Strings join, the tick doubles, a deep bell |
| `boss-archivist-3` | Chapter 3: The Last Page | The tick stops. Full baroque orchestra, timpani, then one bell at the end |

## 14. Balance targets

| Target | Value |
|---|---|
| Boss, decent player (Pigeon d2, 5% slips), first try | **50 to 60%** win. Draw replays add a little. |
| Boss, strong player (0% slips) | 65 to 75% |
| Boss, weak player (10% slips) | 30 to 40% |
| Mechanic effect (Pillar 2) | Scripts and Footnotes move the decent-player win rate by no more than 15 points against the same Archivist bot with no mechanic. |
| Scripts broken | A decent player breaks 1 to 3 Scripts a fight. If almost no Scripts break, scripts are too short to read; if every Script breaks, the bot picks lines that are too forcing. |
| No single Footnote decides games | Mean material swing per Footnote within 1 point. Second Hand and Overdue are the ones to watch. |
| Regular matches | Decent player wins 70 to 80% of Matches and 55 to 65% of Tough Matches. Reginald about 50%. |
| Full run | A decent player with a fair loadout clears Tower 2 in 35 to 45% of runs. |

The boss balance run (`balance:boss`, README PR 12) gets an Archivist mode. Numbers in this spec are starting points; the build is the source of truth.

## 15. Achievements

| ID | Name | Goal |
|---|---|---|
| `ach_tower_2` | On Schedule | Beat the Archivist. |
| `ach_rewritten` | Rewritten | Beat the Archivist without letting a single Footnote happen. |
| `ach_defy_prophecy` | Not Today | Refuse 3 Prophecies in one fight and win. |

## 16. New engine hooks

| Hook | What it needs | Reuses |
|---|---|---|
| **Bot principal line** | The bot returns its best line, not only its best move: `searchLine(state, depth)` giving its own next N moves. | Existing Pigeon search |
| **Scripted move override** | The boss's bot plays a stored move when it is legal, skipping search and slips. | Wren's slip hook (same place in the bot call) |
| **Script in boss state** | Store the Script, length, Rattled count and Footnote in `GameState` boss state, so replays never re-run search. | `ProdigyState` pattern |
| **One-shot card effects** | Run a card's effect once, at a boss-chosen time, on boss-chosen targets: Tide flood for 1 round, Lunch Break on both sides, one Magic Roundabout turn, Rubber Banding snap to a stored square, Bullet Time granted to one knight for one move, Death And Taxes on both sides once. | Each card's existing code |
| **Prophecy** | Run the bot once from Viktor's side to get his best move. Compare with the move played. | Existing bot |
| **Map rules** | `fixedFloors` (Perch, Roost and gatekeeper floors), `maxRoosts: 2`, per-floor weights. | `mapRules` in `story/map.ts` |
| **Seeded colour per node** | README section 4 already plans this from Tower 2. Build it if it is not built. | Run seed |
| **Boss strip UI** | Numbered Script arrows, the Footnote chip with a countdown, the Prophecy grey arrow, the hour hand round counter. Graphic artist and animator. | Wren's boss strip |

## 17. Build notes for this Tower

- Data lives in data files (`tower2Npcs.ts`, `tower2Events.ts`, `archivistData.ts`), copying Tower 1's shape. Text ids for every line.
- The graphic artist owns the brass frame, the clock-face board, the Archivist, Folio and the Footnote icons. The animator owns the Script arrows (drawn one by one, off with Reduce Motion: they appear at once), the page-turn on Chapter change, and the hour hand. Reduce Motion never hides an announcement.
- Every Footnote and the Script rules go through the rules-keeper and reviewer before merge.

## 18. Questions for the owner

1. **The Archivist's name and pronoun.** Ignatius Ledger, *he*, with Folio the page-turning pigeon. Keep, or change?
2. **The Prophecy.** In Chapter 2, playing the move he predicts makes the Footnote unbreakable. It is the GDD's "You will play knight to f3" joke as a real choice. Keep it, or make it flavour only (no effect)?
3. **Boss colour.** Viktor is White in every boss fight, even though match nodes from Tower 2 seed the colour. OK?
4. **Reginald Beak as gatekeeper.** The post-game critic becomes the floor 7 gatekeeper. OK to use him in Story?
5. **Length.** 12 floors, about 50 to 70 minutes, with a mid-tower Perch and a second Roost. Is that the "longer" you want, or longer still?
