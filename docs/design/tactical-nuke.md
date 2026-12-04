# Tactical Nuke: the 25 capture kill streak

**Status:** Design. Not built. Nothing here changes the game yet.
**Secret:** the owner keeps this feature secret until they announce it. Keep it out of the in-game Roadmap, Discord posts and release notes. Do not use the words nuke, tactical or kill streak in player-facing text before then.
**Written:** 4 Dec 2026, from the owner's idea.
**Related:** [Modifier bible](../modifier-bible.md) · [Progression](../progression.md) · [2v1 mode](../modes/2v1.md) · [Sound list](../audio/sfx-list.md)

## The idea in one line

Capture 25 enemy pieces in a row without losing one of yours, and you earn a Tactical Nuke. It is a shout-out to the nuke in Modern Warfare 2.

## Legal ground rules

- The name "Tactical Nuke" is fine to use.
- We never use Activision's nuke icon, its sounds, its voice lines, or a sound-alike of them. Everything here is our own pigeon version.
- The radiation trefoil is a public safety symbol. We may draw our own version of it, but we do not copy the MW2 icon's layout, colours or frame.
- No game logos, no screenshots, no "as seen in MW2" text in the game. The homage is the name, the 25, the siren feel and the countdown.

## Why it needs new cards

An army has 16 pieces, and the King can never be captured (Core rule 1). So in plain chess the most you can ever capture is 15. A streak of 25 is impossible without cards that add enemy pieces during the game.

That is good. It means the nuke only shows up in wild, high-chaos games. It stays a story people tell, not a normal ending.

---

## 1. How the streak counts

### The rule (what the player reads)

> **Kill streak:** each enemy piece you capture adds 1. Losing any of your pieces sets it back to 0.

That is the whole rule on screen. The details below are for the build.

### What adds 1

A capture counts for you when an enemy piece leaves the board **because of your move or your card's action**.

| Event | Counts? | Why |
|---|---|---|
| Normal capture, en passant | Yes | Plain capture. |
| BOY. extra capture, Reject Queen chain | Yes, each piece | Your piece did it. |
| Hatoful Gambit Pigeon auto hop that captures | Yes | Your Pigeon, your card. |
| FOR THE EMPEROR shot on an enemy | Yes | Your ability. |
| Retaliatory Swipe | Yes | Your ability. |
| YEET shoves an enemy onto Lava and it burns | Yes | Your ability caused it. In MW2, kills from your rewards counted too. |
| GET OVER HERE! pulls an enemy, then you capture it | Yes, on the capture | The pull itself removes nothing. |
| Your piece hits a Vent and captures what is at the exit | Yes | Your move triggered it. |
| A mirrored capture (Bandersnatch Protocol) on your move | Yes | It happened on your move. |
| Capturing the Hatchery Egg | Yes | The Egg is a piece. |
| Capturing a Ghost (I'm Literally Right Here) | No, and no reset | A Ghost was never a real piece. The event already says "It was a Ghost". |
| An enemy steps onto Lava or a mine by itself | No | Their mistake, not your kill. |
| Storm, Gravity, conveyor belts, tide | No | Board events belong to nobody. |
| An enemy pawn you bribe (Everyone Has A Price) | No | It joins you. Nothing was captured. |
| An enemy piece defects to you (They Were The Traitor) | No | Same as a bribe. |
| The enemy shoots its own piece (FOR THE EMPEROR) | No | Their action. |

### What sets it to 0

**Any of your non-King pieces leaving your army sets your streak to 0.** No exceptions. This keeps the rule one sentence long (Rule 03).

| Event | Resets? |
|---|---|
| The opponent captures your piece, by any means | Yes |
| Your piece burns on Lava, hits a mine, falls to the Storm or Gravity | Yes |
| Your own FOR THE EMPEROR shot hits your own piece | Yes |
| This Is Necessary sacrifice | Yes |
| Death And Taxes takes a pawn | Yes |
| Your piece defects (They Were The Traitor) or is bribed | Yes |
| Your pawn promotes | No. It is still your piece. |
| A Moneyball drop, a Hatchery hatch | No. You gained a piece. |
| Your Ghost is captured | No. It was never real. |

This makes some curses a real trade: Death And Taxes and This Is Necessary pay points, but they kill your streak. That is a fun choice, not a bug.

### Other rulings

- The streak is **per player** and per game. It never carries to the next game.
- The streak starts at 0. It is shown only from 5 up (see section 6).
- Only one nuke per player per game. Captures after 25 still show, but earn nothing more.
- It uses the move log, so replays rebuild the streak exactly (Core rule 6).

### 2v1

- Each friend has their own streak. Your partner's losses do not reset yours. Your partner's captures do not add to yours. MW2 streaks were personal too.
- A frozen piece (your partner is out) is not lost. It does not reset anything.
- When you are out, your streak is set to 0. Being eliminated is the biggest loss there is.
- A piece you get from your partner's revive promotion is just a new piece. No effect on the streak.
- The bot never earns a nuke in 2v1. See section 4.

---

## 2. Cards that add pieces

### Existing cards (checked against `modifiers/data.ts` and the bible)

To reach 25, the **enemy** needs more pieces to lose. Your own new pieces help you attack, but they are not targets.

| Card | What it adds | Targets for the other side | Helps a streak? |
|---|---|---|---|
| Hatchery (E016) | 1 Egg, which hatches into a Pigeon | +1 | A little |
| Yeah, There Are Three Of Them (E003) | A second Royal Guard | +1 | A little |
| Moneyball (E008) | Buys back 1 lost piece per Token (max 1 Token, refills on each loss) | +1 per drop, no hard cap | Yes, the main engine today |
| The Small Council (E002) | 12 pawns, no knights or bishops | 15, same as normal | No |
| Stonks (E015) | 1 knight for 2 pawns | 14, one fewer | No, it hurts |
| Zerg Rush (E018) | Nothing. Faster pawns. | 15 | No |
| Equivalent Exchange (E004) | Nothing. A rook becomes a Chancellor. | 15 | No. It only makes a better hunter. |
| Everyone Has A Price (C019) | Steals an enemy pawn | -1 for the enemy, +1 for you | No. It removes a target. |
| They Were The Traitor (B006) | Moves a piece across | Shifts one piece | No |
| Reject Queen, Embrace Knight (E007) | Nothing new. Chain capture. | 15 | Faster streak, same cap |
| Promotion (any) | Nothing new. A pawn changes type. | Same count | No |
| 2v1 bot army | 24 pieces, 23 can be captured | 23 | Close, but still short |

**Finding:** today the only way to 25 is an opponent with Moneyball who keeps buying pieces back, plus Hatchery or Royal Guards. That is 17 or 18 targets plus every drop. It is possible but needs the opponent to cooperate. The new cards below make it possible without anyone throwing.

### New card ideas

IDs are left for the rules-keeper to give. All four were checked against the bible's rules.

#### NEW-1 · Respawn
*Ref: every online shooter* · **Tier B** · Cost 2 · Curse 0 · Scope: Shared · Category E · Modes: All except Ranked (one season in Casual first, Rule 09)

Every 8 rounds, each side that has lost a pawn gets one back. It appears on the first empty square of its second rank, starting from the d-file and working outward. Each side respawns at most 4 pawns a game. The square is shown one round ahead.

*The pawn is back. The pawn does not remember what happened. The pawn is ready.*

- Ruling: a respawned pawn never gives check. If the only free squares would give check, no pawn respawns that time.
- Ruling: never on Lava, a mine, a wall, a vent, or any closed square.
- Ruling: a respawned pawn may make its two-square first move like any pawn on its start rank.
- Why Shared: it adds targets for both sides equally, so it is fair at a glance.
- Streak math: up to +4 targets per side, so 19 or more.
- Rules check: King untouched (Rule 04). Cannot stop the game ending, since the cap of 4 stops endless respawns (Rule 06). Shown a round ahead (Rule 03).

#### NEW-2 · Hail Hydra
*Ref: Marvel's Hydra ("cut off one head")* · **Tier A** · Cost -3 · Curse 3 · Scope: Owner · Category B · Modes: No Ranked

Every 3rd enemy piece you capture, your opponent gets a pawn. It appears on the first empty square of their second rank, from the d-file outward.

*Viktor took the bishop. Two pawns stepped forward. Viktor is beginning to understand the problem.*

- Pricing: it gives your opponent about 4 pawns in a normal game. Giving away material is priced like a lost piece, so -3 (bible curse table). The balance analyst should also test -2.
- Ruling: the new pawn never gives check, following the Respawn rules above. If their second rank is full, no pawn appears that time.
- Ruling: the pawn counts as a normal enemy piece. Capturing it adds to your streak.
- Why it fits: it is the card a streak hunter picks on purpose. It hurts, it pays, and it is the clearest road to 25. That is Rule 08 in action.
- Rules check: King untouched. Pawns only, so no sudden queen. Can never stop the game: no captures, no pawns.

#### NEW-3 · Care Package
*Ref: the classic shooter supply drop* · **Tier A** · Cost 4 · Curse 0 · Scope: Owner · Category E · Modes: All except Ranked

Every 12 of your moves, a crate lands on the first empty square of your first rank, from the d-file outward. It opens on your next move into a pawn (3 in 5) or a knight (2 in 5), picked with the game seed. The crate is shown one move ahead.

*It came from the sky. It was addressed to Viktor. It contains a horse.*

- Ruling: the crate is a piece that cannot move and blocks like one. If it is captured before it opens, that is a loss for you.
- Ruling: the new piece never gives check when it appears.
- Pricing: about 3 pieces in a 40-round game, mostly pawns. Compare Moneyball (cost 4, max 1 Token). Start at 4 and let the harness decide.
- Streak role: it gives you more attackers. It does not add enemy targets. It pairs with Respawn or with an opponent's Hail Hydra.
- Rules check: King untouched. Shown ahead. Seeded. Cannot stall the game.

#### NEW-4 (Trinket) · Hardline
*Ref: the classic shooter perk* · White (Any) slot · Fits Respawn and Hail Hydra

Your nuke needs 24 captures instead of 25.

- This is exactly one number, one step (Core rule 7).
- Never in Ranked, like every Trinket. Story, and bot games with Upgraded Cards on.

### Rules check summary

| Card | Cost | Curse | Scope | King safe | No softlock | Shown ahead | Ranked |
|---|---|---|---|---|---|---|---|
| Respawn | 2 | 0 | Shared | Yes | Cap of 4 | Yes | Not season 1 |
| Hail Hydra | -3 | 3 | Owner | Yes | Ends with captures | Squares are fixed | No |
| Care Package | 4 | 0 | Owner | Yes | Fixed timer | Yes | Not season 1 |
| Hardline (Trinket) | none | none | Owner | Yes | Yes | On the card | Never |

Conflicts to check when built: The Small Council and Hatchery already fight over the third rank. Respawn and Hail Hydra use the second rank, so they should be fine, but the builder must test them with The Small Council, Winter Is Coming and The Storm Closes In.

---

## 3. What the nuke does

### Options

| Option | What happens | Fun | Balance | Risk |
|---|---|---|---|---|
| **A. Instant win** (as in MW2) | The game ends. You win. | Huge. The moment everyone wants to screenshot. | Almost no effect. You only get here after taking 25 pieces and losing none. The game is already won. | Must not break "King is sacred". It does not: no King is captured or removed. The game just ends. |
| B. Board wipe | Every enemy non-King piece is removed. | Big bang, then a slow King hunt. | Same result as A, but slower. | If it hit both sides, it leaves King vs King: a draw. Bad. |
| C. Cosmetic only | A celebration and an achievement. The game goes on. | A letdown after the countdown. | Zero effect. | It feels like a lie to MW2 fans. |

### Recommendation: A, instant win

- **It is the shout-out.** In MW2 the nuke ends the match. Anything less misses the joke.
- **It changes almost nothing.** A player 25 captures up with no losses is winning by miles. The nuke just skips the boring cleanup. The balance analyst should confirm this (section 7).
- **It is short.** Rule 02 (Rematch Test): a quick, funny loss is better than a long, sad one. The loser was already losing.

How it works:

1. At 25, a **Tactical Nuke** button appears under the board, like an ability.
2. Pressing it uses your move. It can be pressed in check, since it ends the game.
3. The result is decided the moment you press it. The countdown is only for show. Nothing the opponent does can stop it. This avoids any problems with clocks, disconnects or lag.
4. The result reads **"Win by Tactical Nuke"** in the result screen, move list and replay. The move list writes it as `☢`.
5. If you never press it, nothing happens. You can still win by mate. In MW2 the reward waited for you too.

### What bots do

- Bots can earn a nuke in normal bot games and Story matches. A bot that earns one presses it at once.
- Bots do not hunt for streaks. Their search is unchanged. A bot nuke is a side effect of the bot crushing you.
- Losing to a bot nuke is still a normal loss. It does not give extra penalties.

---

## 4. Where it is on or off

| Mode | Streak counter | Nuke | Achievement counts | Why |
|---|---|---|---|---|
| Ranked | Off | Off | No | Ranked uses base rules. A new rule spends one season in Casual first (Rule 09). The new cards are not in Ranked either. |
| Casual online (matchmade) | On | On | Yes | The home of the nuke. The server runs the game, so it can be trusted. |
| Friend challenges | Room toggle, on by default | Same | No | Two friends could farm it on purpose. |
| Bot games (VS Bots, New Run) | On | On, both sides | No (Kill Streak only) | Bot games run in the browser, so mega-rare cards cannot count there (the anti-farming rule from the achievements work). |
| Story matches | On | On, both sides | Yes, for server-checked runs | Fun in long Tower runs. |
| Story boss fights | On (for show) | Off | Kill Streak only | A nuke should not skip a boss's scripted ending. |
| 2v1 | On, per friend | Friends only. The bot never nukes. | Yes | The bot already has a bigger army and double moves. A bot nuke would end two players' game at once. |
| Practice, Puzzles, Tutorial | Off | Off | No | Puzzles must be exact. Tutorial must stay simple. |

In 2v1, a friend's nuke ends the whole game as a team win. This matches MW2, where the whole team won.

---

## 5. Rewards

| Achievement | Goal | Tier | Where | Reward |
|---|---|---|---|---|
| **Kill Streak** | Capture 15 enemy pieces in a row without losing one. | Rare | Any game except Practice and Puzzles | Title: "On a Roll" |
| **Tactical Nuke** | Earn and use a Tactical Nuke. | Mega-rare, secret | Server-run games only: casual online, 2v1, checked Story runs | Title: "Tactical Nuke" and Mythic frame "Crumb Cloud" |

- **Kill Streak** shows the player the system exists. 15 is the plain chess maximum, so it is hard but possible in any game.
- **Tactical Nuke** is secret. It shows as "???" until unlocked, so finding it is part of the fun.
- Once the owner has announced the feature, it joins the Discord **#achievements** feed with the other mega-rare cards. Until then it stays out of every Discord post. The feed post names the player and the achievement only. Example: "Rocky just called in a Tactical Nuke."
- **Crumb Cloud** is a Mythic card frame: a small mushroom cloud made of bread crumbs, rising slowly. Its shimmer turns off with Reduce Motion (progression section 4). It follows the readability rules.
- No new Collection tab is needed. Titles and frames already exist.

---

## 6. Presentation

### The streak counter

- It appears at 5, next to your name, as a small badge: `🔥 5`. Below 5 it is hidden, so normal games stay clean.
- It drops to 0 with a short "streak lost" fade. No sound beyond the normal capture sound.
- Both players always see both counters once they show. Nothing is hidden, so fog cards are not affected. Under fog, a counter changes only when a capture is shown to that player anyway.

### Milestone popups

Small toasts above the board. They never block a move and fade in 1.5 s.

| Streak | You see | Opponent sees | Sound |
|---|---|---|---|
| 5 | "Kill streak: 5" | Nothing | `nuke-streak` (soft) |
| 10 | "Kill streak: 10" | "Enemy streak: 10" | `nuke-streak` |
| 15 | "Kill streak: 15. Unstoppable pigeon." | "Enemy streak: 15" | `nuke-streak` |
| 20 | "20. Five more." | "Enemy streak: 20. Take a piece!" | `nuke-streak` (higher) |
| 24 | "ONE MORE." | "Enemy is 1 away from a Tactical Nuke" | `nuke-warning` |
| 25 | "Tactical Nuke ready" and the button | "Enemy Tactical Nuke ready" | `nuke-ready` |

The opponent warnings at 20 and 24 give them a clear goal: take any piece to stop it. That turns a stomp into a short, tense chase.

### The icon

An original pigeon design. Never the MW2 icon.

- A round bread roll with a three-blade trefoil on it. Each blade is a pigeon feather.
- Blue and white palette, with a warm amber ring for "warning". Readable at 24 px on a phone.
- A second, smaller version for the streak badge and the move list.
- The graphic artist owns it and runs the contrast audit.

### The countdown

1. The button is pressed. The board dims a little.
2. A banner: **TACTICAL NUKE INCOMING** for both players. The opponent's banner is amber, yours is blue.
3. `nuke-siren` plays. A 5 second countdown, `5 4 3 2 1`, with a `nuke-tick` each second.
4. `nuke-boom`. The screen fades to warm white over 0.4 s, crumbs and feathers drift down, then the result screen slides in.
5. Either player can tap to skip after the first second.

MW2's countdown was 10 seconds. We use 5 to keep the game fast, as the animator's rules ask.

### Safety and Reduce Motion

- **No strobing.** The fade to white is one slow fade, never a flash. Nothing flashes more than 3 times a second.
- **Reduce Motion on:** no dimming animation, no shake, no drifting crumbs, no zoom. The banner and numbers change in place. The fade becomes a plain cut to the result screen.
- **Sound off:** every step still shows on screen. Sound is never the only signal.
- Phone: the banner and countdown fit at 360 px wide and never cover the result buttons.

### Sound brief

Added to `docs/audio/sfx-list.md` as P2 rows in section 5. All original. No MW2 audio, no sound-alikes, no copied voice line.

| Name | Brief |
|---|---|
| `nuke-streak` | A quick rising "coo" plus a soft wood tick. Pitch goes up a step at each milestone. |
| `nuke-warning` | Two tense notes on a toy horn. Plays at 24. |
| `nuke-ready` | A crackly walkie-talkie click, then a proud pigeon coo. |
| `nuke-siren` | A wobbly two-tone siren played on a kazoo or slide whistle, with coos mixed in. Silly, not scary. |
| `nuke-tick` | A single deep wooden knock for each countdown second. |
| `nuke-boom` | A big soft "whump", then a huge flutter of wings and crumbs pattering down. Cartoon, never a real explosion. |

---

## 7. How to test it

### For the balance analyst

1. **Log the streak.** Add each side's longest streak to every harness game. No rules change is needed to log it.
2. **Plain chess baseline.** Run the normal harness. Expect a max of 15 and almost no games above 12.
3. **Card combos.** Run 1,000 games each with:
   - Respawn alone.
   - Hail Hydra on one side.
   - Respawn plus Hail Hydra.
   - The opponent with Moneyball and Hatchery.
   - Care Package plus an opponent with Hail Hydra.
4. **Mismatch runs.** Magnus against Pigeon at depth 1 with the same combos. Stomps are where streaks happen, so this gives the ceiling.
5. **2v1.** Run the 2v1 harness with Respawn. The bot has 23 targets, so this is the most likely place to see a 25.
6. **The key check.** In every nuke game, record the engine's score at the moment of the 25th capture. If the nuke side was not already clearly winning in more than 1 in 20 nuke games, the instant win is too strong. Then fall back to option B or raise the number.
7. **Farming check.** Measure how long nuke games run compared to normal games. If players hold off mate to farm, games get longer. Watch it in Casual after launch.
8. **New card prices.** Run each new card through the normal cost-aware harness and flag anything outside 40% to 60% (Rule 07).

### How likely is 25?

These are guesses until the harness runs.

| Setup | Targets available | Chance of a 25 streak |
|---|---|---|
| Plain chess, or any card mix without piece-adding cards | 15 | Impossible |
| Moneyball and Hatchery on the opponent | 17 plus drops | Under 1 in 10,000 games |
| Respawn | up to 19 | Under 1 in 5,000 |
| Respawn plus Hail Hydra | 23 or more | About 1 in 1,000 |
| 2v1 with Respawn, a strong friend | 23 plus 4 | About 1 in 500 |
| Overall, all casual games | | Well under 1 in 10,000 |

Target: rare enough that a nuke in #achievements is news, common enough that a dedicated player can chase it in a few weeks. If the harness shows more than 1 in 200 games in any common setup, raise the cap on Respawn or the Hail Hydra rate.

---

## 8. Open questions for the owner

Each has a recommended answer first.

1. **What does the nuke do?** Recommended: instant win, like MW2. Other choices: a board wipe of the enemy's pieces, or cosmetic only.
2. **Is it in Ranked?** Recommended: no, not for the first season. Revisit with Casual data (Rule 09).
3. **Do your own losses reset the streak (sacrifices, Death And Taxes, your own FOR THE EMPEROR shot)?** Recommended: yes, every lost piece resets. It keeps the rule to one sentence.
4. **Do kills from your shoves count (YEET into Lava)?** Recommended: yes, like kills from MW2 rewards. Pieces that wander onto Lava or mines by themselves do not count.
5. **Is it on in Story boss fights?** Recommended: no nuke in boss fights. The counter still shows for fun.
6. **2v1: one streak per friend, or one for the team?** Recommended: one per friend, like MW2.
7. **Can bots nuke the player?** Recommended: yes in bot games and Story matches, never in 2v1.
8. **Which new cards should we build first?** Recommended: Respawn and Hail Hydra. Care Package later. Hardline as a Story trinket.
9. **Where does the mega-rare achievement count?** Recommended: server-run games only (casual online, 2v1, checked Story runs). Not friend challenges or local bot games, to stop farming.
10. **Countdown length?** Recommended: 5 seconds, skippable after 1. MW2 used 10.
11. **What is the reward?** Recommended: the title "Tactical Nuke" plus a Mythic "Crumb Cloud" frame.
