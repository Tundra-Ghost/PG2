# Tower 5: The Pigeon Sanctum

**Status:** Building. Built: the data (all-card pool by Tier, the Bread Stall, relics, events, Old Friends, Overgrown and Masked nodes), the thirteen pigeons and the four Old Friends with their coo lines, and Magnus as the gatekeeper (`tower5Npcs.ts`, `tower5Events.ts`). `verifyStoryRun` replays whole Tower 5 runs. Built: the Flock (`story/boss/flock.ts`, `flockData.ts`) with its balance run (2% slips, 42% first try), Full Flock, the screens, the Subtitles setting and the clear rewards. Tower 5 opens after a Tower 4 clear. Built: the murmuration map (`MurmurationMap.tsx`, mockups `../art/mockups/story-map-murmuration-*.png`). Built: the Full Flock board frame and the Sanctum boss floor (`FlockFrame.tsx`), the Flock's portraits, and the credits after the epilogue (`Credits.tsx`). Gerald's Crown is unlockable (the Quorum reward, a King for your set). Gerald's companion skins are unlockable too: Coo-rporate Gerald with the first Flock win, Goth Gerald for beating the Pigeon Who Was There; chosen in Settings > Looks. Still open: the Souls Farm and Pigeon Patron Trinkets. Owner approved the Tower 2 to 5 plan (issue #298, 2026-12-03) with one change: Tower 5 is fully pigeon themed. This spec is that version.
**Related:** [Story README](README.md) · [Tower 1 spec](tower-1.md) (the model) · [Tower 4 spec](tower-4.md) · [GDD section 2](../gdd.md#2-story-and-narrative) · [Modifier Bible](../modifier-bible.md) · [Characters](../characters.md#tower-5-the-sanctum-cast) · [Progression](../progression.md) · [Art Direction](../art-direction.md) · [Music list](../audio/music-list.md)

Tower 5 is the end of the climb. Every category at once. Inside the Sanctum, pigeons run everything: the shops, the stairs, the paperwork, the weather. Every opponent is a pigeon. Nobody finds this strange except Viktor. Viktor gets his title back here, or he doesn't.

## 1. Theme

**Setting.** **The Pigeon Sanctum**, the old cathedral tower in the city square where the city's pigeons have roosted for three hundred years. Fifteen floors: the bread stalls at the foot, the nave, the crypt of lost bread, the choir loft, the bell chamber, the Department of Perches, the council gallery, and at the very top the Sanctum itself, where the Flock sits in a grid of twelve perches and votes. Every surface has feathers on it. Nobody minds.

**The idea.** A pigeon-run world, played completely straight. Past the front door, every job is done by a pigeon: the ticket inspector, the shopkeeper, the verger, the notary, the weather presenter, the psychoanalyst. They speak in plain words, they are good at their jobs, and they treat Viktor as a slightly odd visitor. The few humans here (the bread seller at the door, Wren, the old bosses in the stands) treat it as completely normal too. **Viktor is the only one who reacts.** His lines get more incredulous floor by floor. Nobody else's do.

**The Deadpan Grandeur rule for this Tower.** No character ever winks at the joke. No pigeon explains why it is a notary. No human says "isn't it funny". Signs, forms and menus are printed seriously, for pigeons. The comedy is Viktor's face and the calm of everyone around him.

**Who speaks (owner decision, issue #298).** **Pigeons only coo.** Every pigeon line is a coo ("Coo.", "Coo coo.", "COO."), with its stage direction. Humans (the bread seller, Wren, the bosses in the stands) speak plainly and treat the cooing as normal conversation. Viktor speaks normally, but only to himself or to humans. Three pigeons never make a sound at all, here or anywhere: **Margaret**, **Gerald**, and the old bosses' companions (**Folio**, **Basil**, **Envoy**). Their lines stay stage directions.

**Subtitles.** Settings has a plain, generic **Subtitles** option, off by default. A chess game does not seem to need subtitles, which is part of the joke. With Subtitles on, every coo shows what it means in brackets: `Coo. [Lovely. Through you go, sir.]`. Viktor also coos back, but he does not speak pigeon, so his subtitled lines are nonsense (`Coo. [My step is a small duke.]`), and the pigeons react a little jarred and confused (lines shown only with Subtitles on). With Subtitles off, everyone just coos. In the data, a line's `text` is the Subtitles-off version and `sub` the Subtitles-on version; `subsOnly` lines show only with Subtitles on. The spec's plain-words lines below are what the subtitles say.

**The theme shapes everything:**

| Part | How the theme shows |
|---|---|
| Modifiers | **Any built card.** All 100. Every category at once. The Full Flock secret card lives here (section 9). |
| Events | A pigeon ticket inspector, the Department of Perches, the pigeon weather forecast, the council on the ledge, the crypt of lost bread, Gerald's family reunion, a pigeon who claims to have been Viktor's World Championship opponent. |
| Opponents | **Thirteen pigeons**, each with one signature weirdness (section 4): a novice in a vast robe, a nun, a notary, three pigeons in a coat, a pigeon who speaks only in chess notation, Gerald's mother, a weather presenter, a choir, a psychoanalyst, a pigeon who is a seagull, Margaret, the Pigeon Who Was There, and Magnus as the gatekeeper. Old Friends brings back the bosses' pigeons. |
| Staff | **Mrs. Dumpling** (pigeon, runs the Bread Stall), **Deputy Registrar Wimbleton Coo** (pigeon, Department of Perches), **Verger Pidgely** (pigeon, ushers at the Nave and the Gallery steps), **the Archdeacon of Crumbs** (a very old pigeon, keeps the crypt). |
| Board look | Feathers on the frame, an iridescent sheen on the margins, the **Full Flock** look (art direction 2.3, 10, 11) by default. Feathers drift only outside the squares. Squares and pieces are as clear as in Tower 1: this is the hardest test of the readability rules, so the contrast audit runs on every Tower 5 screen. The boss board is the Sanctum floor: the board is inlaid in the stone, with twelve perches in a grid behind Black's side. |
| Map style | A murmuration. The nodes are pigeons in a great swirling flock that slowly settles into the shape of the tower as Viktor climbs. Once a floor is passed, its pigeons land and sit still. A brass floor directory by the stairs names each floor, written for pigeons ("Floor 8: Bell Chamber. Visitors with hands, please do not ring"). The boss node is the twelve perches. The flock motion is off with Reduce Motion (the pigeons are already settled). |
| Floor asides | One line from Viktor on each floor, shown on the map as he arrives (section 10). They track his disbelief from polite to exhausted. Text only, no effect on play. |
| Music | `tower-5` on the map, `tower-5-battle` in matches, `boss-flock-1` to `-3` in the boss fight (section 13). A choir of coos, played completely straight. |

## 2. Run settings

| Setting | Value |
|---|---|
| Floors | 18 (17 plus the boss); 15 on runs started before Dec 2026 (section 3, Longer map) |
| Expected length | About 110 minutes on the long map (70 to 100 on the old 15-floor map). The longest run. It saves after every node. |
| Viktor's colour | Seeded per match node. The boss is always White for Viktor. |
| Draft limits | Budget 12, max 5 cards, max 2 per category (README default) |
| Starting Composure | 3 (max 3) |
| Starting Feathers | 25 |
| Starting card | Pick 1 of 3 from all built cards (no curses) |
| Bots | Pigeon at depth 2 for most NPCs, seeded slips per NPC. Magnus for the gatekeeper (depth 4, 28% seeded slips, set by the balance run), and possibly the boss (section 9). |
| Clock | None |

### Tower 5 card pool

**Every built card.** Cards are offered by Tier weight so rewards stay useful: Tier B 45%, A 40%, S 15%. A run keeps the card Tiers it started with (`story/tiers.ts`), so a later Tier change never changes its offers. Curses come only from events, the Roost's "Invite the Flock" and Madness. At Madness 51+ (the README's hidden-card rule has nothing left to unlock here), one card in each reward is replaced by a curse that pays 15 Feathers if taken.

## 3. Node map

### Longer map (runs from Dec 2026)

New runs (`RunRecord.mapRules: 2`, [design](../design/story-longer-towers-and-upgrades.md)) have 18 floors, not 15. The floor numbers in this section are the short map's: every floor above 8 moves up by 3, and floor-limited events move with them. Floor 7 Landing, floor 8 gatekeeper (unchanged). Added: 9 open, 10 a second Landing Perch ("The Choir Loft" on the floor directory), 11 open. Viktor has three new floor asides for 9 to 11 (`TOWER_5_LONG_ASIDES`).

| Short map | Long map |
|---|---|
| Tough window 5 to 13 | 5 to 16, at most 5 |
| Roosts on 4 and 11 | 4 and 14 |
| Old Friends on 12 | 15 |
| The Gallery Steps Perch on 14 | 17 |
| Boss on 15 | 18 |

### Fixed floors

| Floor | Fixed content |
|---|---|
| 1 | Match against Brother Pip or Sister Crumb |
| 4 | **The Bread Stall** (Roost) is one of the nodes |
| 7 | **The Nave** (Landing Perch). Every node is a Perch. |
| 8 | **The Bell Chamber** gatekeeper: one Tough Match against Magnus, plus one Match node beside it |
| 11 | **The Bread Stall** again (second Roost) |
| 12 | **Old Friends** (new): every node on this floor is a rematch with one of the earlier bosses' pigeons (Margaret, Folio, Basil, Envoy), without the boss mechanic, the boss watching from the front row (section 4) |
| 14 | **The Gallery Steps** (Perch) |
| 15 | **Boss: The Flock** |

### Seeded floors

Floors 2, 3, 5, 6, 9, 10 and 13 use README section 2's rules with these settings:

- Tough Matches on floors 5 to 13. At most 4 per map, counting the gatekeeper (Old Friends does not count).
- At most 2 Roosts (floors 4 and 11). No Roost or Perch on two floors in a row.
- Open-floor weights: Match 45, Flock Event 30, Tough Match 25.
- Overgrown and Masked nodes from Towers 3 and 4 both appear here, about 1 node in 6 each (never both on one node).
- The Pigeon Who Was There event appears at most once, on floors 9 to 13.
- The Department of Perches appears at most once, on floors 5 to 10. The Forecast appears at most once.
- Each opponent appears at most once per map while the pool lasts (a Tough node takes an unmet Match pigeon once Sid and Margaret are met; a long map can meet a Match pigeon twice). Margaret is either a Tough Match or an Old Friends node on one map, never both.

A typical run is 9 or 10 matches, 4 events, 2 Roosts, 2 Perches, Old Friends and the boss.

## 4. Matches and opponents

Every opponent in Tower 5 is a pigeon. Each has one signature weirdness, one chess style the bot settings and cards make real, and a fixed loadout. Art descriptors and bios are in [characters.md](../characters.md#tower-5-the-sanctum-cast). In matches each shows its own name (owner decision), never the bot it runs on.

| Opponent | Signature weirdness | Chess style | Bot | Fixed cards | Points | Where |
|---|---|---|---|---|---|---|
| **Brother Pip, the Novice** | Wears a robe for a much larger pigeon. Has taken a vow of silence and breaks it constantly to apologise. | Careful and polite. Retreats a lot, then bows. | Pigeon d1, 10% slips | The Birds, Monument To Gerald | 3 | Floor 1, Match |
| **Sister Crumb** | Blesses every crumb before eating it, then everything else. | Defends everything. Every piece is protected, slowly. | Pigeon d1, 10% slips | Wonderbread, Retaliatory Swipe, Bless You | 5 | Floor 1, Match |
| **Ambrose Quill, Notary Public** | Commissioner for Oaths. Witnesses and stamps every move. Will not proceed unless things are on the record. | Everything announced, nothing hidden. Plays by the book, in triplicate. | Pigeon d2, 5% slips | Spoiler Alert, Forgive Me, For I Have Moved | 6 | Match, floor 2+ |
| **Doug** | Three pigeons in a trench coat and a hat, presenting as one tall man called Doug. Everyone calls him Doug and asks after his wife. | Three minds, one army. Sudden changes of plan. His slips are "the coat disagreeing". | Pigeon d2, 10% slips | Yeah, There Are Three Of Them, Sus | 6 | Match, floor 2+ |
| **Ruy Lopeck** | Speaks only in chess notation. All of it: greetings, feelings, the weather. | Pure theory. Loves en passant more than anything in the world. | Pigeon d2, 14% slips | Hopscotch, I've Been Waiting For This, Poker Face | 6 | Match, floor 3+ |
| **Geraldine** | Gerald's mother. Same expression. Has opinions about Viktor's posture. | Sits on things until they give up. | Pigeon d2, 10% slips | Hatoful Gambit (Quirk: Lone Bird), Distracted Piece, Monument To Gerald | 3 | Match, floor 3+ |
| **Nimbus Pluvial, the Weatherpigeon** | Presents the Sanctum weather in front of a map of the Sanctum. Indoors. Forecasts bread, wind and Geralds. | Reads the board like a front coming in. Times everything to the storm. | Pigeon d2, 10% slips | Winter Is Coming, The Storm Closes In, Crystal Ball | 6 | Match, floor 3+ |
| **The Feral Choir** | Six pigeons who sing one note in harmony and move as a section. | Moves in formation. Sideways, together. | Pigeon d2, 10% slips | Twin Telepathy, Crab Rave, Run, Forrest, Run | 7 | Match, floor 4+ |
| **Dr. Hildegard Plume, Psychoanalyst** | Brings a small couch to the board. Asks Viktor how he feels about pigeons. Her own pieces are in therapy. | Her Queen is working through some things. Strong, needy, predictable. | Pigeon d2, 5% slips | Slay Queen, Main Character Syndrome, Imposter Syndrome | 3 | Match, floor 5+ |
| **Sid** | A pigeon who is a seagull. Paper beak, painted yellow. Says "MINE." Everyone respects this. | Grabs material. Steals pawns, his own included. | Pigeon d2, 5% slips | Everyone Has A Price, YEET (Quirk: Long Throw), MINE! | 6 | Tough Match |
| **Margaret**, 1,400 (with Wren watching) | The only pigeon in the Sanctum who does not talk. She never has. Wren sits in the front row. | Better than last time. She has been practising. | Pigeon d2, no slips | Hatoful Gambit, Did I Do That? | 7 | Tough Match |
| **The Pigeon Who Was There** | One bent feather. Carries a folded score sheet in its beak. Claims to have been Viktor's real World Championship opponent. Speaks only by tapping the sheet. | Plays Viktor's own World Championship game back at him. | Pigeon d2, 5% slips | Slay Queen, Everyone Has A Price, YOU DIED | 8 | Only from its event |
| **Magnus Carl-seed** | Gatekeeper of the Bell Chamber. Refuses all bread that is not artisanal. Has never once looked surprised. Talks less than the others, which here makes him seem reserved. | Precise. Nothing wasted, nothing hurried. | Magnus, depth 4, 28% slips | I Hereby Declare, Bullet Time, The Bodyguard | 11 | Floor 8 Tough Match only |

Loadout checks against `draft/rules.ts`: no own or match conflict in any loadout. Crystal Ball has its partner (The Storm Closes In is a timed event card). Dr. Plume's two curses pay for a strong Queen card and her curses do not conflict with Slay Queen. Ruy Lopeck's Poker Face hides which piece he moved in Viktor's log, which is the joke: the pigeon who only speaks notation keeps his own notation secret. Margaret keeps her loadout from the approved plan.

*Changed 8 Dec 2026:* the Pigeon Who Was There brings Everyone Has A Price instead of Moneyball (Slay Queen went from 5 to 6 and Moneyball from 4 to 6 in the Phase 1 balance change, which would have put the old loadout at 9. Fixed loadouts fit 8, Magnus excepted as the gatekeeper). Runs started before then keep the old loadout for the whole run, so they replay and verify as played (`RunRecord.npcLoadouts`, `StoryNpc.before`).

*Changed 8 Dec 2026 (Phase 2 costs):* the Feral Choir brings Run, Forrest, Run instead of Gotta Go Fast (Gotta Go Fast went from 2 to 4 points, which put them at 9; fixed loadouts fit 8). Their gimmick reads "Two pieces move as one, pawns step sideways, and the King runs." Runs started on earlier loadouts keep the old one for the whole run (`RunRecord.npcLoadouts` 2, `StoryNpc.loadoutV1`).

*Changed 8 Dec 2026 (no Ctrl+Z):* no bot can press Ctrl+Z, so Magnus carried a dead 4-point card. He brings I Hereby Declare instead (still 11 points): he closes a line by decree, which fits him: precise, nothing wasted. His gimmick reads "The gatekeeper, on the Magnus bot. He closes a line by decree, moves twice, and guards his King. Pays 2 extra Prestige." New runs use loadouts 3 (`RunRecord.npcLoadouts` 3). Runs on loadouts 1, 2 or unset keep Ctrl+Z for the whole run (`StoryNpc.loadoutV2`).

### Old Friends (floor 12)

Each node is one earlier boss's pigeon, picked by seed: **Margaret** (Wren watching), **Folio** (the Archivist watching), **Basil** (the Groundskeeper watching, Basil plays from his flowerpot), **Envoy** (the Diplomat watching); two or three per map. The bosses sit in the front row and treat their pigeon playing a grandmaster as entirely normal. The pigeons play **without their boss's mechanic**, with only the boss's fixed cards, at their Tower's boss bot settings plus no slips. Winning pays 30 Feathers, a card pick and 1 Composure. If Margaret is an Old Friends node, she is not also offered as a Tough Match on the same map. Each has a short scene:

- **Wren:** "Margaret's playing on her own today. I'm just here for support." **Margaret:** (adjusts name tag)
- **Archivist:** "Folio wanted a game. I've left the book downstairs. I'm told it's good for both of us." **Folio:** (closes a book that is not there)
- **Groundskeeper:** "Basil won't leave the pot, so I've carried it up. Mind the stairs, he gets dizzy." **Basil:** (shifts in the flowerpot)
- **Diplomat:** "Envoy asked to represent us today. I have every confidence." **Envoy:** (opens the tiny briefcase. It contains a smaller chessboard.)
- **Viktor** (to whichever boss is first): "Your pigeon is going to play me." **Boss:** "Well, yes. It's the Sanctum."

**Rewards.** Matches 20 Feathers and a card pick; Tough Matches 35 Feathers, a card and a relic pick; Magnus 50 Feathers, a card, a relic and 2 extra Prestige.

## 5. Flock Events

Every event happens in the pigeon-run world. The pigeon in each scene treats it as an ordinary day at work. Viktor's line is the only one that notices.

### Bread at the Door (fixed on floor 2 of the first Tower 5 run)
At the foot of the tower an old woman sells bags of bread. Beside her, a pigeon in a peaked cap checks tickets. Viktor does not have a ticket. The bread is the ticket.
- **Buy a bag and feed them.** Pay 10 Feathers. Gain 1 Composure. Gain Monument To Gerald. *Ticket inspector:* "Lovely. Through you go, sir. Mind the step." *Viktor:* "...You spoke." *Ticket inspector:* "Mind the step."
- **Buy a bag and keep it.** Pay 10 Feathers. Gain the Stale Baguette relic. *Ticket inspector:* (punches the bag. Hands it back.) "Valid for one ascent."
- **Walk past.** Gain 10 Feathers. *Ticket inspector:* (writes something down) *Bread seller:* "He's only doing his job, love."

### The Department of Perches
A tiny desk on the landing. **Deputy Registrar Wimbleton Coo** sits behind it, under a sign: *Visitors above this floor must hold Form P-1 (Permit to Climb)*. There is a queue. It is all pigeons, and Viktor.
- **Fill in the form.** Pay 15 Feathers. Gain the Pigeon Whistle relic. *Viktor:* "Species." *Registrar:* "Just put 'other', sir. We get a few."
- **Ask to see the manager.** Gain 20 Feathers. Gain Case Of The Mondays (curse 1). *Registrar:* "I am the manager." (stamps something) "And this is the complaints form."
- **Climb without one.** Gain 1 random card (Tier A). Lose 1 Composure. *Registrar:* (does not look up) "We'll be in touch."

### The Forecast
A pigeon in a sharp suit stands in front of a weather map of the Sanctum. It is indoors. **Nimbus Pluvial** gestures at a cloud over the choir loft.
> **Nimbus:** "A band of crumbs moving in from the west. Scattered Geralds by evening. Back to you."
> **Viktor:** "Back to whom?"
- **Trust the forecast.** Gain Crystal Ball and one random built card from Crystal Ball's timed-event list (`TIMED_EVENT_CARDS`), so Crystal Ball always has a partner. *Viktor:* "We are inside." *Nimbus:* "Mostly inside."
- **Ask for the long-range forecast.** The map shows the next two matches' opponent cards (like the Masked Ball's watch). *Changed from design: matches, not floors.* *Nimbus:* "Pigeons all week, I'm afraid."
- **Open a window.** Gain 25 Feathers. Gain Bless You (curse 1). *Nimbus:* "I did say breezy."

### The Council Meets
A small council of pigeons on a window ledge holds a vote on Viktor. They have an agenda. He is item 4.
- **Vote yes.** Gain a random card (any built card, Tier A or S). Gain a random curse (rating 1 or 2). *Chair:* "Carried. Thank you, Mr. Crumb. Item 5: the gutters."
- **Vote no.** Gain 25 Feathers. *Chair:* "Also carried. Item 5."
- **Abstain.** Gain 1 Composure. *Chair:* "Noted." *Gerald:* (from somewhere, approves of this)
- *Viktor (any choice):* "What was the motion?" *Chair:* "It's in the minutes."

### A Breadcrumb Trail
A line of breadcrumbs leads into the dark of the crypt. A small sign by the first one reads: *Trail maintained by the Sanctum Trails Committee.*
- **Follow it.** Skip to any node on the floor after next that the map links to. Gain 1 random relic from the Tower 5 pool. Lose 1 Composure. *Viktor:* "This is a trap." (it is a well-maintained trap)
- **Eat one.** Gain Lunch Break (curse 2). Gain 30 Feathers. *Passing pigeon:* "Those are for the trail, sir."
- **Sweep it up.** Remove 1 curse. *Trails Committee:* (writes a strongly worded letter)

### The Crypt of Lost Bread
Shelves of bread from every century, catalogued. The **Archdeacon of Crumbs**, a very old pigeon in reading glasses, keeps the index.
- **Take a very old roll.** Gain a Trinket drop roll and Rubber Banding (curse 2). *Archdeacon:* "Sign it out, please. That one's on loan from 1640."
- **Leave an offering.** Pay 20 Feathers. Gain Viktor's Old Scoresheet relic. *Archdeacon:* (nods, once) "We'll file it under C."
- **Leave.** Nothing happens. *Archdeacon:* "Mind the Tudors on your way out."

### Gerald's Family Reunion
Two hundred pigeons in their best hats. They all look like Gerald. One of them is Gerald. A pigeon with a clipboard asks Viktor to take the photo, because he has hands.
- **Take the photo.** Gain 1 Composure. *Viktor:* "Everybody say... no. Do not say anything." *Two hundred Geralds:* (do not say anything, perfectly)
- **Find the real Gerald.** Gain Distracted Piece (curse 2) and 40 Feathers. *Gerald:* (was standing behind him the whole time)
- **Get in the photo.** Gain Hatchery. *Geraldine:* (straightens Viktor's tie) "Chin up. You're family now."

### The Choir Loft
The Feral Choir rehearses a hymn. It is one word. The word is "coo". A pigeon with a baton has been rehearsing them since 1802.
- **Join in.** Gain 1 Composure. Gain the Birdseed Pouch relic. *Viktor:* (sings. On key. Nobody expected that.) *Choirmaster:* "Second row, please. Altos."
- **Ask them to keep it down.** Gain 20 Feathers. *Choir:* (louder)
- **Conduct.** Pick 1 of 3 cards (Tier S only). Gain Peer Pressure (curse 2). *Choirmaster:* (hands over the baton without a word, retires on the spot)

### The Pigeon Who Was There (floors 9 to 11, at most once)
A scruffy pigeon with one bent feather waits on the stairs. In a building full of pigeons who talk, this one does not. It holds a folded score sheet in its beak. It claims, by tapping the sheet, to have been Viktor's real opponent at the World Championship.
- **Play it.** The next match or event node becomes a Tough Match against the Pigeon Who Was There (section 4); Viktor's colour comes from the match seed. Win: gain the Ballot Box relic (offered alone, to replace one, if relics are full). *Changed from design: floors 9 to 11, since after floor 13 no match or event node is left; floor 12's Old Friends are not replaced.* *Viktor:* "My opponent was Ivo Stannard." *Pigeon:* (taps the sheet. Under Stannard's name, in very small writing: "and associates".)
- **Read the score sheet.** Gain 1 Composure. *Viktor:* (reads the last move. It is his. It was always his.) **(51+)** "It was mine. It was always mine. That is the funny part."
- **Shoo it.** Gain 15 Feathers. *Pigeon:* (does not shoo)

### A Letter from Wren
Only if Margaret is not a node on this map. A pigeon in a postman's cap delivers it, then waits for a tip. A crayon drawing, folded very small: Viktor, Margaret and a lot of birds on top of a tower. Viktor is smiling in it. He has never smiled.
- **Keep it.** Gain Margaret's Feather. Gain 1 Composure. *Postman:* (still waiting for the tip)
- **Write back.** Gain 25 Feathers. *Viktor:* "Dear Wren. I am not smiling. The pigeons here talk. Did you know? Regards. P.S. Margaret is well." *Postman:* (takes the letter. Reads it. Seems to find nothing unusual in it.)

## 6. The Roost: the Bread Stall

On floors 4 and 11, **Mrs. Dumpling's Bread Stall**. Mrs. Dumpling is a round pigeon in a floral pinafore. She runs the stall. The old woman from the door works the till for her and calls her "Mrs. D". A Tower 5 Roost shows Mrs. Dumpling as the shopkeeper portrait.

| Item | Price |
|---|---|
| 3 cards from all built cards (never curses, never owned cards) | 1 pt: 20 · 2 pt: 28 · 3 pt: 36 · 4 pt: 44 · 5 pt: 52 Feathers |
| 1 relic from the Tower 5 relic pool | 50 Feathers |
| Remove a curse | 35 Feathers, +10 each time in the same run |
| A warm roll: recover 1 Composure | 40 Feathers |
| **Invite the Flock**: gain a random curse (rating 1 to 3) | Gain 30 Feathers. For Madness runs and Viktor's Monocle. |
| Sell a card | Gain 10 Feathers. Curses cannot be sold. |

Lines (one per visit, by seed):
> **Mrs. Dumpling:** "You look peaky, love. Have a roll."
> **Mrs. Dumpling:** "We don't usually get your sort up this far. No offence."
> **Viktor:** "You are a pigeon running a bakery." **Mrs. Dumpling:** "Since 1974, love." **Bread seller:** "Best rolls in the square."

### The Perches

- **The Nave (floor 7, Landing Perch).** A service is in progress. The vicar is a pigeon. **Verger Pidgely**, a thin pigeon in a black gown, shows Viktor to a pew and whispers the options. *Verger:* "Rest, sir? Or a quiet word with the chaplain about your curses?"
- **The Gallery Steps (floor 14).** Verger Pidgely again, handing out programmes for the Sitting. The Scout option is the programme: the Flock's fixed card, the blocs and their leans, in plain words. *Verger:* "You're on after the gutters, sir."

## 7. Relics

| Relic | Rule | Where |
|---|---|---|
| **Ballot Box** | Boss effects are announced one round earlier. In this fight: Motions are announced two rounds ahead. | The Pigeon Who Was There only |
| **Stale Baguette** | After each match, gain 5 Feathers for each pigeon card in it (The Birds, Distracted Piece, Hatoful Gambit, Monument To Gerald, Hatchery), either side, at most 20. *Changed from design: counting the cards, not each landing, keeps it checkable from the run record.* | Event, Roost |
| **Viktor's Old Scoresheet** | Max Composure +1 this run, and recover 1 now. | Crypt event, Tough Match |
| **Birdseed Pouch** | Each time your Madness state changes (Composed, Unsettled, Unravelling, Lost, Full Flock), gain 15 Feathers. | Event, Roost |
| **Pigeon Whistle** | At the Perch, the Scout option also shows the cards of the two matches after the next one (three in all). *Changed from design: counted in matches, not floors, like every other scout.* | Roost, Tough Match |
| **Margaret's Name Tag** | Recover 1 Composure now. At the next Perch, "recover Composure" recovers 1 more. *Changed from design: Old Friends is only floor 12 and the tag is won there, so "after each Old Friends match" could never happen.* | Old Friends (Margaret) only |

Rule checks: none touches a King, removes a piece or hides anything. Stale Baguette counts events after the match, so it changes no match rule.

## 8. Trinket sources

Tower 5 is where White (Any) and Gold (Pact) Trinkets live.

| Source | Trinket |
|---|---|
| Story drop after any Tower 5 win | Existing pool, every colour, once built |
| The Crypt of Lost Bread | One extra drop roll |
| Magnus, first win | **Souls Farm** (YOU DIED, Gold): +2 Feathers per Story match. Already designed in progression.md 1.5. |
| First Flock clear | **Pigeon Patron** (Monument To Gerald, White): the statue also blocks Gerald landings next to it. Already designed in progression.md 1.5. |
| Any Old Friends win | One extra drop roll |

## 9. The boss: the Flock

### Who they are

**The Flock.** Twelve pigeons on twelve perches, voting on every move. They are the flock that landed on Viktor's board at the World Championship. They did not mean anything by it. It was a public place. They have been playing chess ever since, as one army, by vote. They are very good at it, and very bad at agreeing. Every pigeon in the Tower speaks of the Sitting the way people speak of Parliament: with respect, and without much hope.

Names from [characters.md](../characters.md). The Black pieces in this fight are the Flock themselves:

| Bloc | Lean | Voters (piece, start square) |
|---|---|---|
| **Doves** (olive branch badge) | Cautious. Defends, retreats, castles. | **Beakonsfield**, the Speaker (Queen, d8), **Dovey Jones** (Bishop, c8), **Plumella** (Bishop, f8), **Coo-per** (Pawn, d7) |
| **Hawks** (talon badge) | Aggressive. Captures, checks, advances. | **Wingston** (Rook, a8), **Squabrina** (Rook, h8), **Peckham** (Knight, b8), **Hatchworth** (Pawn, e7) |
| **Crumbs** (bread roll badge) | Bread-focused. Heads for the Bread square. | **Crumbert** (Knight, g8), **Gustav Grain** (Pawn, c7), **Pidge Podge** (Pawn, f7) |
| *Abstains* | | **Gerald** (King, e8). Gerald abstains. He was the first to land on Viktor's board. He looks like he knew. |

The other four Black pawns are the public gallery. They have no vote.

- **Portrait:** the twelve perches in a grid, each pigeon with its badge. Beakonsfield wears a tiny Speaker's wig. Gerald sits a little apart, not voting.
- **Badges** use an icon, a colour and a name in the tooltip. Never colour alone.
- **Voter lines:** after Beakonsfield tables a Motion, a member of that bloc still in the chamber seconds it. A voter whose piece is taken says goodbye. Each coos, and Subtitles give the meaning from their quirk (`VOTER_LINES`).
- **Voter quirks** (tooltip text only, no effect on play): Beakonsfield has said only "Order" since 1911. Dovey Jones keeps a locker of confiscated breadcrumbs. Plumella knits during debates. Coo-per takes the minutes, in Coo. Wingston gives every speech as if it were his last. Squabrina has been suspended from the chamber four times and is proud of all of them. Peckham hops when he is excited, which is always. Hatchworth is new and has not yet been told anything. Crumbert keeps a sandwich under his wing for emergencies. Gustav Grain wants it noted that he objects. Pidge Podge votes with whoever spoke last. Gerald abstains.

### Setup

| Setting | Value |
|---|---|
| Bot | Pigeon at depth 2, 2% slips (balance run), with the bloc lean (below). |
| Colour | The Flock plays Black (the Ink Murmuration look). Viktor is White. |
| Fixed cards | **The Birds** (a flock lands on empty squares every few rounds). |
| Boss mechanic | **The Vote**: blocs, leans and Motions, in three Sittings |
| Viktor's draft | Normal Tower 5 limits. Viktor's own The Birds is greyed out ("The Flock is using these squares"); Crop Circles, Tide Goes In and Thinking With Portals are already blocked by the existing conflicts with The Birds. |

### The Vote

1. **The tally.** A tally sits in the boss strip: "Doves 4 · Hawks 4 · Crumbs 3". It changes live as voters are captured. A captured voter flies to the gallery and stops voting. A promoted voter pawn keeps its vote.
2. **The leading bloc.** The bloc with the most voters on the board leads. In a tie the bloc that led before keeps the lead. At the start the Doves lead (the Speaker is a Dove).
3. **The lean.** The leading bloc sets how the Flock plays. The bot finds its best move, then picks among moves within half a pawn of it by the lean: Hawks prefer captures, then checks, then forward moves; Doves prefer moves that defend an attacked piece, then retreats, then castling; Crumbs prefer moves that bring a piece nearer the **Bread square**. The strip says it in one line: "The Hawks lead. The Flock prefers captures." The Bread square is a marked square on ranks 3 to 6, shown with a bread icon, moved by seed each time a Motion ends.
4. **Motions.** Every few rounds the leading bloc tables a **Motion**: a short boss effect from its own deck. It is announced at the end of a round with the tally, its name, its badge and its marks, and starts at the start of the round after next (one full round of warning). One Motion at a time.

**Viktor's lever is the capture.** He cannot cancel a Motion. But the bloc he leaves on the board decides how the Flock plays and which Motions come. Capturing Hawks makes the Flock cautious; capturing Doves makes it reckless. That is a chess decision with a known result.

### Motions

| Bloc | Motion | Effect | Lasts | Reuses |
|---|---|---|---|---|
| Hawks | **Dive** | A marked Flock rook may shove an adjacent piece one square on its next move (no King, no capture). | Its next move | YEET |
| Hawks | **Talons** | A marked Flock knight may make two jumps on its next move, capturing only on the second. | Its next move | Bullet Time |
| Hawks | **Berserk** (Sitting 2+) | A marked Flock piece (never the Queen or King) may capture twice in one move on its next move. | Its next move | BOY. |
| Doves | **Shield Wall** | Two marked Flock pawns each shield a neighbouring piece from capture for one of Viktor's moves. | 1 of Viktor's moves | Wonderbread |
| Doves | **Tea Break** | Neither Queen can capture. | 2 rounds | Queens Are Having Tea |
| Doves | **Personal Space** | Viktor's pawns next to Gerald are pushed one square back, if the square is empty. | Instant | Get Off My Lawn |
| Crumbs | **Lunch Recess** | Every rook and Queen, both sides, cannot move. Cancelled for a side in check. | 1 round | Lunch Break (both sides) |
| Crumbs | **Seagull!** | Each side's most advanced pawn (marked) is dragged one square back, if the square is empty. | Instant | MINE! (both sides) |
| Crumbs | **Feeding Time** | A pigeon sits on one marked non-King piece of each side. Each cannot move for its owner's next move. It still gives check. | 1 move each | Distracted Piece's hold |

Motion details:
- All marks from the seeded random source at the announcement. They never change.
- A Motion whose marked piece is gone when it starts does nothing and says so. A Motion that clashes with a card in play is never tabled; another is drawn from the same bloc's deck.
- A Motion never checks or mates Viktor by starting. If it would, that part does nothing and the strip says so.
- Feeding Time never picks a piece that is Viktor's only legal mover. Core rule 4 handles the rest.

### Sittings (phases)

| Sitting | Name | Starts | Motions |
|---|---|---|---|
| 1 | **Call to Order** | Round 1. First Motion at the end of round 4. | Every 5 rounds, from the leading bloc's deck (Berserk excluded) |
| 2 | **Filibuster** | The Flock has lost 8+ points, or a whole bloc has been captured, or round 16 | Every 4 rounds. **Coalition:** the top two blocs take turns tabling Motions, leader first. Berserk included. |
| 3 | **Full Flock** | The Flock has lost 16+ points, or two whole blocs have been captured, or round 30 | Every 4 rounds, from all three decks by seed. **Gerald votes**: every voter left votes as one, so there is no lean; the Flock plays its best move. The board takes the full Full Flock look (frame and margins only). |

- A Sitting only moves forward. On a Sitting-change round nothing else happens.
- **Wiping out a bloc is the Margaret of this fight.** It pushes the Sittings on. In Sitting 3 the lean is gone, so the Flock plays its strongest chess.
- The Birds keeps its own timer the whole fight, as Hatoful Gambit's hops did for Wren. A Motion never lands on a square The Birds has marked, and the other way round.

### Win, loss, draw

Checkmate wins. A loss ends the run. A draw costs 1 Composure and replays with a new seed.

### Build notes (changed from design)

- **Dive** happens when the Motion starts: the marked rook shoves one of Viktor's pieces next to it at once, by YEET's rule (never a King, never a pawn onto rank 1 or 8, never onto a square The Birds has marked). Not as the rook's next move, so the bot does not need a new ability.
- **Talons** gives the marked knight Bullet Time's double jump for the Flock's next move, whichever piece moves. A knight still on Bullet Time's cooldown is not marked.
- **Shield Wall** marks up to two Flock pieces next to a Flock pawn; they cannot be captured on Viktor's next move. Like every move rule (Tea Break and Lunch Recess too), it does not apply while that side is in check.
- **Berserk** marks any Flock piece but the Queen and King, and chains with BOY.'s capture finder, once, on the Flock's next move only.
- **Personal Space** and **Seagull!** mark their pawns when tabled; only those pawns move, and only while still pawns (Personal Space: still next to Gerald).
- **Clashes**: each Motion has a card it is never tabled beside (`MOTION_CLASH`): YEET, Bullet Time, BOY., Wonderbread, Get Off My Lawn, Lunch Break, MINE!, Distracted Piece. Queens Are Having Tea is not built yet.
- **Viktor's coo** (section 10): when the title is restored, and in the epilogue, Viktor coos and, with Subtitles on, says the right thing in pigeon for the first time ("[Thank you.]", "[Morning.]"). A narrator line, with Subtitles on only, notes that every pigeon understood him. Beakonsfield's subtitles only ever say "Order."; the motions are stage directions.
- **Doves' lean**: "defends an attacked piece" is built as "moves an attacked piece to a safe square", then retreats, then castling.
- A Motion's start that a Sitting change lands on moves one round later. A Motion never starts on a square The Birds has marked.

### Fairness check against the bible

| Rule | How the Flock passes |
|---|---|
| Core 1, the King is sacred | No Motion marks, moves, holds or hides a King. Personal Space pushes pawns, never Gerald. Gerald is a normal King in every way. |
| Core 2 and 3 | Every Motion reuses card code that skips self-check. Feeding Time keeps check by normal movement. |
| Core 4 | Lunch Recess is cancelled for a side in check. Feeding Time avoids Viktor's only mover. |
| Core 6, seeded | The lean is a fixed rule over the bot's seeded search. Motion draws and marks use the game seed. Replays rebuild everything. |
| Rule 03, legible | The tally, the leading bloc and its lean are always on screen in one line. Each Motion shows a full round ahead with its badge and marks. One Motion at a time. |
| Boss rule 5, no cancel | Captures change who leads, never an announced Motion. |
| Pillar 2 | The lean makes the Flock predictable and a little weaker than its best line, and the better player uses that. The balance run checks that The Vote moves the decent-player rate by no more than 15 points against the same bot with only The Birds. |

### Full Flock: the secret card

README section 6 leaves the Full Flock card to Tower 5. This is its design. It is not drafted and not in any pool.

> **Full Flock** · Secret · Scope: Owner (Viktor) · Cost 0 · Curse rating 0 (it is the Madness itself)
> While Viktor's Madness is 100, every Story match adds Full Flock to his side. Every 8 rounds the flock descends: it is announced one round ahead, then for 1 round a flock lands on 4 empty squares of ranks 3 to 6 (The Birds' rules) and a pigeon sits on one of Viktor's non-King pieces for his next move (Distracted Piece's hold; it still gives check). Viktor wins 10 extra Feathers for each match won while it is active.
> *"They are not on the board. They ARE the board."*

- It follows every core rule: seeded, announced, never touches a King, and core rule 4 applies.
- **Curse must pay (Rule 08):** the payoff is the Feathers, the Monocle and the Madness card rewards. It is a run state, not a pick, so it has no point value.
- In the Flock fight it does not stack with the Motions: while the boss fight runs, Full Flock is paused (one boss effect at a time). The Full Flock look stays.
- **Built** (`story/fullFlock.ts`), in the bible's Secret cards. The flock lands on a 2×2 block, The Birds' shape, for the "4 empty squares". *Changed from design: Tower 5 matches only for now, so saved Tower 1 to 4 runs that reached Madness 100 replay as played. Other Towers need a run record version first. The hold is a move rule, not Distracted Piece's hold: it lifts in check or when it would take the last legal move, has no shoo, and never sits on Viktor's only mover. If the announced block is no longer empty, the flock does not land.*

## 10. Dialogue script

Pigeons coo, and with Subtitles on they mean every word below. Humans in the Tower agree with the pigeons. Margaret, Gerald, Folio, Basil and Envoy stay silent, as always. Viktor is the only one who reacts, and he reacts more each floor: polite on the way in, pointed in the middle, exhausted near the top, and at the boss he stops asking.

### Arriving at Tower 5

> *The cathedral in the city square. Pigeons on every ledge, every statue, every step. All of them turn to look at Viktor at the same moment.*
> **Viktor:** "Good evening."
> **A pigeon on the steps:** "Evening."
> **Viktor:** (stops)
> **Bread seller:** "You'll want a bag, love. They don't let you up without one."
> **Viktor:** "That pigeon said 'evening'."
> **Bread seller:** "Well, it is evening."

### Floor asides

One line per floor, shown on the map when Viktor arrives on that floor. Fixed, not random, so the arc reads in order. Text only.

| Floor | Viktor |
|---|---|
| 1 | "The pigeons are wearing hats. That is fine. It is a cathedral." |
| 2 | "A pigeon checked my ticket. I will not mention it." |
| 3 | "A pigeon held a door for me. I said thank you. I do not know why." |
| 4 | "The bakery is run by a pigeon. The woman works for her. She seems happy." |
| 5 | "There is a notice board. The notices are for pigeons. One of them is about me." |
| 6 | "I asked a man on the stairs whether he had noticed the pigeons. He asked which ones." |
| 7 | "The vicar is a pigeon. The congregation is pigeons. I am in the wrong pew." |
| 8 | "The bell ringer is a pigeon. He uses his whole body. It is very moving." |
| 9 | "I have started nodding back at them." |
| 10 | "I now hold a permit issued by a pigeon. It is laminated." |
| 11 | "The bread seller asked if I was eating properly. A pigeon answered for me." |
| 12 | "Old friends. Their pigeons will play. The people have come to watch. Naturally." |
| 13 | "Nobody else finds this strange. I have checked. I have checked with everyone." **(51+)** "Nobody else finds this strange. Perhaps I am the strange one." |
| 14 | "If one more pigeon offers me a programme, I will take it. I will read it. I am so tired." |
| 15 | "Very well." |

### Opponents

Each opponent has an intro, a line when it loses and a line when it wins. In-match chat lines follow the same voice (one per capture, check and promotion, as in Tower 1).

**Brother Pip, the Novice**
> **Brother Pip:** (bows so low the robe falls over its head) "Sorry. I'm under a vow of silence."
> **Viktor:** "You are talking."
> **Brother Pip:** (from inside the robe) "Sorry."
- He loses: (bows again. Falls over.) "Sorry."
- He wins: "Oh no. Sorry. Sorry."
- In match: "Sorry." (after every capture)

**Sister Crumb**
> **Sister Crumb:** (blesses a crumb. Blesses another. Blesses Viktor's bishop.) "Bless."
> **Viktor:** "Please do not bless my pieces."
> **Sister Crumb:** "They need it more than mine, dear." (blesses his rook, firmly)
- She loses: (blesses the board) "Bless it anyway."
- She wins: (blesses Viktor. It is somehow worse.)

**Ambrose Quill, Notary Public**
> **Quill:** (opens a ledger, uncaps a pen) "Ambrose Quill, Commissioner for Oaths. I'll be witnessing. And playing. Initial here."
> **Viktor:** "You are a pigeon."
> **Quill:** "That isn't one of the boxes." (stamps the board: WITNESSED)
- He loses: (stamps the result) "Certified. A true copy."
- He wins: (stamps Viktor's score sheet: FINAL) "No appeals. I've checked."
- In match: "Noted." (after each of Viktor's announced moves)

**Doug**
> *A tall figure in a trench coat and a hat. Three beaks show above the collar. One of them is eating a chip.*
> **Doug:** (middle voice) "Doug." (top voice) "Doug." (bottom voice, muffled) "Doug."
> **Bread seller** (passing): "Evening, Doug. How's the wife?"
> **Doug:** "Very well, thank you."
> **Viktor:** "That is three pigeons."
> **Doug:** "Doug."
- He loses: (the coat argues with itself. The hat falls off. Someone puts it back.) "Good game. Good game. Good game."
- He wins: "Doug." (all three, in harmony)
- In match, on a slip: (the coat sways) "Not that one." "You said that one." "Doug."

**Ruy Lopeck**
> **Ruy Lopeck:** "1. e4."
> **Viktor:** "Good evening."
> **Ruy Lopeck:** "1... e5?!"
> **Viktor:** "Was that a greeting or a criticism?"
> **Ruy Lopeck:** "!?"
- He loses: "1-0." (a long pause) "Resigns."
- He wins: "0-1. Qxh7#." (it is how he says "lovely to meet you")
- In match, en passant: "e.p.!!" (it is the happiest he has ever been)

**Geraldine**
> *A large pigeon with Gerald's exact expression. She looks at Viktor's posture.*
> **Geraldine:** "Shoulders back, dear."
> **Viktor:** "You are Gerald's mother."
> **Geraldine:** "He speaks very highly of you."
> **Viktor:** "He has never spoken."
> **Geraldine:** "Not to you."
- She loses: (sits on Viktor's King's square after the game. The game is over. It is allowed now.) "Well played. Sit up straight."
- She wins: (sits on Viktor) "There."

**Nimbus Pluvial, the Weatherpigeon**
> **Nimbus:** (to a camera that is not there) "And over the board tonight, a cold front from the north. Pressure building on the king's side. Back to you, Grandmaster."
> **Viktor:** "There is no camera."
> **Nimbus:** "We're live, sir."
- He loses: "Unseasonal. Back to the studio."
- He wins: "As forecast."
- In match, when the storm closes in: "As I said. Bring a coat."

**The Feral Choir**
> *Six pigeons in robes, one note.*
> **Choir:** "Coooooooo."
> **Viktor:** "Which of you is playing?"
> **Choir:** (all six take a step forward, sideways)
> **First soprano:** "We play as a section."
- They lose: (a sad minor chord)
- They win: (a major chord, held far too long)

**Dr. Hildegard Plume, Psychoanalyst**
> *She sets down a small couch beside the board.*
> **Dr. Plume:** "Please, lie down. Tell me about the pigeons."
> **Viktor:** "I would rather play."
> **Dr. Plume:** "Of course you would." (writes something) "My Queen will be joining us. She is working through some things."
> **Viktor:** "Your Queen is a chess piece."
> **Dr. Plume:** "We don't use labels here."
- She loses: "Good. Good. That's real progress. Same time next week."
- She wins: "And how does that make you feel?"
- In match, when her Queen insists on moving: "She needs this. Let her have it."

**Sid** (Tough Match)
> *A pigeon lands at the board. He wears a paper beak, painted yellow.*
> **Sid:** "MINE."
> **Viktor:** "You are a pigeon in a paper beak."
> **A passing pigeon:** "That's Sid. He's a seagull."
> **Viktor:** "He is a pigeon."
> **Sid:** "MINE."
- He loses: (screams once, leaves through a window, takes a chip on the way out)
- He wins: "MINE." (takes the board)
- In match, when MINE! drags his own pawn back: "MINE." (to his own pawn)

**Margaret, with Wren watching** (Tough Match)
> *Margaret sits at the board. She has her name tag. Wren sits in the front row, hands under their legs, vibrating.*
> **Wren:** "I'm not ALLOWED to help. Margaret said."
> **Viktor:** "Margaret. Did you know they can all talk?"
> **Margaret:** (straightens her name tag. Makes the first move. It is a very good move.)
> **Wren:** "She's been practising!"
> **Viktor:** "Wren. The pigeons here talk."
> **Wren:** "Yeah." (a pause) "Margaret doesn't like to."
- Margaret loses: (walks round the board, stands next to Viktor's King, as before) **Wren:** "She still likes you!"
- Margaret wins: (bows, very slightly) **Wren:** "MARGARET!" (it is the loudest anyone has ever said anything in the Sanctum)

**The Pigeon Who Was There**
> *The scruffy pigeon with the bent feather. It sets the pieces up in the exact position of Viktor's last World Championship game, move 41.*
> **Viktor:** "...How do you know this position."
> **Pigeon:** (taps the square where it landed, that day)
> **Viktor:** "Every pigeon in this building talks. Why not you?"
> **Pigeon:** (taps the square again)
- It loses: (taps the sheet. Folds it. Gives it to Viktor.)
- It wins: (plays move 41 again. Viktor's move. It was a mistake then too.)

**Magnus Carl-seed** (gatekeeper, floor 8)
> *The bell chamber. A large pigeon in a cravat sits beside a plate of sourdough. He has not touched it. It is not artisanal enough.*
> **Magnus:** "Crumb."
> **Viktor:** "Carl-seed." (a pause) "You are a pigeon."
> **Magnus:** "I'm aware." (looks at Viktor's opening. Does not look surprised.)
> **Viktor:** "You do not look surprised."
> **Magnus:** "No."
- He loses: (for the first time in his life, looks very slightly surprised) "Hm."
- He wins: (eats one crumb of the sourdough. Puts the rest back.) "Adequate."

### Boss: arriving at the Sanctum

> *The top of the tower. A stone floor with a chessboard set into it. Behind Black's side, twelve perches in a grid. Twelve pigeons. Eleven wear badges. One sits a little apart.*
> **Verger Pidgely:** (at the door, quietly) "Members speak only in Coo in the chamber, sir. Standing order. You may speak freely. You're a witness."
> **Beakonsfield:** (bangs a tiny gavel) "Order. Order."
> **Viktor:** "Downstairs, every one of you talked."
> **Beakonsfield:** "Order." (not in the chamber)
> **Viktor:** (looking at the twelve) "It was you. At the Championship. All of you."
> **The Flock:** "Coo."
> **Viktor:** "Is that a yes?"
> **Gerald:** (abstains)
> **Viktor:** "Eleven years. I was never wrong about a move. And then you landed, and I was."
> **The Flock:** (a long, gentle "Coo")
> **Viktor:** "...That was not an apology."
> **Beakonsfield:** "Order."
> **Viktor:** "Very well." (he sits. He has stopped asking.)

### Sitting lines

**Sitting 1: Call to Order** (fight start)
> **Beakonsfield:** "Order. Order."
> *The tally lights up. Doves 4, Hawks 4, Crumbs 3.*
> **Viktor:** "You are voting on your moves."
> **The Flock:** "Coo." (carried)

**Sitting 2: Filibuster** (by material or round)
> *Every pigeon starts cooing at once. Beakonsfield bangs the gavel. It does nothing.*
> **Viktor:** "Is this a debate?"
> **Beakonsfield:** "ORDER."
> **The Flock:** (it is a debate)

**Sitting 2: Filibuster** (a bloc wiped out)
> *The last of a bloc flies up to the gallery. The others look at their empty perches.*
> **Viktor:** "Your Hawks have left the chamber." (or Doves, or Crumbs)
> **The Flock:** (a sound like a motion of no confidence)

**Sitting 3: Full Flock**
> *Gerald stands up. Every pigeon in the room turns to look at him. He has never stood up.*
> *He votes.*
> **Viktor:** "...He votes?"
> **Beakonsfield:** (puts the gavel down. Very quietly) "Order."
> *Every pigeon in the tower lands at once, on every ledge, every beam, every frame. None of them on a square. All of them watching.*

### Motion lines

The badge of the leading bloc flashes. Beakonsfield announces. Viktor replies.

| Motion | Beakonsfield | Viktor |
|---|---|---|
| Dive | "Order." (Wingston flexes) | "Your rook is stretching." |
| Talons | "Order." (Peckham hops twice in place) | "Twice. Of course twice." |
| Berserk | "ORDER." | "That is not order." · **(51+)** "That is the most order. That is all the order." |
| Shield Wall | "Order." (two pawns link wings) | "That is very sweet. Move." |
| Tea Break | "Order." (Beakonsfield pours a very small tea) | "Again with the tea." |
| Personal Space | "Order." (Gerald looks uncomfortable) | "I am not standing that close." |
| Lunch Recess | "Order." (Crumbert produces a sandwich) | "It is not lunchtime." · **(51+)** "It is always lunchtime." |
| Seagull! | "Order?" (everyone looks at the public gallery. Sid waves.) | "Not him again." |
| Feeding Time | "Order." (a pigeon lands on Viktor's knight) | "He is not food." |

### Boss win (Viktor wins)

> *Checkmate. Gerald looks at his position. Gerald looks at Viktor.*
> **Beakonsfield:** "Order." (a vote is called)
> *The motion: that Viktor Crumb's title be restored. The tally: even. Every eye turns to Gerald.*
> **Gerald:** (abstains)
> **Viktor:** "Of course."
> *A grey pigeon lands on the last empty perch. A small name tag: MARGARET, 1,400.*
> **Viktor:** "She is not a member."
> **Beakonsfield:** "Order." (she is now)
> **Margaret:** (votes yes)
> *Carried. Three thousand pigeons in the tower say one word, together.*
> **The Flock:** "Coo."
> **Viktor:** (a long pause) "...Thank you."
> *He has never said it to a pigeon before.*
> *Downstairs, Mrs. Dumpling turns the sign on the Bread Stall: CLOSED (CHAMPION). The bread seller nods as if this happens every year.*

**Epilogue** (first win only)
> *The park, a week later. The cooing board on a stone table. Wren on one side. Viktor on the other. Margaret on the board.*
> **Wren:** "Is it true you're the world champion again?"
> **Viktor:** "It is true."
> **Wren:** "What are you going to do now?"
> **Viktor:** "Play chess." (moves a pawn. Wings, somewhere above.) "Your move, Margaret."
> **Margaret:** (moves a rook. It is not her turn.)
> **Viktor:** (does not object)
> *A pigeon lands on the bench beside him.*
> **Pigeon:** "Morning, Champion."
> **Viktor:** "Morning." (he does not look up)

### Boss loss (run ends)

> **Beakonsfield:** "Order." (a vote is called: the motion, that Viktor try again)
> **The Flock:** "Coo." (carried)
> **Gerald:** (abstains)
> **Viktor:** **(51+)** "...Coo."

### Run end (lost before the boss)

> **Bread seller:** "Back down already, love? Take a bag for next time."
> **Viktor:** (takes a bag)

## 11. Rewards

| Reward | When |
|---|---|
| Prestige Tokens | Every run |
| Story complete: the epilogue scene and the credits | First boss win |
| **The Ink Murmuration** (full piece set, `pieces:ink_murmuration`, Epic, already in the catalog). A normal Tower 5 reward (owner decision 8 in progression.md). | First boss win |
| **The Sanctum** board (`board:sanctum`, new, Epic): inlaid stone, a feather border, the iridescent sheen in the frame only | First boss win |
| **Gerald's Crown** (single piece, Rare): the Flock's King. Gerald, crown slightly askew. | Beat the Flock with every bloc still holding at least one voter |
| Gerald's companion skins **Coo-rporate Gerald** and **Goth Gerald** (art direction 12) | First boss win, and the Pigeon Who Was There win |
| Profile title **World Champion** (it replaces "Grandmaster, disputed" in Viktor's own story lines) | First boss win |
| Trinkets **Pigeon Patron** and **Souls Farm** (section 8) | See there |
| Mythic links: **Viktor's Monocle** is most natural here (Full Flock lives here). **Golden Feathers** (Giant Slayer, 10 Magnus wins) counts Story wins over Magnus once Magnus ships (owner question). | Existing Mythics |

## 12. Tutorial notes

| # | Where | Tip |
|---|---|---|
| T5-1 | Starting pick | "Tower 5 offers every card. Your cap of 2 per category still holds." |
| T5-2 | Floor 12 | "Old Friends: the earlier bosses' pigeons, no boss rules, only chess. Win to recover Composure." |
| T5-3 | Boss start | "The Flock votes. The bloc with the most pigeons on the board leads, and decides how they play. Capture a bloc's pigeons to change who leads." |
| T5-4 | First Motion | "A Motion from the leading bloc. It starts after one full round." |
| T5-5 | First bloc wiped out | "A whole bloc is gone. The Sitting moves on." |
| T5-6 | First time Madness reaches 100 in any run | "Full Flock. While Madness is 100, the flock descends in every match. Remove curses to calm it." |

## 13. Music

| Id | Use | Style idea |
|---|---|---|
| `tower-5` | Map, events, Roost, Perch | The draft line in music-list.md: grand orchestra, pigeon coo chorus, wrong notes on purpose, bells, 120 bpm. Make it a Cover that quotes `tower-1`'s minuet, so the story ends where it started. |
| `tower-5-battle` | Regular matches | Organ and strings, coo chorus on the off-beat |
| `boss-flock-1` | Call to Order | Solemn organ, a gavel knock as percussion, coos as a choir, played completely straight |
| `boss-flock-2` | Filibuster | Three melodies at once (one per bloc), arguing, resolving only on the bar line |
| `boss-flock-3` | Full Flock | Everything: organ, orchestra, bells, three thousand coos, and Wren's toy-piano theme on top. One bell, hard stop. |

## 14. Balance targets

| Target | Value |
|---|---|
| Boss, decent player, first try | **35 to 45%** win |
| Boss, strong player | 50 to 60% |
| Boss, weak player | 15 to 25% |
| Mechanic effect (Pillar 2) | The Vote moves the decent-player rate by no more than 15 points against the same bot with only The Birds. |
| Leans matter | Each bloc's lean should change the Flock's move in at least 15% of positions, or it is invisible. The leaned move should cost the bot no more than 0.3 pawns on average, or the boss is too weak. |
| Bloc choice | No single "capture this bloc first" plan should win more than 10 points above the others for the decent proxy. |
| Regular matches | Decent player wins 55 to 65% of Matches, 45 to 55% of Tough Matches, 35 to 45% against Magnus (measured 37%, depth 4, 28% slips). |
| Full run | A decent player with a fair loadout clears Tower 5 in 20 to 30% of runs. |

## 15. Achievements

| ID | Name | Goal |
|---|---|---|
| `ach_tower_5` | World Champion | Beat the Flock. |
| `ach_quorum` | Quorum | Beat the Flock with every bloc still holding a voter. |
| `ach_gerald_votes` | Gerald Votes | Reach the Full Flock Sitting. |
| `ach_full_flock` | Full Flock | (Exists in the README list.) Reach 100 Madness in a run. |

## 16. New engine hooks

| Hook | What it needs | Reuses |
|---|---|---|
| **Voters** | Map each Flock piece to a voter and bloc at match start, follow it through moves, captures and promotion, and keep the tally in boss state. | Hatoful Gambit's per-piece identity (Margaret's nameplate) |
| **Bot lean** | After search, pick among moves within a margin of the best by a lean rule (captures, defence, distance to a square). Seeded tie-breaks. | Pigeon search; Wren's slip hook location |
| **Bread square** | A marked square in boss state, moved by seed when a Motion ends. | Lava square marking |
| **One-shot card effects** | YEET, Bullet Time, BOY. granted to a marked boss piece for one move; Wonderbread on marked pawns; Tea; Get Off My Lawn once; Lunch Break both sides; MINE! both sides once; Distracted hold on one piece per side. | Each card's existing code (and Tower 2's one-shot hook) |
| **Old Friends node** | A node type that plays an earlier boss's pigeon (Margaret, Folio, Basil, Envoy) as its own NPC profile, with the boss's fixed cards only and no boss mechanic. The boss appears in the scene, not in the match. | NPC profiles, boss fixed cards |
| **Floor asides** | One Viktor line per floor, shown on the map on arrival, with an optional Madness 51+ variant. Text only. | Story dialogue data, Madness line variants |
| **Full Flock card** | A run-state card added to Viktor's side when Madness is 100, paused in boss fights. | The Birds; Distracted Piece's hold |
| **Magnus** | Built (`engine/magnus.ts`). The gatekeeper plays him at most depth 4 with a 28% seeded slip (`MAGNUS_GATE_DEPTH`, `MAGNUS_GATE_SLIP`). | Bots |
| **Map rules** | Fixed floors 4, 7, 8, 11, 12, 14; `maxRoosts: 2`; Overgrown and Masked nodes. | Towers 2 to 4 |
| **Boss strip UI** | Tally with badges, the lean line, the Bread icon, Motion banner with bloc badge, Sitting banner. | Wren's boss strip |

## 17. Build notes for this Tower

- Data files `tower5Npcs.ts` (the thirteen opponents, the four Old Friends profiles and the floor asides), `tower5Events.ts`, `flockData.ts`.
- Every NPC is a pigeon and shows its own name and icon in matches. New character icons: Brother Pip, Sister Crumb, Ambrose Quill, Doug, Ruy Lopeck, Geraldine, Nimbus Pluvial, the Feral Choir, Dr. Plume, Sid, the Pigeon Who Was There, plus Folio, Basil and Envoy as opponents, and the staff portraits (Mrs. Dumpling, Wimbleton Coo, Verger Pidgely, the Archdeacon of Crumbs). Descriptors are in characters.md.
- Tone check for every Tower 5 line: no pigeon or human comments on pigeons being strange. Only Viktor does. The rules-keeper checks new lines against this.
- The graphic artist owns the Sanctum board, the opponent and staff portraits, the twelve Flock portraits and bloc badges, the Full Flock frame and the readability check: every Tower 5 screen runs the contrast audit, with the Full Flock look on. The animator owns the gavel, the vote flash, Gerald standing up, and the murmuration map. Reduce Motion keeps the tally and every announcement.
- Tower 5 is the most likely place for a softlock: many timers, The Birds, Motions and Madness at once. The boss balance run reports move-cap games and skipped turns, and any pair that stalls gets a rule, as Rule 06 asks.

## 18. Owner decisions and open questions

**Decided (issue #298, 2026-12-03).** The whole Tower 2 to 5 plan with the recommended answers: 15 floors; boss first try 35 to 45% for a decent player; the World Championship arc with Margaret's deciding vote; Ivo Stannard as the opponent's name; Full Flock as designed; every built card in the pool, weighted by Tier; build Magnus before Tower 5, and Story wins over Magnus count toward Giant Slayer. **Change:** Tower 5 is fully pigeon themed. Every opponent is a pigeon, the world is run by pigeons, and only Viktor finds it strange. This spec is that version.

**Tower 5 questions (issue #298, 2026-12-03):**
1. **Decided:** pigeons only coo, with a generic Subtitles option (section 1, "Who speaks").
2. **Decided:** Old Friends are the bosses' pigeons, with the bosses watching from the front row.
3. **Decided:** a few humans remain (the bread seller, Wren, the bosses), all treating the pigeon world as normal.
