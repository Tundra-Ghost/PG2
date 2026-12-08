# Design: Modifier Upgrades (Mastery Picks)

**Status:** approved by the owner on 4 Dec 2026. Every open question takes its recommended answer. **Built** (data, rules and server checks): see section 11, Build notes.
**Owner note (TODO.md):** "Modifiers level up as you use them, with Nightreign-style relic upgrades. Needs a design doc first: how they level, what changes, and how ranked stays fair."
**Related:** [Progression](../progression.md) (Mastery, Trinkets, owner decisions in section 8) · [Modifier Bible](../modifier-bible.md) · [Balance report](../balance-report.md)

## Summary

Cards already level up. Mastery (levels 1 to 5) and Trinkets (found, socketed bonuses) are built. This doc adds the missing piece of the Nightreign feel: **at certain Mastery levels you choose an effect for the card.**

- At **Mastery 2** you pick a **Style**: 1 of 2 looks for the card's effect. Cosmetic only.
- At **Mastery 4** you pick a **Quirk**: 1 of 3 side-grades. Each changes how the card behaves. Each has a cost as well as a gain.
- Trinkets stay as they are: found items that change one number by one step.

No new XP track. Quirks are off in ranked, where your Style still shows.

## 1. How a card levels

Use the Mastery XP that already exists (`collection/mastery.ts`, progression section 10). No second track.

| Level | Total XP | What it unlocks today | What this doc adds |
|---|---|---|---|
| 1 | 0 | Base card | |
| 2 | 15 | Bronze frame | **Style pick** (1 of 2). This moves the "alt effect look" from level 4 (progression 1.1) to level 2. It is not built yet. |
| 3 | 45 | Trinket slot 1 | |
| 4 | 90 | Silver frame (the alt look moves to level 2) | **Quirk pick** (1 of 3) |
| 5 | 160 | Trinket slot 2, gold frame, title | Your Style gets a gold variant |

Why these levels:
- Level 2 comes in about 4 to 5 games. A cosmetic pick that early makes the card feel like yours.
- Level 4 comes in about 20 to 25 games. By then the player knows the card well enough to judge a side-grade.
- Level 3 and 5 keep their Trinket slots, so every level gives something.

The XP rules, the 24 XP daily cap and the anti-farming rules do not change.

## 2. What an upgrade changes

### 2.1 Style (Mastery 2, cosmetic)

A choice of 2 looks for the card's effect, its icon tint and its feed line. For example, The Floor Is Lava: "Magma" (orange, as now) or "Cold Lava" (blue). Styles never change rules. They are the "alt effect look" flair from progression 1.2. Owner decision 7 covers frames and titles in ranked; showing Styles in ranked too is open question 9.

Whose Style shows:
- **Owner cards:** the owner's Style, for both players.
- **Shared cards** (Lava, Minesweeper): the drafter's Style, for both players.
- **Hidden effects** (a cloaked piece, a hidden mine): the Style is drawn only where the base card already shows something to that player. A Style is never sent to a player who cannot see the effect.

Readability rule: a Style must keep the effect as readable as the base look. Every Style goes through `contrast-audit.cjs` and the 3:1 rule on every board.

### 2.2 Quirk (Mastery 4, side-grade)

Each card that has Quirks offers 3. You pick one. It is active wherever upgrades are on (section 4).

Rules for every Quirk:

| Rule | Why |
|---|---|
| A Quirk trades. It must have a cost or a limit next to its gain. | Side-grade, not raw power. |
| No Quirk is a straight better version of another. | A pick that everyone takes is a design failure. |
| A Quirk never changes a card's cost or curse rating. | The draft budget must mean the same thing for everyone. |
| A Quirk on a curse (category B) never makes the curse hurt less overall. It may change *how* it hurts. | Bible rule: curses keep paying their cost. |
| A Quirk follows every core rule in the bible: no King effects, seeded randomness, no self-check, no softlocks. | Same as Trinkets. |
| A Quirk never hides anything the base card does not hide, and never hides a piece again once it has been seen. | Fair information. |
| A Quirk keeps every ruling of its base card unless it says otherwise. | One rule set to learn. |
| A Quirk that needs a new in-match choice (a picker, a target) waits until that screen is designed. | Phone use. See 6.3. |
| No Quirks for a card whose base win rate is outside 40% to 60%. | Fix the base first. |
| A Quirk is one line of text, added under the card's rules. | Rule 03: legible at a glance. |
| A Quirk may change at most two numbers, each by one step. The Trinket clamp (`MAX_STEP`, one step per number) counts the Quirk and any Trinket together. | Stops Quirk plus Trinket stacking. |

Quirks are free to switch between matches, like Nightreign relics. Nothing is ever lost. They lock when the draft ends.

**This changes progression 1.2.** That section says "Mastery levels alone never change rules. Only Trinkets do" and "base text plus at most two lines". With Quirks, a card can show base text plus three lines (one Quirk, two Trinkets). Open question 10 asks the owner to approve that change.

**Names moved from Trinkets.** Progression 1.5 lists Cool Shoes, Flag It, Second Bonfire, Long Throw and Sweeper's Eye as Trinket ideas. None are built. This doc moves them to Quirks, and 1.5 should be updated if it is approved, so no name is both.

### 2.3 How this fits with Trinkets

| | Style | Quirk | Trinket |
|---|---|---|---|
| How you get it | Mastery 2 | Mastery 4 | Found (Story, achievements) |
| Choice | 1 of 2 | 1 of 3 | Any owned one that fits a slot |
| Changes | Looks | Behaviour | One number, one step |
| Ranked | Shows | Off | Off |

## 3. How ranked stays fair

Three options:

| Option | How it works | Good | Bad |
|---|---|---|---|
| **A. Cosmetic in ranked** | Ranked plays base rules. Frames, titles and Styles show. | Matches owner decision 7 and the built Trinket rule. One balance target. New players are not behind. | Quirks are only for Story and casual. |
| B. Fixed "tournament" Quirk | Ranked has one set Quirk per card, the same for everyone. | Ranked gets variety. | It is just a second base card. The harness must balance 100 cards twice. Confusing. |
| C. Upgrades fully off in ranked | No Quirks, no flair. | Simplest. | Throws away flair, which the owner already chose to show. |

**Recommendation: A.** Ranked always uses base card rules. Mastery frames, titles and Styles show there, as they already do. The draft and the modifier panel in ranked say nothing about Quirks, so no one wonders.

Later, a "Quirk season" in casual could rotate a fixed Quirk set, if players want ranked-style variety. Not in this plan.

## 4. Where it applies

| Mode | Style | Quirks | Notes |
|---|---|---|---|
| Story runs | Yes | Yes | Their home. Bosses are tuned assuming 0 to 2 Trinkets; the balance run must add "with Quirks". |
| VS Bots, New Run | Yes | With "Upgraded Cards" on | Same toggle as Trinkets. Off by default. |
| Casual online, friend challenges | Yes | When both players have "Upgraded Cards" on | The same rule as Trinkets. Owner decision 1 covers Trinkets only, so this is open question 11. |
| Ranked | Yes | **Never** | Section 3. |
| 2v1 | Yes | Never at first | Revisit after the 2v1 balance run (#256). |
| Practice, Puzzles | Yes | Never | Puzzles must be exact. |

**Bots.** Bots play base cards. They never pick Quirks in VS Bots. Named Story opponents may carry one fixed Quirk, listed in their tower spec, so players see Quirks in action before they unlock their own.

**Achievements.** A game with any Quirk on counts as `upgraded: true`, like Trinkets. It never counts as `ranked` or `strongBot`.

## 5. Worked examples

Six built cards. Each shows the Style pair, the three Quirks, and the balance risk.

**Base balance first.** The old card table (13 Nov, depth 1, 40 games, no cost compensation) flagged The Floor Is Lava (36%), YOU DIED (35%) and Hatoful Gambit (85%). The launch-set run on 4 Dec (depth 2, 320 games a card, cost-aware; see `docs/balance-report.md`, "Launch set and Quirks") replaces it:

| Card | Win rate | Gate |
|---|---|---|
| The Floor Is Lava | 54% | Pass |
| Minesweeper | 48% | Pass |
| YOU DIED | 9% | **Fail**: no Quirks until the base is fixed |
| YEET | 54% | Pass |
| Invisibility Cloak | 53% | Pass |
| Hatoful Gambit | 45% | Pass |

Each card below ends with a **Balance notes** line from that run (Quirks on 160 games, same seeds as the base card).

### 5.1 The Floor Is Lava (A002, Shared, cost 3)

Base: 4 Lava tiles move every 3 moves. The next 4 spots are shown.

- **Styles:** Magma (as now) or Cold Lava (blue, frost edge).
- **Quirks:**

| Quirk | Effect | Trade |
|---|---|---|
| Slow Burn | Lava moves every 4 moves. | There are 5 tiles, not 4. (Two numbers, one step each.) |
| Rising Heat | Starts with 3 tiles. After 15 rounds there are 5. | Calm opening, hot endgame. (One number, stepped twice: needs an owner OK as an exception, or it becomes "3 tiles, then 4 after 15 rounds".) |
| Cool Shoes | The first piece of *each* side to land on lava survives, and that tile goes out. | Fewer burns for everyone, so less payoff for YEET combos. |

**Balance risk: medium.** The card is Shared, so the Quirk shapes both players' game, but the owner knows it from the draft. Rising Heat could favour the side with the better endgame. The analyst checks each Quirk with and without YEET and GET OVER HERE!, the two cards built to push pieces into lava.

**Balance notes (4 Dec).** Slow Burn -5, Rising Heat -13, Cool Shoes -7 points. Lava is Shared and symmetric, so none of these can favour the drafter; nearly every game changed result, so the gaps are noise. Combos with YEET and GET OVER HERE! are not run yet.

### 5.2 Minesweeper (A014, Shared, cost 3)

Base: 4 hidden mines on ranks 3 to 6. Clues show when a piece stops next to one.

- **Styles:** Classic grey tiles or Flower Field (mines are flowers, clues are petals).
- **Quirks:**

| Quirk | Effect | Trade |
|---|---|---|
| Flag It | Once per match the owner marks a square. If it holds a mine, the mine is removed. The result shows to both players in the feed. | Uses the owner's move. |
| Big Board | 6 mines, 3 on each half. Clues also show when a piece passes a square, not only when it stops. Passing never sets a mine off. | More mines to lose pieces to. |
| Late Bloom | Mines are placed after move 6, never under a piece or next to a King. | The opening is safe, but the middle game is crowded, so mines land near your developed pieces. |

**Balance risk: medium.** Flag It is owner-only on a Shared card. It is a move spent for safety, so it should be close to neutral, but it can save a Queen. Both players learn the answer, so the owner gains no private knowledge. Flag It needs a square picker (6.3). Hidden information: online, the server must never send mine squares. Flag It's answer is sent only after the move resolves. Big Board's pass clues must follow the existing fog and hidden-piece rules.

**Balance notes (4 Dec).** Big Board -1, Late Bloom -1 point. Flag It is not modelled (it needs the picker and a bot that uses it). *Rechecked 8 Dec with a bot that chooses: see section 11, Balance.* Big Board's pass clues are not modelled (information only).

### 5.3 YOU DIED (B001, Curse 3, cost -3)

Base: every 12th owner move is a random legal move that leaves no piece to be taken for free, when one exists. (Was every 7th, any legal move; the Quirks below were written for that.)

- **Styles:** Red "A PIECE MOVED" banner or a grey "BONFIRE LIT" banner.
- **Quirks.** The curse must keep hurting as much. Each Quirk changes how.

| Quirk | Effect | Trade |
|---|---|---|
| Second Bonfire | The random move avoids leaving a piece to be taken for free, when it can. If every legal move does, it picks from all of them. | Happens every 5th move, not every 7th. |
| Marked Hollow | One move ahead, both players see which piece will be moved. Only that piece's legal moves are picked. If it has none then (taken, pinned, or the owner is in check), it picks from all legal moves. | The opponent can plan around it too. |
| Pawn Hollow | The random move is always a pawn move when a pawn can move. | Happens every 5th move. Pawn moves can wreck your structure and cannot be taken back. |

**Balance risk: high.** Curses are the easiest place to break the budget. Bible curse pricing counts both moves lost and lost pieces. Second Bonfire and Marked Hollow both remove some lost pieces, so they pay with more frequent moves. The analyst must show each Quirk keeps the card's cost at curse 3. If one makes the curse cheaper, it is cut.

**Balance notes (4 Dec).** The base card fails the gate (9%), so no Quirks ship yet. Best tested base fix: after the random move, none of the owner's pieces can be taken for free, every 10th move (36%). Second Bonfire makes the curse hurt much less (+19 points), so by the rule above it should be cut (owner's call). Marked Hollow (-3) and Pawn Hollow (-3) keep the curse's bite.

**Base fix built (4 Dec).** The safe random move is now the base rule, every 12th move, cost -3: 39% over 640 games, just under the gate. YOU DIED stays out of the launch set. Second Bonfire is now the base rule, so it has nothing left to add. Marked Hollow and Pawn Hollow were written and tested against the old every-7th base; neither keeps the safe pick, so against the new base they would make the curse hurt much more. They need a redesign before they ship.

The bible's planned "+2 Feathers in runs" stays a base-card payoff for everyone, not a Quirk.

### 5.4 YEET (C009, Owner, Rook, cooldown 6)

Base: the rook shoves an adjacent enemy piece one square away.

- **Styles:** Wind-up (a spin) or Shoulder Barge (a short lean).
- **Quirks:**

| Quirk | Effect | Trade |
|---|---|---|
| Long Throw | If the next square is empty too, the shove can go 2 squares. Every YEET ruling applies to both squares (no King, no capture, no pawn to rank 1 or 8, both in view under fog). | Cooldown 7. |
| Follow Through | After the shove, the rook always steps into the square the piece left. If it cannot (check, lava, a zone), there is no shove. | The rook is exposed there. It has moved, so castling on that side ends. |
| Side Arm | The shove goes sideways (either side of the line) instead of straight away. | Sideways shoves can never land on lava. |

**Balance risk: medium to high with Lava.** Long Throw doubles the reach of a lava push. Long Throw's cooldown +1 counts against the Trinket clamp, so Warm Up (cooldown 6 to 5) cancels it out and the card ends at cooldown 6. Follow Through breaks the base ruling that the rook enters no square, so it must say how it meets Quiet Quitting zones (no shove if the rook would enter one). Side Arm says "never onto lava" to stop it becoming a better lava tool.

**Balance notes (4 Dec).** Long Throw +2, Follow Through -2, Side Arm 0 points. The bot shoves only 0.24 times a game, so this run cannot judge them. The Lava combo needs its own run or a playtest.

### 5.5 Invisibility Cloak (D009, Owner)

Base: one random minor piece is invisible to the opponent for 10 rounds, or until it captures or gives check.

- **Styles:** Shimmer or Smoke.
- **Quirks:**

| Quirk | Effect | Trade |
|---|---|---|
| Tailor's Choice | You pick the cloaked piece at match start, from the same pieces the base card may pick (usually knights, bishops and rooks; never the King). | The cloak lasts 8 rounds. |
| ~~Short Cloak, Long Shadow~~ | Dropped by the owner (4 Dec): its trade gave the cloak away under fog. | |
| Two Cloaks | Two pieces are cloaked. | Each lasts 5 rounds, and the cloak breaks on any move, not only captures or checks. |

**Balance risk: high, and a hidden information risk.** Tailor's Choice is picked at the end of the draft, before the board is shown (section 11, Start choices). The opponent is never sent the pick; bots play base cards. Two Cloaks doubles the hidden pieces for half the time, and must use the existing `engine/visibility.ts` rules: bumps, reveals on check, and "reveal all if the opponent has no visible move". Online, the server must never send a cloaked square. The analyst runs these against the bot that plays blind, as the base card does.

**Balance notes (4 Dec).** An 8-round cloak (Tailor's Choice for bots, and Short Cloak, Long Shadow, since dropped) +2, Two Cloaks -4 points. Both in range. A person picking the piece is not modelled. *Rechecked 8 Dec with a bot that chooses: see section 11, Balance.*

A "re-cloak after capture" Quirk was considered and dropped: it would hide a piece the opponent has already seen.

### 5.6 Hatoful Gambit (E001, Owner, cost 5)

Base: the owner's knights become Pigeons. Every 5 rounds each Pigeon announces a hop one move ahead, then hops.

Category E has no coloured Trinket slots (only White), so Quirks are its main upgrade.

- **Styles:** Rock Dove grey or Wood Pigeon pink.
- **Quirks:**

| Quirk | Effect | Trade |
|---|---|---|
| Carrier Pigeon | You pick each hop square from the Pigeon's knight moves. | Hops never capture. |
| Homing | Hops come every 4 rounds. | A Pigeon only hops back toward its own half. |
| Lone Bird | Only one knight becomes a Pigeon. Its hop happens every 4 rounds. | The other knight is normal. |

**Balance risk: high.** The old card table had the base card at 85%; the 4 Dec run puts it at 45%, in band. Carrier Pigeon is a chosen quiet move every 5 rounds per Pigeon. It needs a square picker each time a hop is announced (6.3), and the hop must still be shown one move ahead. If it moves the win rate by more than 3 points, it gets "every 6 rounds". Gerald and conflicts (Lawrence Of Arabia, Knight Rider, Bullet Time) stay as they are.

**Balance notes (4 Dec).** The base card is in band (45%). Carrier Pigeon +12 points, and +9 even at every 6 rounds: suggest every 8 rounds and a recheck, or keep it out of v1 (it needs the picker anyway). *Rechecked 8 Dec with a bot that chooses: see section 11, Balance.* Lone Bird +8; at every 4 rounds +5: suggest every 4 rounds. Homing +1.

### 5.7 Risk summary

| Card | Category | Risk | Main worry |
|---|---|---|---|
| The Floor Is Lava | A, Shared | Medium | Combos with push cards (base in band, 54%) |
| Minesweeper | A, Shared | Medium | Hidden mines online |
| YOU DIED | B, Curse | High | Curse stops paying; base fails the gate (9% at depth 2) |
| YEET | C, Ability | Medium to high | Lava combos, stacking with Warm Up |
| Invisibility Cloak | D, Fog | High | Hidden info, picker screen |
| Hatoful Gambit | E, Army | High | Carrier Pigeon and Lone Bird too strong; picker each hop (base in band, 45%) |

## 6. The UI

### 6.1 Where you pick

- **Level-up list.** After a match, if any cards reached Mastery 2 or 4, the result card shows one list, not stacked popups: "YEET reached Mastery 4. Pick a Quirk." One row per card. Each row has **Pick**. A single **Later** closes the list and keeps a dot on those cards in the Scrapbook.
- **Scrapbook, Cards tab.** Each card's row gets a Style row and a Quirk row under its Trinket slots. Tapping the Quirk row opens the three Quirks as a small card fan (the same fan as the draft). The current one has a check mark. Locked Quirks say "Mastery 4".
- **Story loadout.** Each card in the loadout shows its Quirk as a one-line badge. Tapping it opens the same fan, so you can switch before a match.
- On phones, the fan is a bottom sheet, one Quirk per row, at least 44 px tall. No sideways scroll at 392 px wide.

### 6.2 How the opponent sees them

- **Draft:** the Quirk line shows in the existing hold-to-read card view, under the card's rules. No extra tap target, so a timed draft on a phone stays easy. This happens only in modes where Quirks are on.
- **Modifier panel:** the Quirk line sits under the card's rules, labelled by side ("Theirs: Long Throw"), next to Trinkets. This uses the panel that is already built.
- **Feed:** events from a Quirk say so ("Long Throw: the bishop flew 2 squares").

### 6.3 New in-match choices

Two Quirks need a choice during the match: Flag It (pick a square) and Carrier Pigeon (pick a hop square). Tailor's Choice is picked before the board is shown instead (section 11, Start choices). They use one shared flow, like the existing ability buttons:

1. A button in the ability bar ("Flag a square"), at least 44 px tall.
2. Legal squares are ringed on the board. Tap one. A confirm bar shows under the board at 392 px: **Confirm** and **Cancel**.
3. With Reduce Motion, rings are solid and do not pulse.

This flow is built (section 11). Flag It and Carrier Pigeon use it. Tailor's Choice uses a pick step at the end of the draft instead (section 11).
- **Ranked:** no badge, no line. Only the frame, title and Style show.

## 7. Server checks and data model

### 7.1 Data

Quirks and Styles are named effects, like Trinkets, stored in engine-neutral JSON for the Godot port.

In `packages/game-core/data/upgrades.json`:

```json
{
  "styles": {
    "MOD-A002": [
      { "id": "style:lava_magma", "name": "Magma" },
      { "id": "style:lava_cold", "name": "Cold Lava" }
    ]
  },
  "quirks": {
    "MOD-C009": [
      { "id": "quirk:yeet_long_throw", "name": "Long Throw", "text": "Shove 2 squares if both are empty. Cooldown 7." },
      { "id": "quirk:yeet_follow_through", "name": "Follow Through", "text": "The rook steps into the square the piece left." },
      { "id": "quirk:yeet_side_arm", "name": "Side Arm", "text": "Shove sideways 1 square. Never onto lava." }
    ]
  }
}
```

The player's save gains one field in `ProgressionSave`:

```json
{ "picks": { "MOD-A002": { "style": "style:lava_cold" }, "MOD-C009": { "quirk": "quirk:yeet_long_throw" } } }
```

Shared test cases go in `quirk-cases.json` (start position, moves, expected result), so both engines run the same tests.

### 7.2 Server checks

- On save: a pick is kept only if the id belongs to that card and the account's Mastery for the card is high enough (2 for Style, 4 for Quirk). Anything else is dropped, like unowned skins.
- At draft end: the server builds each side's Quirks from its own copy of the account's picks and Mastery, never from the browser, the same way `matchTrinkets` does today.
- Quirks ride on the match relics (`state.relics`) by their id (`quirk:yeet_long_throw`). Replays and saved games rebuild them.
- Story: for an account, a server-checked run takes Quirks from the server's copy of picks and Mastery, like Trinkets.
- Ranked rooms and 2v1 never add Quirks, whatever the save says.
- Guests: Quirks work in local bot games and Story from the browser save. Guests never bring them online, like Trinkets.

## 8. What the balance analyst must test

| Test | Pass mark |
|---|---|
| Each Quirk vs the base card, same seeds, depth 1 and 2 | Within 3 points of base (stricter than the 5 for Trinkets, since Quirks are not rare) |
| The 3 Quirks of one card against each other | No Quirk more than 4 points ahead of the others |
| Each Quirk plus each Trinket that fits its card | Within 5 points of base |
| Curse Quirks (category B) | Moves lost stays at the card's curse rating |
| Known combos (Lava with YEET, GET OVER HERE!, Long Throw) | Within 5 points of the same combo with base cards |
| Story bosses with 0, 2 and 4 upgraded cards | Each boss stays in its tuned band |
| Base card in band before its Quirks ship | Current cost-aware run, 40% to 60% |
| Hidden information (D cards, Minesweeper) | A test shows the opponent's view and the online snapshot never hold the hidden square |
| Pick rates (after launch) | No Quirk picked by more than 70% of players at Mastery 4 |

Add a `balance:quirks` script next to `balance:trinkets`, with results in `docs/balance-report.md`.

## 9. Build plan (for later, if approved)

| # | PR | Needs |
|---|---|---|
| 1 | Styles and Quirks data, save field, server checks | |
| 2 | Quirk engine: relics, clamp, replays, `quirk-cases.json` | 1 |
| 3 | First 6 cards' Quirks (one PR per card, with rules-keeper and reviewer) | 2 |
| 4 | Scrapbook rows, level-up popup, loadout badge | 1 |
| 5 | Draft badge and modifier panel line | 2 |
| 6 | `balance:quirks` harness and report | 3 |
| 7 | Styles art, with the graphic artist and animator | 1 |

## 10. Open questions for the owner

Each has the recommended answer first.

1. **How does ranked stay fair?**
   - **Recommended:** Quirks off in ranked. Frames, titles and Styles show (cosmetic).
   - Or: a fixed tournament Quirk per card.
   - Or: no upgrades or flair in ranked at all.
2. **Can you switch a Quirk after picking it?**
   - **Recommended:** yes, freely between matches, like Nightreign relics.
   - Or: one free switch a day.
   - Or: the pick is permanent.
3. **How many cards get Quirks at launch?**
   - **Recommended:** the 6 cards in this doc, then batches of 10, most-played cards first.
   - Or: all 100 before launch.
4. **What do we call them?**
   - **Recommended:** "Quirks" and "Styles". "Relics" is already the name for Story relics.
   - Or: "Habits" or "Tricks".
5. **2v1?**
   - **Recommended:** off until the 2v1 balance run is done.
   - Or: on in casual 2v1 when all three players agree.
6. **Do bots use Quirks?**
   - **Recommended:** no, except named Story opponents with one fixed Quirk in their spec.
   - Or: bots pick a random Quirk when "Upgraded Cards" is on.
7. **Which level unlocks Quirks?**
   - **Recommended:** Mastery 4 (about 20 to 25 games).
   - Or: Mastery 3, with the first Trinket slot moving to 4.
8. **Should a Shared card's Quirk apply to both players?**
   - **Recommended:** yes. The Quirk changes the shared effect, it belongs to the drafter, and both players see it in the draft.
   - Or: Shared cards get no Quirks, only Styles.
9. **Do Styles show in ranked?** (Owner decision 7 covers frames and titles.)
   - **Recommended:** yes. They are looks only.
   - Or: ranked shows base looks only.
10. **Replace progression 1.2's rule "only Trinkets change rules, base text plus at most two lines"?**
   - **Recommended:** yes. Quirks change rules too, and a card may show three extra lines (one Quirk, two Trinkets).
   - Or: a card with a Quirk gets only one Trinket slot, so it stays at two lines.
11. **Quirks in casual online?** (Owner decision 1 covers Trinkets.)
   - **Recommended:** yes, under the same "both players turn on Upgraded Cards" rule.
   - Or: Quirks only in Story and bot games.

## 11. Build notes (4 Dec 2026)

Data is in `packages/game-core/data/upgrades.json`. Each Quirk's numbers are in its `values`, so a balance change is one edit there. Code: `collection/quirks.ts` (picks, server checks, match lookup) and each card's definition.

**Owner answers, as built**
- Quirks unlock at Mastery 4, Styles at Mastery 2. Picks are free to switch between matches. A pick the card's Mastery has not unlocked is dropped; on the server the check uses the server's own Mastery.
- Quirks are off in ranked and in 2v1 (the rules ignore Quirks in any 2v1 game, whatever the relics say). Styles and Mastery flair still show in ranked.
- Casual online: Quirks come in only when both players turn on Upgraded Cards, like Trinkets. The server builds them from its own copy of picks and Mastery.
- Bots play base cards. Named Story opponents carry one fixed Quirk (`StoryNpc.quirk`, sent as the opponent's relics), on runs started with `RunRecord.npcQuirks` 1 (Sid) or 2 (also Mortimer Mole and Geraldine), each Quirk only from its own version (`StoryNpc.quirkRules`), so older runs replay as played (built 8 Dec, see "Story opponents' Quirks" below). The match replay record keeps the opponent's relics on their side (`recordFinishedGame`, `opponentRelics`).
- Shared cards: the drafter's Quirk applies to both players.
- Story runs: each match proof lists the Quirks Viktor brought (`proof.quirks`), and the server checks them (ready, one per brought card, Mastery 4 with the run's XP margin). Replays rebuild them from the relics.
- A game with any Quirk counts as `upgraded`, so it never counts as ranked or Pigeon+.
- A Quirk and a Trinket share one clamp on a number (Long Throw and Warm Up cancel).

**Balance analyst values applied (owner can change them in the data)**
- Second Bonfire is cut. YOU DIED has no Quirks or Styles until its base card is back in band.
- Carrier Pigeon: every 8 rounds. Lone Bird: every 4 rounds.

**In-match picker (6.3), built:** Flag It and Carrier Pigeon. Each is a Quirk ability (`quirkAbility` on the card), played as an ability move, so the server checks it, Story proofs and replays keep it, and only the side that brought the Quirk can use it. Flag It is a board-wide button in the ability bar (the move starts from the King, which it never reveals). Carrier Pigeon appears on the Pigeon once it can be used. Every choice shows a Confirm and Cancel bar under the board. The chosen square stays marked; tapping another target changes it.
- *Flag It:* ranks 3 to 6, not a void tile, and no piece the flagger can see (a cloaked or fogged piece does not block it). It uses the move, but an unused flag never counts as a legal move for stalemate. The feed line has no square list, so redaction never blanks it.
- *Tailor's Choice:* built with a pick step at the end of the draft, before the board is shown (owner's call), so it never hides a piece the opponent has already seen (rule 2.2). See "Start choices" below.
- *Carrier Pigeon:* the hop is still announced with a seeded square (never a capture). It is announced when the owner is next to move, one ply earlier than usual when needed, so the owner can choose on their turn and the opponent still gets one move to see the choice. The targets come from the board the owner sees. Free; both players see it in the feed.
- *Balance (rechecked 8 Dec):* the harness now has a bot that uses Flag It, Carrier Pigeon and Tailor's Choice (`balance/quirkBot.ts`). Over 320 games each: Flag It 53% (+5), Carrier Pigeon at every 8 rounds 50% (+5), Tailor's Choice 59% (+5). All in band. Tailor's Choice is the one to watch. A 7-round cloak was tested (58%, almost no change) and not applied: 10 to 7 rounds is more than the one step a Quirk may change, so it would need the owner's OK, and it does not help. See the balance report, "Curses that spend their points, and Quirk choices".

**Dropped by the owner (4 Dec):** Short Cloak, Long Shadow. The rules-keeper found its log trade gave the cloak away under fog and hid nothing without fog. It is removed from the data and the code. Two Cloaks is the Cloak's only playable Quirk for now.

**Story loadout badge (6.1), built:** in a Story match's "Bring cards" list, a card at Mastery 4 or more with Quirks shows a badge under it, and the run's Loadout line names the active Quirk in brackets. Tap the badge to switch: it opens the same choices as the Scrapbook (a bottom sheet on phones, one Quirk per row, plus "No Quirk"). The switch is saved as the same pick the Scrapbook makes, so it carries to later matches. A card with no Quirk picked shows a quiet outlined "Pick a Quirk" badge; a picked one is a filled "Quirk: <name>" pill. Below Mastery 4 nothing shows. The badge keeps a 44 px tap area.

**Story opponents' Quirks, built (8 Dec).** Sid (Tower 5 Tough, YEET) brings Long Throw. Four were tried (Match or Tough only, no gatekeepers or bosses, and only Quirks that need no in-match choice, since bots never make one). Mortimer Mole with Late Bloom, "Nobody" with Two Cloaks and Geraldine with Homing each moved Viktor's rate by more than 5 points, so the manager dropped them (balance report, "Story opponents with a fixed Quirk"). Retried the same day with milder Quirks: Mortimer Mole brings Big Board and Geraldine brings Lone Bird, on runs with `npcQuirks: 2`; "Nobody" stays without one (balance report, "Story opponent Quirks, second try"). At an Elite Tough Match the opponent brings the Elite's House Rule and not its Quirk, so the enemy has one extra at a time. Runs started since then carry `RunRecord.npcQuirks: 1` (the server only sets it for a client that asks; the run check fails unknown values). Older runs keep base-card opponents. The loadout screen shows the opponent's Quirk under its cards ("QUIRK Long Throw on YEET: ..."), and the modifier panel and feed show it in the match as for any Quirk. Balance: see the balance report, "Story opponents with a fixed Quirk".

**Level-up list (6.1), built:** after a bot or Story match, the result card lists each drafted card that gained Mastery XP: its XP, its level, and a Pick button when the match opened a Style (Mastery 2) or a Quirk (Mastery 4). Pick opens the card on the Scrapbook's Card Mastery page. Later closes the list. Cards the list opened a pick on show "New pick" in the Scrapbook until the player opens them from the list or changes their Style or Quirk. The mark is kept in the browser only (a reminder, not part of the save). A Story match is settled before Pick leaves for the Scrapbook. At most three rows show; the rest share one line. Online games are not listed yet: their Mastery comes from the server's copy after the game.

**Changed from design**
- *Rising Heat:* 3 tiles, then 4 once the lava moves after round 15 (the one-step version). The 3 then 5 version needs the owner's OK; it is one data change (`lateTiles: 5`).
- *Slow Burn, Rising Heat:* the preview always shows as many squares as the next move of the lava will have.
- *Cool Shoes:* the saved tile has no lava until the lava next moves.
- *Late Bloom:* the mines are placed at the start of round 7 (after 6 rounds), with a feed line. No clues are left before then.
- *Big Board:* pass clues follow the base card's clue rules (hidden pieces and fog). A pass clue counts its own square too, so a "0" is always safe. Jumps pass no squares.
- *Long Throw:* always 2 squares when the second square is open and in view. Lava on the first square stops the piece there (it burns).
- *Follow Through:* no shove when the rook would step onto lava or into a closed Quiet Quitting zone, or would leave its King in check.
- *Side Arm:* the piece goes to the side nearer the middle of the board; if that side is blocked or lava, the other side. No picker needed.
- *Two Cloaks:* any move a cloaked piece makes on its turn shows it, castling included (a piece that uses an ability is shown by the engine already). A Pigeon's own hop does not count.
- *Homing:* a hop never ends further from the Pigeon's own back rank (it may stay level). Each side's flock keeps its own pace.
- *Lone Bird:* the queen-side knight is the one nearest the a-file.

**Styles art (step 7, built).** Each launch Style now has a board look (`game/src/skins/cardLooks.ts`, drawn in `BoardScene.ts`) and a small preview in the Scrapbook picker (`StylePreview.tsx`). A Style keeps the base shape, glyph and timing and changes colour or adds a flourish: Cold Lava is royal blue with a frost edge, Flower Field puts petals round the clue and turns the blast pink, Wind-up and Shoulder Barge add a curl or speed lines to the shove, Shimmer and Smoke mark the owner's own cloaked pieces, Rock Dove and Wood Pigeon add a perch and colour the hop ring. The perch fades in as a hopping Pigeon lands. With no Style the hop ring is yellow `#facc15` over a dark edge, so it reads with colour blindness and stays off teal. Cold Lava's tint moved from sky blue to `#a5b4fc`, so no Style uses cyan or teal. Mockups: `docs/art/mockups/styles-*.png`.

**Gold Styles (Mastery 5), built.** At Mastery 5 a card's Style gets a gold accent on the board and in the Scrapbook preview. Gold only adds: every base marking of the Style stays (colour, glyph, shape, timing, Cold Lava's frost ticks). Gold `#f2c230` always sits on a dark edge `#3b2604` (`GOLD_LOOK` in `game/src/skins/cardLooks.ts`); gold alone is too faint on light squares. The edge is 5:1 or more on both Harbour squares and gold on the edge is 8.6:1. It is a shape cue (a rim, a star, a perch), so it reads with colour blindness, and it is never a plain yellow ring, which is the no-Style hop ring.
- *Lava:* a gold rim inside the hot rim and inside Cold Lava's frost ticks, and a star in the top-right corner. It is still: it does not pulse with the lava.
- *Minesweeper:* Classic gets a gold ring round the clue disc; Flower Field gets two of its five petals in gold. Clue numbers do not change.
- *YEET:* three gold stars in the landing flash (the flash is skipped with Reduce Motion, as now).
- *Invisibility Cloak:* a gold star top left on the owner's own cloaked piece (Shimmer's top sparkle turns gold). Only the owner sees it, like the Style.
- *Hatoful Gambit:* a gold perch, and a gold star in place of the hop ring's dot. The ring keeps its grey or pink.
Whose gold shows follows whose Style shows: the drafter's on shared cards, the owner's on owner cards. Bot and Story games use the player's own Mastery; online games use the Mastery the room already sends (no server change). The gold never moves, so Reduce Motion needs nothing new. The Scrapbook's frame line says "Gold Style" at Mastery 5 and "Gold Style at Mastery 5" before. Mocks and shots: art/r11-screenshots, `gold-styles/`.

**Start choices (Tailor's Choice), built.** A Quirk with `choiceAtStart` in the data asks its player for a choice at the end of the draft, before the board is shown. Code: `engine/quirkChoices.ts`.
- The start is built as usual from the match seed. The pick step reads the options from it (`quirkChoiceOptions`): for Tailor's Choice, the pieces the base card may cloak, listed by square ("Knight on g1").
- The choice is added to the side's relics as `choice:<quirk id>=<value>` and the start is built again from the same seed. The card checks the value. A value that names no allowed piece falls back to the base card's seeded pick. The seeded draw is made either way, so the rest of the game's randomness never depends on the choice.
- Bot and Story games: a screen with the shared ParkUI Picker shows after the draft (or after "Bring cards") and before the board. The choice rides with the Quirks, so saved games, replays and Story proofs (`proof.quirks`) keep it. The server's Story check (`quirksAllowed`) accepts one choice per brought Quirk that takes one.
- Online (casual, both players on Upgraded Cards): when the draft ends, the room waits (`Room.choosing`) and no move or clock runs. The chooser gets the pick screen; the other player sees "making a choice" in place of the board, and is sent the start without the chooser's cloak, so the rebuilt game never shows which piece changed. The server checks the value against its own start (`quirk:choose`), then builds the game from the same seed.
- The opponent is never sent the `choice:` entry while the game runs (`net/redact.ts`). They see the Quirk itself, like any other. A finished game shows everything.
- Bots play base cards, so they never make a choice. 2v1 has no Quirks.
