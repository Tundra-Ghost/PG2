# Design: Story Run Shop, Enemy Powers and Napkins

**Status:** Design. Nothing here is built. Unannounced: keep it out of the in-game Roadmap, Discord and release notes until the owner says so.

**Written:** 5 Dec 2026, from the owner's Story ideas.

**Related:** [Story README](../story/README.md) · [Tower specs](../story/) · [Progression](../progression.md) · [Modifier upgrades](modifier-upgrades.md) · [Modifier Bible core rules](../modifier-bible.md#core-rules-for-all-modifiers) · [Replays](../replays.md)

## Summary

The owner asked for three new things in Story runs:

1. **Boons.** Random run abilities bought with Feathers between fights, beyond card drafts. Board changes, piece upgrades and run perks.
2. **House Rules.** Enemy-only powers. Bosses and elite opponents get tricks that Viktor can never get, on top of their cards.
3. **Napkins.** One-use cards. Viktor starts each run with a random pack of 5 and earns more on the climb.

All three are Story only. None of them ever reaches Ranked, casual online, 2v1, New Run vs bot or puzzles.

The words matter, because "card" already means a modifier:

| Word | Means | Lasts | Costs |
|---|---|---|---|
| Card | A modifier from the bible, drafted with points | Every match you bring it to | Draft points |
| Relic | A found passive item, max 3 | The run | Found, or 40+ Feathers at the Roost |
| **Boon** (new) | A bought upgrade to Viktor's board, pieces or run | The run | Feathers |
| **House Rule** (new) | An enemy-only power | The match it is in | Nothing. Enemies only. |
| **Napkin** (new) | A one-use trick Viktor scribbles on a napkin | Until played | The napkin itself |

Viktor writes his tricks on café napkins. It fits his tone: deadly serious notes on a soggy napkin.

---

## 1. The Feather shop: Boons

### 1.1 Where you buy them

Boons are sold in two places. Neither adds a new map node, so the map rules and weights stay the same.

- **The Roost** gets a **Boon shelf**: 2 Boons, seeded from the run. They sit under the cards and the relic.
- **The Bread Cart** appears on the reward screen after every **Tough Match win**: 1 Boon and 1 Napkin for sale, after the card and relic picks. Buy one, both or neither. Skipping pays nothing.

A Boon you own is never offered again. Board Boons that you already hold a better version of are not offered.

### 1.2 Rules for every Boon

- **Three slots.** Viktor holds at most **1 Board Boon** (a new one replaces the old one, with a confirm), **1 Piece Boon per piece type** (pawn, knight, bishop, rook), and any number of **Perks**.
- **No Queen or King Boons.** The King is sacred. The Queen is strong enough.
- **Regular and Tough Matches only by default.** Board and Piece Boons stay off in boss fights. Bosses are balanced around a standard board (open question 1). Perks always work, since they act on the run, not the match.
- **Piece Boons pick a target when bought.** "Your b1 knight", not "a knight". The target is a starting square, stored in the run action. If Viktor plays Black, the square mirrors (b1 becomes b8).
- **Boons never change a card's numbers.** That is the Trinkets' job. A Boon may change the board, a piece's moves, or run numbers.
- **Prices go up by Tower:** the listed price in Tower 1, then x1.1, x1.2, x1.3, x1.4, rounded to the nearest 5.
- **Rarity** sets how often a Boon is stocked: Common 60, Uncommon 30, Rare 10. The rarity also shows as a word and a shape on the tag (circle, diamond, star), never as colour alone.

### 1.3 Save and replay (all Boons)

- Buying is a new run action, `{ t: 'boon'; boonId; target? }`. The run record rebuilds the shelf from the seed and checks the action against it.
- The match setup reads the match Boons in force, with targets, from the run state (`storyMatchSetup` gives `setup.boons`) and puts them into `GameState`, like relics today. A replay rebuilds the board shape, the extra pieces and the piece moves from that list. **Changed from design:** the Boons are not stored on the match proof, so a sent proof cannot add a Boon. Saved match records (`MatchRecord.boons`) keep them for the Replays screen.
- Run-only Perks need no match data. They are rebuilt from the run actions.
- Each Boon's rules carry a version, like card rules (section 4.2).

### 1.4 The Boons

**Board Boons** (one held at a time)

| # | Boon | Rarity | Price | Rule |
|---|---|---|---|---|
| B1 | **Folding Leaf** | Uncommon | 35 | The board has 9 files (a to i). Both sides get a pawn on the new file. Viktor also gets a Knight on his i back-rank square. The opponent's i back-rank square stays empty. Castling is unchanged (the King and the h rook keep their squares). |
| B2 | **Both Leaves Out** | Rare | 60 | Needs Folding Leaf. The board has 10 files. Both sides get pawns on i and j. Viktor gets a Knight on i and a Bishop on j. The opponent gets nothing on its back rank there. Replaces Folding Leaf. |
| B3 | **Long Table** | Rare | 55 | The board has 10 ranks. Two empty ranks sit in the middle. Viktor's pawns may move 3 squares on their first move. The opponent's may move 2, as usual. Needs the engine change in section 7 (ranks above 8). **Dropped for now** (section 10). |
| B4 | **Picnic Blanket** | Uncommon | 30 | A seeded square on Viktor's 3rd rank is a picnic blanket. A Viktor piece standing on it cannot be captured. The King never gets this. The blanket is packed away after round 20. A piece on the blanket still gives and takes check as normal. |
| B5 | **Breadcrumb Trail** | Common | 15 | Three seeded empty squares in the opponent's half hold crumbs. The first Viktor piece to end a move on each one picks it up: +3 Feathers for the run. Max 9 a match. |
| B6 | **Wet Paint** | Common | 20 | Two seeded squares on Viktor's 4th rank are wet for the first 10 rounds. Opponent pieces cannot end a move there. They can pass through. Kings ignore it. |

Terrain squares are seeded from the match seed, never next to a King, never on a square a card or the boss already uses. If no legal square exists, the Boon does nothing that match and the feed says so.

**Piece Boons** (one per piece type, target picked when bought)

| # | Boon | Rarity | Price | Rule |
|---|---|---|---|---|
| P1 | **Training Wheels** | Common | 20 | Your chosen pawn may step one square straight back, once per match, to an empty square. Not onto your 1st rank. It uses your move. |
| P2 | **Pawn Helmet** | Uncommon | 30 | The first time your chosen pawn is captured in a match, it goes back to its starting square instead, if that square is empty. If not, it is captured as normal. The capturing piece still moves. |
| P3 | **Knight School** | Uncommon | 35 | Your chosen knight may also step one square straight (up, down, left or right) to an empty square. No captures that way. |
| P4 | **Bishop's Umbrella** | Common | 25 | Your chosen bishop may also step one square straight to an empty square, once per match. It changes square colour. No captures that way. |
| P5 | **Moving Day** | Uncommon | 30 | Once per match, you may castle with your chosen rook even if it or the King has moved. All other castling rules hold: not in check, not through check, the path is empty, both on their home rank. |
| P6 | **Sticky Feet** | Common | 20 | Your chosen non-pawn piece cannot be moved by any modifier effect it does not own: pushes, swaps, slides, pulls, teleports. Your own moves still move it. |
| P7 | **Spare Pawn** | Rare | 45 | Pawn slot. Every match, Viktor starts with one extra pawn on a seeded empty square of his 3rd rank. This uses the pawn slot instead of a pawn target. |

**Perks** (run numbers, no limit)

| # | Boon | Rarity | Price | Rule |
|---|---|---|---|---|
| K1 | **Bigger Tray** | Rare | 60 | +1 max cards in the loadout draft. The budget does not change. |
| K2 | **Loyalty Stamp Card** | Uncommon | 30 | Everything at the Roost and the Bread Cart costs 15% less, rounded down to 5. |
| K3 | **Second Helping** | Uncommon | 35 | Card rewards offer 4 cards, not 3. |
| K4 | **Lucky Crumb** | Common | 15 | Skipping a card reward pays 15 Feathers, not 8. |
| K5 | **Comfy Cushion** | Rare | 70 | +1 max Composure, and recover 1 now. Max one per run. Not stocked if Viktor already has 4 max Composure from the Redemption Tree. |
| K6 | **Card Sleeve** | Uncommon | 25 | Hold 1 more Napkin (8, not 7). |
| K7 | **Weather Vane** | Common | 20 | Masked and Overgrown nodes show what they hold. Opponent cards still stay hidden until the match is picked. |
| K8 | **Curse Jar** | Uncommon | 25 | Each curse in the loadout pays +3 Feathers per match won. Max +12 a match. |

That is 21 Boons. Ship the Commons and Uncommons first (section 9).

Build notes (shop and Perks):
- A new Piece Boon for a piece type you already have one for replaces it, like Board Boons (the screen asks to confirm). Sticky Feet takes the slot of the piece it targets.
- Napkin prices do not go up by Tower. Loyalty Stamp Card covers cards, the relic, the Seed Packet, Boons and Napkins at the Roost and the Bread Cart; not the juice box or curse removal.
- A Coupon and Loyalty Stamp Card stack: the Coupon halves the discounted price.
- Prices are set when a shelf is stocked. Loyalty Stamp Card bought at a Roost lowers prices from the next Roost or Bread Cart, not the stock already on show.
- Second Helping does not stack with the Library Card or "Spend it studying": a reward offers at most 4.
- Comfy Cushion is not stocked once max Composure is 4 or more, from any source.
- Curse Jar pays on Regular and Tough Match wins. A boss win ends the run, so there is nothing left to spend it on.
- The Bread Cart comes after the card pick, the relic pick and the Napkin pick. If it has nothing to sell, it is skipped.

---

## 2. House Rules: enemy-only powers

### 2.1 What they are

A House Rule is a power only an enemy can have. It sits on top of the enemy's fixed cards. It is never in a card pool, a Boon shelf, a Napkin pack, a Trinket or a Quirk. A test checks that no House Rule id appears in any player-facing list.

Who gets them:

- **Bosses** get House Rules inside their phases, as part of the boss mechanic.
- **Gatekeepers** get one fixed House Rule.
- **Elite Tough Matches** (new): from Tower 2 on, each Tough Match has a 50% seeded chance to be **Elite**. An Elite gets one House Rule from its Tower's list and pays +10 Feathers. The node shows a small horn badge on the map.

### 2.2 Fairness rules

Every House Rule follows the bible's core rules and the boss fairness rules (README section 8). On top:

1. **Always listed.** The Draft screen lists the enemy's House Rules under its cards, with a padlock icon and the label "Enemy only".
2. **Telegraphed.** An effect that acts on a timer is announced at least one full round ahead, with a banner, the icon and the squares or pieces marked. An effect that is always on (like Diplomatic Immunity) is marked on its piece from move 1.
3. **One at a time.** A House Rule shares the boss's "one effect at a time" slot. If the boss already has an effect running, the House Rule waits.
4. **The King is sacred.** No House Rule captures, moves, holds or hides either King. None gives check by itself.
5. **No cancel.** Viktor cannot cancel a House Rule (no Objection). Napkins cannot either. He answers it with moves.
6. **Seeded.** Random choices use the match's seeded source. Choices from the bot's search are stored as a `bossChoice` action, so replays never search.
7. **Small.** Each House Rule may move a decent player's win rate by at most 5 points against the same bot without it. A boss's mechanic plus its House Rules stay inside the Pillar 2 limit of 15 points.

### 2.3 How the player sees it coming

- **Icon:** each House Rule has its own icon in the enemy's modifier panel, with a padlock corner.
- **Hold to read:** hold (or hover on desktop) the icon to read the exact rule in two short lines. Same as cards.
- **Countdown chip:** a timed House Rule shows a chip on the boss strip: icon, name, "in 1 round".
- **Marks:** affected squares get a dashed outline in the enemy's colour. Affected pieces get a small badge. Both use shape as well as colour.
- **Feed line:** "Reginald stops the clock on your d4 knight."
- **Reduce Motion:** banners appear without sliding. Marks do not pulse.

### 2.4 The House Rules

| # | House Rule | Who | Rule | How the bot plays it | Telegraph |
|---|---|---|---|---|---|
| H1 | **Blanket Fort** | Tower 1 Tough Matches; Wren in phase 2 | Once per match, one of the enemy's non-King pieces hides in a fort for 2 rounds. It cannot be captured and cannot move. It still gives check. | Uses it on its most attacked piece worth 3 or more, when that piece cannot be saved by a move. | A fort outline is drawn round the piece 1 round before it closes. |
| H2 | **Crayon Wall** | Wren, phase 3 | Wren draws a wall on 3 empty squares in a row on ranks 4 to 5. It blocks movement for both sides for 2 rounds. Never next to a King. | Picks the 3-square line that blocks the most of Viktor's attacking moves (search). Stored as a `bossChoice`. | The 3 squares are marked with dashed crayon 1 round ahead. |
| H3 | **Imaginary Friend** | Tower 1 Elite (from the second run on) | Once per match, a ghost pawn appears on an empty square of the enemy's 3rd rank. It blocks a square but cannot move, capture or be captured. Gone after 4 rounds. | Places it to block a file or diagonal aimed at its King. | A faint outline 1 round ahead, with a "4" countdown. |
| H4 | **Stopwatch Freeze** | Reginald (Tower 2 gatekeeper); Tower 2 Elites | Once per match, one Viktor non-King piece cannot move on his next move. It still gives check. Never used when Viktor is in check or when that piece is his only legal mover. | Freezes the Viktor piece with the best capture or threat, from its search. | A frost ring on the piece for a full round before it applies. |
| H5 | **Second Guess** | Tower 2 Elites | Once per match, instead of a normal move, the enemy puts one of its pieces back on the square it came from last move. Only if that square is empty, the move was not a capture, and the result does not leave Viktor in check. | Uses it when its last move walked into a threat it can undo. | After each enemy non-capture move, a small clock hand shows on the piece while Second Guess is unused. |
| H6 | **Overtime** | The Archivist, Chapter 3 | Once, the Archivist makes two moves in a row. Both must be pawn moves, with no captures and no checks. | Plays the two best quiet pawn moves from its search. Stored as a `bossChoice`. | Banner and the two pawns marked a full round ahead. |
| H7 | **Graft** | Hazel Moss, phase 2 | When one of her pawns is captured, a seedling sprouts on that square next round (her normal seedling rules). Max 3 grafts. | Passive. Her lean prefers trades on squares that would grow useful hedges. | A bud badge on each of her pawns while Graft is live. |
| H8 | **Moss Creep** | Tower 3 Elites | Every 6 rounds, a hedge grows on one empty square next to a Viktor pawn, for 3 rounds. Never next to a King. | Picks the square that blocks Viktor's best pawn push (search). | The square shows moss 1 round ahead. |
| H9 | **Perennial** | Tower 3 Pigeon gatekeeper | The first time one of its knights or bishops is captured, a sapling pawn grows on that piece's home square 5 rounds later, if empty (owner, 6 Dec: was 3). The sapling cannot move for 2 rounds. | Passive. | A bud icon on the home square with a countdown. |
| H10 | **Diplomatic Immunity** | Tower 4 Elites; the Envoy | One marked enemy piece (not the King, not the Queen) cannot be captured by a Viktor piece worth more than it. Pawns and equal pieces can still take it. | Puts the mark on its most central minor piece at match start (seeded tie break). | The piece wears a sash badge from move 1. |
| H11 | **Mirror Step** | Viktor's Reflection (Tower 4 gatekeeper) | Once per match, instead of its own move, the Reflection copies Viktor's last move, mirrored across the middle of the board, if that move is legal for it. | Uses it when the mirrored move scores at least as well as its best normal move. | A mirror icon glows on the boss strip from the round before it becomes ready: "May mirror your next move." |
| H12 | **Point of Order** | The Diplomat, Session 2 | For 2 rounds, Viktor's Queen cannot capture. It can still move and still gives check. | Called when Viktor's Queen has a capture worth 3 or more. | Banner and a muted badge on the Queen a full round ahead. |
| H13 | **Murmuration Swap** | The Flock, once per fight (owner, 6 Dec: was once per Sitting) | Two of the Flock's own non-King pieces swap squares. Neither may land giving check. | Picks the swap with the best score from its search. Stored as a `bossChoice`. | Arrows between the two pieces a full round ahead. |
| H14 | **Updraft** | Tower 5 Elites | Once per match, one enemy pawn not yet past its 5th rank jumps 2 squares forward over anything, onto an empty square. No capture, no promotion, no check. | Uses it to break a blockade or reach a fork square. | The pawn gets a wing badge and the landing square is marked 1 round ahead. |
| H15 | **No Tricks** | Magnus (Tower 5 gatekeeper) | Viktor cannot play match Napkins for the first 6 rounds. | Passive. | A crossed-out napkin chip on the strip with a round countdown. |

Every Tower gets at least 2 Elite House Rules, so Elites stay varied. Tower 1 Elites start from the second Tower 1 run, so the teaching run stays clean.

**Build notes (House Rule framework).**
- The "Changed from design" items in these House Rule notes are accepted by the owner (5 Dec).
- Elite pools as built: Tower 1 Blanket Fort and Imaginary Friend; Tower 2 Stopwatch Freeze and Second Guess; Tower 3 Moss Creep and Perennial; Tower 4 Diplomatic Immunity and Mirror Step; Tower 5 Updraft and No Tricks. The table lists one Elite rule for Towers 3 to 5, so each also uses its gatekeeper's rule, as Tower 2 already shares Stopwatch Freeze with Reginald. Changed from design: the owner may pick different second rules.
- An Elite is seeded per Tough Match from its own stream, so maps never change. Gatekeeper nodes are never Elite; they have their fixed rule instead.
- A House Rule rides on the enemy's side of the match as a hidden modifier with its `house:` id, after every card. Only rules in the run's `housePool` are used.
- Telegraph: a timed House Rule is announced at a turn start and happens at the same side's next turn start or later (2 plies, a full round). It holds the shared slot from the announcement until it ends.
- The King is sacred, in the framework: a plan never marks a King, and an effect that would move a King, give check, or leave either side without a move does not happen. An announced effect that cannot happen still counts as that match's use.
- Every boss shares the slot: each registers when it is busy, and waits to announce while a House Rule is announced or running.
- The screens read `houseRuleViews(state)` (name, icon id, "Enemy only", two hold-to-read lines, status, rounds to go, marked squares and pieces) and `HOUSE_RULE_INFO` for the Draft screen.

**Build notes (H1 to H6, Towers 1 and 2).** All six are built in `story/house/tower12.ts`. The bot plays each through the rules: no `bossChoice` is needed, so replays never search.
- **Blanket Fort:** used on the enemy piece worth 3 or more with the most attackers and no safe square. Wren uses it only in phase 2. Changed from design: the piece in the fort may still move when its side is in check or has no other move (the move-rule rulings), and Viktor may still take it when he is in check, so a fort never decides a check. Abilities that take a piece from a distance cannot take it either. Because the fort closes a full round after it is announced, Viktor can often take the piece first; then the fort folds and its one use is kept for later.
- **Crayon Wall and Imaginary Friend:** a wall or ghost whose time is up stays one more turn if lifting it would put either King in check, and the rule only ends (and says so) once it is gone.
- **Crayon Wall:** Wren only, in phase 3. Changed from design: the row is picked by a count of Viktor's moves it takes away, not by a search. A new wall may come 3 rounds after the last one is gone. The wall is a void square for both sides, like The Birds.
- **Imaginary Friend:** the ghost pawn is a void square on the enemy's 3rd rank that takes away the most of Viktor's moves into its King's corner. Only used when it blocks at least one.
- **Stopwatch Freeze:** Changed from design: marks Viktor's piece with the most valuable capture (captures only, not threats). If Viktor is in check, or that piece is his only mover, it waits a round instead of firing; it keeps the shared slot while it waits, and gives up after 3 rounds (any announced effect does). If the piece is gone, the use is kept.
- **Second Guess:** an enemy-only ability (it costs the move), so the bot's search picks it when it scores best. Never a King, never after a capture, castling, promotion, en passant or an ability move.
- **Overtime:** the Archivist, Chapter 3 only. Changed from design: no search for the pawns. The two marked pawns are the two with the best quiet steps (furthest, onto a square Viktor does not attack). At its turn start the first one steps as a rule effect, like Margaret's hop (not a line in the move list, and other cards' after-move hooks do not see it); the second move is the other marked pawn, picked by the bot's search, with no capture and no check.
- **Not on the board yet:** Crayon Wall and Imaginary Friend squares are void tiles with new barrier kinds (`crayon`, `ghost`) that the board does not draw yet. That belongs to the screens tasks (section 7, items 19 and 20), before `SHOP_LIVE` is turned on.

**Build notes (H7 to H12, Towers 3 and 4).** Built in `story/house/tower34.ts`.
- **Graft:** Hazel's, live in her phase 2 only. Changed from design: grafts run on their own, not inside her row. A captured enemy pawn's square sprouts a seedling from a round later, the first turn the square is empty: no piece, hedge or wall (the piece that took the pawn stands there, so the bud waits for it to leave). If the square is still busy 3 rounds after the capture, the graft dries up and does not count toward the 3; a waiting bud counts until then. One graft a square at a time. A bud left when her phase 2 ends still sprouts on time; the seedling grows into a hedge a round after that unless a piece stands on it, and the hedge stands 3 rounds. Never next to a King, never leaving a side without a move, never giving check by wilting. It does not take the shared slot (passive).
- **Moss Creep:** the first hedge grows in round 6, then one every 6 rounds (3 up, 3 at rest). Changed from design: no search; the square is the one in front of Viktor's most advanced pawn when free, else another square next to it.
- **Perennial:** the home squares are where the enemy's knights and bishops stand at the start. If the home square is taken when the sapling is due, it does not grow. Changed from design: a sapling that would give check, or leave a side with no move, waits a round instead. It cannot move for 2 rounds (move-rule rulings).
- **Diplomatic Immunity:** marked at the start on the most central knight or bishop, a seeded pick between equals. Worth is counted in whole points, so a knight and a bishop are equal and may take each other. A move rule, so it never applies while Viktor is in check and never takes his last move.
- **Mirror Step:** an enemy-only ability (it costs the move); the bot's search picks it when it scores best. Changed from design: it is ready from the start, so there is no "round before"; instead the screens mark the enemy piece that could mirror Viktor's last move right now. Never a King, castling, en passant, a promotion or an ability move.
- **Point of Order:** the Diplomat calls it in Session 2 only, once, when Viktor's Queen has a capture worth 3 or more. A move rule, so in check the Queen may capture.

**Build notes (H13 to H15, Tower 5).** Built in `story/house/tower5.ts`.
- **Murmuration Swap:** the Flock swaps once per fight (owner, 6 Dec; it was once per Sitting); anyone else once a match. Changed from design: no search and no `bossChoice`; the swap is the one that takes the most value out of attack, and it is only used when it gains. The Flock's swap is spent once it is announced. Never a swap that gives check, never a pawn onto a last rank; if either piece moved before it happens, it is called off. A rook leaving its corner loses that castling right.
- **Updraft:** used on a pawn that would land forking two of Viktor's pieces worth 3 or more, else one that is blocked straight ahead, onto a square Viktor does not attack or that is defended. A rule effect, like Overtime's first step. If the pawn moved or the landing square is taken, it passes and the use is kept.
- **Both effects** keep Viktor's en passant capture square while the pawn that made the double step stays put.
- **No Tricks:** it joins the engine's match Napkin check (`engine/napkins.ts` `napkinBlocker`, through `registerNapkinBlocker`), so the app, replays and the server all refuse a Napkin in the first 6 rounds. The countdown chip is `houseRuleViews`' `inRounds`.




---

## 3. Napkins: one-use cards

### 3.1 How they differ from cards

| | Card (modifier) | Napkin |
|---|---|---|
| Lasts | A rule for the whole match | One effect, once, then gone |
| Paid with | Draft points | Nothing. The napkin is used up. |
| Seen by the opponent | Before the match | Only when played |
| Kept | All run | Until played |
| Effect length | Whole match | Instant, or at most 1 round |
| Bots | Have their own | Never have them |

**The no-overlap rule.** A Napkin may not do what a card does. If a Napkin is close to a card (for example, both return a piece), the Napkin must be one use and clearly smaller, and the rules-keeper checks it against the bible before it is built. A Napkin never adds a lasting rule.

### 3.2 The starting pack

- Every run starts with a **pack of 5 Napkins**, seeded from the run: 3 Common, 1 Uncommon, and 1 more drawn by the rarity weights (Common 60, Uncommon 30, Rare 10). No duplicates in the pack.
- The pack opens on the starting-pick screen, after the free card. It is a short reveal: five napkins flip over.
- **Every run, the first one too,** starts with a random pack from the seed. There is no fixed teaching pack (owner, 5 Dec). The first-run tour explains Napkins instead.
- **Hand limit:** 7 (8 with Card Sleeve). A new Napkin over the limit asks which to throw away.

### 3.3 How you play one

There are two kinds:

- **Map Napkins** are played on the map, on a reward screen, at the Roost or at the Perch. No limit. Free.
- **Match Napkins** are played during a match, on Viktor's turn, before his move.
  - **One Napkin per match.** (Two in boss fights? See open question 4. Recommended: one.)
  - **Playing a Napkin does not use your move** unless it says "Uses your move."
  - You cannot play one while in check.
  - A Napkin can never give check by itself, never touch a King, and never cancel or change a boss effect or House Rule.
  - Targets are picked by tapping. Illegal targets are greyed out.
- Bots never get Napkins.

### 3.4 How you earn more

| Source | Napkins |
|---|---|
| Starting pack | 5 |
| Tough Match win | Pick 1 of 2 |
| Elite win | Pick 1 of 3 |
| Bread Cart | 1 for sale: Common 12, Uncommon 20, Rare 30 Feathers |
| The Roost | 2 for sale, same prices |
| Perch, new choice "Scribble" | Draw 3, keep 1 (instead of resting) |
| Events | Some new choices give one; each Tower gets 1 or 2 |

A normal Tower 1 run should see about 9 Napkins in total: 5 at the start and about 4 more.

### 3.5 Between runs

- **Napkins are lost at run end**, like Feathers. Each run starts fresh. This keeps runs equal and keeps server checks simple.
- **The Napkin Album** (in the Collection log) records each Napkin the first time you play it. Looks only.
- **Unlocks:** Rare Napkins join the pack pool once unlocked. Each Rare unlocks by playing a set number of runs or by a Story achievement. The pool a run draws from is stored in the run record, so new unlocks never change an old run.
- **Later, a Redemption Tree node "Doggy Bag"** (15 Prestige) could carry 1 unused Napkin into the next run. Not in the first build (open question 5).

### 3.6 The Napkins

**Match Napkins** (one per match)

| # | Napkin | Rarity | Rule |
|---|---|---|---|
| N1 | **Pep Talk** | Common | Your chosen pawn may move one extra square forward on its next move, if the path is clear. Cannot promote that way. |
| N2 | **Shoelace Tie** | Common | Pick an enemy non-King piece. It cannot move on the enemy's next move. It still gives check. |
| N3 | **Stage Whisper** | Common | See the enemy's planned reply to each of your legal moves for this turn: an arrow appears when you select a piece. Uses the bot's principal line. |
| N4 | **Umbrella** | Common | Your chosen non-King piece that is under attack right now cannot be captured on the enemy's next move. |
| N5 | **Sidestep** | Common | Move one of your attacked non-King pieces one square left or right to an empty square. Uses your move. |
| N6 | **Fog Lifter** | Common | Reveal every hidden square and piece for this turn and the enemy's next one. |
| N7 | **Pogo Stick** | Uncommon | One of your non-King pieces jumps over one next-door piece in a straight line to the empty square beyond. No capture. Uses your move. |
| N8 | **Quick Swap** | Uncommon | Swap two of your own non-King pieces that stand side by side or one above the other (not diagonal). Neither may land giving check. Uses your move. |
| N9 | **Pocket Pawn** | Uncommon | Put a new pawn on an empty square of your 2nd rank. Uses your move. |
| N10 | **Fresh Ink** | Uncommon | One of your cards on cooldown is ready again now. |
| N11 | ~~Early Warning~~ | | **Dropped** (owner, 5 Dec): bosses and House Rules announce an effect as soon as they plan it, so it could not work as written. |
| N12 | **Tidy Up** | Uncommon | Remove one hazard a card made: a lava square, a mine, a wall, a vent. Never a boss effect or a House Rule. |
| N13 | **Double Espresso** | Rare | Before your move, make one quiet forward step with a pawn. No capture, no check, no promotion. Then make your move. |
| N14 | **Back From Lunch** | Rare | Your most recently captured knight or bishop comes back on its home square, if empty. Uses your move. Never in boss fights. |
| N15 | **Promotion Slip** | Rare | One of your pawns on your 6th rank or beyond promotes now to a Knight or Bishop. Uses your move. Cannot give check. |

Build notes (Match Napkins N1, N2, N4, N6):
- A Match Napkin is the replay action `{ t: 'napkin', id, targets }`, played before Viktor's move. The engine only allows it in a Story match on a version 3 run, on Viktor's turn, once per match, never in check or while a boss choice waits.
- **Pep Talk**: the pawn may go one square past its normal reach (2, or 3 from its starting rank) this turn, every square on the way empty, never onto its last rank. That step never allows en passant. Unused, it ends when the turn passes.
- **Shoelace Tie** and **Umbrella** never help make checkmate and never cost a whole turn: neither holds while its side is in check, or when it would leave that side with no other move.
- **Umbrella** turns away every enemy capture of the piece: a move onto it, en passant, or an ability that removes it from afar (the Wonderbread check). A capture chain (Berserker) is a later card effect and is not covered.
- **Fog Lifter** can only be played when something is hidden from Viktor, and never in a boss fight (a boss's fog is a boss effect). It lifts fog cards and hidden pieces for him until his next turn starts.
- Effects count turns, not colours: a tempo-token extra turn or a skipped turn never ends them early. Ctrl+Z never gives the Napkin back.
- A played Napkin lives in the match's action list; `StoryMatchProof` has no separate `napkin` field (section 4.2). Napkin rules get `napkin:` entries in the rules versions table the first time one changes.
- Napkins that use the move (Sidestep, Pogo Stick, Quick Swap, Pocket Pawn) change the board, then the turn passes as after a move. They only move a piece the rules let move now (not held by Gerald, frozen, swamped, a boss or a House Rule). Pieces land only on plain squares, as for Respawn: no void, wall, statue, portal, water, ice, vent or tile effect. A pawn never lands on a back rank or (except Pocket Pawn) its own start rank, so it never regains its double step. A rook that leaves its corner loses castling on that side. A pawn moved or added restarts the 50-move count.
- Sidestep, Pogo Stick, Quick Swap, Pocket Pawn and Stage Whisper wait while anything is hidden from Viktor (fog or hidden pieces), so they never give a hidden piece away (their check tests run on the real board). Stage Whisper is never played in a boss fight.
- **Pogo Stick** jumps in any of the 8 straight lines, over a piece of either side, a King included (it never moves or touches the King). **Quick Swap** pieces touch on a side, never only a corner (owner, 5 Dec). **Umbrella** only covers a piece an enemy piece attacks right now; the test reads the board as Viktor sees it (hidden and fogged pieces neither attack nor block, a disguise counts as its shown type, a ghost counts as real), so the Napkin never gives one away. Only normal moves count, not capture abilities (owner, 5 Dec). Sidestep's "under attack" uses the same test.
- **Fresh Ink** takes a piece: the card on it with the most turns left is ready again.
- **Stage Whisper** is on for Viktor's current turn; the match screen works out the replies with the bot (`stageWhisperOn`).
- **Double Espresso** (changed from design, accepted by the owner 5 Dec: the extra step comes first). Played before the move, it makes one quiet forward pawn step (1, or 2 from the start rank), no capture, no check, no promotion, then Viktor makes his normal move. The result is the same two moves; this keeps every Napkin before the move.
- **Back From Lunch** finds the latest of Viktor's knights or bishops captured by a move (not one a card removed), including the knight and bishop families (Nightrider, Camel, Elephant, Archbishop). It comes back as a fresh piece of the same kind, on a b/g (knight) or c/f (bishop) home square; a bishop keeps its square colour. With Moneyball, a piece already bought back is not back twice, and one back from lunch leaves Moneyball's list. Uses the move; never in a boss fight; waits while something is hidden.
- **Promotion Slip** takes the pawn's square and N or B. Uses the move. The pawn does not move, so a held or frozen pawn may still be promoted. Waits while something is hidden.
- **Double Espresso** is refused while Viktor holds a tempo token (This Is Necessary), so a turn never has three moves. The player text now says "Before your move".
- **Rare unlocks** (section 3.5, first cut for the balance analyst): Eraser after 2 finished runs, Rain Check after 4, Double Espresso after 6, Back From Lunch after 8 (owner, 6 Dec; was 10), Promotion Slip for beating the Tower 1 boss, a boss clear rather than an achievement (`RARE_NAPKIN_UNLOCKS`). The run keeps the pool it started with. Only runs in which Viktor played at least one match count (`runsPlayed`, through `runCountsAsFinished`), so starting and quitting runs unlocks nothing. `runsFinished` (teaching map, start tip) is unchanged.
- **Tidy Up** (changed from design: Lava and walls only) removes a Lava square (not in a boss fight, where Lava is the boss's) or a Dirt Hut wall. Mines and unused vents are hidden, so they are left alone: picking one would show where it is. Walls from bosses and House Rules have no owner and stay. Never if it would give check or leave Viktor in check; waits while something is hidden. Does not use the move. The Floor Is Lava redraws its Lava when it next moves (every 3 moves), so a tidied square can turn to Lava again then.
- **Early Warning is dropped (owner, 5 Dec).** It is out of the catalog and the pool. Why: Prodigy, the Archivist and every House Rule announce an effect the moment they plan it, so "announced 1 round earlier" can only mean "starts a round later" there, which changes the effect (section 3.3 forbids that). Only the Diplomat, the Flock and the Groundskeeper can truly announce earlier. The Archivist reads no warning before Chapter 3. Options are in the builder's report.
- **Accepted by the owner (5 Dec) as one-use; Umbrella and Quick Swap were shrunk.** Close to cards (section 3.1, no-overlap rule): Umbrella and Wonderbread, Fog Lifter and Flashlight, Quick Swap and Freaky Friday, Pogo Stick and Leap Of Faith / Hopscotch, Pocket Pawn and Respawn / Whack-A-Mole, Back From Lunch and Moneyball / Respawn, Double Espresso and This Is Necessary, Promotion Slip and Reject Queen, Embrace Knight, Tidy Up and Dirt Hut (it can knock down the enemy's wall for free) / Floor Is Lava's Cool Shoes quirk. See the builder's report.

**Map Napkins** (any number)

| # | Napkin | Rarity | Rule |
|---|---|---|---|
| N16 | **Ration Card** | Common | +15 Feathers. |
| N17 | **Scout Note** | Common | Show the opponent cards for every match node on the next floor. |
| N18 | **Reroll Scribble** | Common | Reroll the card reward you are looking at, or the Roost's card stock. |
| N19 | **Coupon** | Common | Your next purchase at the Roost or Bread Cart costs half, rounded up to 5. |
| N20 | **Fortune Cookie** | Common | Draw 2 Napkins, keep 1. |
| N21 | **Spa Voucher** | Uncommon | Recover 1 Composure, up to your max. |
| N22 | **Shortcut Map** | Uncommon | Your next step may go to any node on the next floor. |
| N23 | **Trade-In** | Uncommon | Swap one card in your loadout for a random card of the same cost from the Tower's pool. |
| N24 | **Eraser** | Rare | Remove 1 curse from your loadout. |
| N25 | **Rain Check** | Rare | Played on the result screen after a lost or drawn non-boss match. Replay it with a new seed. The Composure is not lost. |

Build notes (Map Napkins):
- A Map Napkin can be played on the map, a reward or relic pick, a Napkin pick, the Roost or the Perch. Not during a match or an event, and not while a full hand waits for a discard.
- **Reroll Scribble** works on a match reward (not an event's card offer). At the Roost it rerolls only the cards still on sale (never refilling bought slots), not the relic or Seed Packet. On a Tower 4 Tough Match reward the rerolled offer is plain: the Two-Faced Coin's opponent card is not added again.
- **Scout Note** sets a flag for the next floor; the map screen reads it (`scoutNoteShows`) to show those match nodes' opponent cards. Wired with the screens (Track S4).
- **Coupon** halves the next card, relic, Seed Packet, Boon or Napkin bought at the Roost or the Bread Cart (the Bread Cart comes with task 4). Not the juice box or curse removal. Only one waits at a time.
- **Spa Voucher** cannot be played at full Composure, so it is never wasted.
- **Shortcut Map** uses the same free step as the Secret Passage.
- **Trade-In** uses the Clock Shop's swap rules (same cost, built, not owned, not a curse), free, in every Tower.
- **Rain Check** must be the very next action after the match. The run goes back to just before the match (Composure, Feathers, floor, relics), only the random draws move on, and the match restarts with a new seed. It cannot save a run that the loss ended (0 Composure): that run is already over and paid. A drawn boss already replays by itself, so Rain Check is never offered there.

---

## 4. Save and replay rules

### 4.1 The run record

- **Run version 3.** A run that starts after this ships writes `version: 3`. Version 1 and 2 records rebuild exactly as today, with no Boons, Napkins or Elites.
- **New opening fields** (checked by `verifyStoryRun` like `implemented` and `costs`):
  - `boonPool`: the Boons that existed at run start.
  - `napkinPool`: the Napkins this player could draw at run start (base plus unlocks).
  - `housePool`: the House Rules that existed at run start.
  New content never changes an old run.
- **The starting pack** is drawn from the run seed at `start`, so it needs no action.
- **New run actions:**
  - `{ t: 'boon'; boonId; target? }` at the Roost or Bread Cart.
  - `{ t: 'buyNapkin'; napkinId }` at the Roost or Bread Cart.
  - `{ t: 'napkin'; napkinId; target? }` for a Map Napkin.
  - `{ t: 'pickNapkin'; napkinId | null }` for a Tough Match, Elite or Scribble pick.
  - `{ t: 'discard'; napkinId }` when the hand is full.
  - The `match` action gets `crumbs?`: the Breadcrumb Trail Feathers picked up in the match. `verifyStoryRun` checks it against the replayed match.
- **Elite** is seeded per node from its own seed stream, like node colour, so existing maps never change.

### 4.2 Match records

- Match Boons come from the run state through `matchBoons`, not from `StoryMatchProof` (section 1.3). Saved match records keep them as `MatchRecord.boons`, targets as White, for the Replays screen. The Napkin played, if any, is the `napkin` action in its action list (build note).
- A Match Napkin is a new replay action in the match: `{ t: 'napkin'; id; targets }`. The engine applies it before the move it comes with.
- House Rule choices from the bot's search use the existing `bossChoice` action. Seeded ones are rebuilt from the seed.
- `verifyStoryRun` checks that each played Napkin was in hand at that point, that only one was played, and that it is gone after.
- **Rules versions.** Boons, Napkins and House Rules that change match play get versions in the same table as cards (`engine/rulesVersions.ts`), with ids prefixed `boon:`, `napkin:` and `house:`. A change keeps the old rule behind the version check, as for YOU DIED today.
- Board size comes from the Board Boon in the run's match Boons and sets `GameState.board`. Replays of 9 or 10 file boards use the existing wide-board code from 2v1.

### 4.3 Saves

The local run save holds the hand, the Boons and their targets. A match left after a move still counts as a loss. A Napkin played in a match that is then left is spent.

---

## 5. Balance guard rails

1. **Story only.** Boons, Napkins and House Rules only exist inside a Story run. The engine reads them only from a Story match setup. A test starts a Ranked, casual online, 2v1 and New Run game and checks none of them can appear.
2. **No Ranked effect.** Nothing here changes Mastery, Ranked rating or Trinket rules. Story XP rules stay as they are.
3. **Boss rates.** With a typical shop (2 Boons and 4 Napkins by the boss), a decent player's boss first-try rate may rise by at most 8 points. The balance analyst runs the boss harness with a "typical shop" preset for each Tower.
4. **House Rules cap.** Each House Rule moves the rate by at most 5 points. Boss mechanic plus House Rules stay within 15 points (Pillar 2).
5. **Napkin cap.** One Match Napkin per match. No Napkin cancels a boss effect.
6. **Feather economy.** Boons and Napkins are new Feather sinks. The economy target: a careful Tower 1 run can buy 1 or 2 Boons, or 1 Boon and a relic. The balance analyst simulates 1,000 seeded runs per Tower with a greedy buyer and reports Feathers spent by type.
7. **Achievements.** A Napkin or Boon that returns a piece does not save Not a Scratch: the piece was still lost. Buying at the Bread Cart breaks Window Shopping, like any shop.
8. **No pay-to-win.** None of this is ever sold for money, as with everything else.

---

## 6. Phone UI sketch

Phone size is 392 by 800. Everything below fits without sideways scrolling. Tap targets are at least 44 px.

- **Map screen.** A new **Satchel** button sits next to Feathers and Composure in the top bar, with a small count badge ("5"). Tapping it opens a bottom sheet with two tabs: **Napkins** (a row of napkin tiles, Map Napkins playable from here) and **Boons** (the board slot, four piece slots shown as small piece outlines, and the Perks list). Elite nodes show a small horn badge.
- **Roost.** The Boon shelf is one row of 2 tiles under the cards, then a Napkin row of 2. Each tile shows the icon, name, one short line and the price with the feather icon. "Full rules" opens the whole text. Piece Boons open a board picker after "Buy": tap the piece to upgrade, then confirm.
- **Reward screen after a Tough Match.** Card pick first, then relic pick, then a slim **Bread Cart** strip: one Boon tile, one Napkin tile, and "Done". Napkin picks from wins show as 2 or 3 napkin tiles.
- **Draft screen.** The enemy column lists House Rules under its cards, each with a padlock icon and "Enemy only". Your Board Boon shows as a small banner over the board preview ("9 files").
- **Match screen.** A **Napkin button** sits left of the move list, as a folded napkin icon with a count. It is greyed out when you cannot play one (in check, already used, No Tricks). Tap it to open a short tray of Match Napkins. Pick one, then tap targets. A "Play" and "Cancel" pair confirms. Played Napkins show in the feed and as a small crumpled-napkin chip on the strip.
- **House Rules in a match.** They show on the boss strip like boss effects: icon, name, countdown chip. Hold to read.
- **Starting pack.** Five napkins in a row that flip one by one (120 ms each, off with Reduce Motion), then "Keep going".
- **Desktop.** The Satchel opens as a side panel instead of a bottom sheet.

The graphic artist draws the icons: 21 Boons, 15 House Rules (with the padlock corner), 24 Napkins (N11 dropped) (all on a napkin shape, so they never look like cards). The animator owns the pack flip, the napkin play (a short scribble then crumple, 200 ms) and the Board Boon setup.

---

## 7. Build order

Small PRs, each with tests, each mergeable alone. Game-core first, then UI. Each rules PR runs the rules-keeper and reviewer agents. Each UI PR runs the contrast audit at phone and desktop sizes.

**Rollout note (build):** new runs are version 3 from task 1, but their pools stay empty while `SHOP_LIVE` is false (`story/shopPools.ts`), so they play like version 2. The screens task turns it on, and must pass the player's Rare Napkin unlocks to `snapshotRunPools`. `MapNode.elite` is read for the Elite Napkin pick; the House Rule framework sets it.

**Track S1: data and saves**
1. Run version 3, the new opening fields, and empty catalogs. Version 1 and 2 records still rebuild. Tests: old records rebuild; a v3 record with no new actions matches v2 play.
2. Napkin hand: starting pack from the seed, hand limit, `discard`, `pickNapkin`. Tests: same seed same pack; the first run is random too.
3. Map Napkins N16 to N25. Tests per Napkin.
4. Boon catalog and Perks K1 to K8, the Roost shelf and the Bread Cart. Tests: prices by Tower, stock never repeats an owned Boon.

**Track S2: match effects**
5. Match Napkin action in the replay, the one-per-match rule, and N1, N2, N4, N6. Tests: replay exact, cannot play in check.
6. Match Napkins N3, N5, N7 to N12. Tests per Napkin, King never touched.
7. Rare Match Napkins N13 to N15 and the unlock pool. Tests per Napkin.
8. Piece Boons P1 to P7 in the engine, with mirrored targets for Black. Tests per Boon, castling rules for Moving Day.
9. Terrain Boons B4 to B6. Tests: never next to a King, no clash with card squares.
10. Wide board Boons B1 and B2, reusing the 2v1 wide board. Tests: setup, castling, replay.
11. Long Table (B3): raise the engine's rank limit above 8. Its own PR, with perft and replay tests, after the others. **Dropped for now** (section 10).

**Track S3: House Rules**
12. House Rule framework: data, telegraph, the shared one-at-a-time slot, Elite nodes from their own seed stream. Tests: maps unchanged, telegraph always a full round.
13. Tower 1 and 2 House Rules (H1 to H6).
14. Tower 3 and 4 House Rules (H7 to H12).
15. Tower 5 House Rules (H13 to H15).
16. Balance run per Tower with House Rules and the typical shop preset. Results in `docs/balance-report.md`.

**Track S4: screens**
17. Satchel sheet, Napkin tray and the starting pack reveal.
18. Roost shelf, Bread Cart strip, Piece Boon picker.
19. Draft screen House Rules and Board Boon banner; boss strip chips for House Rules.
20. Icons (graphic artist) and motion (animator).
21. Napkin Album in the Collection log.

---

## 8. Open questions for the owner

All answered 5 Dec: the recommendations, except question 8 (the starting pack is always random).

1. **Board and Piece Boons in boss fights?** *Recommend: no at first.* Bosses are tuned on a standard board. Turn them on later per boss after a balance run.
2. **Where to sell Boons?** *Recommend: the Roost shelf plus the Bread Cart after Tough Matches.* No new map node, so maps stay the same.
3. **Elite Tough Matches at 50%?** *Recommend: yes, from Tower 2, and from the second run in Tower 1.* It makes Tough Matches feel different without longer runs.
4. **Napkins per match.** *Recommend: one, also in boss fights.* Two would make Napkins the main tool and push boss rates up.
5. **Keep Napkins between runs?** *Recommend: no.* They are lost at run end like Feathers. The Album and Rare unlocks give lasting progress. A "Doggy Bag" Tree node that keeps 1 Napkin can come later.
6. **Long Table (extra ranks).** It needs an engine change to boards taller than 8. *Recommend: build it last, after the other Boons ship.* Drop it if the engine change is risky.
7. **The name "Napkins".** *Recommend: keep it.* It fits Viktor, and it keeps "card" meaning a modifier. Other options: Scraps, Scribbles.
8. **Starting pack in Tower 1's first run.** **Answered: always random, the first run too (owner, 5 Dec).**
9. **Napkins and the shop in server-checked runs.** *Recommend: yes, from day one.* The run version system already supports it, and checked runs pay Trinkets.

---

## 10. Build notes

How the engine reads the Boons. Rulings picked where the text above left a choice.

**Engine.** Match Boons live in `packages/game-core/src/engine/boons.ts` (ids, setup, extra moves) and `engine/boonRules.ts` (the hooks). A Story match brings them in on `GameState.boons`, set by `withBoons` before the drafted cards activate. Match records keep them as `boons` (ids and White-side targets). Ids are the shop ids (`story/shopIds.ts`, such as `boon:training-wheels`).

**Piece Boons**
- **Targets.** The target is read once, at match start. If the square does not hold Viktor's piece of the right type, the Boon does nothing that match. The Boon then follows that piece by id.
- **Changed pieces.** A card that changes a piece's type keeps its Boon in the same family: knight (also Nightrider, Camel), bishop (also Elephant, Archbishop), rook (also Chancellor, Cannon). A pawn that promotes loses its pawn Boon.
- **Repetition.** An unused once-per-match Boon is part of the position for threefold repetition, like castling rights.
- **Move list.** A Training Wheels step back names its start square: e4-e3.
- **P1 Training Wheels.** A pawn that steps back to its 2nd rank is on its starting rank again, so it may make a two-square move from there, as normal pawns do.
- **P2 Pawn Helmet.** The pawn does not come back if, on its starting square, it would give check to the capturing side. It is then captured as normal and the helmet is used up. The pawn that comes back counts as a new piece, so the capture still counts as a loss (streaks, achievements).
- **P4 Bishop's Umbrella** and **P1** are used up by the move itself. Normal moves never use them.
- **P5 Moving Day.** The King must stand on its starting square (e1 or e8) and the chosen rook on its own corner (a or h), on the home rank. Only a rook that starts on a corner can be chosen. A normal castle, with rights intact, does not use Moving Day. If Hopscotch turns the chosen rook into a Grasshopper, Moving Day still works with it (Hopscotch rules v2; under v1 it did not).
- **P6 Sticky Feet.** The target may be a knight, bishop or rook. No card effect moves the piece: pushes and pulls (YEET, GET OVER HERE!, Get Off My Lawn, mines), slides (ice, conveyors, roundabouts, Shake It Off, gravity), teleports (vents, portals), swaps where it is the partner, Rubber Banding's snap back and a Pigeon's own hops (Hatoful Gambit). On ice it stops on the first ice square; at a vent or portal it stays on the entry. Gravity does not slide it and it never falls off: it blocks the pieces behind it. Its own moves and its own abilities still move it.
- **P7 Spare Pawn.** The square is drawn from the match seed, without touching the game's own random draws, so the rest of the match plays the same.

**Terrain Boons** (`engine/boonTerrain.ts`)
- **When.** The squares are drawn from the match seed after the drafted cards are set up, so a card's squares are known. Match setup calls `withBoons` before the cards activate and `withBoonTerrain` after, as `startReplayState` does. A square a card uses is any tile with something on it (lava, a vent, a portal, a wall, the statue), a vent's exit, any square a card keeps in its own state (such as a mine), and the squares some cards fix in their rules (the Magic Roundabout, the Tide's and the Factory's ranks 4 and 5, the Roomba's ring). Terrain squares are never on or next to a King. The feed lists the squares at the start, and says when a Boon found no square.
- **B4 Picnic Blanket.** The square may hold a piece. A piece on it that only a capture of the blanket piece could save from mate is mated, as with any piece that cannot be captured.
- **B5 Breadcrumb Trail.** Crumbs go on empty squares of the opponent's half. A crumb is picked up when one of Viktor's pieces stands on it after his move. The run reads the Feathers with `crumbFeathers` after the match.
- **B6 Wet Paint.** The two squares start empty. "Cannot end a move" also covers the opponent's abilities that would leave one of its own pieces there.

**Wide boards** (B1, B2)
- **When.** The board is widened only when every card in the match, both sides, is on the wide-board list (`WIDE_BOARD_READY` in `draft/rules.ts`, a frozen copy of the 2v1-ready list): those cards read the board size from the game. The list is kept apart so old replays never change; adding a card to it needs a new rules version for both Boons. Otherwise the Boon does nothing that match and the feed says so. Owner question: many Tower opponents bring cards not on that list yet, so the Boon will often sit idle until more cards are ported.
- **Castling** works on boards with 8 ranks and 8 to 10 files, outside 2v1 (the 12-file board still has none). The King and the a and h rooks keep their squares.
- **Both Leaves Out.** The j Bishop starts behind the i pawn, like the c and f Bishops.
- The new back-rank pieces can carry Piece Boons (Knight School on i1).

**Wiring** (run to match)
- `storyMatchSetup` reads Viktor's match Boons from the run (`setup.boons`, via `matchBoons`), not from the match proof, so a sent record cannot add one. Perks never reach a match. Board and Piece Boons are off in boss fights.
- The live match, the saved Story match and the match replay all build the board through `startReplayState` with those Boons, so all three match the server's replay.
- Breadcrumb Trail Feathers ride with the match result (`{ t: 'match', crumbs }`). The run pays them, win or lose, and the server checks them against the replayed match. A match replayed with the Bookmark pays none.
- `BUILT_BOONS` stocks P1 to P7 and B4 to B6. Folding Leaf and Both Leaves Out stay unstocked until the owner decides (see Wide boards).

**Long Table** (B3): dropped for now (owner answer 6 allows it)
- Square names assume one-digit ranks across the code: about 17 places in the engine core, 48 card files, 20 client files, and the server and lesson square checks. A 10-rank square such as a10 reads as rank 1 today.
- Like the wide boards, it could only apply when every card in the match is safe on 10 ranks. No card is checked for that, and every Story opponent brings cards, so it would almost never apply.
- It stays out of `BUILT_BOONS`. Revisit if many cards are ported to read the board size. A cheaper idea with a similar feel: a Board Boon that lets Viktor's pawns move 3 squares on their first move, on the normal board.

**Shop screens** (task 18)
- The Roost shows a "Boons and Napkins" shelf under the cards and the relic: up to 2 Boon tiles, then up to 2 Napkin tiles. The Bread Cart is its own screen after the Tough Match rewards, with Done to move on.
- A tile shows the name, the rarity as a word and a shape (circle, diamond, star), the first sentence of the rule, "Full rules" for the whole text, and the price. A Coupon shows both prices. Napkin tiles have a dashed border and a folded corner, so they never look like cards.
- A Piece Boon opens the picker: Viktor's two home ranks as White, with the pieces it fits outlined, plus one 44 px button per piece. Pieces that hold a Boon show a badge. The picker says what a purchase replaces before it is confirmed. Board Boons and Spare Pawn ask "Replace" or "Keep" first when they replace one.
- A Napkin tile warns when the hand is full (the purchase then asks which Napkin to throw away).
- While `SHOP_LIVE` is off, check the screens with the dev jumps `?story=1:roost` and `?story=1:cart` (dev builds only). The contrast audit visits both. Screenshots: `docs/visual-pass/story-shop-*.png`.
