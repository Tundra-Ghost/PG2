# Design: Modifier Upgrades (Mastery Picks)

**Status:** Design, for owner review. No code yet.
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
| 2 | 15 | Bronze frame | **Style pick** (1 of 2) |
| 3 | 45 | Trinket slot 1 | |
| 4 | 90 | Silver frame | **Quirk pick** (1 of 3) |
| 5 | 160 | Trinket slot 2, gold frame, title | Your Style gets a gold variant |

Why these levels:
- Level 2 comes in about 4 to 5 games. A cosmetic pick that early makes the card feel like yours.
- Level 4 comes in about 20 to 25 games. By then the player knows the card well enough to judge a side-grade.
- Level 3 and 5 keep their Trinket slots, so every level gives something.

The XP rules, the 24 XP daily cap and the anti-farming rules do not change.

## 2. What an upgrade changes

### 2.1 Style (Mastery 2, cosmetic)

A choice of 2 looks for the card's effect, its icon tint and its feed line. For example, The Floor Is Lava: "Magma" (orange, as now) or "Cold Lava" (blue). Styles never change rules. They show in every mode, ranked included (owner decision 7).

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
| A Quirk never hides anything the base card does not hide. | Fair information. |
| A Quirk is one line of text, added under the card's rules. | Rule 03: legible at a glance. |
| If a Quirk changes a number, the Trinket clamp (`MAX_STEP`) still counts it. A card's numbers move at most one step in total. | Stops Quirk plus Trinket stacking. |

Quirks are free to switch between matches, like Nightreign relics. Nothing is ever lost. They lock when the draft ends.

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
| Casual online, friend challenges | Yes | When both players have "Upgraded Cards" on | Same rule as Trinkets (owner decision 1). |
| Ranked | Yes | **Never** | Section 3. |
| 2v1 | Yes | Never at first | Revisit after the 2v1 balance run (#256). |
| Practice, Puzzles | Yes | Never | Puzzles must be exact. |

**Bots.** Bots play base cards. They never pick Quirks in VS Bots. Named Story opponents may carry one fixed Quirk, listed in their tower spec, so players see Quirks in action before they unlock their own.

**Achievements.** A game with any Quirk on counts as `upgraded: true`, like Trinkets. It never counts as `ranked` or `strongBot`.

## 5. Worked examples

Six built cards. Each shows the Style pair, the three Quirks, and the balance risk.

### 5.1 The Floor Is Lava (A002, Shared, cost 3)

Base: 4 Lava tiles move every 3 moves. The next 4 spots are shown.

- **Styles:** Magma (as now) or Cold Lava (blue, frost edge).
- **Quirks:**

| Quirk | Effect | Trade |
|---|---|---|
| Slow Burn | Lava moves every 4 moves. | There are 5 tiles, not 4. |
| Rising Heat | Starts with 3 tiles. One more every 10 rounds, up to 5. | Calm opening, hot endgame. |
| Cool Shoes | The first piece of *each* side to land on lava survives, and that tile goes out. | Fewer burns for everyone, so less payoff for YEET combos. |

**Balance risk: medium.** The card is Shared, so the Quirk shapes both players' game, but the owner knows it from the draft. Rising Heat could favour the side with the better endgame. The analyst checks each Quirk with and without YEET and GET OVER HERE!, the two cards built to push pieces into lava.

### 5.2 Minesweeper (A014, Shared, cost 3)

Base: 4 hidden mines on ranks 3 to 6. Clues show when a piece stops next to one.

- **Styles:** Classic grey tiles or Flower Field (mines are flowers, clues are petals).
- **Quirks:**

| Quirk | Effect | Trade |
|---|---|---|
| Flag It | Once per match the owner marks a square. If it holds a mine, the mine is removed. | Uses the owner's move. |
| Big Board | 5 mines. | Clues also show when a piece passes a square, not only when it stops. |
| Fresh Grid | Mines are placed after move 4, not at the start. | The owner gets no extra knowledge: both sides see the same clues. |

**Balance risk: medium.** Flag It is owner-only on a Shared card. It is a move spent for safety, so it should be close to neutral, but it can save a Queen. Hidden information: online, the server must never send mine squares. Flag It's answer is sent only after the move resolves. Big Board's pass clues must follow the existing fog and hidden-piece rules.

### 5.3 YOU DIED (B001, Curse 3, cost -3)

Base: every 7th owner move is a random legal move.

- **Styles:** Red "A PIECE MOVED" banner or a grey "BONFIRE LIT" banner.
- **Quirks.** The curse must keep hurting as much. Each Quirk changes how.

| Quirk | Effect | Trade |
|---|---|---|
| Second Bonfire | The random move never leaves a piece to be taken for free. | Happens every 6th move, not every 7th. |
| Marked Hollow | One move ahead, both players see which piece will be moved. Only that piece's moves are picked. | The opponent can plan around it too. |
| Souls Farm | Story only: +2 Feathers per match. | No rule change. The curse stays exactly as is. |

**Balance risk: high.** Curses are the easiest place to break the budget. The analyst must show each Quirk keeps the card's "moves lost" at curse 3 (bible Rule 08). If Second Bonfire makes the curse cheaper, it moves to every 5th move or is cut.

### 5.4 YEET (C009, Owner, Rook, cooldown 6)

Base: the rook shoves an adjacent enemy piece one square away.

- **Styles:** Wind-up (a spin) or Shoulder Barge (a short lean).
- **Quirks:**

| Quirk | Effect | Trade |
|---|---|---|
| Long Throw | If the next square is empty too, the shove can go 2 squares. | Cooldown 7. |
| Follow Through | After the shove, the rook steps into the square the piece left. | The rook can now be taken there. Cannot follow into check or lava. |
| Side Arm | The shove may go to either side instead of straight away. | Only 1 square. Cannot shove onto lava. |

**Balance risk: medium to high with Lava.** Long Throw doubles the reach of a lava push. Long Throw's cooldown +1 counts against the Trinket clamp, so Warm Up (cooldown 6 to 5) cancels it out and the card ends at cooldown 6. Side Arm says "not onto lava" to stop it becoming a better lava tool.

### 5.5 Invisibility Cloak (D009, Owner)

Base: one random minor piece is invisible to the opponent for 10 rounds, or until it captures or gives check.

- **Styles:** Shimmer or Smoke.
- **Quirks:**

| Quirk | Effect | Trade |
|---|---|---|
| Tailor's Choice | You pick the cloaked piece at match start. | The cloak lasts 8 rounds. |
| Second Skin | After the cloak breaks by a capture, it comes back once for 3 rounds. | The first cloak lasts 6 rounds. |
| Two Cloaks | Two pieces are cloaked. | Each lasts 5 rounds, and the cloak breaks on any move, not only captures or checks. |

**Balance risk: high, and a hidden information risk.** Tailor's Choice needs a picker screen that the base card does not have yet. Second Skin and Two Cloaks must use the existing `engine/visibility.ts` rules: bumps, reveals on check, and "reveal all if the opponent has no visible move". Online, the server must never send a cloaked square. The analyst runs these against the bot that plays blind, as the base card does.

### 5.6 Hatoful Gambit (E001, Owner, cost 5)

Base: the owner's knights become Pigeons. Every 5 rounds each Pigeon announces a hop one move ahead, then hops.

Category E has no coloured Trinket slots (only White), so Quirks are its main upgrade.

- **Styles:** Rock Dove grey or Wood Pigeon pink.
- **Quirks:**

| Quirk | Effect | Trade |
|---|---|---|
| Carrier Pigeon | You pick each hop square from the Pigeon's knight moves. | Hops never capture. |
| Homing | Hops come every 4 rounds. | A Pigeon only hops back toward its own half. |
| Lone Bird | Only one knight becomes a Pigeon. Its hop happens every 3 rounds. | The other knight is normal. |

**Balance risk: medium.** Carrier Pigeon is a free, chosen quiet move every 5 rounds. That could be strong for a 5-cost card that is already near the top of the table. If it moves the win rate by more than 3 points, it gets "every 6 rounds". Gerald and conflicts (Lawrence Of Arabia, Knight Rider, Bullet Time) stay as they are.

### 5.7 Risk summary

| Card | Category | Risk | Main worry |
|---|---|---|---|
| The Floor Is Lava | A, Shared | Medium | Combos with push cards |
| Minesweeper | A, Shared | Medium | Hidden mines online |
| YOU DIED | B, Curse | High | Curse stops paying |
| YEET | C, Ability | Medium to high | Lava combos, stacking with Warm Up |
| Invisibility Cloak | D, Fog | High | Hidden info, picker screen |
| Hatoful Gambit | E, Army | Medium | Free moves on a strong card |

## 6. The UI

### 6.1 Where you pick

- **Level-up popup.** After a match, if a card reached Mastery 2 or 4, the result card shows "YEET reached Mastery 4. Pick a Quirk." Two buttons: **Pick now** and **Later**. Later keeps a dot on the card in the Scrapbook.
- **Scrapbook, Cards tab.** Each card's row gets a Style row and a Quirk row under its Trinket slots. Tapping the Quirk row opens the three Quirks as a small card fan (the same fan as the draft). The current one has a check mark. Locked Quirks say "Mastery 4".
- **Story loadout.** Each card in the loadout shows its Quirk as a one-line badge. Tapping it opens the same fan, so you can switch before a match.
- On phones, the fan is a bottom sheet, one Quirk per row, at least 44 px tall. No sideways scroll at 392 px wide.

### 6.2 How the opponent sees them

- **Draft:** when an opponent picks a card with a Quirk, the card in their row shows a small Quirk badge. Tapping it shows the Quirk's line. This happens only in modes where Quirks are on.
- **Modifier panel:** the Quirk line sits under the card's rules, labelled by side ("Theirs: Long Throw"), next to Trinkets. This uses the panel that is already built.
- **Feed:** events from a Quirk say so ("Long Throw: the bishop flew 2 squares").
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
{ "picks": { "MOD-C009": { "style": "style:yeet_spin", "quirk": "quirk:yeet_long_throw" } } }
```

Shared test cases go in `quirk-cases.json` (start position, moves, expected result), so both engines run the same tests.

### 7.2 Server checks

- On save: a pick is kept only if the id belongs to that card and the account's Mastery for the card is high enough (2 for Style, 4 for Quirk). Anything else is dropped, like unowned skins.
- At draft end: the server builds each side's Quirks from its own copy of the account's picks and Mastery, never from the browser, the same way `matchTrinkets` does today.
- Quirks ride on the match relics (`state.relics`), as `quirk:<id>`. Replays and saved games rebuild them.
- Ranked rooms and 2v1 never add Quirks, whatever the save says.
- Guests: Quirks work in local bot games and Story from the browser save. Guests never bring them online, like Trinkets.

## 8. What the balance analyst must test

| Test | Pass mark |
|---|---|
| Each Quirk vs the base card, same seeds, depth 1 and 2 | Within 3 points of base (stricter than the 5 for Trinkets, since Quirks are not rare) |
| The 3 Quirks of one card against each other | No Quirk more than 4 points ahead of the others |
| Each Quirk plus each Trinket that fits its card | Within 5 points of base |
| Curse Quirks (category B) | Moves lost stays at the card's curse rating |
| Known combos (Lava with YEET, GET OVER HERE!, Long Throw) | Within the 40% to 60% band |
| Story bosses with 0, 2 and 4 upgraded cards | Each boss stays in its tuned band |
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
