# Design: Longer Towers and the Redemption Tree screen

**Status:** Approved by the manager (7 Dec 2026). Both parts built: the longer Towers and the Redemption Tree screen.
**From:** docs/status/TODO.md, "Story" (two items).
**Related:** [Story README](../story/README.md) sections 1, 2, 7 and 11 · [Tower specs](../story/) · [Run shop](story-run-shop.md) · [Progression 10](../progression.md#server-checked-story-runs)

Not for the in-game Roadmap, release notes or Discord until the owner says so.

## 1. Longer Towers

### What changes

Every Tower gets more floors. Nodes per floor stay 2 or 3. The new floors are added in the top half so the fixed early floors and the Landing keep their numbers. The middle added floor is a second Landing (a single Perch; in Tower 1 the upper of its two added floors); the others are open floors (normal node weights).

| Tower | Floors now | Floors new | Added open floors | Run time now → new |
|---|---|---|---|---|
| 1 | 8 | 10 | floor 5 open, floor 6 Perch (after the Tuck Shop floor) | 30-45 → 40-55 min |
| 2 | 12 | 15 | floors 8 and 10 open, 9 Perch (after the gatekeeper) | → about 75 min |
| 3 | 13 | 16 | floors 9 and 11 open, 10 Perch (after the gatekeeper) | → about 85 min |
| 4 | 14 | 17 | floors 9 and 11 open, 10 Perch (after the gatekeeper) | → about 95 min |
| 5 | 15 | 18 | floors 9 and 11 open, 10 Perch (after the gatekeeper) | → about 110 min |

Rules for the added floors:
- Fixed floors after the insert point move up by the number added (for example Tower 2's second Roost goes from floor 9 to 12). Overgrown and Masked floor lists shift the same way, and the added floors join them.
- The Tough Match window ends 2 floors below the boss, as now. `maxTough` goes up by 1 in each Tower.
- Roost counts do not change. (The approved "third Roost by weight" cannot happen next to the new Perch, since rest floors are never next to each other, so it was dropped. Build change, see Balance below.)
- Event floor windows above the insert point move up with their floors. Tower 5 has 3 new floor asides for the added floors.
- The floor before the boss is still a Perch. The Tower 1 first-run teaching map stays 8 floors.
- Saves still happen after every node, so a longer run can be split across sittings.

### Numbers that follow

- Prestige is 1 per floor cleared, so a full run pays 2 or 3 more tokens. No other reward changes.
- Run caps in `verify.ts` (`RUN_LIMITS`): matches 24 → 30, choices 300 → 380, match actions 12,000 → 15,000.
- Balance (`pnpm --filter @pigeon-chess/game-core balance:long`, see balance-report.md): with 3 open floors and no Perch, Tower 5's full-run clear rate fell from 24% to 15%, and Tower 1's from 46% to 37%. With the middle floor a Perch every Tower is within 3 points of today (Tower 5: 23.3% against 23.7%, inside the 20 to 30% target).

### Save and version impact

The map is rebuilt from the run seed, so changing floor counts would break runs in progress. So:
- `RunRecord` gets `mapRules?: 2` (`LONG_MAP_RULES`), like `offerRules`. New runs (local and server) set it. A record without it builds today's map. Runs in progress keep working.
- `mapRules(tower, long)` and `generateMap(tower, seed, long)` take the version. `TowerSettings.floors` keeps today's numbers; `towerFloors(tower, long)` gives either, and `LONG_MAP_INSERT` says where floors are added. `RunState.longMap` tells the run rules which count to use.
- `verifyStoryRun` adds `mapRules` to the opening it checks. An unknown value fails, as with `offerRules`.
- Server: the story run row keeps `mapRules` in its `pools` JSON next to `offerRules`, so no new column. Like `offerRules`, the server only starts a long run for a client that asks for one (`mapRules: 2` in the start request), so an old cached client still replays its own run.

## 2. The Redemption Tree screen

### What changes

An **Upgrades** button on the Story hub (next to the Tower list, under "Prestige Tokens: N") opens the tree. Players spend Prestige Tokens on permanent run-start upgrades. The six nodes are the README section 7 table, with one change (Bread in Pocket):

| Branch | Node | Cost | Effect | Needs |
|---|---|---|---|---|
| Tactician | Opening Theory | 10 | Free starting card from 4, not 3 | none |
| Tactician | Deeper Pockets | 25 | +1 draft budget in every Tower | Opening Theory |
| Survivor | Thick Skin | 15 | Start with 1 more Composure and max Composure (4 of 4) | none |
| Survivor | Sweeping Up | 20 | Roost curse removal costs 10 fewer Feathers | Thick Skin |
| Flock Whisperer | Bread in Pocket | 10 | Start with 15 more Feathers (README said "25 Feathers", which is less than Tower 5 already gives) | none |
| Flock Whisperer | Familiar Faces | 25 | Pick 1 of 2 starting relics at run start | Bread in Pocket |

Total: 105 tokens. A Tower 1 run pays 0 to 23, so the full tree takes roughly 6 to 10 runs.

### Rules

- Buying is permanent. No refunds in this version.
- Upgrades apply to the next run you start. The run records them in `RunRecord.bonuses` at start, so a run in progress never changes.
- Familiar Faces offers 2 of the Tower's Tough Match relics (the shared ones included: Bent Pawn, Margaret's Feather, the Crumpled Draw Offer), drawn on the run seed. Viktor may refuse both.

### Screen

- Phone: one column, three branch sections stacked, each with its 2 nodes. Desktop: three columns side by side.
- Each node shows name, effect in plain words, cost with the Prestige icon, and a state: **Owned**, **Buy (N)**, or **Locked: needs X**. State is shown by text and icon, never by colour alone.
- Buy asks "Spend N Prestige on X?" before it spends.
- Buttons at least 44 px tall. Blue and white palette. No motion beyond the standard screen change; Reduce Motion respected.

### Save and version impact

- `RunStartBonuses` grows: `starterChoices?: 4`, `budget?: number`, `curseDiscount?: number`, `starterRelics?: true`. All optional, so old records (with `bonuses: {}`) replay the same.
- Guests: `StorySave` gets `tree: string[]`, default `[]`. Old saves load with an empty tree.
- Signed-in players: `story_progress` gets `tree` (JSON list). New `POST /api/story/tree` `{ node }` checks Prestige, the "Needs" node and not owned, then spends. The server builds `bonuses` from the tree at run start, so the browser cannot claim bonuses it does not own. `verifyStoryRun` already checks bonuses as part of the opening.

## 3. Build order

1. game-core: long map rules + `mapRules` version, caps, tests (old seeds give the same map, new seeds give the new floor counts, every node reaches the boss).
2. game-core: the new bonuses in `startRun`, the starting-card offer, loadout budget, Roost price, starting relic choice. Tests per bonus and an old-record replay test.
3. Server: `mapRules` column, tree column and buy route, bonuses at run start. Tests.
4. Web: tree screen and Upgrades button (draft PR, screenshots at 360x740, 390x844 and desktop, contrast audit).
5. Docs: README sections 1, 2 and 7, tower specs' floor tables, progression.md section 10.

## 4. Questions (recommended answer first)

1. **Should Tower 1 also get longer?** Recommend yes, +2 floors (to 10), but keep the first-run teaching map at 8 so new players are not slowed down.
2. **Third Roost on the added floors in Towers 2 to 5?** Approved as yes, by weight only. Dropped in the build: the added Landing Perch leaves no floor where a Roost may go.
3. **Signed-in players: spend account Prestige or device Prestige?** Recommend account Prestige only. Device Prestige from local runs stays shown but cannot buy for an account, to match how checked runs already pay.
4. **Respec (refund) button?** Recommend no for now. Six nodes is too few to need one; add it when the tree grows.
5. **Bread in Pocket as "+15 Feathers" instead of "start with 25"?** Recommend yes, so it helps in every Tower.
