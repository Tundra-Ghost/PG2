# Rule the Roost campaign pilot

Run from `game/` after installing workspace dependencies and Playwright Chromium.

```sh
node scripts/roost-pilot.cjs
PILOT_PACE=1 node scripts/roost-pilot.cjs
```

The pilot starts its own loopback Vite server with a private cache. It launches a fresh, nonpersistent Chromium context, blocks connections outside the local app, and seeds one guest save and its matching checkpoint at Pip’s first Street introduction. No extra inventory, XP or unlocks are granted. After that the driver only reads saves, taps visible controls, and reloads the tab twice to check that the partial draft and a live battle survive unchanged. The campaign policy sees current choices and legal moves through local game modules. It never plays ahead to see future replies, restarts a district or restores a prior position.

- `PILOT_SEED` defaults to 2. A different seed or ruleset may defeat the pilot. It accepts losses and tries the other lane when available. Losing all lives fails the run.
- `PILOT_PACE=0` skips scenes, requests reduced motion and adds no thinking time. Real application timers still run. With positive pace the pilot watches full scenes at their natural speed. At 1 it spends 14 seconds on an ordinary play, 4 on a card or power, 18 per draft, 10 per route and 8–12 on most purchases and upgrades. Fractional values scale only those deliberation delays. This is a reproducible pacing model, not observed human playtime.
- `PILOT_SAVES=1` writes `saves.jsonl` with one guest archive per line in the private output directory. Line one is the initial introduction. Subsequent lines are the browser’s serialized archive on every changed save, in `events.jsonl` save order. No wrappers or transformations are added.
- `PILOT_INVEST=1` compares a more active shopper with the default one-purchase policy. It tries to reserve a courier, fund the district project and make additional purchases, leaving enough for the next courier when possible. Look for `project`, `courier` and `purchase` events. Keep the seed, captain and viewport fixed for comparisons. Different choices can also change later routes and fight outcomes.
- `PILOT_WEBGL=1` requests software WebGL. The default disables WebGL for a faster run through the fallback renderer.

The first output line gives the temporary results directory. Watch `summary.json` for progress. It tracks wall time, requested thinking delays, time by phase, save and input counts, memory samples, errors and the game's saved clock. Phase totals include browser startup in the introduction and page reloads in their respective phases. The game rounds time at each save, so its clock can differ from wall time. Heap and DOM samples are observations across separate page lifetimes, not a leak detector.

`events.jsonl` contains the action trace, save fingerprints, battle counters and browser diagnostics. The test also captures screenshots of major transitions. Failures leave the final screenshot and visible text when possible. Success requires a victory with all 60 wins, both reload checks, consistent saves and no uncaught browser errors.

For per-chapter and per-objective medians during or after a run, use `node scripts/roost-pilot/pacing.cjs DIR` with that results directory. An attempt runs from the first draft save through settlement, including animation and dialogue interruptions before settlement. Results include losses and omit unfinished attempts. These breakdowns are also in the victory summary.

For Bread Heist after the third loaf, the pilot uses the same legal example offered by the mission guide when one is available. This includes opening a gap on a crowded home rank. The balance simulation policies remain independent.

Set `PILOT_MAGPIE=1` to start the same Street test as Magpie. This substitutes her ordinary starting squad and a targeting policy that compares visible legal destinations before and after a theft. Pilfer uses the live two-tap confirmation, verifies that a preview spends no charge, and avoids copying the same pattern repeatedly. The checkpoint still starts at the first scene. The harness does not exercise unlocking this captain.

### Phone and captain coverage

```sh
PILOT_SCREEN=393x851 PILOT_HERO=4 PILOT_SEED=73 PILOT_SAVES=1 node scripts/roost-pilot.cjs
```

The optional screen size selects a mobile Chromium viewport, touch input and a Pixel 7 user agent with a 1x scale for software rendering. It can exercise phone layouts and input handling. Device GPU, memory and thermal performance require separate testing. The pilot checks for horizontal page overflow and logs viewport and canvas measurements beside each screenshot.

Use an index from 0 to 7 for the eight captains in roster order. The older Magpie flag still selects index 5 when no index is specified. Bishop Beak looks for the most exposed cluster without spending charges on a fully shielded squad. The Rat King and Architect follow the same preview confirmation as Magpie. Powers outside of Magpie and Bishop use the first legal target, so results reflect a simple player policy. This test starts with the selected captain available and does not test roster unlocks.

Set `PILOT_PREVIEW=1` for a cautious boss policy. This values the visible threat lines and counter warnings on each move and taps Preview before committing, checking that the saved sequence is unchanged. It does not read the AI reply. Leave it off for the original baseline.
