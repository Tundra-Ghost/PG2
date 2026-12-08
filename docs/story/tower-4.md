# Tower 4: The Mirror Palace

**Status:** Built. Built: pool and the Cloakroom with Change of coat (sections 2, 6), Masked nodes (3), opponents and the Reflection gatekeeper (4), events (5), relics (7), the Diplomat (9; the balance run in balance-report.md set 15% slips). Screens built: Tower choice after a Tower 3 clear (the server checks it too), Masked nodes on the map (shown with the Forged Invitation or a Scout), the Secret Passage, the Cloakroom with Change of coat, the Reflection's copied cards on the draft screen, the boss strip and Treaty card (both outcomes, tap a column to see its marks, 44 px Accept and Refuse buttons), the Diplomat's Session, Treaty and Noted lines, tips T4-1 to T4-6, the three achievements, and the Hall of Mirrors, Plenipotentiary and Envoy clear rewards with House Parchment. Not built yet: the Diplomat's King, the Late Pick and Second Glance Trinkets, the Madness 51+ event lines, and Tower 4 music (it uses the menu tracks). Art and motion built: the cast avatars, the Mirror Palace map, the mirror and treaty-table frames, the Hall of Mirrors board, the Diplomat's bow before each move (150 ms), the Treaty slide (220 ms) and the mask reveal to the gold mask (280 ms), all off with Reduce Motion.
**Related:** [Story README](README.md) · [Tower 1 spec](tower-1.md) (the model) · [Tower 3 spec](tower-3.md) · [GDD section 2](../gdd.md#2-story-and-narrative) · [Modifier Bible](../modifier-bible.md) · [Characters](../characters.md) · [Progression](../progression.md) · [Art Direction](../art-direction.md) · [Music list](../audio/music-list.md)

Tower 4 is about information. Fog arrives here for the first time. Opponents hide, lie, wear masks and make deals. The boss never fights Viktor directly: every few rounds they offer terms, and Viktor must choose.

## 1. Theme

**Setting.** **The Mirror Palace**, an old embassy built as a tower of mirrored halls. Fourteen floors: the cloakroom, the gallery of portraits that watch you, the masked ballroom, the card room, the whispering gallery, the map room, the hall of mirrors, and at the top the treaty chamber. Every wall reflects. Some reflections are a beat late. The pigeons here wear tiny masks and carry tiny briefcases.

**The idea.** Information: fog, masks, lies and deals. In Tower 3 the board grew. In Tower 4 the board is fully visible to nobody. The boss, the Diplomat, represented the pigeons at the hearing that let Viktor's championship loss stand. They are polite, patient, and always negotiating.

**The theme shapes everything:**

| Part | How the theme shows |
|---|---|
| Modifiers | Fog cards for the first time: It's Dark And I'm Scared, Night Shift, Sus, Poker Face, Shell Game, Camouflage, Invisibility Cloak, Footprints, Flashlight, Cat Mode. Plus deals and doubles: Everyone Has A Price, Freaky Friday, Bandersnatch Protocol, Thinking With Portals, They Were The Traitor. |
| Events | A masked ball, a forged invitation, a pigeon ambassador, the cloakroom, the hall of mirrors, a secret passage, the Diplomat's dossier. |
| Opponents | Courtiers, a gossip, mirrored twins, a cardsharp, a spymaster, a jester, the Pigeon Ambassador, and Viktor's own Reflection as the gatekeeper. |
| Board look | A mirrored frame, cool silver and slate tones. The squares are plain and clear. Fog is the only cyan and teal on the screen (art direction 2.5); the frame uses silver and violet so fog never blends into it. Faint reflections of the pieces sit in the frame margin, never on the squares. The boss board is the treaty table: green baize border, two inkwells, a pen for each side. |
| Map style | A grand staircase with a tall mirror beside it. The mirror shows the same map. When Viktor moves to a node, his reflection follows a beat late (off with Reduce Motion). The reflection never shows anything the real map does not. |
| Music | `tower-4` on the map, `tower-4-battle` in matches, `boss-diplomat-1` to `-3` in the boss fight (section 13). A string quartet in a ballroom, one instrument always slightly out of view. |
| Dialogue | Nobody says what they mean. Everybody is very polite about it. Viktor says exactly what he means. Nobody likes that. |

## 2. Run settings

| Setting | Value |
|---|---|
| Floors | 17 (16 plus the boss); 14 on runs started before Dec 2026 (section 3, Longer map) |
| Expected length | About 95 minutes on the long map (60 to 90 on the old 14-floor map) |
| Viktor's colour | Seeded per match node. The boss is always White for Viktor. |
| Draft limits | Budget 11, max 5 cards, max 2 per category (README default) |
| Starting Composure | 3 (max 3) |
| Starting Feathers | 20 |
| Starting card | Pick 1 of 3 from the Tower 4 pool (no curses). At least one of the three is a fog card. |
| Bots | Pigeon at depth 2 for most NPCs, seeded slips per NPC. Bots under fog see only what a player sees (already built, `engine/visibility.ts`). |
| Clock | None |

### Tower 4 card pool

| Category | Cards |
|---|---|
| A Board | Bandersnatch Protocol (3), Thinking With Portals (2), Vent Tiles (2), One Way Street (2) |
| B Cursed | They Were The Traitor (-3, curse 3, events only), Imposter Syndrome (-2, curse 1), Main Character Syndrome (-1, curse 1), No, I Don't Think I Will (-1, curse 1) |
| C Abilities | Everyone Has A Price (5), Freaky Friday (2), Forgive Me, For I Have Moved (3), GET OVER HERE! (4), Retaliatory Swipe (3), Wonderbread (3) |
| D Fog | It's Dark And I'm Scared (4, curse 1), Night Shift (3, curse 1), Sus (3), Poker Face (1), Shell Game (5), Camouflage (3), Invisibility Cloak (3), I'm Literally Right Here (3), What's In The Cloud, Bro (2), Known Unknowns (2, curse 1), Cat Mode (1), Footprints (1), Flashlight (2), Big Beak Is Watching (2), Jump Scare (2, curse 1), Spoiler Alert (3, curse 1), Masquerade (4, curse 2, Roost only), Tells (1), Crystal Ball (1) |
| E Armies | The Bodyguard (3), Holy Knight (4), Equivalent Exchange (5, Roost only), Overseas Hire (1), Twin Telepathy (2) |

The pool is fog-heavy on purpose, but the per-category cap (2) means Viktor never brings more than two fog cards.

## 3. Node map

### Longer map (runs from Dec 2026)

New runs (`RunRecord.mapRules: 2`, [design](../design/story-longer-towers-and-upgrades.md)) have 17 floors, not 14. The floor numbers in this section are the short map's: every floor above 8 moves up by 3, and floor-limited events move with them. Floor 7 Landing, floor 8 gatekeeper (unchanged). Added: 9 open, 10 a second Landing Perch, 11 open.

| Short map | Long map |
|---|---|
| Tough window 5 to 12, at most 4 | 5 to 15, at most 5 |
| Roosts on 4 and 10 | 4 and 13 |
| Masked floors 2, 3, 5, 6, 9, 11, 12 | 2, 3, 5, 6, 9, 11, 12, 14, 15 |
| Dossier on 11 or 12 | 14 or 15 |

### Fixed floors

| Floor | Fixed content |
|---|---|
| 1 | Match against the Footman or Lady Lorgnette |
| 4 | **The Cloakroom** (Roost) is one of the nodes |
| 7 | **The Whispering Gallery** (Landing Perch). Every node is a Perch. |
| 8 | **The Hall of Mirrors** gatekeeper: one Tough Match against Viktor's Reflection, plus one Match node beside it |
| 10 | **The Cloakroom** again (second Roost) |
| 13 | **The Perch** (the balcony) |
| 14 | **Boss: The Diplomat** |

### Seeded floors

Floors 2, 3, 5, 6, 9, 11 and 12 use README section 2's rules with these settings:

- Tough Matches on floors 5 to 12. At most 4 per map, counting the gatekeeper.
- At most 2 Roosts (floors 4 and 10). No Roost or Perch on two floors in a row.
- Open-floor weights: Match 50, Flock Event 30, Tough Match 20.
- **New node: Masked.** About 1 node in 5 on open floors is Masked: its type is hidden until Viktor arrives (it is a Match, Tough Match or Event, never a Roost or Perch). It pays 15 extra Feathers. The Forged Invitation relic and a Perch Scout reveal Masked nodes. This is the theme on the map, and it never hides anything once Viktor is there.
  *Build note:* never a fixed node (floor 1 opponents, the gatekeeper, the first-run Cloakroom Ticket); seeded from its own stream so the map never changes. A Masked match pays the 15 when won; a Masked event pays on arrival. A Scout reveals Masked nodes while it lasts (the next match).
- The Diplomat's Dossier event appears at most once, on floors 11 or 12.

A typical run is 8 or 9 matches, 4 events, 2 Roosts, 2 Perches and the boss.

## 4. Matches and opponents

| Opponent | Who | Bot | Fixed cards | Points | Where |
|---|---|---|---|---|---|
| **The Footman** | Announces everyone. Announces his own moves too. | Pigeon d1, 10% slips | Spoiler Alert | 3 | Floor 1, Match |
| **Lady Lorgnette** | A gossip with opera glasses. Sees everything. Says more. | Pigeon d1, 10% slips | Big Beak Is Watching, Poker Face | 3 | Floor 1, Match |
| **Monsieur and Monsieur Reflet** | Twins who stand mirror-image. Nobody knows which is which. Neither do they. | Pigeon d2, 15% slips | Bandersnatch Protocol, Twin Telepathy | 5 | Match |
| **Count Fumée** | Arrives in a puff of smoke. Leaves the same way. Mid-sentence. | Pigeon d2, 10% slips | What's In The Cloud, Bro, Camouflage | 5 | Match |
| **The Jester** | Laughs at every move. Is the only honest person in the palace. | Pigeon d2, 10% slips | Jump Scare, Freaky Friday | 4 | Match, floor 3+ |
| **The Pigeon Ambassador** | A pigeon with a sash and a tiny briefcase. Accredited. | Pigeon d2, 5% slips | Everyone Has A Price, Wonderbread | 8 | Match, floor 5+ |
| **Madame Vex** | A cardsharp. Never shows her hand. Her hand is very good. | Pigeon d2, 5% slips | Sus, Poker Face, I'm Literally Right Here | 7 | Tough Match |
| **"Nobody"** | The palace spymaster. No name. No face. A very nice coat. | Pigeon d2, 5% slips | It's Dark And I'm Scared, Cat Mode, Invisibility Cloak | 8 | Tough Match |
| **Viktor's Reflection** | Gatekeeper of the Hall of Mirrors. Viktor, but a beat late. Says Viktor's lines after he does. | Pigeon d2, no slips | **A copy of the owner cards Viktor brings to this match** (shared cards are in play for both already) | Same as Viktor's | Floor 8 Tough Match only |

**The Reflection** is the Tower's twist on a gatekeeper: Viktor's own draft, used against him. Owner cards Viktor brings are copied to the Reflection's side; curses come too (they are part of Viktor). Own-conflict rules still apply per side. If Viktor brings nothing, neither does the Reflection.

*Changed 8 Dec 2026:* Madame Vex brings Sus instead of Shell Game (Shell Game went from 3 to 5 points, which put her at 9; fixed loadouts fit 8). Her lines are card tricks now, not cups. Runs started before then keep the old loadout for the whole run, so they replay and verify as played (`RunRecord.npcLoadouts`, `StoryNpc.before`). Those runs keep her Shell Game but hear her new lines (accepted: lines never change a replay).

*Changed from design:* Lady Lorgnette brings Poker Face, not Tells: Tells needs an ability card on Viktor's side, and he may bring none. *Build note:* a copied card that would break the rules on the Reflection's side (its own conflicts, or sharing squares with Viktor's cards) is left out (`reflectionCards` in `tower4Npcs.ts`); the server rebuilds the copy from Viktor's picks.

**Rewards.** Matches 20 Feathers and a card pick; Tough Matches 30 Feathers, a card and a relic pick; the Reflection 40 Feathers, a card, a relic and 2 extra Prestige. Masked nodes add 15 Feathers.

## 5. Flock Events

### The Cloakroom Ticket (fixed on floor 2 of the first Tower 4 run)
A pigeon behind a counter takes Viktor's coat and hands him a ticket. The ticket has someone else's name on it.
- **Keep the ticket.** Pick 1 of 3 fog cards from the pool. *Viktor:* "I am apparently the Duke of Wessex."
- **Ask for your own coat back.** Gain 1 Composure. *Pigeon:* (hands back a coat. It is a better coat.)
- **Swap tickets with a stranger.** Swap one owned non-curse card for a random card of the same cost from the pool.

### The Masked Ball
Music, masks, a hundred dancers who all look the same.
- **Put on a mask.** Gain Masquerade (curse 2) and 35 Feathers. *Viktor:* "No one will recognise me." *Everyone:* "Evening, Viktor."
- **Dance.** Gain 1 Composure. *Viktor:* (dances. Correctly. It is very upsetting to watch.)
- **Stand by the wall and watch.** The next two matches' opponent cards are shown on the map.

### A Forged Invitation
An invitation to the top floor. The signature is a little too perfect.
- **Use it.** Gain the Forged Invitation relic. Gain Imposter Syndrome (curse 1). *Viktor:* "I am who it says I am. Roughly."
- **Hand it to the guards.** Gain 25 Feathers. *Guard:* "Very honest of you, sir. Suspiciously honest."
- **Tear it up.** Nothing happens.

### The Pigeon Ambassador
A pigeon with a sash bows and offers Viktor a sealed letter of credence, very formally.
- **Accept it.** Gain Everyone Has A Price. Pay 20 Feathers (diplomatic fees).
- **Bow back.** Gain the Diplomatic Pouch relic. *Ambassador:* (bows lower) *Viktor:* (bows lower) *This goes on.*
- **Ask what it wants.** Gain 1 Composure. *Ambassador:* (opens the briefcase. It contains one crumb.)

### The Hall of Mirrors
Three reflections. One is Viktor at his best. One is Viktor at his worst. One is just a pigeon.
- **The best.** Remove 1 curse. Gain 10 Feathers. *Viktor:* "Yes. That one." *Build note:* only offered when Viktor has a curse.
- **The worst.** Gain They Were The Traitor (curse 3). Gain 50 Feathers. *Reflection:* (winks)
- **The pigeon.** Gain Big Beak Is Watching. *Pigeon reflection:* (it is behind him, not in the mirror)

### The Secret Passage (floor 6 or later)
A bookcase that opens if you pull the right book. Every book is "How To Win At Chess" by V. Crumb.
- **Pull a book.** Move to any node on the next floor, linked or not. *Build note:* only floors 6, 9, 11 and 12 hold events, so the passage leads to floor 7 (the Gallery), 10, 12 or 13. *Viktor:* "I did write this. I do not remember writing this."
- **Read a book.** Gain 1 Composure. *Viktor:* "Chapter one is very good. Chapter two is about pigeons. I did not write chapter two."

### Lady Lorgnette's Gossip
Lady Lorgnette leans in. She knows things about the Diplomat. She will tell for a price.
- **Pay to hear it.** Pay 25 Feathers. In the boss fight, the first Treaty is laid a round early.
- **Tell her a secret of your own.** Gain 30 Feathers. Gain Spoiler Alert (curse 1). *Lorgnette:* "Everybody will know by dinner."
- **Walk away.** Nothing happens.

### The Diplomat's Dossier (floors 11 or 12, at most once)
A leather folder on a side table, marked THE PIGEON ACCORD. Inside: the record of the hearing after Viktor's World Championship. "Pigeons may land on any board in a public place. The game stands." It is signed by the Diplomat, on behalf of the pigeons.
- **Read the whole thing.** Gain the Lorgnette relic. *Viktor:* "They had a lawyer. The pigeons had a lawyer."
- **Write "No" across it.** Gain 1 Composure. In the boss fight, refusing a Treaty is noted one fewer time (section 9). *Viktor:* "There. Appealed."
- **Put it back exactly as it was.** Gain 20 Feathers. *Viktor:* (straightens it a millimetre)

## 6. The Roost: the Cloakroom

On floors 4 and 10 a pigeon in white gloves stands behind the cloakroom counter. Everything for sale is on a hanger.

| Item | Price |
|---|---|
| 3 cards from the Tower 4 pool (never curses, never owned cards) | 1 pt: 18 · 2 pt: 26 · 3 pt: 34 · 4 pt: 42 · 5 pt: 50 Feathers |
| 1 relic from the Tower 4 relic pool | 50 Feathers |
| Remove a curse | 30 Feathers, +10 each time in the same run |
| A glass of something fizzy: recover 1 Composure | 35 Feathers |
| **Change of coat**: swap one owned non-curse card for a random card of the same category from the pool | 15 Feathers |
| Sell a card | Gain 10 Feathers. Curses cannot be sold. |

## 7. Relics

| Relic | Rule | Where |
|---|---|---|
| **Lorgnette** | Boss effects are announced one round earlier. In this fight: Treaties are laid one round before Viktor must answer. | Tough Match only, Dossier event |
| **Opera Glasses** | In the dark (It's Dark And I'm Scared, Night Shift, the Diplomat's fog and night), you see 1 square further (Cat Mode's effect). Does nothing more if you bring Cat Mode. | Roost, Tough Match |
| **Forged Invitation** | Opponent cards are always shown on the map, and Masked nodes are revealed. | Event, Roost |
| **Diplomatic Pouch** | You can hold 4 relics instead of 3. *Build note:* it cannot be replaced while it holds a fourth relic. | Event, Tough Match |
| **Calling Card** | +1 draft budget in Tough Matches, the gatekeeper and the boss. | Roost, Tough Match |
| **Two-Faced Coin** | After a Tough Match win, the card reward may offer one of that opponent's cards as one of the three. *Build note:* one seeded slot always holds one of their cards when one is built, not a curse and not owned. Against the Reflection it adds nothing: its cards are Viktor's own. | Roost, Tough Match |

Rule checks: Opera Glasses changes what Viktor sees, never what the opponent sees, so it hides nothing (README section 5). It lives in game-core and shows in the panel. *Build note:* it widens the radial fog (It's Dark And I'm Scared, Night Shift, and the Diplomat's fog and night) by 1, the same hook as Cat Mode; the two do not stack.

## 8. Trinket sources

Tower 4 is where Grey (Fog) Trinkets live.

| Source | Trinket |
|---|---|
| Story drop after any Tower 4 win | Existing pool, plus Grey Trinkets once built (Long Cloak already exists). |
| Madame Vex or Nobody, first win | One extra drop roll |
| First Diplomat clear | **Late Pick** (Invisibility Cloak, Grey): you choose the cloaked piece after your opponent's first move. Already designed in progression.md 1.5. Needs building. |
| Viktor's Reflection, first win | **Second Glance** (proposed, Footprints, Grey): footprints last 3 rounds, not 2. One number, one step. Needs rules-keeper check. |

## 9. The boss: the Diplomat

### Who they are

**The Diplomat.** Nobody knows their name. They wear a silver half-mask, a long dark coat with a sash of many colours, and white gloves. Their face is always hidden. Their hands are always on the table, in plain sight, always. They bow before every move. They have never raised their voice. They represented the pigeons at the hearing after Viktor's World Championship and won the Pigeon Accord: pigeons may land on any board in a public place, and the game stands.

They are not Viktor's enemy. They are nobody's enemy. They are everybody's counterpart.

- **Portrait:** the mask, the gloves, a slight bow. A pen in each hand. Behind them, a mirror that shows the room but not them.
- **Envoy**, a pigeon with a tiny briefcase, stands at the Diplomat's elbow and delivers each Treaty to Viktor's side of the table. Envoy's lines are stage directions.
- **Pronoun:** they. Nobody in the palace knows more than that.

### Setup

| Setting | Value |
|---|---|
| Bot | Pigeon at depth 2, 15% seeded slips (set by the balance run; the spec started at no slips). |
| Colour | The Diplomat plays Black. Viktor is White. |
| Fixed cards | **Poker Face** (Viktor's log does not show which of the Diplomat's pieces moved) and **Sus** (one of the Diplomat's pieces looks like a different piece to Viktor). |
| Boss mechanic | **Terms**: Treaties, in three Sessions |
| Viktor's draft | Normal Tower 4 limits. Masquerade is greyed by the existing conflict with Sus. Nothing else is blocked: Treaties that clash with a card in play are simply never offered. |

### Terms: Treaties

Every few rounds the Diplomat proposes a **Treaty**. Viktor chooses **Accept** or **Refuse**. Both outcomes are shown in full before he picks. This is not a cancel button: the Diplomat sets both outcomes, and one of them will happen.

1. **Lay the Treaty.** At the end of a round, Envoy slides a Treaty card across the table. It shows the Treaty name, then two columns: **Accept** and **Refuse**, each in one plain line, with the affected squares or pieces marked on the board when Viktor taps a column.
2. **Answer.** Before his next move, Viktor taps Accept or Refuse. He can look at the board, tap pieces and read the full rules first. There is no clock. The choice is shown in the move log.
3. **Wait one full round.** The chosen outcome starts at the start of the round after that. So Viktor always makes one move knowing exactly what is coming.
4. **One at a time.** A new Treaty is never laid while an outcome is running.

### The Treaties

| Treaty | Accept | Refuse | Reuses |
|---|---|---|---|
| **Ceasefire** | No captures by either side for 1 round, except a capture that gets a King out of check. | Fog of war on both sides for 2 rounds: each side sees only 2 squares around its own pieces. | Capture block (Tea's code, all pieces); It's Dark And I'm Scared |
| **Diplomatic Immunity** | One marked piece of each side cannot be captured for 2 rounds. | Only the Diplomat's marked piece is immune, for 1 round. *Changed from design: 2 rounds made Accept always better.* | Wonderbread's shield |
| **Trade Embargo** | Neither Queen can capture for 2 rounds. | Viktor's Queen cannot capture for 1 round. Theirs can. | Queens Are Having Tea |
| **Border Agreement** | A marked file is closed to both sides' pieces for 2 rounds: no piece may land on it or cross it. | The same file is closed to Viktor's pieces only, for 1 round. | I Hereby Declare's closed line |
| **Lights Out** | The lights go out for 1 round: both sides move with every piece hidden except the two Kings. | Night falls for 2 rounds: each side sees only 2 squares around its own pieces. | Jump Scare; Night Shift |
| **Exchange of Prisoners** (only if both sides have a captured non-pawn) | Each side gets back its lowest-value captured non-pawn piece, on a marked empty square of its own back rank. | **Noted.** Nothing happens now. | Moneyball's buy-back placement |
| **The Concession** (only if Viktor can still castle and has lost a rook, bishop or knight) | Viktor's most valuable captured piece (not the Queen) returns to a marked empty square on rank 1. Viktor loses all castling rights. | **Noted.** | Moneyball's placement; castling rights |

**Noted.** A Refuse marked Noted costs nothing now. The Diplomat writes it down. From Session 2, each Noted makes the next Refuse outcome last 1 round longer (at most +1, shown on the next Treaty card).

Treaty details:
- All marks (pieces, file, squares) come from the seeded random source when the Treaty is laid, and are shown then. They never change.
- A Treaty that clashes with a card in play (for example Lights Out or Ceasefire's fog when either side brought It's Dark And I'm Scared or Night Shift) is never laid; another is drawn.
- Marked pieces are never Kings. A returned piece never lands on a square that gives check or leaves its own King in check; if no square is safe, that side gets nothing back and the card says so.
- An outcome never checks or mates Viktor by starting. If it would, that part does nothing and the strip says so.
- Fog binds the Diplomat's bot too: bots see only what a player sees (already built).

### Build notes (`story/boss/diplomat.ts`, numbers in `diplomatData.ts`)

- **Timing.** Everything happens at the start of Viktor's turn. "Laid at the end of round 4" is the start of round 5: the Treaty is laid and Viktor answers it before his move (a `bossChoice` replay action, so replays rebuild it). The outcome starts at the start of the next round and lasts its rounds (each round is Viktor's move and the Diplomat's). Moves are refused while a Treaty waits.
- **Warnings.** With the Lorgnette, the Almanac, the Pocket Watch or the Crayon of Truth every Treaty is laid a round before it must be answered; the Gossip does this for the first Treaty only.
- **Cadence.** The next Treaty is answered the Session's interval (6, then 5 rounds) after the last answer, and never before the running outcome ends. Never the same Treaty twice in a row when another fits.
- **Sessions.** On a Session round nothing new is laid, but an outcome already waiting still starts. The Final Offer is laid at once at the start of the round Session 3 begins, replacing any Treaty not yet answered; a running outcome carries on.
- **Marks** never change. A return square that is taken, or where the piece would give check, gives that side nothing back when the outcome starts, and the strip says so. The Concession only removes castling when Viktor's piece really comes back.
- **Fog and night** both use It's Dark's view (2 squares; Cat Mode and the Opera Glasses see 3). **Lights Out** hides every piece but the Kings from the other side; a check or capture shows the piece (Jump Scare's rule). Neither fog Treaty is laid while It's Dark, Night Shift or Jump Scare is in play.
- **Border Agreement.** A knight jumps over the file; castling across it counts as crossing.
- **Noted.** From Session 2 a Noted refusal makes the next Refuse outcome a round longer (at most +1), shown on the next Treaty. The Dossier's "Write No" spends the first one.
- **The proxy** used by the balance run and simulated runs answers by a rule of thumb per Treaty (`diplomatProxyAnswer`); a real player always answers on the Treaty card.

**Why this is fair without a cancel button.** Viktor always has two known paths, and always moves once before either starts. Many Treaties bind both sides. Refusing is always allowed and often cheap, so a player who distrusts every deal can refuse them all and play chess, paying a little fog. A better player reads which outcome fits the position.

### Sessions (phases)

| Session | Name | Starts | Treaties |
|---|---|---|---|
| 1 | **Opening Pleasantries** | Round 1. First Treaty at the end of round 4. | Every 6 rounds. Deck: Ceasefire, Diplomatic Immunity, Trade Embargo, Border Agreement. |
| 2 | **Hard Bargaining** | The Diplomat has lost 8+ points, or Viktor has refused 3 Treaties, or round 16 | Every 5 rounds. All 7 Treaties. Noted starts to count. |
| 3 | **The Final Offer** | The Diplomat has lost 16+ points, or Viktor has refused 3 more Treaties in Session 2, or round 30 | One last Treaty at once (below). Then no more Treaties. |

**The Final Offer: Peace With Honour.**
- **Accept:** the match ends in a draw. As always, a draw costs 1 Composure and replays the fight with a new seed while Composure remains. The card says so in plain words, including "This ends your run" when Viktor has 1 Composure left.
- **Refuse:** the Diplomat removes the mask. There is another mask underneath. No more Treaties: the rest of the match is plain chess with the fixed cards.

- A Session only moves forward. On a Session-change round nothing else happens, except that the Final Offer is laid at the end of that round.
- **Refusing is the Margaret of this fight.** Refusing is safe and simple, but three refusals speed the Sessions up, and Noted makes later refusals cost more.
- The Gossip event lays the first Treaty a round early. The Dossier's "Write No" makes the first Noted not count.

### Win, loss, draw

Checkmate wins. A loss ends the run. A draw, including an accepted Final Offer, costs 1 Composure and replays with a new seed.

### Fairness check against the bible

| Rule | How the Diplomat passes |
|---|---|
| Core 1, the King is sacred | No Treaty marks, holds, moves or hides a King. Lights Out keeps both Kings visible (Jump Scare's rule). Fog never hides the real King's square from its own player. |
| Core 2 and 3 | Capture blocks, immunity, the Embargo and closed files are move rules (`modifiers/move-rules.ts`): in check none of them applies, and none ever takes away the last legal move. Check itself is never changed. |
| Core 4 | Closed files and capture blocks are short. Core rule 4 handles the rest. |
| Core 6, seeded | Treaty draws and marks from the game seed. Viktor's answer is a recorded choice (see engine hooks), so replays rebuild the fight exactly. |
| Rule 03, legible | Every Treaty shows both outcomes in one line each, with marks, before Viktor picks. One outcome at a time. |
| Boss rule 5, no cancel | Viktor picks between two outcomes the Diplomat wrote. He never removes an effect. |
| Pillar 2 | Measured: Terms moves the decent-player win rate by 4 points (44% to 48%). The balance run checks that it moves it by no more than 15 points against the same bot with only Poker Face and Sus, for a Viktor proxy that answers by a simple rule (accept when the Accept outcome scores better for him by the bot's evaluation). |

## 10. Dialogue script

The Diplomat is soft, courteous and never direct. Viktor is direct. Envoy is silent.

### Arriving at Tower 4

> *A palace of mirrors on a dark street. Every window shows a different night. A doorman bows. His reflection does not.*
> **Footman:** "Announcing Mister Viktor Crumb, Grandmaster, formerly."
> **Viktor:** "Not formerly."
> **Footman:** "Announcing Mister Viktor Crumb, Grandmaster, disputed."
> **Viktor:** "...Fine."

### Opponents

**The Footman**
> **Footman:** "Announcing my pawn to e5."
> **Viktor:** "You do not need to announce it."
> **Footman:** "Announcing that I do."
- He loses: "Announcing my defeat. With regret."
- He wins: "Announcing checkmate. Mister Crumb, formerly."

**Lady Lorgnette**
> **Lorgnette:** (through her opera glasses, from one square away) "Is that your real queen, darling?"
> **Viktor:** "Yes."
> **Lorgnette:** "That's what they all say."
- She loses: "I'll tell everyone you cheated. It'll be fun."
- She wins: "Everyone will know by dinner."

**Monsieur and Monsieur Reflet**
> **Reflet:** "We move together."
> **Reflet:** "We move together."
> **Viktor:** "Which of you is speaking?"
> **Both:** (point at each other)
- They lose: **Both:** "Bravo." (one of them a beat late)
- They win: **Both:** "As you see." **Viktor:** "I see two of you." **Both:** "Exactly."

**Count Fumée**
> *A puff of smoke. A man in a cape. Another puff.*
> **Fumée:** "Good evening, Mister Cr..." *Puff.* *He is behind Viktor.* "...umb."
- He loses: *Puff.* (he is gone. His hat is still there.)
- He wins: "You never saw me." *Puff.*

**The Jester**
> **Jester:** "Do you know what's funny about this palace?"
> **Viktor:** "No."
> **Jester:** "Everyone is lying except me, and I'm the one in the hat."
- He loses: "Ha! Good. Somebody here plays straight."
- He wins: "Ha! Got you. Don't worry. Nobody here believes me either."

**The Pigeon Ambassador**
> *The Ambassador bows. Viktor bows. The Ambassador bows lower.*
> **Viktor:** "Can we play?"
> **Ambassador:** (opens the briefcase. Inside: a crumb. Offers it.)
> **Viktor:** "I do not want your crumb."
> **Ambassador:** (closes the briefcase slowly, deeply offended)
- It loses: (presents Viktor with the crumb anyway)
- It wins: (takes Viktor's pawn. Puts it in the briefcase.)

**Madame Vex** (Tough Match)
> **Vex:** "Pick a card, Mister Crumb. Any piece."
> **Viktor:** "This is chess."
> **Vex:** "Everything is a card trick, if you're good enough."
- She loses: "You saw through it. Rude."
- She wins: "Never the one you were watching, darling. Never."

**"Nobody"** (Tough Match)
> *The lights go down. A voice from the dark.*
> **Nobody:** "Who are you playing, Viktor?"
> **Viktor:** "Nobody."
> **Nobody:** "Exactly."
- Nobody loses: "Nobody will remember this." (the lights come up. The chair is empty.)
- Nobody wins: "Nobody beat you. Tell people that."

**Viktor's Reflection** (gatekeeper, floor 8)
> *The Hall of Mirrors. A board in the middle. Across the table sits Viktor. The same suit. The same frown. A beat late.*
> **Viktor:** "No."
> **Reflection:** "No."
> **Viktor:** "Stop that."
> **Reflection:** "Stop that."
> **Viktor:** "...You are going to play my cards."
> **Reflection:** "...You are going to play my cards."
- The Reflection loses: "Well played." **Viktor:** "Well played." (they say it at the same time, for once)
- The Reflection wins: "Eleven years undefeated." **Viktor:** (says nothing. The Reflection waits for him to.)

### Boss: arriving at the treaty chamber

> *The top of the palace. A long table with green baize. Two inkwells. Mirrors on every wall, and in none of them the person at the far end of the table: a figure in a silver mask, gloved hands flat on the baize.*
> *The Diplomat stands and bows. Envoy, a pigeon with a briefcase, bows too.*
> **Diplomat:** "Grandmaster Crumb. Thank you for coming."
> **Viktor:** "You were at the hearing."
> **Diplomat:** "I represented the other party."
> **Viktor:** "The other party was a flock of pigeons."
> **Diplomat:** "Everyone deserves representation."
> **Viktor:** "They cost me my title."
> **Diplomat:** "They landed on a board in a public place. I only wrote it down nicely." (bows) "Shall we discuss terms?"
> **Viktor:** "We shall play chess."
> **Diplomat:** "We can do both."

### Session lines

**Session 1: Opening Pleasantries** (fight start)
> **Diplomat:** "From time to time I'll make you an offer. You may say no. Many people do."
> **Viktor:** "I will say no."
> **Diplomat:** "Noted."

**Session 2: Hard Bargaining** (by material or round)
> *Envoy opens the briefcase wider.*
> **Diplomat:** "Let us be a little more frank with each other."
> **Viktor:** "I have been frank the whole time."
> **Diplomat:** "Yes. It has been very refreshing. Let us stop."

**Session 2: Hard Bargaining** (by refusals)
> **Diplomat:** (turns a page of notes. There are many notes.) "Three refusals, Grandmaster."
> **Viktor:** "And?"
> **Diplomat:** "And I find that I admire you. It makes this harder for both of us."

**Session 3: The Final Offer**
> *The Diplomat lays down both pens.*
> **Diplomat:** "One last offer. Peace, with honour. We both walk away. No one loses."
> **Viktor:** "Someone always loses."
> **Diplomat:** "Not if they sign."

**Final Offer refused**
> **Diplomat:** (removes the silver mask. Underneath is another mask, gold.) "Then let us finish it properly."
> **Viktor:** "How many masks do you have?"
> **Diplomat:** "Enough."

**Final Offer accepted**
> **Diplomat:** (signs, bows) "A draw, Grandmaster. Let us try again, as friends."
> **Viktor:** "We are not friends." **Diplomat:** "Not yet."

### Treaty lines

| Treaty | Diplomat | Viktor (on Accept) | Viktor (on Refuse) |
|---|---|---|---|
| Ceasefire | "A small pause. For tea. Or for fog, if you'd rather." | "One round." | "I prefer fog." |
| Diplomatic Immunity | "Your bishop and mine. Untouchable, for a little while." | "Fine." | "Nothing is untouchable." |
| Trade Embargo | "Let's keep our queens out of this." | "Agreed." | "My queen goes where she likes." |
| Border Agreement | "A small border. Just this file. For both of us." | "A border." · **(51+)** "Borders. Lines. Files. All lines." | "I do not recognise your border." |
| Lights Out | "A short blackout. Or a long dusk. Your choice." | "Short." | "Long, then." |
| Exchange of Prisoners | "You get yours. I get mine. Civilised." | "Civilised." | "Keep your prisoners." |
| The Concession | "I return your rook. You lose castling. A small concession." | "...Accepted." | "Absolutely not." |

On every Refuse marked Noted, the Diplomat says: "Noted."

### Boss win (Viktor wins)

> **Diplomat:** (looks at the board. Stands. Bows lower than ever before.) "Grandmaster."
> **Viktor:** "Not formerly. Not disputed."
> **Diplomat:** "No." (takes out the Pigeon Accord. Writes something at the bottom. Hands it over.)
> *At the bottom, in neat ink: "Reopened. Final hearing: the Sanctum."*
> **Viktor:** "Who decides?"
> **Diplomat:** "The other party." (bows) "They've been waiting for you."
> *Envoy opens the briefcase. Inside, a single grey feather.*

### Boss loss (run ends)

> **Diplomat:** "Thank you, Grandmaster. A fair game."
> **Viktor:** "Fair."
> **Diplomat:** "Noted."
> **Viktor:** **(51+)** "Write down that I hate this. Write it nicely."

### Run end (lost before the boss)

> **Footman:** "Announcing Mister Viktor Crumb's departure."
> **Viktor:** "Temporary departure."
> **Footman:** "Announcing it as temporary."

## 11. Rewards

| Reward | When |
|---|---|
| Prestige Tokens | Every run |
| Tower 5 opens | First boss win |
| **House Parchment** (full piece set, `pieces:house_parchment`, Epic, already in the catalog). A normal Tower 4 reward (owner decision 8 in progression.md). | First boss win |
| **Hall of Mirrors** board (`board:mirror_hall`, new, Rare): silver frame, slate and pearl squares, no cyan or teal anywhere so fog stays readable | First boss win |
| **The Diplomat's King** (single piece, Rare): a King with a silver half-mask on the cross | Beat the Diplomat having refused every Treaty, including the Final Offer if it came |
| Envoy as a pigeon companion cosmetic (with briefcase) | First boss win |
| Profile title **Plenipotentiary** | First boss win |
| Trinket **Late Pick** (section 8) | First boss win |
| Mythic link: none new. Viktor's Monocle and Gilded Gerald (the new board counts) can be advanced here. | Existing Mythics |

## 12. Tutorial notes

Fog is new to Story. These tips matter more than in Towers 2 and 3.

| # | Where | Tip |
|---|---|---|
| T4-1 | First fog card offered | "Fog cards hide parts of the board. The cyan shading is fog. Bots see only what you see." |
| T4-2 | First match with fog | "In fog you see near your own pieces. Footprints, Flashlight and Cat Mode help you see more." |
| T4-3 | First Masked node | "A Masked node hides what it is until you arrive. It pays more." |
| T4-4 | Floor 8 | "Your Reflection brings a copy of your own cards. Choose carefully." |
| T4-5 | First Treaty | "The Diplomat offers terms. Tap Accept or Refuse to see each on the board. You move once before it starts." |
| T4-6 | First Noted | "Noted: refusing cost nothing now, but in later Sessions it makes the next refusal cost more." |

## 13. Music

| Id | Use | Style idea |
|---|---|---|
| `tower-4` | Map, events, Roost, Perch | The draft line in music-list.md: glass harmonica, harp, mirrored melody, waltz, 85 bpm, misty |
| `tower-4-battle` | Regular matches | String quartet waltz, one violin always half a bar behind the others |
| `boss-diplomat-1` | Opening Pleasantries | Quiet ballroom waltz, harp, pizzicato, polite |
| `boss-diplomat-2` | Hard Bargaining | The waltz in a minor key, a cello counter-melody, a pen-scratch percussion |
| `boss-diplomat-3` | The Final Offer | The same waltz, full orchestra, very slow, then a single glass harmonica note at the end |

## 14. Balance targets

| Target | Value |
|---|---|
| Boss, decent player, first try | **40 to 50%** win |
| Boss, strong player | 55 to 65% |
| Boss, weak player | 20 to 30% |
| Mechanic effect (Pillar 2) | Terms moves the decent-player rate by no more than 15 points against the same bot with only Poker Face and Sus. |
| No Treaty is always right | For each Treaty, neither answer should be the bot proxy's pick more than 85% of the time. A Treaty with one obvious answer is rewritten. |
| Final Offer | Accepted in 10 to 30% of fights that reach Session 3. Accepted in almost none means it is pointless; in most means Session 3 is too scary. |
| Regular matches | Decent player wins 60 to 70% of Matches, 45 to 55% of Tough Matches, about 50% against the Reflection. |
| Full run | A decent player with a fair loadout clears Tower 4 in 25 to 35% of runs. |

## 15. Achievements

| ID | Name | Goal |
|---|---|---|
| `ach_tower_4` | Plenipotentiary | Beat the Diplomat. |
| `ach_no_deal` | No Deal | Beat the Diplomat having refused every Treaty. |
| `ach_mirror_match` | Mirror Match | Beat your Reflection while bringing 5 cards. |

## 16. New engine hooks

| Hook | What it needs | Reuses |
|---|---|---|
| **Boss choice action** | A new recorded action, `bossChoice { id, answer }`, made by the player before a move. It goes in the match record so replays rebuild the fight. This is the first boss input that is not a move. | Replay actions; Ctrl+Z's undo shows a special action already fits the log |
| **Timed effects from card code** | Run a card effect for N rounds at a boss-chosen time, for one or both sides: fog (It's Dark), night (Night Shift), lights out (Jump Scare), Tea, Wonderbread shield on marked pieces, I Hereby Declare's closed file for both or one side. | Each card's existing code |
| **Piece return** | Put a captured piece back on a marked square for a side. | Moneyball's buy-back placement |
| **Castling rights change** | Remove a side's castling rights by boss effect. | Castling state in `GameState` |
| **Reflection loadout** | An NPC whose fixed cards are a copy of Viktor's owner-scope picks for that match, chosen after Viktor's draft. | Loadout draft; NPC fixed cards |
| **Masked node** | Map node flag that hides the node type until arrival; Forged Invitation and Scout reveal it. | `generateMap` |
| **Map rules** | Fixed floors 4, 7, 8, 10, 13; `maxRoosts: 2`. | Tower 2's `fixedFloors` |
| **Treaty UI** | A Treaty card above the board with two buttons. Tapping a column marks its squares. Must fit at phone width (392 px) with buttons at least 44 px tall. | `DialogueBox` buttons |

## 17. Build notes for this Tower

- Data files `tower4Npcs.ts`, `tower4Events.ts`, `diplomatData.ts`.
- The graphic artist owns the mirrored frame, the Hall of Mirrors board (and the check that fog stays the only cyan or teal), the Treaty card, the Diplomat (two masks), Envoy and the Reflection's "beat late" look. The animator owns the bow before each Diplomat move (150 ms, off with Reduce Motion), the Treaty slide and the mask reveal. Reduce Motion never hides a Treaty or its marks.
- Fog plus Sus plus Poker Face is a lot of hidden information. Playtest at phone size first, and check that every fog state still lets the player find their own pieces.

## 18. Questions for the owner

1. **The Diplomat.** Nameless, *they*, two masks, represented the pigeons at the hearing (the Pigeon Accord). Keep?
2. **Treaties and "no Objection".** Viktor picks between two outcomes the Diplomat wrote, and one always happens. We read that as fitting the no-Objection rule, because nothing is cancelled. Do you agree?
3. **The Final Offer.** Accepting is a draw (1 Composure, replay with a new seed). Keep it as an escape hatch, or remove it?
4. **Viktor's Reflection** copies the owner cards Viktor brings to floor 8. Fun, or too punishing for a loadout built around one big card?
5. **Fog-heavy pool.** Tower 4 is where fog arrives, so the pool leans hard on fog cards (still at most 2 per draft). OK?
