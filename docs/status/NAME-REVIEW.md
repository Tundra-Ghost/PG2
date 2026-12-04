# Modifier name review

Last updated: 4 Dec 2026.

Parentheses are gone from every name. The flavor moved to a subtitle under the name (PR #378). A test now fails if names drift apart. Modifier ids did not change.

The builder flagged these for your "revamp modifier names" pass. Mark what to change, and the team will rename them.

| # | What | Suggestion |
|---|---|---|
| 1 | "BOY." keeps a trailing period, which reads like the end of a sentence in rules text. | Make it "BOY". |
| 2 | "7/10 — Too Many Pieces" has an em dash. | "7/10, Too Many Pieces" or "Too Many Pieces". |
| 3 | Imposter Syndrome, Sus, and They Were The Traitor (subtitle "1 Impostor Remains") share the impostor theme, with two spellings. | Pick one spelling. Maybe rename one card. |
| 4 | Main Character Syndrome and Imposter Syndrome both affect the Queen and both end in "Syndrome". | Rename one of them. |
| 5 | Equivalent Exchange, Holy Knight, Slay Queen and Overseas Hire add a piece, but only the subtitle says which (Chancellor, Archbishop, Amazon, Cannon). | Show the piece in the one-line text. |
| 6 | This Is Necessary is better known as "The Snap". | Keep it, or rename it to The Snap. |
| 7 | Get Off My Lawn and GET OVER HERE! look alike. | Rename one. |
| 8 | Hatoful Gambit and Hatchery look alike. | Rename one. |
| 9 | Night Shift, Knight Rider, Holy Knight and Cat Mode (Night Vision) sound alike. | Rename one or two. |
| 10 | Speed names overlap: Gotta Go Fast; Run, Forrest, Run; Speedrun Any%; Bullet Time. | Rename one or two. |
| 11 | Distracted Piece (id "gerald") and Monument To Gerald. The Gerald link is unclear. | Rename Distracted Piece to something with Gerald in it. |
| 12 | Casing is mixed. Some names are all caps: YOU DIED, FOR THE EMPEROR, MINE!, YEET, BOY., GET OVER HERE! | Keep all caps only where it is the joke, or use one style everywhere. |

## New problems found in the name check (4 Dec 2026)

The rules keeper checked every place a card name appears. Spelling now matches data.ts in every doc table, heading and checklist that pairs a name with its id, in the sound list, and in test fixtures. `names.test.ts` checks those. Plain mentions like "Lawrence Of Arabia (E011)" in running text are not checked, since docs also use nicknames that way. These are naming problems the check found. Nothing was renamed.

| # | What | Suggestion |
|---|---|---|
| 13 | The achievement "Leap of Faith" (win after drafting with Random) has the same name as the card Leap Of Faith, with different casing. | Rename the achievement, for example "Blind Draft". |
| 14 | The achievement "Lunch Break Tactician" (play 5 bot matches) uses the card name Lunch Break. | Rename it, for example "Bot Botherer". |
| 15 | The Flock's motion "Lunch Recess" stops rook and Queen moves for a round. The card Lunch Break does almost the same thing. | Rename the motion, or make the link a deliberate joke. |
| 16 | "Full Flock" is the top Madness state, "the Flock" is the Tower 5 boss, and Hatoful Gambit's subtitle is "The Flock Army". "Century Flock" and "Flock Together" are achievements. | Change the Hatoful Gambit subtitle so "Flock" means the story. |
| 17 | Minesweeper's popup when a piece hits a mine says "Mine!". The card MINE! is a different card. | Make the popup say "Boom!" or "Minesweeper". |
| 18 | Some match feed titles use a nickname, not the card name: "Gerald" (Distracted Piece), "Reginald Beak" (7/10 — Too Many Pieces), "Berserker" (BOY.), "Traitor" (They Were The Traitor), "Lava", "Storm", "Speedrun". | Use the card name, or keep the nickname and show the card name under it. |
| 19 | Ability button labels mix casing: "Leap of faith", "Get over here", "Get off my lawn" next to "Bullet Time", "Quiet Quitting" and "YEET". | Pick one style for buttons. Wonderbread (C013) uses the card name as its label. |

