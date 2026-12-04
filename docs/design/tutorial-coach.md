# Design: The Tutorial Coach

**Status:** Design, for owner review. No code yet.
**Owner note (TODO.md, Story):** "A full tutorial coach, instead of inline tips."
**Related:** [Tower 1 spec](../story/tower-1.md) (section 11, tutorial beats) · [Characters](../characters.md) · [Modifier Bible](../modifier-bible.md) · [Progression](../progression.md)

## Summary

Today a new player gets one guided match: 9 steps against Chick, in `game/src/tutorial.ts`. It teaches the draft and the match screen. It does not teach chess, and it explains modifiers in two lines.

This doc replaces it with a **coach**: a pigeon who runs short, skippable lessons on small boards. There are two tracks:

- **Chess Basics**, for players who do not know chess.
- **Modifier School**, for players who do. It teaches drafting, curses and the five card types.

Both tracks end with a graduation match against Chick, and then the coach sends you to Story Tower 1.

## 1. What is there today

| # | Step | Screen | What it teaches |
|---|---|---|---|
| 1 | Welcome | Menu | Modifiers bend the rules. Play Chick. |
| 2 | Draft your modifiers | Draft | Tap a card to read it, pick up to 5 |
| 3 | Budget and curses | Draft | Costs, curses give points back |
| 4 | Ready? | Draft | Pick or press Random |
| 5 | Your move | Match | Tap a piece, then a square |
| 6 | Read the board | Match | Hold a square to read it |
| 7 | Modifiers in play | Match | The modifier panel |
| 8 | Chick talks back | Match | Dialogue box and chat |
| 9 | Win the game | Match | Checkmate Chick |

What works: it is short, phone-aware (touch wording), steps aside for popups, and can be skipped.

What is missing:
- No chess at all. A player who does not know how a knight moves is lost from step 5.
- Modifiers are a wall of text in the draft. Nothing shows a card working.
- One shot. Once seen (`pg2-tutorial` in localStorage), it never comes back, and it is not saved to the account.
- Story Tower 1 has its own 16 tips (tower-1.md section 11) that do not know what the player already learned.

The new coach keeps the good parts: the `TutorialCoach` panel, touch wording, stepping aside for popups, and a Skip button on every screen.

## 2. The coach

**Recommended: Pigeon, Street Theory Grandmaster** (characters.md, the medium bot).

- He is a pigeon, he already has 8-direction sprites, and players meet him as a bot.
- "Learned chess in a park from old men who never let him win." The main menu is the Park, so he teaches where he learned.
- He already appears in Tower 1 as a Tough Match ("Came in through the window. Nobody stopped him."), which makes the hand-off to Story natural (section 8).

**Voice.** Deadpan Grandeur (art direction): he takes the lesson seriously and never jokes about being a pigeon. Lines are short. One idea per line.

> **Pigeon:** "This is the knight. It moves in an L. Nobody knows why."
> **Pigeon:** "Good. Again."
> **Pigeon:** "That was a bishop. It went diagonally. Bishops always do."

**Chick** (Easy bot, "Rated Pending") is the sparring partner in every lesson and the graduation match. Chick's replies in lessons are scripted, not searched, so the lesson always plays out the same.

Other options are in the open questions (Coach Plover, Margaret, a new pigeon).

## 3. The first screen

On first launch, before the Park, the coach asks one question:

> **Pigeon:** "Do you know how the pieces move?"
> - **Yes, I play chess** → Modifier School.
> - **A little** → Chess Basics, starting at lesson B5 (check). Earlier lessons are open, marked "optional".
> - **No** → Chess Basics from lesson B1.
> - **Skip, let me play** → the Park. The Coach stays on the Park map.

The answer is saved and can be changed in the Coach screen.

## 4. Lesson list

Each lesson is 1 to 3 minutes: a few coach lines, then a small board task. Each one has a clear goal ("Take the pawn with your rook") and ends with a tick.

### 4.1 Chess Basics (track B)

| # | Lesson | Task | Teaches |
|---|---|---|---|
| B1 | The board and the King | Move the King to a marked square | Squares, White moves first, the King moves one step, the goal is checkmate |
| B2 | Rook and Bishop | Collect 3 breadcrumbs with each | Straight lines, diagonals, pieces block |
| B3 | The Queen | Collect 5 breadcrumbs | Rook plus bishop |
| B4 | The Knight | Reach a square in 3 hops | The L, jumping over pieces |
| B5 | Pawns | Promote a pawn | Forward one, two from the start, capture diagonally, promotion |
| B6 | Capturing | Win a free piece; then spot a piece that is defended | Taking, trading, value of pieces (1, 3, 3, 5, 9) |
| B7 | Check | Get out of check three ways | Move, block, capture. You may never leave your King in check. |
| B8 | Checkmate | Mate with Queen and King; then a back-rank mate | What mate looks like. Stalemate is a draw. |
| B9 | Special moves | Castle, then try en passant | Castling rules; en passant (optional, marked "for later") |
| B10 | Graduation: Chick | A full game vs Chick, no modifiers | Put it together. Hints are on. |

### 4.2 Modifier School (track M)

Each card lesson uses one real, built card on a small board. The card is fixed, so the lesson is the same every time.

| # | Lesson | Card used | Task | Teaches |
|---|---|---|---|---|
| M1 | What a modifier is | Hold My Bread (C013) | Shield a bishop, watch Chick's capture fail | A card bends one rule. Reading a card. |
| M2 | The draft | (draft screen) | Draft 2 cards within 6 points | Budget, cost, up to 5 cards, Random |
| M3 | Curses | Distracted Piece (B002) | Shoo Gerald, then win anyway | Curses give points and work against you |
| M4 | Shared and Owner | The Floor Is Lava (A002) | Lure Chick's piece onto lava | Shared cards change the board for both sides |
| M5 | Board Mutations | Minesweeper (A014) | Read the clues and find a safe path | Hold a square to read it; tiles change |
| M6 | Abilities | YEET (C009) | Shove a piece and use the cooldown | The ability button, "uses your move", cooldowns |
| M7 | Fog of War | Invisibility Cloak (D009) | Find the hidden bishop by a bump | Hidden pieces, bumps, what fog never hides (the King) |
| M8 | Asymmetric Armies | Hatoful Gambit (E001) | Plan around a Pigeon's announced hop | Changed armies, announced moves |
| M9 | Reading a match | (match screen) | Open the panel, read the feed and chat | The modifier panel, the feed, dialogue (today's steps 6 to 8) |
| M10 | Graduation: Chick | Draft and play | A full drafted game vs Chick | Today's tutorial, start to finish |

### 4.3 Later lessons (unlock in play)

These open when the player first meets the system, and the Coach on the Park map shows a dot.

| Lesson | Opens when | Teaches |
|---|---|---|
| Mastery and Trinkets | A card reaches Mastery 3 | XP, levels, sockets, where Trinkets work |
| Online and ranked | First visit to Online | Casual vs ranked, ELO, "Upgraded Cards" |
| 2v1 | First visit to 2v1 | Two against one rules |

### 4.4 Gentle nudges

Instead of tips, the coach may offer a lesson once, at the right moment. One line, with **Show me** and **No thanks**.

- First time a fog card is in a draft: "Fog is tricky. One minute?" → M7.
- First time the player is in check and has spent over 30 seconds: "Stuck? There are three ways out." → B7.
- Each nudge shows once per player. A setting turns them all off.

## 5. How a lesson plays

### 5.1 Lesson flow

1. **Coach lines.** 1 to 3 short lines. Tap to go on.
2. **Task.** The board is live. The goal shows in one line above the board.
3. **Wrong move.** The move is taken back. The coach says why in one line ("That leaves your King in check.").
4. After 2 wrong tries, a **hint**: the right piece is ringed.
5. After 3, **Show me**: the coach plays the move, then resets so the player does it.
6. **Done.** A tick, one line of praise, and **Next lesson** or **Back to lessons**.

No timer, no score, no failing. Lessons give no Mastery XP and no ELO.

### 5.2 Skipping

- **Skip lesson** is always in the top bar. The lesson is marked skipped, not done.
- **Skip track** in the lesson list marks the rest skipped.
- Every lesson can be replayed from the Coach screen, done or skipped.
- Nothing is locked behind lessons. Story, bots and online are open from the start.

### 5.3 Where the coach lives

- **Park map:** the coach stands on a park bench with a small chalkboard. Tapping him opens the **Coach screen** (lesson list). It shows a dot when a new lesson is open.
- **List menu:** a "Coach" tile.
- **Settings:** "Replay tutorial" opens the Coach screen. "Coach nudges" on or off.

### 5.4 The Coach screen

Two tabs, Chess Basics and Modifier School, plus "More" for later lessons. Each lesson is a row: number, name, length ("2 min"), and state (new, done tick, skipped dash). One big **Continue** button at the top starts the next open lesson.

## 6. Progress and saving

### 6.1 Save shape

Progress goes in `ProgressionSave` (engine-neutral, synced for accounts):

```json
{
  "coach": {
    "placement": "yes",
    "lessons": {
      "B1": { "state": "done", "at": "2026-12-04" },
      "M3": { "state": "skipped", "at": "2026-12-04" }
    },
    "nudges": ["fog"],
    "handoff": true
  }
}
```

- Guests save in the browser, as today.
- On sign-in the two merge: each lesson keeps the better state (done beats skipped beats none). Nudges join.
- **Old players:** if `pg2-tutorial` is set, lessons M2, M9 and M10 count as done, and the first-launch question is not asked.
- Mid-lesson progress is not saved. A lesson is short, so closing it restarts it.

### 6.2 Lesson data

Lessons are data, not code, so the Godot port can use the same files. One JSON file, `packages/game-core/data/coach-lessons.json`:

```json
{
  "id": "B4",
  "track": "basics",
  "title": "The Knight",
  "minutes": 2,
  "board": { "fen": "8/8/8/8/3N4/8/8/4K2k w - - 0 1", "size": 8 },
  "cards": [],
  "lines": ["This is the knight. It moves in an L.", "Nobody knows why."],
  "goal": { "type": "reach", "square": "f7", "maxMoves": 3 },
  "replies": [],
  "hints": [{ "after": 2, "ring": "d4" }]
}
```

- `goal` types: `reach`, `capture`, `collect`, `promote`, `escape-check`, `mate`, `use-ability`, `draft`, `match`.
- `replies` are Chick's scripted moves, in order, so lessons never depend on bot search.
- Card lessons list their card ids. The engine plays them with the normal modifier code, seeded, so the lesson matches the real game.
- Each lesson has a test: play the right moves, the goal is met; play a wrong move, it is refused with the right line.

## 7. Phone layout and Reduce Motion

### 7.1 Phone (392 px wide, portrait)

```
+--------------------------------+
| < Lessons   B4 The Knight  Skip|  top bar, 44 px
| Goal: reach the star in 3 hops |  one line
|                                |
|          [ board ]             |  full width
|                                |
| [Pigeon] This is the knight.   |  coach sheet, max 30% of height
|          It moves in an L.  >  |  tap anywhere on it to go on
+--------------------------------+
```

- The coach sheet sits **below** the board and never covers it.
- It holds a 48 px portrait and at most 3 short lines. Longer text is split across taps.
- Buttons are at least 44 px tall. No sideways scroll.
- **Landscape phones:** the coach sheet moves to the side of the board, like the match screen does.
- **Desktop:** the coach panel sits beside the board, on the right, where the modifier panel goes in a match.
- Contrast: the sheet uses the existing blue and white palette. The screen joins `contrast-audit.cjs`. Checked at 392x800 and 1300x850.
- It keeps today's rules: it steps aside for any `aria-modal` popup and for the result card on phones.

### 7.2 Reduce Motion

Follows the in-game setting (`settings.reduceMotion`) and the device setting.

| Thing | Normal | Reduce Motion |
|---|---|---|
| Coach portrait | Small idle bob, a hop on "Good" | Still image |
| Text | Fades in by line | Appears at once |
| "Show me" moves | Piece slides | Piece jumps; from and to squares stay highlighted for 1 second |
| Hint ring | Gentle pulse | Solid ring |
| Done tick | Pops in | Appears at once |
| Screen change to and from lessons | Pigeon sweep | Plain cut |

Nothing in a lesson depends on seeing an animation. Every event also shows as a line of text.

### 7.3 Other access

- Every coach line is real text, so screen readers can read it. The board task says its goal in text.
- Voices: the coach uses the existing coo sounds, with subtitles following the Subtitles setting.

## 8. Hand-off to Story Tower 1

After either graduation match (B10 or M10):

> **Pigeon:** "You are ready. There is a man in the Park who takes chess very seriously."
> **Pigeon:** "His name is Viktor. He needs help."
> **Pigeon:** "Go and climb the Tower."

- The Park focuses on the Story tower, and its sign gets a dot. One button: **Start Tower 1**. A second: **Later**.
- `coach.handoff` is set, so this plays once.
- **Tower 1 tips adjust** to what the player learned. Tower 1's 16 beats (tower-1.md section 11) stay, because they teach run systems the coach does not. Two change:
  - Beat 4 (loadout and budget): if M2 is done, it says only "Your budget here is 8 points."
  - Beat 8 (first curse): if M3 is done, it says only "Curses also raise your Madness here."
- Coach Plover stays the in-story voice for Tower 1, as written. The Pigeon is the coach outside Story.
- **A cameo.** In Tower 1, the Pigeon is already a Tough Match. On a player's first run after the hand-off, his intro line becomes: *"I said climb the Tower. I did not say it would be easy."*

Players who skip the coach still get Tower 1's beats as today.

## 9. Build plan (for later, if approved)

| # | PR | Needs |
|---|---|---|
| 1 | Lesson data format, loader, goal checks, tests | |
| 2 | `coach` in the save, merge rules, `pg2-tutorial` migration | |
| 3 | Lesson screen: board, coach sheet, top bar, hints, Show me | 1 |
| 4 | Chess Basics lessons B1 to B10 | 3 |
| 5 | Modifier School lessons M1 to M10 (M10 reuses today's 9 steps) | 3 |
| 6 | Coach screen, first-launch question, Park bench and chalkboard art | 2, 3 |
| 7 | Hand-off and Tower 1 beat changes | 5, 6 |
| 8 | Nudges and later lessons | 6 |
| 9 | Animation pass with the animator; contrast and phone checks with the graphic artist | 3 |

## 10. Open questions for the owner

Each has the recommended answer first.

1. **Who is the coach?**
   - **Recommended:** Pigeon, Street Theory Grandmaster. He is a pigeon, has sprites, learned in a park, and already appears in Tower 1.
   - Or: Coach Plover (already the Tower 1 voice, but a human, and she lives inside Viktor's story).
   - Or: Margaret (a pigeon, but she never speaks).
   - Or: a new pigeon made for the job.
2. **Ask "Do you know chess?" on first launch?**
   - **Recommended:** yes, one question with a Skip.
   - Or: everyone starts in Modifier School, with Chess Basics in the list.
3. **Is the tutorial required before anything?**
   - **Recommended:** no. Everything stays open. The coach offers, never blocks.
   - Or: the first graduation match is required before ranked.
4. **Rewards for finishing a track?**
   - **Recommended:** a small cosmetic: the title "Graduate" and a whistle avatar item for each track. No Mastery XP, no Feathers.
   - Or: no rewards.
5. **Should the Story Tower 1 tips stay as they are?**
   - **Recommended:** keep all 16, and shorten beats 4 and 8 for players who did the matching lessons.
   - Or: move all of them into the coach and remove them from Story.
6. **Nudges during normal play?**
   - **Recommended:** yes, each once, with a setting to turn them off.
   - Or: no nudges. Lessons only from the Coach screen.
7. **Should lessons use real bot search or scripted replies?**
   - **Recommended:** scripted replies for lessons, real Chick for graduation matches.
   - Or: real Chick everywhere.
8. **Which lessons ship first?**
   - **Recommended:** Modifier School first (most players coming in know chess), then Chess Basics.
   - Or: both tracks together.
