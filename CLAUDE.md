# Working on Pigeon Chess

## Merging
- Always merge your changes once they pass checks. Open a PR, wait for CI to go green, then merge it into `main`. Do not wait to be asked.
- If CI fails, fix the cause and push again. Never skip or disable a test to get green.

## Privacy
- Never show the owner's GitHub anywhere players can see it: no GitHub links, usernames, repo names, PR or issue numbers in Discord posts, the game, the website, or release notes. GitHub stays between the owner and the team.
- Keep unannounced features out of public places (Discord posts, the in-game Roadmap, release notes) until the owner says so. Right now that is the Tactical Nuke / kill streak idea.

## Checks
- `pnpm typecheck`, `pnpm test`, and `pnpm --filter @pigeon-chess/web build` are what CI runs.

## The team
Role agents live in `.claude/agents/`. Each has one job:

| Agent | Job |
|---|---|
| `manager` | Keeps the "Team board" issue, assigns cards and bugs so nobody overlaps, checks on sessions, reports to the owner |
| `builder` | Turns design cards from `docs/modifier-bible.md` into playable modifiers, with tests |
| `graphic-artist` | Owns the look: palette, contrast, layout on phone and desktop, and the modifier icons |
| `animator` | Owns motion: piece moves, captures, modifier events, popups and screen changes; keeps them fast and respects Reduce Motion |
| `playtester` | Plays the local build in a browser at phone and desktop sizes, files `playtest` issues |
| `balance-analyst` | Runs the balance harness and flags cards outside 40% to 60% win rate |
| `data-analyst` | Owns player statistics, records and "firsts": what to measure, the stats pipeline, Stats screens, and privacy of the numbers |
| `rules-keeper` | Checks cards against the bible's rules and keeps the bible matching the code |
| `reviewer` | Reviews every PR for bugs, interactions, contrast and phone use before merge |

How work flows:
- A builder takes cards nobody else is building. Each builder works on its own branch and merges `origin/main` before opening its PR.
- Before merging a modifier PR, run the `rules-keeper` and `reviewer` agents on it and fix what they find.
- Playtest issues are the bug queue. Fix them in small PRs that reference the issue.
- Rules bugs go to a builder; visual bugs go to the graphic artist; animation bugs go to the animator. The manager decides when it is unclear.
- Any visual change is opened as a draft PR and waits for the manager's "approved" after the manager checks its own phone and desktop screenshots. It also runs `node game/scripts/contrast-audit.cjs` (with `pnpm dev` running) and is checked at phone and desktop sizes.
- Never build a card that conflicts with one being built on another branch; check open PRs first.
