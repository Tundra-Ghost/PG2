# Questions for you

Last updated: 7 Dec 2026. Answer in chat, for example "1 yes, 2 gentler, 3 keep". The recommended answer comes first.

## Answered 7 Dec: Retaliatory Swipe in 2v1 (owner: no hold; the 2v1 bot gets a low pick rate for it instead, Builder 90 building)

On 5 Dec you said no to holding Retaliatory Swipe from the 2v1 bot. Back then it hurt the bot. With the new, stronger bot it now helps the bot a lot. Over 200 games where the bot drafts it, friends win 27% and the bot 61.5%. With no cards, the bot wins 50.5%. Details: `docs/balance-report.md`, "Rechecks with the new bots".

1. **Stop the 2v1 bot from drafting Retaliatory Swipe (recommended).** Friends can still draft it. Or keep it as it is.

## Answered 6 Dec (all recommended): bot strength and Story shop launch

The new bot engine is much stronger. In tests, friends win 0% in 2v1, and the Tower 5 Magnus gatekeeper in Story won all 116 test games. Details: `docs/balance-report.md`.

1. **How should we bring 2v1 back to about 50%, and Magnus in Story back to a fair fight?**
   - **First retest 2v1 with friend bots that use the new, smarter search, then give the 2v1 bot and Story Magnus a small, seeded mistake rate, tuned to about 50% in 2v1 and to the Story target for Magnus (recommended).**
   - Cap both bots at a shallower search (2v1 at 1 move: friends about 67%).
   - Weaken the 2v1 bot's army again.
2. **Story shop tuning before launch** (the two bugs, Graft and abandoned runs counting toward unlocks, are being fixed now):
   - **Perennial at the Tower 3 gate: the sapling grows 5 rounds after the capture, not 3 (recommended).** Or swap that gate's rule to Moss Creep.
   - **Murmuration Swap at the Flock: once per fight, not once per Sitting (recommended).**
   - **Back From Lunch unlocks after 8 runs, not 10 (recommended).**
   - Tune Stopwatch Freeze and Diplomatic Immunity after launch.
3. **Then turn the Story shop on?** **Yes, once the fixes above are in and the Graft and Flock rows are rerun (recommended).** It would then appear for players, so it would no longer be secret.

## Open (4 Dec, evening)

1. **Answered: keep as is.** **Move limit.** Bot-vs-bot balance tests stop games at 80 moves a side (100 in boss fights, 200 in 2v1). Real games use the normal rule: 50 moves with no capture and no pawn move is a draw.
   - **Keep the 50-move rule for players, and double the test cap only for slow cards like Whack-A-Mole and Respawn (recommended).**
   - Double the player rule to 100 moves too (fewer endgame draws, easier stalling in untimed games).
   - Remove the test cap (bot games can loop forever, so not advised).
2. **Answered: recommended.** **Tailor's Choice** (a Quirk) is held back. Swapping during a match would hide a piece the opponent already saw.
   - **Make the choice at the end of the draft, before the board shows (recommended).**
   - Drop it.
4. **Answered: remove one bot queen. Done: the bot now starts without its j8 queen. Card rerun done (see `docs/balance-report.md`).** **2v1: remove one of the bot's two queens?** With today's rules the friends win 0% (no cards, both sides searching 2 moves deep). Removing one bot queen puts them at 41.5%, inside 40 to 60%. Removing a queen and a rook gives 60.5%. Draft budgets barely matter. A weaker bot (depth 1) gives 60%, which fits an easy level. Details: `docs/balance-report.md`, "2v1 tuning".
   - **Remove one bot queen, then rerun all 37 cards (recommended).**
   - Remove a queen and a rook.
   - Keep the army and only offer an easier bot level.
3. **Answered: accept 39% and watch playtests.** **YOU DIED** now wins 39% with the safe-move rule (was 9%), just under the 40% line. With 640 games, 39% is inside the margin of error. No small step reached 40%; going past cost -3 would make it a stronger curse (level 4).
   - **Accept 39% for now and watch playtests (recommended).**
   - Re-rate it as a level 4 curse and test again.

5. **Answered: spend it (graphic artist making the art).** **Pigeon Set facing needs new art.** Only White-facing-south and Black-facing-north sprites exist today. Making the other facing is about 98 PixelLab animations, about $1 of PixelLab credit (balance $17.48). The script is ready on its own branch, not run.
   - **Spend it and make the art, then switch the board to face by side (recommended).**
   - Skip it and keep today's look.

6. **Answered: hide the hop.** **A hidden piece that is really a Pigeon hops when it moves.** Guessing a cup's piece from where it moves is fair. The hop animation gives it away on any move, so a hidden piece moves with a plain slide until it is revealed. Builder 82 is on it.

## Answered 5 Dec (all recommended): Story run shop build calls

1. **Napkins close to existing cards** (each is one use): Umbrella/Wonderbread, Fog Lifter/Flashlight, Quick Swap/Freaky Friday, Pogo Stick/Leap Of Faith, Pocket Pawn/Respawn, Back From Lunch/Moneyball, Double Espresso/This Is Necessary, Promotion Slip/Reject Queen, Tidy Up/Dirt Hut. **Accept all as one-use, but shrink the two biggest: Umbrella only protects a piece attacked right now, and Quick Swap uses your move and only swaps with a piece straight beside it (recommended).**
2. **Elite rules for Towers 3 to 5.** The design names one each but asks for at least 2. **Add each gatekeeper's rule as the second (recommended, already built).**
3. **Wide boards (9 or 10 files)** only work when every card in the match supports them, so they often do nothing today. **Keep them out of the shop until more cards are updated (recommended).** Or stock them now.
4. **House Rules built a little differently from the design** so replays stay exact (Crayon Wall, Moss Creep, Overtime and Murmuration Swap pick by a fixed rule; Fort and Point of Order step aside when you are in check). **Accept (recommended).** Listed in the design doc build notes.
5. **Full House Rules balance run** (the first one was cut short by a restart). **Rerun it, one Tower at a time, before the shop goes live (recommended).**

6. **Early Warning (Napkin)** can't work as designed: bosses and House Rules already announce the moment they plan. **Drop it from the pool (recommended).** Or redesign it.
7. **Double Espresso** plays its extra pawn step before your move, not after, because every Napkin is played before the move. **Accept (recommended).**

The tall board (Long Table) is dropped for now, as allowed by your earlier answer. The Rare Napkin unlock thresholds are a first cut; the balance analyst checks them before launch.

## Answered 5 Dec: 2v1 follow-ups (owner said no to both: no hold for Retaliatory Swipe, no extra BOY. run; both stay as they are)

1. **Retaliatory Swipe, bot side in 2v1.** The bot uses it for an early pawn raid that strips its own king's cover, so it wins only 32%.
   - **The bot can't draft it in 2v1, like the other eight (recommended).**
   - Teach the 2v1 bot not to raid with its king-side pawns (more work).
2. **BOY., friend side in 2v1.** Its forced chain capture walks into defended squares, and the bot gets two moves before that friend moves again. Only 100 games so far.
   - **Run 100 more games first, then decide (recommended).** If it holds: the chain capture skips a capture onto a defended square (all modes), or friends can't draft it in 2v1.

No change for Knight Rider (the bot hunts the Nightrider, but the team still wins as often). Imposter Syndrome and Elephant In The Room look weak only because the test never spends the points a curse gives; the harness gets fixed first.

## Answered 5 Dec: Story run shop, House Rules and Napkins (all recommended except 8: the starting pack is always random, the first run too)

Design: `docs/design/story-run-shop.md` (unannounced; keep out of the Roadmap, Discord and release notes). Feathers buy Boons, enemies get House Rules players never get, and each run starts with a random pack of 5 one-use Napkins.

1. Board and piece Boons in boss fights? **No at first (recommended).**
2. Where to sell Boons? **The Roost shelf, plus a Bread Cart after Tough Match wins. No new map stop (recommended).**
3. Elite Tough Matches (carry one House Rule) at 50%? **Yes, from Tower 2 and from the second Tower 1 run (recommended).**
4. Napkins per match? **One, boss fights too (recommended).**
5. Keep Napkins between runs? **No. The Album and Rare unlocks give lasting progress. A "Doggy Bag" upgrade later (recommended).**
6. Long Table (a taller board)? **Build it last; drop it if the engine change is risky (recommended).**
7. The name "Napkins"? **Keep (recommended).**
8. First Tower 1 run pack? **Answered: always random, the first run too.**
9. Server-checked runs? **Yes, via run version 3 (recommended).**

## Answered 5 Dec (all recommended): 2v1 card fixes

The 2v1 retest with one bot queen is done (200 games per flagged card). Details: `docs/balance-report.md`, "Suggested changes (final, for the owner)". These changes touch 2v1 only, not 1v1.

1. **The bot can't draft these in 2v1** (it wins 88 to 100% with them): Did I Do That?, Camouflage, Crab Rave, Forgive Me For I Have Moved, Knight Rider, Wonderbread. Friends may still draft them. **(recommended)**
2. **Off 2v1 for both sides until a rules check:** Holy Knight, Shell Game, Sus, Overseas Hire. They help the bot and hurt the friends, likely a rules clash with the friends' two-king armies. **(recommended)**
3. **Off 2v1 until fog is tuned for two friends:** It's Dark And I'm Scared, Night Shift, Masquerade, I'm Literally Right Here. Friends win 9 to 31%. **(recommended)**
4. **Lawrence Of Arabia and Leap Of Faith** (bot wins 65 to 66%):
   - **The bot can't draft them in 2v1, so 1v1 prices stay the same (recommended).**
   - Raise their cost for everyone (Lawrence 1 to 2, Leap 3 to 3.5).

Done 5 Dec: 1 to 4 are built as 2v1 balance holds (Lawrence Of Arabia and Leap Of Faith as bot-seat holds, no price change). Cat Mode is held too, as it needs a dark card first.

5. Then a rules check on Knight Rider for friends, BOY. and Imposter Syndrome, and a look at how the bot plays Elephant In The Room and Retaliatory Swipe. No change until then.

## Modifier upgrades: answered 4 Dec (all recommended), from the build, `docs/design/modifier-upgrades.md` section 11)

1. **Short Cloak, Long Shadow** (Invisibility Cloak Quirk) is held back. Its trade gives the cloak away under fog and hides nothing without fog.
   - **Drop it and keep Two Cloaks as the Cloak's only Quirk for now (recommended).**
   - Have a designer give it a real upside, then build it.
2. **Rising Heat** (Lava Quirk) is built as 3 lava tiles, then 4 after round 15. The design said 3, then 5.
   - **Keep 3 then 4 (recommended).** It is safer, and one data change if playtests want more.
   - Use 3 then 5, as designed.

## Balance: answered 4 Dec (all recommended), from the launch recheck, `docs/balance-report.md` "Launch set and Quirks")

1. **YOU DIED wins only 9%.** Even cost -5 only reaches 11%. The best rule tested: after the random move, no piece is left hanging, and it fires every 10th move. That reaches 36%.
   - **Build that rule, rerun, and tune it into 40 to 60% (recommended).** No Quirks for YOU DIED until then.
   - Leave it as a hard curse card.
2. **Quirk tweaks.** The builder uses these now; each is one setting to flip.
   - **Cut Second Bonfire, which makes the curse hurt less (+19 points). Carrier Pigeon every 8 rounds. Lone Bird every 4 rounds (recommended).**
   - Keep them as designed and watch playtests.

## Modifier upgrades: answered 4 Dec (all recommended), from `docs/design/modifier-upgrades.md`, PR #532)

Summary: Mastery 2 gives a **Style** (1 of 2 looks, cosmetic). Mastery 4 gives a **Quirk** (1 of 3 side-grades, each with a trade). Only cards inside 40 to 60% get Quirks.

1. **Ranked:** Quirks off; Mastery flair and Styles still show (recommended). Or a fixed tournament Quirk. Or no flair either.
2. **Switching Quirks:** free between matches (recommended). Or once a day. Or permanent.
3. **Launch scope:** the 6 example cards, then batches of 10 (recommended). Or all 100 at once.
4. **Names:** "Quirks" and "Styles" (recommended). Or "Habits" and "Tricks".
5. **2v1:** Quirks off until a 2v1 balance run (recommended).
6. **Bots:** base cards only, except named story opponents with one fixed Quirk (recommended).
7. **Unlock level:** Mastery 4 (recommended). Or Mastery 3.
8. **Shared cards:** the drafter's Quirk applies to both players (recommended). Or Styles only.
9. **Styles in ranked:** yes (recommended).
10. **Rule limit:** let rule text grow to three lines with a Quirk (recommended). Or a Quirk uses up one Trinket slot.
11. **Casual online:** Quirks allowed when both players agree, like Trinkets (recommended).

## Tutorial coach: answered 4 Dec (all recommended), from `docs/design/tutorial-coach.md`, PR #534)

Summary: two skippable tracks, Chess Basics (10 lessons) and Modifier School (10 lessons), plus one-time tips in bot games. Chick is the sparring partner.

1. **Coach:** the Pigeon, the Street Theory Grandmaster, who speaks in coos with text always shown (recommended). Or Coach Plover, Margaret, or a new pigeon.
2. **First launch:** ask "Do you know chess?", with Skip (recommended).
3. **Required:** no. The tutorial never blocks anything (recommended).
4. **Rewards:** a "Graduate" title and a whistle item per track (recommended). Or none.
5. **Tower 1 tips:** keep all 16 and shorten two of Wren's early beats (recommended). Or move them into the coach.
6. **Tips in bot games:** yes, once each, with an off switch (recommended).
7. **Lessons:** scripted replies, with the real Chick bot for the final match of each track (recommended).
8. **Build order:** Modifier School first, then Chess Basics (recommended).

## Balance: answered 3 Dec (all recommended), from PR #472

1. **Bullet Time wins 74% at the deeper bot search.** Raising its cost to 5 or 6, or a longer cooldown, still leaves it above 60%.
   - **Try "2 uses a game" instead of a cooldown, test it, and ship it only if it lands in 40 to 60% (recommended).**
   - No capture on the second jump, plus cost 5 (tested: 67%).
   - Wait for playtests with friends.
2. **Freaky Friday** now costs 3 (was 2). At 3 it wins 60%, and at 4 it wins 52%. The bible allows 2.5, but the test tool can't tell 2.5 from 3.
   - **Keep 3 (recommended).**
   - Use 2.5.

## Towers 2 to 5: answered (specs in `docs/story/tower-2.md` to `tower-5.md`, overview in `docs/story/README.md` section 13)

1. **Run length.** Towers 2 to 5 have 12, 13, 14 and 15 floors, about 50 to 100 minutes per run, with a mid-run Perch and a second Roost.
   - **Yes, as planned (recommended).**
   - Shorter, about 10 floors each (30 to 45 minutes).
   - Longer.
2. **Difficulty curve.** A decent player beats the boss on a first try at these rates: Archivist 50-60%, Groundskeeper 45-55%, Diplomat 40-50%, the Flock 35-45%.
   - **Yes, that curve (recommended).**
   - Gentler: keep every boss around 50% or higher.
   - Harder.
3. **Boss names.** Ignatius Ledger (the Archivist, he), Hazel Moss (the Groundskeeper, she), and the Diplomat (no name, they).
   - **Keep all three (recommended).**
   - Rename some (say which).
4. **Story arc.** Each boss holds a piece of the old World Championship. At the end, Margaret casts the deciding vote in the Flock fight.
   - **Keep it (recommended).**
   - Change it.
5. **The Diplomat's Treaties.** The boss offers a treaty and shows what happens if you Accept and if you Refuse. You pick one. Does that fit your "no Objection" rule? Objection let you cancel a rule. A treaty is a choice between two shown outcomes.
   - **It fits, keep it (recommended).**
   - No, remove player choices from boss fights.
6. **Magnus, the hard bot.** Tower 5's gatekeeper needs Magnus. Until he exists, it uses Pigeon at depth 3.
   - **Build Magnus before Tower 5, and let story Magnus wins count for Giant Slayer (recommended).**
   - Build Magnus, but story wins don't count.
   - Keep Pigeon depth 3.
7. **Full Flock, the secret card.** When Viktor's Madness hits 100, every story match adds Full Flock. Every 8 rounds, with a round's warning, a flock lands on 4 empty middle squares for a round. A pigeon also sits on one of Viktor's pieces (not the King) for his next move. Viktor gets 10 extra Feathers per win while it's active. It pauses during the Flock boss fight.
   - **Yes, as designed (recommended).**
   - Make it gentler, or change it (say how).
