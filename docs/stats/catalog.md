# Stats catalog

The living list of every number Pigeon Chess keeps about play. The data analyst owns it.
Each stat says what counts, who it belongs to, where it comes from, and whether old games can fill it in.

## How to read this

**Scope**
- **P**: per player. Shown to the player. Others see it only if the player's Stats visibility allows it.
- **C**: per card (modifier). Per player unless it says "game-wide".
- **G**: game-wide. Public, by in-game name only.

**Source**
- **Room**: the server's own board at the end of an online 1v1 game. Full detail.
- **Team**: the server's own board at the end of a 2v1 game.
- **Story**: the server's replay of a checked Story run (storyRuns.ts). Full detail.
- **Client**: a bot, local or Coach game the browser reports (`/api/achievements/game`). Fewer fields. Never used for records.
- **Result**: the `game_result` row (online 1v1 games with at least one account). Kept forever. 2v1 games write no row and keep no replay.
- **Replay**: the stored online 1v1 replay (`replays/<id>.json`), found through `game_result.replayId`. Kept 180 days. Records from an older replay version are dropped.
- **Runs**: the `story_run` table. Keeps each checked run's actions, never deleted.
- **Rating**: the `rating` table and the rating history.
- **Prog**: achievement and progression saves (Mastery, Collection, Story progress, Coach).
- **New**: small new logging, documented in the "New logging" section.

**Backfill**
- **Yes**: rebuilt from `game_result` for every online 1v1 game ever saved, or from `story_run` for Story.
- **Replay**: rebuilt by replaying the stored replay. Only games from the last 180 days.
- **No**: counts from the day the pipeline ships.

The Team (2v1) part of any stat never backfills: 2v1 games keep no record.

**Labels.** Every game is labelled by kind: `ranked`, `casual`, `bot`, `story`, `team` (2v1), `local`, `coach`.
Guests have no account and get no stats. Abandoned games are labelled `abandoned`.
An account reset clears stats too. A backfill only counts games after the account's last reset, so a reset can't come back and can't move a first earlier.
Bot, 2v1 (against a bot), local, Coach, guest-opponent and abandoned games never count toward records or streaks unless a record says so.
Ranked records use ranked games only.

## 1. Results

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 1 | Games played | Finished games, every kind | P | Room, Team, Story, Client, Result | Yes (online) |
| 2 | Wins | Games won | P | all | Yes (online) |
| 3 | Losses | Games lost | P | all | Yes (online) |
| 4 | Draws | All draws | P | all | Yes (online) |
| 5 | Win rate | Wins / games, per kind | P | derived | Yes (online) |
| 6 | Stalemates | Draws by stalemate | P | Room, Team, Story, Client, Replay | Replay |
| 7 | Draws by agreement | Both sides agreed | P | Room, Replay | Replay |
| 8 | Draws by repetition | Threefold | P | Room, Story, Client, Replay | Replay |
| 9 | Draws by 50-move rule | | P | Room, Story, Client, Replay | Replay |
| 10 | Draws by insufficient material | Includes timeout with no mating material | P | Room, Story, Client, Replay | Replay |
| 11 | Wins by checkmate | | P | all | Yes (online) |
| 12 | Wins by resignation | Opponent resigned | P | all | Yes (online) |
| 13 | Wins on time | Opponent's flag fell | P | all | Yes (online) |
| 14 | Wins by abandonment | Opponent left the game to expire | P | Room, Result | Yes |
| 15 | Losses by checkmate | | P | all | Yes (online) |
| 16 | Resignations | Games this player resigned | P | all | Yes (online) |
| 17 | Flags | Games lost on time | P | all | Yes (online) |
| 18 | Games abandoned | Games this player left to expire | P | Room, Result | Yes |
| 19 | Results by kind | Wins, losses, draws for ranked, casual, bot, story, 2v1 | P | all | Yes (online) |
| 20 | Results as White / as Black | | P | Room, Story, Result | Yes (online) |
| 21 | Results by time control | Bullet, blitz, rapid, untimed | P | Room, Client, Result | Yes (online) |
| 22 | Results by bot | Egg, Chick, Pigeon, Magnus | P | Client, Story | No |
| 23 | Rarest finish | The least common way a game ended, game-wide, that this player has done | P, G | derived | Replay |
| 24 | Total games, game-wide | Every finished online, Story and 2v1 game | G | all | Yes (online 1v1, Story) |

## 2. Captures and losses

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 25 | Pieces captured | Enemy pieces taken | P | Room, Team, Story, Replay | Replay |
| 26 | Pawns captured | | P | same | Replay |
| 27 | Knights captured | | P | same | Replay |
| 28 | Bishops captured | | P | same | Replay |
| 29 | Rooks captured | | P | same | Replay |
| 30 | Queens captured | | P | same | Replay |
| 31 | Other pieces captured | Pieces cards add (e.g. drops, summons) | P | same | Replay |
| 32 | Pieces lost | Own pieces taken | P | Room, Team, Story, Client, Replay | Replay |
| 33 | Pawns lost | | P | Room, Team, Story, Replay | Replay |
| 34 | Knights lost | | P | same | Replay |
| 35 | Bishops lost | | P | same | Replay |
| 36 | Rooks lost | | P | same | Replay |
| 37 | Queens lost | | P | same | Replay |
| 38 | Material won | Pawn 1, minor 3, rook 5, queen 9 | P | same | Replay |
| 39 | Material lost | | P | same | Replay |
| 40 | Captures by piece | Which of my piece types took the most | P | same | Replay |
| 41 | Favourite capturer | The piece type with the most captures | P | derived | Replay |
| 42 | Most captures in one game | | P (record) | same | Replay |
| 43 | Games with no captures | Neither side took anything | P | same | Replay |
| 44 | Pieces left at the end | Own pieces on the final board | P | same, Client | Replay |
| 45 | Lone King wins | Won with only the King left | P | same | Replay |

## 3. Checks and mates

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 46 | Checks given | Moves that gave check | P | Room, Team, Story, Replay | Replay |
| 47 | Checks received | | P | same | Replay |
| 48 | Most checks in one game | | P (record) | same | Replay |
| 49 | Mates delivered | Checkmates given | P | same | Replay |
| 50 | Mating piece | Which piece type gave mate | P | same | Replay |
| 51 | Mate with a pawn | | P | same | Replay |
| 52 | Mate with a King move | Discovered or castle mate | P | same | Replay |
| 53 | Mate by castling | | P | same | Replay |
| 54 | Mate by en passant | | P | same | Replay |
| 55 | Mate by promotion | | P | same | Replay |
| 56 | Fastest mate | Fewest own moves to a checkmate win | P (record), G | same | Replay |

## 4. Special moves

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 57 | Castles | All castling moves | P | Room, Team, Story, Replay | Replay |
| 58 | Kingside castles | | P | same | Replay |
| 59 | Queenside castles | | P | same | Replay |
| 60 | Games without castling | | P | same | Replay |
| 61 | Promotions | | P | same, Client | Replay |
| 62 | Promotions by piece | Queen, rook, bishop, knight | P | same, Client | Replay |
| 63 | Underpromotions | Promoted to anything but a Queen | P | same, Client | Replay |
| 64 | En passant captures | | P | same, Client | Replay |
| 65 | Most promotions in one game | | P (record) | same | Replay |
| 66 | Card ability moves | Moves that used a card's ability | P | same | Replay |
| 67 | Ability captures | Captures made with an ability | P | same | Replay |
| 68 | Extra turns taken | Tempo token moves | P | same | Replay |
| 69 | Undos | Ctrl+Z rounds taken back | P | same | Replay |
| 70 | Gerald shooed | | P | same | Replay |

## 5. Game length

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 71 | Total moves played | Own moves, all games | P | all | Yes (online) |
| 72 | Average game length | Plies per game | P | all | Yes (online) |
| 73 | Longest game by moves | Most plies in one game. 2v1 games never count. | P (record), G | Room, Story, Result | Yes |
| 74 | Shortest win by moves | Fewest plies in a win. 2v1 games never count. | P (record), G | same | Yes |
| 75 | Longest ranked game by moves | | P (record), G | Room, Result | Yes |
| 76 | Shortest ranked game by moves | Finished ranked game with the fewest plies | P (record), G | Room, Result | Yes |
| 77 | Fastest win by time | Both sides' think times added up, in a win | P (record), G | Room, Result (think times) | Yes |
| 78 | Longest game by time | Both sides' think times added up | P (record), G | Room, Result | Yes |
| 79 | Average game time | Same measure | P | Room, Result | Yes |
| 80 | Miniatures | Wins in 25 own moves or fewer | P | Room, Story, Result | Yes |
| 81 | Marathons | Games of 100 plies or more | P | all | Yes (online) |

## 6. Clock

Game time is the sum of both sides' move times, not wall time: a room's start time includes waiting and the draft, and replays have no timestamps. Move times stop after 400 moves per side.

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 82 | Time thinking | Sum of own move times | P | Room, Result (think times) | Yes |
| 83 | Average move time | | P | Room, Result | Yes |
| 84 | Fastest move | | P (record) | Room, Result | Yes |
| 85 | Longest think | Slowest single move | P (record) | Room, Result | Yes |
| 86 | Closest call | Least time left on own clock in a win | P (record) | Room, Client | No |
| 87 | Wins with under 10 seconds left | | P | Room, Client | No |
| 88 | Games per time control | | P | all | Yes (online) |

## 7. Streaks

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 89 | Current win streak | Counted games only (no bot, local, Coach or abandoned) | P | derived | Yes (online) |
| 90 | Longest win streak | | P (record), G | derived | Yes (online) |
| 91 | Longest ranked win streak | | P (record), G | derived | Yes |
| 92 | Longest unbeaten run | Wins and draws | P (record) | derived | Yes (online) |
| 93 | Longest losing streak | Shown to the player only | P | derived | Yes (online) |
| 94 | Days played | Distinct days with a finished game | P | all | Yes (online) |
| 95 | Longest daily streak | Days in a row with a game | P (record) | derived | Yes (online) |

## 8. Openings and first moves

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 96 | Favourite first move as White | Most played first move | P | Room, Story, Replay | Replay |
| 97 | Favourite reply as Black | Most played first reply | P | same | Replay |
| 98 | First move win rate | Win rate per first move | P | same | Replay |
| 99 | Opening line | First two moves each side | P | same | Replay |
| 100 | Most played first move, game-wide | | G | same | Replay |

## 9. Cards and drafts

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 101 | Cards drafted | Times each card was picked | C | Room, Team, Story, Client, Replay | Replay |
| 102 | Card win rate | Wins with the card in own draft / games with it | C | same | Replay |
| 103 | Favourite card | Most drafted card | P | derived | Replay |
| 104 | Best card | Highest win rate with 5+ games | P | derived | Replay |
| 105 | Distinct cards drafted | How many of the 100 cards were ever picked | P | derived | Replay |
| 106 | Distinct cards won with | How many cards were in a winning draft | P | derived | Replay |
| 107 | Random drafts | Drafts filled by the random button | P | Room, Client | No |
| 108 | Average draft cost | Net points spent | P | Room, Story, Client | Replay |
| 109 | Curses taken | Curse cards drafted | P | same | Replay |
| 110 | Games with no cards | Standard chess games | P | all | Yes (online) |
| 111 | Most drafted card, game-wide | | G | modStats | Yes |
| 112 | Card win rate, game-wide | Already in the admin Modifier stats | G | modStats | Yes |

## 10. Modifier events

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 113 | Card events fired | Events from own cards | P | Room, Team, Story, Client, Replay | Replay |
| 114 | Events per card | | C | same | Replay |
| 115 | Most events in one game | | P (record) | same | Replay |
| 116 | Busiest card | Card that fired the most events | P | derived | Replay |
| 117 | Fog games | Games with a Fog of War card | P | same | Replay |

## 11. Material swings and comebacks

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 118 | Biggest deficit | Most material ever behind in a game | P | Room, Team, Story, Client, Replay | Replay |
| 119 | Biggest comeback | Biggest deficit in a game that was won. 2v1 games never count. | P (record), G | Room, Story, Replay | Replay |
| 120 | Biggest material swing | Largest change in material balance over one game | P (record), G | same | Replay |
| 121 | Comebacks | Wins after being 5+ points down | P | Room, Team, Story, Client, Replay | Replay |
| 122 | Thrown games | Losses after being 5+ points up | P (own view only) | Room, Team, Story, Replay | Replay |
| 123 | Biggest lead | Most material ever ahead | P | Room, Team, Story, Replay | Replay |

## 12. Rating

Rows with `rolledBackAt` set are skipped. Peak and Lowest also apply `rating_adjustment`.

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 124 | Current ELO | | P | Rating | Yes |
| 125 | Peak ELO | Highest rating after any ranked game | P (record) | Result | Yes |
| 126 | Lowest ELO | | P | Result | Yes |
| 127 | Biggest ELO gain in one game | | P (record) | Result | Yes |
| 128 | Best win | Highest-rated opponent beaten | P (record), G | Result | Yes |
| 129 | Upsets | Ranked wins against someone 200+ points higher | P | Result | Yes |
| 130 | Ranked games | | P | Rating, Result | Yes |

## 13. Opponents

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 131 | Distinct opponents | Accounts played online | P | Result | Yes |
| 132 | Most played opponent | Shown to the player only | P | Result | Yes |
| 133 | Friend challenges | Games from a friend challenge | P | Room | No |
| 134 | Guest opponents | Games against a guest | P | Result | Yes |

## 14. Story

Runs are replayed to rebuild Story stats. Older runs with no saved card costs use today's costs.

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 135 | Story matches played, won | | P | Story, Runs | Yes (Runs) |
| 136 | Runs finished | | P | Prog (story_progress) | Yes |
| 137 | Towers cleared | Each of the five Towers | P | Prog | Yes |
| 138 | Bosses beaten | Wren, the Archivist, the Groundskeeper, the Diplomat, the Flock | P | Story, Runs | Yes (Runs) |
| 139 | Boss fights lost | | P | Story, Runs | Yes (Runs) |
| 140 | Prestige | | P | Prog | Yes |
| 141 | Fastest boss win | Fewest own moves | P (record), G | Story, Runs | Yes (Runs) |
| 142 | Flock Sitting reached | Highest Sitting in a Flock fight | P | Story, Runs | Yes (Runs) |
| 143 | Archivist Scripts broken | | P | Story, Runs | Yes (Runs) |
| 144 | Hedges grown, tramples | Groundskeeper fight | P | Story, Runs | Yes (Runs) |
| 145 | Treaties laid and accepted | Diplomat fight | P | Story, Runs | Yes (Runs) |
| 146 | First to beat each boss | | G (first) | Story, Runs | Yes (Runs) |

## 15. Coach, 2v1, puzzles, replays

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 147 | Coach lessons done | | P | Prog (coach save) | Yes |
| 148 | Coach graduations | Graduation matches won | P | Client, Prog | Yes |
| 149 | 2v1 games, wins | | P | Team | No |
| 150 | 2v1 revives | Partner brought back by promotion | P | Team | No |
| 151 | Puzzles solved | | P | New | No |
| 152 | Puzzles made | Puzzles shared with a code | P | New | No |
| 153 | Replays watched | | P | New | No |

## 16. Time and habits

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 154 | Time played | Sum of both sides' think times per game | P | Room, Result | Yes |
| 155 | First game | Date of the first counted game | P | all | Yes (online) |
| 156 | Most games in one day | | P (record) | derived | Yes (online) |
| 157 | Favourite hour | Hour of day with the most games (UTC) | P | all | Yes (online) |
| 158 | Favourite weekday | | P | all | Yes (online) |

## 17. Fun facts (derived, shown on the Stats screen)

| # | Stat | What counts | Scope | Source | Backfill |
|---|---|---|---|---|---|
| 159 | Pawns eaten, as pigeon snacks | Pawns captured, put as "breadcrumbs" | P | derived | Replay |
| 160 | Queens lost per 100 games | | P | derived | Replay |
| 161 | Squares travelled | Sum of move distances | P | Room, Story, Replay | Replay |
| 162 | Favourite square | Square own pieces moved to most | P | same | Replay |
| 163 | Moves until first capture | Average | P | same | Replay |

## Records

Personal records are kept per player from counted games only. Game-wide records list the top three holders by in-game name and date (`GET /api/stats/records`, cached for 10 minutes). Ties go to whoever got there first.

| Record | Rule | Ranked only |
|---|---|---|
| Fastest win (moves) | Fewest own moves in a win, not abandoned, opponent moved at least once | No |
| Fastest win (time) | Shortest real time to a win | No |
| Longest game (moves) | Most plies | No |
| Longest ranked game | Most plies | Yes |
| Shortest ranked game | Fewest plies in a ranked game that ended by mate, resignation or time | Yes |
| Biggest comeback | Largest deficit in a game that was won | No |
| Biggest material swing | | No |
| Longest win streak | Counted games in a row | No |
| Longest ranked win streak | | Yes |
| Most captures in a game | | No |
| Most checks in a game | | No |
| Peak ELO | | Yes |
| Best win | Highest-rated opponent beaten | Yes |

## Firsts

Each player's totals keep the date they first did each moment. The board gives each first to the earliest player, under their current in-game name. Because it is worked out from stored games, a backfill can move a first earlier, a rolled-back ranked game takes an ELO first back, and a ban passes the first to the next player.
Only games the server judged count: online 1v1 games against an account (not expired), and checked Story matches for the Tower, boss, card and game-count firsts.
A player who picks Hidden shows as "A pigeon". Banned accounts are left off the board and have no public stats page.

| Key | Moment |
|---|---|
| `first-ranked-win` | First ranked win |
| `elo-1500`, `elo-1800`, `elo-2000`, `elo-2200` | First to reach that ELO |
| `boss-prodigy`, `boss-archivist`, `boss-groundskeeper`, `boss-diplomat`, `boss-flock` | First to beat each Tower's boss |
| `all-towers` | First to clear all five Towers |
| `all-cards-won` | First to win with every card in the game drafted at least once (100 at launch, more as cards are added) |
| `all-cards-drafted` | First to draft every card in the game |
| `games-100`, `games-1000` | First to finish 100 and 1000 counted games |
| `win-streak-10` | First 10-game win streak |
| `lone-king-win` | First win with only the King left |
| `pawn-mate` | First checkmate given by a pawn |
| `castle-mate` | First checkmate by castling |

## Privacy

- A player sees all their own stats.
- Other players see what the player picked in Stats visibility: **Summary** (default: games, wins, losses, draws, peak ELO, favourite card), **Everything**, or **Hidden**.
- Records and firsts are public by in-game name and date. A player who picks Hidden is shown as "A pigeon" in game-wide records.
- Never shown: emails, account ids, IPs, Discord names, anything from GitHub.
- "Most played opponent" and "Thrown games" are only ever shown to the player.

## New logging

Only what the game cannot already derive. All counters, no event logs.

| What | Where | Why |
|---|---|---|
| Puzzles solved, puzzles made | `player_stat_counter` (userId, key, count) via `/api/stats/count` | Puzzles run in the browser only |
| Replays watched | same | The replay viewer runs in the browser |

These are not trusted for records.

Built: `puzzlesSolved` and `replaysWatched` (`POST /api/stats/count` with `{ key }`, signed in only, 120 an hour per account). The browser counts each built-in puzzle and each replay once per player, the same lists the achievements use, then tells the server. They show on the Stats screen under "Puzzles and replays", for the player only. A reset clears them, and the browser's lists, so they count again. Counts are per device: the same puzzle solved on a phone and a computer counts twice. They start at 0 on 4 Dec; puzzles and replays from before are not counted. Puzzles made is not built yet.

## Running the backfill

The backfill is a command, never automatic. Run the dry run first and read the numbers:

```
fly ssh console -C "pnpm --filter @pigeon-chess/server stats backfill --dry-run"
fly ssh console -C "pnpm --filter @pigeon-chess/server stats backfill"
```

The real run checks that every account has one line per online game since its last reset and prints any mismatch (never naming the account).

## Cost

- Each finished game adds one row to `player_game_stat` and updates one `player_stat_total` row. No scans on page load.
- Game-wide records are one indexed query each, cached for 10 minutes.
- The backfill reads each stored replay once and is safe to run again: rows are keyed by game.
