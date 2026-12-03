# Tower 5: The Pigeon Sanctum

**Status:** Design. Nothing here is built yet.
**Related:** [Story README](README.md) · [Tower 1 spec](tower-1.md) (the model) · [Tower 4 spec](tower-4.md) · [GDD section 2](../gdd.md#2-story-and-narrative) · [Modifier Bible](../modifier-bible.md) · [Characters](../characters.md) · [Progression](../progression.md) · [Art Direction](../art-direction.md) · [Music list](../audio/music-list.md)

Tower 5 is the end of the climb. Every category at once. The pigeons stop interfering with chess and start playing it, as a parliament. Viktor gets his title back here, or he doesn't.

## 1. Theme

**Setting.** **The Pigeon Sanctum**, the old cathedral tower in the city square where the city's pigeons have roosted for three hundred years. Fifteen floors: the bread stalls at the foot, the nave of feathers, the crypt of lost bread, the choir loft, the bell chamber, the council gallery, and at the very top the Sanctum itself, where the Flock sits in a grid of twelve perches and votes. Every surface has feathers on it. Nobody minds.

**The idea.** Pure absurd chaos, played completely straight. In Tower 4 everyone hid what they meant. In Tower 5 the pigeons are perfectly open about everything, and it doesn't help at all. The boss is the Flock, twelve pigeons who play one army by voting on every move. They were the flock that landed on Viktor's board at the World Championship.

**The theme shapes everything:**

| Part | How the theme shows |
|---|---|
| Modifiers | **Any built card.** All 100. Every category at once. The Full Flock secret card lives here (section 9). |
| Events | The council meets, a breadcrumb trail, a pigeon who claims to be Viktor's World Championship opponent, the crypt of lost bread, old friends from the other Towers. |
| Opponents | Novices, a choir, Gerald's mother, a seagull who got in, Margaret (with Wren watching), a pigeon notary, and Magnus as the gatekeeper. |
| Board look | Feathers on the frame, an iridescent sheen on the margins, the **Full Flock** look (art direction 2.3, 10, 11) by default. Feathers drift only outside the squares. Squares and pieces are as clear as in Tower 1: this is the hardest test of the readability rules, so the contrast audit runs on every Tower 5 screen. The boss board is the Sanctum floor: the board is inlaid in the stone, with twelve perches in a grid behind Black's side. |
| Map style | A murmuration. The nodes are pigeons in a great swirling flock that slowly settles into the shape of the tower as Viktor climbs. Once a floor is passed, its pigeons land and sit still. The boss node is the twelve perches. The flock motion is off with Reduce Motion (the pigeons are already settled). |
| Music | `tower-5` on the map, `tower-5-battle` in matches, `boss-flock-1` to `-3` in the boss fight (section 13). A choir of coos, played completely straight. |
| Dialogue | The pigeons say "Coo" and everyone understands them except Viktor. By the end, he understands them too. |

## 2. Run settings

| Setting | Value |
|---|---|
| Floors | 15 (14 plus the boss) |
| Expected length | 70 to 100 minutes. The longest run. It saves after every node. |
| Viktor's colour | Seeded per match node. The boss is always White for Viktor. |
| Draft limits | Budget 12, max 5 cards, max 2 per category (README default) |
| Starting Composure | 3 (max 3) |
| Starting Feathers | 25 |
| Starting card | Pick 1 of 3 from all built cards (no curses) |
| Bots | Pigeon at depth 2 for most NPCs, seeded slips per NPC. Magnus for the gatekeeper and possibly the boss once it ships (section 9). |
| Clock | None |

### Tower 5 card pool

**Every built card.** Cards are offered by Tier weight so rewards stay useful: Tier B 45%, A 40%, S 15%. Curses come only from events, the Roost's "Invite the Flock" and Madness. At Madness 51+ (the README's hidden-card rule has nothing left to unlock here), one card in each reward is replaced by a curse that pays 15 Feathers if taken.

## 3. Node map

### Fixed floors

| Floor | Fixed content |
|---|---|
| 1 | Match against the Novice or Sister Crumb |
| 4 | **The Bread Stall** (Roost) is one of the nodes |
| 7 | **The Nave** (Landing Perch). Every node is a Perch. |
| 8 | **The Bell Chamber** gatekeeper: one Tough Match against Magnus, plus one Match node beside it |
| 11 | **The Bread Stall** again (second Roost) |
| 12 | **Old Friends** (new): every node on this floor is a rematch with one of the earlier bosses, without their boss mechanic (section 4) |
| 14 | **The Perch** (the council gallery steps) |
| 15 | **Boss: The Flock** |

### Seeded floors

Floors 2, 3, 5, 6, 9, 10 and 13 use README section 2's rules with these settings:

- Tough Matches on floors 5 to 13. At most 4 per map, counting the gatekeeper (Old Friends does not count).
- At most 2 Roosts (floors 4 and 11). No Roost or Perch on two floors in a row.
- Open-floor weights: Match 45, Flock Event 30, Tough Match 25.
- Overgrown and Masked nodes from Towers 3 and 4 both appear here, about 1 node in 6 each (never both on one node).
- The Pigeon Who Was There event appears at most once, on floors 9 to 13.

A typical run is 9 or 10 matches, 4 events, 2 Roosts, 2 Perches, Old Friends and the boss.

## 4. Matches and opponents

| Opponent | Who | Bot | Fixed cards | Points | Where |
|---|---|---|---|---|---|
| **The Novice** | A young pigeon in a robe three sizes too big. Very earnest. | Pigeon d1, 10% slips | The Birds, Monument To Gerald | 3 | Floor 1, Match |
| **Sister Crumb** | A nun pigeon who blesses every crumb before she eats it. | Pigeon d1, 10% slips | Hold My Bread, Retaliatory Swipe, Bless You | 3 | Floor 1, Match |
| **Geraldine** | Gerald's mother. Sits on pieces. Has opinions about Viktor's posture. | Pigeon d2, 10% slips | Hatoful Gambit, Distracted Piece, Monument To Gerald | 4 | Match |
| **The Feral Choir** | Six pigeons singing in harmony. They move as a section. | Pigeon d2, 10% slips | Twin Telepathy, Crab Rave, Zerg Rush | 8 | Match, floor 3+ |
| **The Notary** | A pigeon with a stamp. Witnesses everything. Certifies it. | Pigeon d2, 5% slips | Spoiler Alert, Crystal Ball, Tells | 5 | Match, floor 3+ |
| **Seagull Sid** | A seagull. Not a pigeon. Nobody knows how he got in. Everyone is very uncomfortable. | Pigeon d2, 5% slips | Everyone Has A Price, YEET | 8 | Tough Match |
| **Margaret**, 1,400 (with Wren watching) | Margaret came to play. Wren came to cheer. Wren is not allowed to touch the pieces. | Pigeon d2, no slips | Hatoful Gambit, Did I Do That? | 8 | Tough Match |
| **The Pigeon Who Was There** | Claims to have been Viktor's opponent at the World Championship. | Pigeon d2, 5% slips | Slay Queen, Moneyball, YOU DIED | 6 | Only from its event |
| **Magnus Carl-seed** | Gatekeeper of the Bell Chamber. Refuses all bread that is not artisanal. Has never once looked surprised. | Magnus (Pigeon d3 until Magnus ships) | Ctrl+Z, Bullet Time, The Bodyguard | 11 | Floor 8 Tough Match only |

### Old Friends (floor 12)

Each node is one earlier boss, picked by seed (Wren and Margaret, the Archivist, the Groundskeeper, the Diplomat; two or three per map). They play **without their boss mechanic**, with only their fixed cards, at their Tower's bot settings plus no slips. Winning pays 30 Feathers, a card pick and 1 Composure. Each has a short scene:

- **Wren:** "I made new rules but Margaret said no." **Margaret:** (firmly, no)
- **Archivist:** "I've left the book downstairs. I'm told it's good for me."
- **Groundskeeper:** "I've brought a cutting for you. Don't step on it."
- **Diplomat:** "No terms today, Grandmaster. Only chess. I've been looking forward to it."

**Rewards.** Matches 20 Feathers and a card pick; Tough Matches 35 Feathers, a card and a relic pick; Magnus 50 Feathers, a card, a relic and 2 extra Prestige.

## 5. Flock Events

### Bread at the Door (fixed on floor 2 of the first Tower 5 run)
At the foot of the tower, an old woman sells bags of bread for the birds. Every pigeon in the square is watching Viktor's hands.
- **Buy a bag and feed them.** Pay 10 Feathers. Gain 1 Composure. Gain Monument To Gerald. *Viktor:* (feeds them. Very stiffly. They love him.)
- **Buy a bag and keep it.** Pay 10 Feathers. Gain the Stale Baguette relic. *Pigeons:* (they will remember this)
- **Walk past.** Gain 10 Feathers. *Pigeons:* (they will also remember this)

### The Council Meets
A small council of pigeons on a window ledge holds a vote on Viktor. He does not know what the motion is.
- **Vote yes.** Gain a random card (any built card, Tier A or S). Gain a random curse (rating 1 or 2). *Council:* "Coo." (carried)
- **Vote no.** Gain 25 Feathers. *Council:* "Coo." (also carried)
- **Abstain.** Gain 1 Composure. *Gerald:* (from somewhere, approves of this)

### A Breadcrumb Trail
A line of breadcrumbs leads into the dark of the crypt.
- **Follow it.** Skip to any node on the floor after next that the map links to. Gain 1 random relic from the Tower 5 pool. Lose 1 Composure. *Viktor:* "This is a trap." (it is a nice trap)
- **Eat one.** Gain Lunch Break (curse 2). Gain 30 Feathers. *Viktor:* "It is stale." (eats another)
- **Sweep it up.** Remove 1 curse. *Pigeons:* (deeply offended)

### The Crypt of Lost Bread
Shelves of bread from every century. A pigeon guards it. It is very old.
- **Take a very old roll.** Gain a Trinket drop roll and Rubber Banding (curse 2). *Viktor:* "This is from 1640."
- **Leave an offering.** Pay 20 Feathers. Gain Viktor's Old Scoresheet relic. *Old pigeon:* (nods, once)
- **Leave.** Nothing happens.

### Gerald's Family Reunion
Two hundred pigeons. They all look like Gerald. One of them is Gerald. Viktor is asked to take the photo.
- **Take the photo.** Gain 1 Composure. *Viktor:* "Everybody say... no. Do not say anything."
- **Find the real Gerald.** Gain Distracted Piece (curse 2) and 40 Feathers. *Gerald:* (was standing behind him the whole time)
- **Get in the photo.** Gain Hatchery. *Geraldine:* (straightens Viktor's tie)

### The Choir Loft
The Feral Choir rehearses a hymn. It is one word. The word is "coo".
- **Join in.** Gain 1 Composure. Gain the Birdseed Pouch relic. *Viktor:* (sings. On key. Nobody expected that.)
- **Ask them to keep it down.** Gain 20 Feathers. *Choir:* (louder)
- **Conduct.** Pick 1 of 3 cards (Tier S only). Gain Peer Pressure (curse 2).

### The Pigeon Who Was There (floors 9 to 13, at most once)
A scruffy pigeon with one bent feather waits on the stairs. It holds a folded score sheet in its beak. It claims, by tapping the sheet, to have been Viktor's real opponent at the World Championship.
- **Play it.** The next node becomes a Tough Match against the Pigeon Who Was There (section 4). Win: gain the Ballot Box relic. *Viktor:* "My opponent was Ivo Stannard." *Pigeon:* (taps the sheet. Under Stannard's name, in very small writing: "and associates".)
- **Read the score sheet.** Gain 1 Composure. *Viktor:* (reads the last move. It is his. It was always his.) **(51+)** "It was mine. It was always mine. That is the funny part."
- **Shoo it.** Gain 15 Feathers. *Pigeon:* (does not shoo)

### A Letter from Wren
Only if Margaret is not an Old Friends node on this map. A crayon drawing, folded very small: Viktor, Margaret and a lot of birds on top of a tower. Viktor is smiling in it. He has never smiled.
- **Keep it.** Gain Margaret's Feather. Gain 1 Composure.
- **Write back.** Gain 25 Feathers. *Viktor:* "Dear Wren. I am not smiling. Regards. P.S. Margaret is well."

## 6. The Roost: the Bread Stall

On floors 4 and 11 the old woman from the door has a second stall inside. A pigeon sits on her shoulder and handles the money.

| Item | Price |
|---|---|
| 3 cards from all built cards (never curses, never owned cards) | 1 pt: 20 · 2 pt: 28 · 3 pt: 36 · 4 pt: 44 · 5 pt: 52 Feathers |
| 1 relic from the Tower 5 relic pool | 50 Feathers |
| Remove a curse | 35 Feathers, +10 each time in the same run |
| A warm roll: recover 1 Composure | 40 Feathers |
| **Invite the Flock**: gain a random curse (rating 1 to 3) | Gain 30 Feathers. For Madness runs and Viktor's Monocle. |
| Sell a card | Gain 10 Feathers. Curses cannot be sold. |

## 7. Relics

| Relic | Rule | Where |
|---|---|---|
| **Ballot Box** | Boss effects are announced one round earlier. In this fight: Motions are announced two rounds ahead. | The Pigeon Who Was There only |
| **Stale Baguette** | Each time a pigeon (Gerald, a flock, a Hatoful hop) affects one of your pieces in a match, gain 5 Feathers after the match (at most 20 per match). | Event, Roost |
| **Viktor's Old Scoresheet** | Max Composure +1 this run, and recover 1 now. | Crypt event, Tough Match |
| **Birdseed Pouch** | Each time your Madness state changes (Composed, Unsettled, Unravelling, Lost, Full Flock), gain 15 Feathers. | Event, Roost |
| **Pigeon Whistle** | At the Perch, the Scout option also shows the next two floors' opponent cards. | Roost, Tough Match |
| **Margaret's Name Tag** | In Old Friends, win or lose, recover 1 Composure. | Old Friends (Margaret) only |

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

**The Flock.** Twelve pigeons on twelve perches, voting on every move. They are the flock that landed on Viktor's board at the World Championship. They did not mean anything by it. It was a public place. They have been playing chess ever since, as one army, by vote. They are very good at it, and very bad at agreeing.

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

### Setup

| Setting | Value |
|---|---|
| Bot | Pigeon at depth 2, no slips, with the bloc lean (below). Magnus later, if the balance run agrees. |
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
| Doves | **Shield Wall** | Two marked Flock pawns each shield a neighbouring piece from capture for one of Viktor's moves. | 1 of Viktor's moves | Hold My Bread |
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
- The rules-keeper adds it to the bible as a secret entry when it is built, with its one-line summary.

## 10. Dialogue script

The Flock says "Coo". Beakonsfield the Speaker says "Order". Gerald says nothing. Everyone understands them. Viktor's lines are the only words, until the end.

### Arriving at Tower 5

> *The cathedral in the city square. Pigeons on every ledge, every statue, every step. All of them turn to look at Viktor at the same moment.*
> **Viktor:** "Good evening."
> **Pigeons:** (three thousand of them) "Coo."
> **Viktor:** "Yes. I know."
> *The old woman at the door holds out a bag of bread.*
> **Bread seller:** "You'll want this, love. They don't let you up without it."

### Opponents

**The Novice**
> **The Novice:** (bows so low the robe falls over its head) "Coo."
> **Viktor:** "You are very young to be playing a grandmaster."
> **The Novice:** (from inside the robe) "Coo."
- It loses: (bows again. Falls over.)
- It wins: (does not know what to do. Bows.)

**Sister Crumb**
> **Sister Crumb:** (blesses a crumb. Blesses another. Blesses Viktor's bishop.)
> **Viktor:** "Please do not bless my pieces."
> **Sister Crumb:** (blesses his rook, firmly)
- She loses: (blesses the board)
- She wins: (blesses Viktor. It is somehow worse.)

**Geraldine**
> *A large pigeon with Gerald's exact expression. She looks at Viktor's posture.*
> **Viktor:** "You are Gerald's mother."
> **Geraldine:** "Coo."
> **Viktor:** "He has sat on my pieces for four towers."
> **Geraldine:** (looks very proud)
- She loses: (sits on Viktor's King's square after the game. It is allowed now. The game is over.)
- She wins: (sits on Viktor)

**The Feral Choir**
> *Six pigeons, one note.*
> **Choir:** "Coooooooo."
> **Viktor:** "Which of you is playing?"
> **Choir:** (all six take a step forward)
- They lose: (a sad minor chord)
- They win: (a major chord, held far too long)

**The Notary**
> **The Notary:** (stamps the board)
> **Viktor:** "What does that mean?"
> **The Notary:** (stamps Viktor's score sheet. It says WITNESSED.)
- It loses: (stamps: CERTIFIED)
- It wins: (stamps: FINAL)

**Seagull Sid** (Tough Match)
> *A seagull lands at the board. Every pigeon in the room goes silent.*
> **Viktor:** "You are a seagull."
> **Sid:** "MINE."
> **Viktor:** "That is my pawn."
> **Sid:** "MINE."
- He loses: (screams once, leaves through a window, takes a chip on the way out)
- He wins: "MINE." (takes the board)

**Margaret, with Wren watching** (Tough Match)
> *Margaret sits at the board. She has her name tag. Wren sits in the front row, hands under their legs, vibrating.*
> **Wren:** "I'm not ALLOWED to help. Margaret said."
> **Viktor:** "Good afternoon, Margaret."
> **Margaret:** (straightens her name tag. Makes the first move. It is a very good move.)
> **Wren:** "She's been practising!"
- Margaret loses: (walks round the board, stands next to Viktor's King, as before) **Wren:** "She still likes you!"
- Margaret wins: (bows, very slightly) **Wren:** "MARGARET!" (it is the loudest anyone has ever said anything in the Sanctum)

**The Pigeon Who Was There**
> *The scruffy pigeon with the bent feather. It sets the pieces up in the exact position of Viktor's last World Championship game, move 41.*
> **Viktor:** "...How do you know this position."
> **Pigeon:** (taps the square where it landed, that day)
- It loses: (taps the sheet. Folds it. Gives it to Viktor.)
- It wins: (plays move 41 again. Viktor's move. It was a mistake then too.)

**Magnus Carl-seed** (gatekeeper, floor 8)
> *The bell chamber. A large pigeon in a cravat sits beside a plate of sourdough. He has not touched it. It is not artisanal enough.*
> **Magnus:** (looks at Viktor's opening. Does not look surprised.)
> **Viktor:** "You do not look surprised."
> **Magnus:** (has never once looked surprised)
- He loses: (for the first time in his life, looks very slightly surprised)
- He wins: (eats one crumb of the sourdough. Puts the rest back.)

### Boss: arriving at the Sanctum

> *The top of the tower. A stone floor with a chessboard set into it. Behind Black's side, twelve perches in a grid. Twelve pigeons. Eleven wear badges. One sits a little apart.*
> **Beakonsfield:** (bangs a tiny gavel) "Order. Order."
> **Viktor:** "You can talk."
> **Beakonsfield:** "Order." (that is all Beakonsfield can say)
> **Viktor:** (looking at the twelve) "It was you. At the Championship. All of you."
> **The Flock:** "Coo."
> **Viktor:** "Is that a yes?"
> **Gerald:** (abstains)
> **Viktor:** "Eleven years. I was never wrong about a move. And then you landed, and I was."
> **The Flock:** (a long, gentle "Coo")
> **Viktor:** "...That was not an apology."
> **Beakonsfield:** "Order."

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
| Seagull! | "Order?" (everyone looks at the window) | "Not him again." |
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

**Epilogue** (first win only)
> *The park, a week later. The cooing board on a stone table. Wren on one side. Viktor on the other. Margaret on the board.*
> **Wren:** "Is it true you're the world champion again?"
> **Viktor:** "It is true."
> **Wren:** "What are you going to do now?"
> **Viktor:** "Play chess." (moves a pawn. Wings, somewhere above.) "Your move, Margaret."
> **Margaret:** (moves a rook. It is not her turn.)
> **Viktor:** (does not object)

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
| T5-2 | Floor 12 | "Old Friends: earlier bosses, no boss rules, only chess. Win to recover Composure." |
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
| Regular matches | Decent player wins 55 to 65% of Matches, 45 to 55% of Tough Matches, 35 to 45% against Magnus. |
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
| **One-shot card effects** | YEET, Bullet Time, BOY. granted to a marked boss piece for one move; Hold My Bread on marked pawns; Tea; Get Off My Lawn once; Lunch Break both sides; MINE! both sides once; Distracted hold on one piece per side. | Each card's existing code (and Tower 2's one-shot hook) |
| **Old Friends node** | A node type that plays an earlier boss's NPC profile with fixed cards only and no boss mechanic. | NPC profiles, boss fixed cards |
| **Full Flock card** | A run-state card added to Viktor's side when Madness is 100, paused in boss fights. | The Birds; Distracted Piece's hold |
| **Magnus** | The planned hard bot (`available: false`). Until it ships, the gatekeeper runs Pigeon d3. | Bots |
| **Map rules** | Fixed floors 4, 7, 8, 11, 12, 14; `maxRoosts: 2`; Overgrown and Masked nodes. | Towers 2 to 4 |
| **Boss strip UI** | Tally with badges, the lean line, the Bread icon, Motion banner with bloc badge, Sitting banner. | Wren's boss strip |

## 17. Build notes for this Tower

- Data files `tower5Npcs.ts`, `tower5Events.ts`, `flockData.ts`.
- The graphic artist owns the Sanctum board, the twelve portraits and bloc badges, the Full Flock frame and the readability check: every Tower 5 screen runs the contrast audit, with the Full Flock look on. The animator owns the gavel, the vote flash, Gerald standing up, and the murmuration map. Reduce Motion keeps the tally and every announcement.
- Tower 5 is the most likely place for a softlock: many timers, The Birds, Motions and Madness at once. The boss balance run reports move-cap games and skipped turns, and any pair that stalls gets a rule, as Rule 06 asks.

## 18. Questions for the owner

1. **The ending.** The Flock is the flock from the World Championship. Gerald abstains on the final vote, Margaret lands and casts the deciding yes, and an epilogue in the park closes the story. Keep?
2. **The Full Flock card** (section 9). Is this the effect you want for Madness 100?
3. **Old Friends** (floor 12): rematches with earlier bosses, no boss mechanics, win for 1 Composure. Keep?
4. **Magnus.** Magnus is the floor 8 gatekeeper (Pigeon d3 until Magnus ships) and may later run the Flock. Should Story wins over Magnus count toward Giant Slayer and its Golden Feathers Mythic?
5. **The World Championship opponent.** We named him Ivo Stannard (fictional). Keep, or pick a name?
6. **Every card in the pool.** Tower 5 offers all built cards, weighted by Tier. OK?
