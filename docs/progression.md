# Progression: Upgrades, Collection and Customization

Status: **Being built.** See section 10 for what is in the game so far. Written 3 Dec 2026 from the owner's notes in `docs/status/TODO.md`.

This doc covers six things:

1. Modifier upgrades over time (Mastery and Trinkets).
2. The Collection log.
3. Using collected pieces, and mixing your own chess set.
4. Uber-rare (Mythic) skins.
5. The customizable pigeon avatar.
6. New achievements for all of the above.

It ends with open questions for the owner and a build plan.

## Ground rules

- **Everything is free.** No store, no paid packs, no currency for money. Every item comes from play, story, achievements or events. (This replaces the store parts of GDD section 10 for these features.)
- **Ranked stays fair.** Ranked always uses base card rules. Upgrades there are cosmetic only.
- **Cosmetics never change rules.** A skin, piece or avatar is looks only. The server only stores ids, like `cosmetics/skins.ts` does today.
- **The board must stay readable.** White vs Black and piece type must be clear at a glance, on a phone, in every combination a player can make.
- **Engine-neutral data.** The catalog and the player's save are plain JSON, so the Godot port can read the same files. Rules that need code (upgrade effects) are named by id and implemented in each engine, with shared test cases in JSON.
- **The bible's core rules win.** No upgrade may touch the King, break seeded randomness, hide anything the base card does not already hide, or make a curse stop paying.

---

## 1. Modifier upgrades: Mastery and Trinkets

The idea, from Nightreign's relics: you get attached to the cards you play, they grow with you, and you dress them up with small found bonuses. Two layers:

- **Mastery** is a level per card, 1 to 5. You earn it by playing with the card. It unlocks flair and Trinket slots.
- **Trinkets** are small found bonuses you socket into a card, like Nightreign relic effects. A card has 0 slots at level 1 and up to 2 at level 5.

### 1.1 How a card earns Mastery

A card earns **Mastery XP** in a finished game where it was in your draft or loadout.

*First design. The built XP table is in section 10 (Mastery XP, plan 4): 2 to play, +2 for a win, and a passive card (no ability) always counts as fired.*

| Event | XP |
|---|---|
| Finish a game with the card in your draft | 1 |
| Win that game | +1 |
| The card's effect fired at least once (ability used, lava burned, curse triggered) | +1 |

Levels:

| Level | Total XP | Unlocks |
|---|---|---|
| 1 | 0 | Base card |
| 2 | 6 | Bronze card frame (flair), and a Style pick (design/modifier-upgrades.md) |
| 3 | 18 | Trinket slot 1 |
| 4 | 36 | Silver frame, and a Quirk pick (the alt effect look moved to level 2 as Styles) |
| 5 | 60 | Trinket slot 2, gold frame, card title (for example "Lava Lord") |

About 20 to 30 games with a card reach level 5. With 100 cards, maxing everything is a long goal, which is the point.

**Anti-farming** (same spirit as the achievement rules):

- A game gives no XP if either side made fewer than 10 moves, or it ended by resign or abandon before move 10.
- Each card earns at most 24 XP per day (section 10).
- Modifier of the Week: one card is featured each week (Monday 00:00 UTC, the same for every player; the server's clock decides). A win with it that week earns it 25% more XP (rounded), still within the day's cap. The rotation features every card once before any repeats; Whack-A-Mole is left out while the capture streak is unannounced. Code: `collection/weekly.ts`.
- Practice mode and puzzles give no XP. Story, bot games, casual and ranked all give XP.
- Friend challenges against the same friend give XP for the first 3 games per day only.

### 1.2 What an upgrade can change

Three kinds of change, in order of how safe they are:

1. **Flair (always on, every mode).** Frames, an alt effect look (blue lava, a gold chain for GET OVER HERE!), a title on the card. Pure cosmetics. Shows in ranked too, so people can show off.
2. **Small numbers (Trinkets).** One step on one number: cooldown -1, lava preview +1, one more use. Never more than one step per number. For a duration counted in rounds, one step is 2 rounds or a fifth of the base, whichever is larger. The engine clamps every Trinket total to one step (`MAX_STEP`). A cooldown Trinket needs a base cooldown of 5 or more.
3. **Extra side effects (Trinkets).** A small extra rule that fits the card. Always shown in the card's text and the match's modifier panel, so the opponent can read it.

Mastery levels unlock rules only through picks: Trinkets, and since 4 Dec 2026 a Quirk at Mastery 4 (design/modifier-upgrades.md, owner decision 10). A card shows its base text plus at most three lines: one Quirk and two Trinkets.

### 1.3 Trinkets (Nightreign-style affixes)

A Trinket is one affix with a **colour** that matches a slot type, like Nightreign's coloured relic slots:

| Colour | Fits | Changes |
|---|---|---|
| Blue (Tempo) | Active Abilities (C) | Cooldowns, uses, timing |
| Green (Ground) | Board Mutations (A) | Previews, tile counts, where things spawn |
| Grey (Fog) | Fog of War (D) | Durations, what is revealed |
| Gold (Pact) | Cursed (B) | Bigger curse payoff only. Never a smaller curse. |
| White (Any) | Any card | Flair-adjacent: a free shield on one effect, an extra feed line |

- Each card's slots have colours, set in its upgrade data. A Gold slot only takes Gold or White.
- Trinkets drop in Story (Tough Matches, events, the Roost), from achievements, and from events. (Built: any Story win can drop one, and a duplicate turns into Mastery XP. See section 10.) They are not random rolls on a card; each Trinket is a fixed, named effect. Duplicates turn into Mastery XP for a card of your choice (5 XP). (Built: the Trinket's own card, for guests and accounts. See section 10.)
- You can swap Trinkets freely between matches. Nothing is ever lost.
- Every Trinket effect is an id in a shared list, with a rule and tests, like a small modifier. No free-form stat rolls.

### 1.4 Where upgrades apply

| Mode | Mastery flair | Trinkets |
|---|---|---|
| Story runs | Yes | Yes. This is their home. Bosses are tuned assuming 0 to 2 Trinkets. |
| Bot games (VS Bots, New Run) | Yes | Off by default. An "Upgraded cards" toggle turns them on. |
| Casual online and friend challenges | Yes | Only when both players turn on "Upgraded cards" in the room. |
| Ranked | Yes | **Never.** Base rules only. |
| Practice and Puzzles | Yes | Never. Puzzles must be exact. |
| 2v1 | Yes | Never at first. Revisit after the 2v1 balance run. |

**Achievements stay honest.** A game with Trinkets on counts as `story` or `quick` for achievements, never as `ranked` or `strongBot`. So the "serious game" achievements cannot be eased by upgrades.

**Balance.** The balance harness runs each Trinket on its card at level 5 vs the base card. A Trinket that moves the card's win rate by more than 5 points is cut or weakened. The 40% to 60% band still applies to base cards only.

### 1.5 Examples (real cards from the bible)

| Card | Slots (L3, L5) | Example Trinkets | L5 flair |
|---|---|---|---|
| **The Floor Is Lava** (A002) | Green, White | *Long Forecast* (dropped: the preview already shows the whole time). *Cool Shoes:* the first of your pieces to land on lava each match survives and the tile goes out. | Blue "cold lava" look, title "Lava Lord" |
| **Minesweeper** (A014) | Green, Grey | *Flag It:* once per match, mark a square; if it is a mine, it is removed. *Sweeper's Eye:* your numbers show one move sooner (when a piece passes, not only when it stops). | Classic grey-tile skin, title "Sweeper" |
| **Monument To Gerald** (A016) | Green, White | *Pick Your Plinth:* you choose d4, e4, d5 or e5 for the statue at match start. *Pigeon Patron:* the statue also blocks Gerald landings next to it. | Gold statue, Gerald wears a medal |
| **YOU DIED** (B001) | Gold, White | *Souls Farm:* +2 Feathers per match in Story (the bible's planned payoff). *Second Bonfire:* the auto move skips pieces that would be captured for free. Curse rating stays 3. | Red "A PIECE MOVED" banner style |
| **YEET** (C009) | Blue, White | *Warm Up:* cooldown 6 becomes 5. *Long Throw:* if the square behind is empty too, you may shove 2 squares (still no King, no capture). | Rook wind-up animation, title "Yeeter" |
| **GET OVER HERE!** (C011) | Blue, White | *Short Chain:* cooldown 8 becomes 7. *Stun:* the pulled piece cannot use an ability on its owner's next move. | Gold chain look |
| **Ctrl+Z** (C015) | White only (L5) | *Autosave:* the undo button shows which moves it will take back. No second undo, ever: it is too strong. | "Undo" glitch effect |
| **Invisibility Cloak** (D009) | Grey, White | *Long Cloak:* 10 rounds becomes 12. *Late Pick:* you choose the cloaked piece after your opponent's first move, not at match start. | Shimmer cloak look |

Cool Shoes, Flag It, Sweeper's Eye (now Big Board's pass clues), Second Bonfire and Long Throw moved to Quirks (design/modifier-upgrades.md 2.2), so no name is both a Trinket and a Quirk. Second Bonfire was then cut (it made the curse hurt less).

Each example still passes the core rules: no King effects, all randomness seeded, nothing hidden that the base card does not already hide, and curses keep their full cost.

### 1.6 Data

*Built differently: see the build log (section 10). Trinkets are `trinket:<name>` items in `collection.json`, the save holds `mastery` and `sockets`, and a match carries Trinkets on `state.relics`. The shapes below are the first design.*

```json
{
  "id": "MOD-A002",
  "mastery": { "levels": [0, 6, 18, 36, 60] },
  "slots": [{ "level": 3, "colour": "green" }, { "level": 5, "colour": "white" }],
  "flair": { "2": "frame_bronze", "4": ["frame_silver", "fx_lava_cold"], "5": ["frame_gold", "title_lava_lord"] }
}
```

```json
{ "id": "trk_long_forecast", "colour": "green", "card": "MOD-A002", "name": "Long Forecast", "text": "The lava preview shows 2 moves earlier." }
```

The player's save holds `{ "cardId": { "xp": 23, "trinkets": ["trk_long_forecast"] } }`. In a match, the server sends each side's active Trinket ids with the draft, so replays rebuild them.

---

## 2. The Collection log

One screen, **Collection**, reached from the park menu (a tree stump with a scrapbook on it). Four tabs:

| Tab | What | Today |
|---|---|---|
| **Pieces** | Piece sets, and single pieces from sets | 3 sets (classic, tournament, pigeon) |
| **Boards** | Board themes and move effects | 3 boards, 3 effects |
| **Pigeons** | Avatar parts: feathers, hats, items, frames; Gerald's companion skins (`companion:gerald_<id>`, chosen in Settings > Looks) | none yet (see `docs/pigeon-avatars-plan.md`) |
| **Items** | Trinkets, story relics seen, card titles, keepsakes (story trophies like Wren's crayon) | none |

Each entry shows: the item, its name, a one-line flavour text in Viktor's voice, its rarity, and **how to get it** (shown even when locked, except secret items, which show "???").

### 2.1 Rarity

| Rarity | How hard | Look on the card |
|---|---|---|
| Common | Unlocked by normal play | Plain |
| Rare | A milestone (a Tower clear, 1400 rating) | Blue border |
| Epic | A hard achievement or a full set | Purple border |
| Mythic | Uber-rare (section 4) | Animated gold border |

### 2.2 How items are found

| Source | Examples |
|---|---|
| **Story** | Each Tower clear gives its theme set: Tower 1 gives the Crayon pieces and Wren's Playroom board. Bosses drop a single piece (the Prodigy's King). Events and the Roost give pigeon parts and Trinkets. |
| **Achievements** | Each achievement can carry a reward id. Existing ones get rewards too: Knightmare gives a Knight piece, Photo Finish gives a stopwatch item. |
| **Play** | A small reward every 10 finished games (anti-farming rules from 1.1 apply), rank tiers from the GDD table (Fledgling: a card frame, City Pigeon: a piece set). |
| **Events** | Seasonal events (Winter Flock in December) with a free event set. Event items come back in later years, so missing one is never permanent. |
| **Collection milestones** | Collecting a whole set or tab gives a bonus item (section 4). |

There are no random drops at first. Every item has one known way to get it. This keeps the log a checklist, not a slot machine.

### 2.3 Data

The catalog is one JSON file (`packages/game-core/data/collection.json`):

```json
{
  "id": "piece:crayon:knight",
  "kind": "piece",
  "set": "crayon",
  "pieceType": "knight",
  "rarity": "rare",
  "name": "Crayon Knight",
  "flavour": "Drawn by Wren. Viktor has chosen not to comment on the horse.",
  "source": { "type": "story", "ref": "tower1_clear" },
  "secret": false
}
```

The player's save is a list of owned ids with the date found. The server keeps the copy that counts, like achievements.

---

## 3. Using collected pieces: your own chess set

Today a player picks one piece set for all pieces. The new **Set builder** lets you pick a set **per piece type**: King, Queen, Rook, Bishop, Knight, Pawn. For example: Crayon Knights, Pigeon Pawns, Classic everything else.

### 3.1 Readability rules

These are hard rules. The builder enforces them and a test checks every set.

1. **Colour is fixed by side, not by set.** Every set must ship White and Black versions that use the shared side colours: White is a light fill with a dark outline, Black is a dark fill with a light outline. A set cannot recolour a side. This keeps White vs Black clear in any mix.
2. **Silhouettes must be standard.** A set is "mixable" only if each piece keeps the classic silhouette landmarks: the King's cross, the Queen's crown points, the Rook's battlements, the Bishop's mitre, the Knight's head, the Pawn's round top. Sets that break this (a future joke set) can only be used whole.
3. **Contrast check.** Every piece in every set passes `node game/scripts/contrast-audit.cjs` on every board theme, at phone size. A set that fails on one board is not offered with that board.
4. **One set per type.** Both of your Knights use the same set. No mixing inside a type.
5. **Opponent's view.** By default you see your opponent's pieces in their chosen look. Settings has "Show both sides in my set" for anyone who finds a mix hard to read. This is local only.
6. **Modifier states win.** Frozen, infected, invisible to you, and other modifier overlays draw on top of any set, the same way on all sets.

### 3.2 Data

```json
{ "pieces": { "king": "classic", "queen": "classic", "rook": "pigeon", "bishop": "classic", "knight": "crayon", "pawn": "pigeon" }, "board": "park", "move": "feathers" }
```

`normalizeSkins` grows to accept this shape. An old single `pieces: "pigeon"` value still works and means all six types. An id the player does not own falls back to `classic` on the server.

---

## 4. Uber-rare (Mythic) skins

A few items are meant to be rare and worth showing off. They are free, but hard.

- About 1 Mythic item per 10 achievements. Each is tied to one very hard goal or a full collection.
- Mythic items have an animated touch (a shimmer, a slow sparkle) that switches off with Reduce Motion.
- Mythic items still follow every readability rule in 3.1.
- The Collection shows "Held by X% of players" for Rare and above, from the server's counts.

First Mythic items:

| Item | Kind | How to get it |
|---|---|---|
| **Gilded Gerald** | Board (gold statue in the corner) | Collect every board theme |
| **The Ink Murmuration** | Full piece set from the characters sheet | Beat all five Tower bosses |
| **House Parchment** | Full piece set from the characters sheet | Reach Mastery 5 on 10 cards |
| **The Crumb Crown** | Pigeon hat | Unlock every achievement in the Modifiers category |
| **Viktor's Monocle** | Pigeon face item | Clear a Tower with Madness at 100 the whole final floor |
| **Feather Storm** | Move effect | Collect 100 items |

**Server data for "all five Towers on high Madness" (Dec 2026).** No reward uses it yet; it is ready for a later Mythic goal.

- Each account's `story_progress` row keeps `bestMadness`: per Tower, the highest Madness it was cleared at on a server-checked run. A clear's Madness is the lowest Madness of any boss match in that run (`clearMadness` in `story/verify.ts`), the same "whole final floor" rule as Viktor's Monocle. Only runs the server replayed count; a browser can't set it. `GET /api/story/progress` returns it.
- Story match proofs carry card rules versions (`proof.rules`), so a run that spans a card rules change still replays on the server. See `docs/replays.md`.
- The achievements stats feed carries `towersMadnessFloor`: the lowest of the five values, 0 until all five Towers have a checked clear. "All five Towers cleared at Madness X or more" is a `stat` check on `towersMadnessFloor` with goal X. It is a server-only stat, so a browser's copy never counts.
- Older rows have no `bestMadness` and start empty. Clears from before this change do not count, since their Madness was never recorded; the next checked clear of each Tower fills it in.

---

## 5. The pigeon avatar

The full plan is `docs/pigeon-avatars-plan.md`: one pose, layered parts in slots, cosmetic only. This doc only adds how parts are unlocked.

The owner's three parts map to existing slots:

| Owner's part | Slot | Starting parts | Unlocked by |
|---|---|---|---|
| Feathers | Body (order 20) | Rock dove, slate | Story clears, rank tiers, events |
| Hat | Head (order 70) | Beanie | Achievements, story events |
| Item | Held (order 80) | Baguette | Boss drops, achievements |

Other slots from the plan (frame, outfit, neck, eyes, face, and an avatar companion slot, which is not the `companion` item kind for Gerald's skins) come later, using the same unlock sources. Every part is a Collection entry under **Pigeons**. The avatar shows in chat, the friends list, the turn line and the opponent intro.

The saved avatar is a small JSON object of slot to part id, checked against owned ids on the server:

```json
{ "body": "feathers_slate", "head": "hat_beanie", "held": "item_baguette" }
```

---

## 6. New achievements

Two new categories: **Mastery** and **Collection**. Same style as `achievements/data.ts`: pun names, short goals, `where` scopes, `secret` and `rare` flags. Anti-farming:

- Mastery and Collection achievements read from stats that already follow the XP rules in 1.1, so they cannot be farmed with short games.
- Game-based ones use `SERIOUS` (ranked or Pigeon+) unless they are about Story.
- Games with Trinkets on never count as `ranked` or `strongBot` (1.4).

| ID | Name | Goal | Category | Where | Flags | Reward |
|---|---|---|---|---|---|---|
| `ach_first_level` | Level Up, Coo | Reach Mastery 2 on any card. | mastery | | | Bronze card back |
| `ach_first_master` | Card Shark | Reach Mastery 5 on any card. | mastery | | | Title "Card Shark" |
| `ach_ten_masters` | House Rules | Reach Mastery 5 on 10 cards. | mastery | | rare | House Parchment set (Mythic) |
| `ach_all_categories` | Well Rounded | Reach Mastery 3 on a card from each category. | mastery | | | Hat: graduation cap |
| `ach_first_trinket` | Shiny Thing | Socket your first Trinket. | mastery | | | Item: bottle cap |
| `ach_full_sockets` | Fully Loaded | Win a Story match with a card holding 2 Trinkets. | mastery | Story | | Neck: gold chain |
| `ach_curse_master` | Pact Keeper | Reach Mastery 5 on a curse. | mastery | | | Eyes: suspicious |
| `ach_base_instinct` | Purist | Win 10 ranked games with a Mastery 5 card in your draft. | mastery | Ranked | rare | Frame: plain parchment, gold edge |
| `ach_first_find` | Finders Keepers | Add your first item to the Collection. | collection | | | none (tutorial) |
| `ach_fifty_items` | Magpie Envy | Collect 50 items. | collection | | | Pigeon: pied feathers |
| `ach_hundred_items` | Feather Storm | Collect 100 items. | collection | | rare | Feather Storm effect (Mythic) |
| `ach_full_set` | Complete Set | Collect every piece of one set. | collection | | | Board: matching theme |
| `ach_all_boards` | Floor Plan | Collect every board theme. | collection | | rare | Gilded Gerald (Mythic) |
| `ach_mixed_set` | Mismatched Socks | Win with pieces from 3 different sets. | collection | Ranked, Pigeon+ | | Hat: odd socks |
| `ach_dress_up` | Dressed To Peck | Equip a feather, a hat and an item on your pigeon. | collection | | | Item: tiny trophy |
| `ach_crayon_court` | Fridge Worthy | Win a Story match using the full Crayon set. | collection | Story | secret | Frame: fridge magnet |
| `ach_event_bird` | Seasonal Migrant | Collect an item from an event. | collection | | | Hat: winter beanie |
| `ach_crumb_crown` | Crumb Royalty | Unlock every Modifiers achievement. | collection | | rare | The Crumb Crown (Mythic) |

18 achievements. Each needs a stat or fact, a rule in `rules.ts` and a test, like the existing ones. New stat keys: `masteryMaxLevel`, `masteryLevel5Count`, `masteryCategoriesAt3`, `trinketsSocketed`, `itemsCollected`, `boardsCollected`, `fullSets`, `eventItems`, `avatarSlotsFilled`. A reward is a new optional `reward` field on `AchievementDefinition` (an item id).

---

## 7. Godot notes

- The catalog (`collection.json`), upgrade data (`upgrades.json`), Trinket list (`trinkets.json`) and achievement rewards are JSON from day one. The TS code imports them; Godot reads the same files.
- Trinket rules are code in each engine. Their test cases live in JSON (`trinket-cases.json`: a start position, moves, expected result) so both engines run the same tests.
- Art is referenced by id, never by path. Each engine maps ids to its own art (web: `game/src/skins/`, Godot: SpriteFrames).
- The player's save has a `version` field so it can move to the Godot client unchanged.
- In the 3D board, mixed sets just pick a SpriteFrames per piece type. The readability rules in 3.1 apply to every one of the 8 directions.

---

## 8. Owner decisions (3 Dec 2026)

1. **Casual online:** Trinkets are allowed in casual online games when both players agree. Ranked stays base modifiers only.
2. **Mastery pace:** slower than proposed. Use a skill-XP system where *successful* uses of a card earn more XP than just having it in play. For example, a card that captures, blocks, saves a piece, wins the game or triggers its effect well earns bonus XP. Aim for about 40 games of typical use to reach level 5, fewer for players who use the card well. Anti-farming rules still apply.
3. **Trinket drops:** fixed sources (bosses, achievements) plus some random drops in Story runs.
4. **Mythics:** about 10 at launch.
5. **"Held by X%":** yes, shown on rare items.
6. **Opponent's set:** you see the opponent's mixed set by default, with a setting to show your own instead.
7. **Ranked flair:** Mastery frames and titles show in ranked. They are cosmetic only.
8. **House Parchment and Ink Murmuration:** normal rewards for clearing Towers 4 and 5, not Mythic.
9. **Where to build:** everything on web now, screens included, so friends can use it in playtests. Keep the data formats engine-neutral for the Godot move.

---

## 9. Build plan

Small PRs, each with tests. Game-core first, then UI. Each PR is independent once its dependency is in.

| # | PR | Where | Tests | Needs |
|---|---|---|---|---|
| 1 | Collection catalog JSON + loader, ids for the 9 existing skins | game-core | catalog ids unique, every item has a source, existing skin ids present | |
| 2 | Owned items in the save + server check (unknown or unowned ids fall back) | game-core, server | normalize, ownership fallback | 1 |
| 3 | `reward` field on achievements; unlocking gives the item | game-core | unlock gives item once, no duplicates | 1, 2 |
| 4 | Mastery XP and levels, with anti-farming | game-core | short games give 0, daily cap, levels at thresholds | |
| 5 | Per-type piece sets in `SkinChoice` (old shape still works) | game-core | old value maps to all six, unowned falls back | 2 |
| 6 | Readability test: every set has White and Black, mixable flag, contrast run | game + script | test fails on a missing colour | 5 |
| 7 | Collection screen (4 tabs, locked "how to get it" cards) | web | render test, phone and desktop check | 1, 2 |
| 8 | Set builder screen | web | phone and desktop check, contrast audit | 5, 6 |
| 9 | Avatar parts in the catalog + avatar editor (feathers, hat, item) | game-core, web | slot rules, ownership | 2, avatar plan step 1 |
| 10 | Mastery and Collection achievements (18) | game-core | one test per rule | 3, 4 |
| 11 | Mastery flair on cards (frames, titles) | web | render at each level | 4 |
| 12 | Trinket engine: slots, colours, socketing, sent with the draft | game-core | slot colour rules, replay rebuilds Trinkets | 4 |
| 13 | First 8 Trinkets (one per example card), each with rules-keeper and reviewer checks | game-core | one test file per Trinket | 12 |
| 14 | Trinkets in Story drops + "Upgraded cards" toggle for bots | game-core, web | ranked never gets Trinkets, achievements scope | 12, 13 |
| 15 | Balance harness: Trinket vs base card report | balance | harness runs | 13 |
| 16 | Mythic items + "Held by X%" | server, web | counts, Reduce Motion | 7, 10 |

PRs 1 to 6 and 10 are logic and data only, so they carry over to Godot as JSON and test cases.

---

## 10. Build log

What is built, in build-plan order. Update this as each PR merges.

### Catalog, saves and achievement rewards (plan 1 to 3)

- **Catalog:** `packages/game-core/data/collection.json`, typed and checked by `collection/catalog.ts`. Ids are `<kind>:<name>` (`pieces:classic`, `board:harbour`, `title:knightmare`), or `piece:<set>:<type>` for one piece. Kinds: `pieces`, `piece`, `board`, `move`, `avatar`, `trinket`, `title`, `frame`, `keepsake`, `companion` (Gerald's skins). Each item has a `source` with a `hint` ("how to get it"). `planned: true` marks items whose art is not drawn yet: they show in the Collection but cannot be equipped.
- **Starter items:** the 9 existing skins (3 piece sets, 3 boards, 3 move effects) have source `default`, so everyone owns them.
- **Story items:** each Tower's first clear gives its set (Tower 1 also gives Wren's Playroom board). House Parchment (Tower 4) and The Ink Murmuration (Tower 5) are Epic, not Mythic (owner decision 8). All are `planned` until their art exists.
- **Save:** `collection/save.ts`, `ProgressionSave { version, found }`. `found` holds items from Story, events, play and Mastery, with the date found. Achievement rewards are not stored: they follow from the unlocks (`ownedItems`), which are already synced and judged by the server for online games.
- **Rewards:** `AchievementDefinition.reward` is a catalog id, or a list of them (Big Finish gives a title and a frame). 11 existing achievements give a title, keepsake or frame (Knightmare, Photo Finish, Full Deck, and others). A test checks every reward is a catalog item that names its achievement.
- **Server:** `apps/server/src/progression.ts`. `GET /api/progression` and `POST /api/progression/merge` return `{ save, owned }`. Unknown, starter and achievement ids in a sent save are dropped.
- **Browser:** `game/src/progression.ts` (local copy, Story clear items) and `useProgression.ts` (sync on sign-in, like achievements).

### Mastery XP (plan 4)

Built in `packages/game-core/src/collection/mastery.ts`, following owner decision 2 (skill XP, about 40 games). This replaces the XP table in 1.1.

| Event in one game, per drafted card | XP |
|---|---|
| In your draft in a game that counts | 2 |
| You won | +2 |
| Its effect fired (a match event) at least once. A passive card (no ability) always counts as fired | +1 |
| ...three or more times | +1 |
| You used its ability (per use, up to 2) | +1 |
| One of those uses captured | +2 |
| Most per card per game | 8 (10 for a win with the Modifier of the Week: 8 x 1.25) |

Levels at 0, 15, 45, 90 and 160 XP. Typical use (in play, fires, wins half) is about 4 XP a game, so about 40 games to level 5. Good use (ability captures, wins) hits the 8 cap, about 20 games.

Anti-farming: no XP if either side made fewer than 10 moves, for local (same-screen) games, or for games without a draft. Each card earns at most 24 XP a day. Only 3 friend challenges a day count (all friends together, not per friend: the facts do not name the friend). Each game counts once.

`GameFacts` gained `theirMoves` and `cardUse` (events, ability uses and ability captures per drafted card). The save holds `mastery: { cards: { id: { xp, day, dayXp } }, recentGames, challenges }`. For an account, the server's Mastery is the only one that counts: it judges online games and the bot games the browser sends (the achievements game hook), and it never takes XP from a merge. A guest's Mastery lives in the browser and is not carried into an account on sign-in. Sent bot games keep only real card ids, at most 5, and use data only for those cards. Each effect event counts only for the side whose card made it, so when both players draft the same card each gets the fired bonus only for its own events.

### Trinket engine and first 3 Trinkets (plan 12 and 13, part 1)

- **Data:** Trinkets are catalog items (`kind: "trinket"`, ids `trinket:<name>`) in `collection.json`, with `colour`, `card`, `text` and `effect`. This replaces the separate `trinkets.json` from section 7: one file holds every collectable. Slot overrides are in `packages/game-core/data/upgrades.json`; other cards get their category colour at Mastery 3 and White at Mastery 5 (Asymmetric Armies, category E, gets White in both).
- **Fit:** a slot takes a Trinket of its colour or a White one; a White slot takes any colour. A card-specific Trinket fits only its card.
- **Sockets:** `ProgressionSave.sockets` (card id to slot list). Checked when a match starts: the slot must be open at the card's Mastery level and the Trinket owned (`matchTrinkets`).
- **In a match:** Trinkets ride on the match relics (`state.relics`), so replays and saved bot games rebuild them. Saved bot games now keep their relics (`SavedMatch.relics`), which also fixes resumed games losing them.
- **Where:** Story always brings them. Bot games bring them only with Settings, Gameplay, "Upgraded Cards" (off by default). Ranked never. Casual online by agreement is not built yet.
- **Achievements:** a game where the player brought any Trinket has `upgraded: true` and never counts as `ranked` or `strongBot`.
- **First Trinkets:**

| Trinket | Card | Colour | Effect | Found by |
|---|---|---|---|---|
| Warm Up | YEET (C009) | Blue | Cooldown 6 becomes 5 | Chaos Courier achievement |
| Short Chain | GET OVER HERE! (C011) | Blue | Cooldown 8 becomes 7 | Bread Winner achievement |
| Long Cloak | Invisibility Cloak (D009) | Grey | 10 rounds becomes 12 | Fog Walker achievement |

Both players see each Trinket in the match: the card's expanded view in the modifier panel lists it under the rules, by side. The total change per card is clamped to one step, even if a saved game repeats a Trinket. Practice never brings Trinkets.

Long Forecast (Floor Is Lava) is dropped: the lava preview already shows the whole time, so "2 moves earlier" has nothing to change. Socketing has no screen yet; it comes with the Collection screen.

### Scrapbook screen (plan 7, with Mastery and socketing)

The Collection log is built as the **Scrapbook** screen (`/play/scrapbook`, `game/src/components/Scrapbook/`). "Collection" was already the modifier card vault, so the log took the name from section 2's "tree stump with a scrapbook on it". It opens from the list menu (a Scrapbook tile) and the Park menu's More list; the Park stump art is for the graphic artist.

- Tabs: Pieces, Boards, Pigeons, Items (section 2) and **Cards**.
- Item cards show name, rarity (Common plain border, Rare blue, Epic purple, Mythic gold with a shimmer that Reduce Motion stops), flavour, and when it was found. Locked items have a dashed border and "How to get it". Secret ones show "???". Items whose art is not drawn say "Art coming soon".
- Cards tab: every built card with its Mastery level, an XP bar, and its Trinket slots. Open slots have a menu of owned Trinkets that fit; closed ones say which level opens them. A Trinket moves off any other slot when socketed.
- Checked at 392x800 (touch) and 1300x850, with no sideways scroll; `contrast-audit.cjs` now includes the screen.

### Your own chess set (plan 5, 6 and 8)

- **Data:** `SkinChoice` keeps `pieces` (the base set, which is the King's set and the one changed-army pieces use) and gains an optional `mix` of other sets per type (`{ "knight": "pigeon" }`). The old single-set shape still works and means all six types. `normalizeSkins` drops unknown sets, unknown types and entries equal to the base.
- **Ownership:** `ownedSkins` (game-core) limits a choice to owned items: a set owned whole (`pieces:<set>`) or one type of it (`piece:<set>:<type>`). The server applies it when an account saves its skins; anything not owned falls back to the classic look.
- **Board:** the Phaser board loads every set a side uses and draws each piece in its type's set. Online, the other player's mix shows unless "Show Opponents' Skins" is off (owner decision 6). The promotion picker still shows the base set.
- **Readability:** a test checks every pair of sets: White is a light body with a dark outline, Black the reverse, and any White piece stands at least 3:1 apart from any Black one. `PieceSetPack.mixable: false` marks a set that can only be used whole (none yet).
- **Single-piece sets:** `SINGLE_PIECE_SETS` (game-core `cosmetics/skins.ts`) marks a set that is only one piece, owned only as `piece:<set>:<type>`: Gerald's Crown (`geralds_crown`, the King). It is never the base set and only goes in a mix for its one piece type. It counts as a set for Mismatched Socks (`setsInUse`).
- **Set builder:** in the Scrapbook, Pieces tab, "Your set": one row per piece type with a White and Black preview on the board theme, and a menu of sets the player may use. Changing one row keeps how the others look. Picking a set in Settings sets all six again.

### Mastery and Collection achievements, Mythics, "Held by X%" (plan 10 and 16)

- **Achievements:** the 18 from section 6 plus 4 Mythic goals, in two new sections, Mastery and Collection (63 in all, 60 showing). Changes from section 6:
  - House Rules gives the title "House Rules", not House Parchment (owner decision 8: that set is the Tower 4 reward).
  - Complete Set means a whole piece set beyond the three starter sets.
  - Floor Plan needs every board in the catalog, so it opens once the planned boards exist.
  - Dressed To Peck, Seasonal Migrant and Fridge Worthy wait (`comingSoon`) for the avatar editor, events and the Crayon art. Dressed To Peck is live now (see Pigeon avatar).
  - **Why the rest still wait (checked December 2026):**
    - *Fridge Worthy* needs the Crayon set's art. `pieces:crayon` is `planned`, so nobody can equip it and the game fact `fullCrayon` can never be true. It opens when the graphic artist draws the set and `planned` comes off.
    - *Seasonal Migrant* needs events. There is no event system yet (no event calendar, no event items, nothing sets `eventItems`). Its reward, the Winter Beanie, stays locked with it.
  - *Viktor's Monocle* (Mythic) is granted now, by server-checked Story runs only (see "Server-checked Story runs" below). A browser still may not report it.
  - New: Grand Pigeon (Mastery 5 on 25 cards), King of the Sky (1800 ELO), Century Flock (100 wins), Giant Slayer (beat Magnus 10 times), Scrapbook Keeper (50 achievements).
- **Stats:** `collection/stats.ts` turns the save and owned items into stat keys (`masteryMaxLevel`, `masteryLevel5Count`, `masteryCategoriesAt3`, `masteryCurseAt5`, `trinketsSocketed`, `itemsFound`, `itemsCollected`, `boardsCollected`, `fullSets`, `eventItems`, `avatarSlotsFilled`). A curse is a category B card. All of these stats are server-only for accounts: the server reads them from its own progression store, and a guest's browser applies them locally. Century Flock, Giant Slayer, Full Deck, Big Finish and the unlock-count cards are server-only too, since they give Mythics: a browser's counters, lists and unlocks for them are never merged. Bot games the server receives still count; a game counted only in the browser (for example while the server could not be reached) does not. Floor Plan counts boards that are not achievement rewards.
- **Game facts:** `maxTrinketsOnCard` (Fully Loaded), `draftMastery` (Purist; the server reads it from the account's Mastery in online games), `setsUsed` (Mismatched Socks), `fullCrayon` (Fridge Worthy).
- **Unlock counts:** a new check type, `unlocks`, counts other unlocked achievements (Crumb Royalty: every Modifiers card; Scrapbook Keeper: 50).
- **Mythics (10):** Gilded Gerald, Feather Storm, The Crumb Crown, Viktor's Monocle (from a server-checked Story run), Golden Baguette, The Pigeon King (title), Moonlit Park, Golden Feathers, Aurora Frame, and the Full Deck frame (now Mythic). Most are `planned` until their art exists.
- **Held by X%:** `GET /api/collection/held` (public, cached 10 minutes) gives the share of players holding each Rare or rarer item. The Scrapbook shows "Held by X% of players" on those cards when the server answers.

### Pigeon avatar (plan 9)

- **The only player avatar (owner decision):** uploaded photo avatars are gone. The menu, profile, match banners, chat, VS intro and Friends all show the player's pigeon. A player who never edited it gets the default pigeon. Bots and story characters keep their own art. The server keeps no photos: it drops `avatarDataUrl` from saved profiles, and old local saves drop it on load.
- **Parts:** avatar items in the catalog, with a `slot` (`body`, `head`, `held`, `neck`, `eyes`). Frames are their own item kind (`frame:`) and go in the `frame` slot (see Avatar frames below). Starter parts: Rock Dove and Slate feathers, Beanie, Baguette. Every other part comes from an achievement (Viktor's Monocle from a server-checked Story run).
- **Art:** 64x64 pixel-art layers in `game/src/assets/avatar/`, one bust facing right, drawn back to front (made by `game/scripts/draw-avatar-parts.py`; prompts in `docs/art/sprite-list.md`). A new part is one PNG named after its id. A test checks every avatar item that is not `planned` has art.
- **Save:** `ProgressionSave.avatar = { parts, at }`. The newest edit wins a merge. Only owned parts show (`shownAvatar`); with no body set, Rock Dove shows.
- **Editor:** Scrapbook, Pigeons tab: a preview and a menu per slot. Profile > Edit profile > Dress your pigeon opens it, and Back returns to the Edit profile tab. Dressed To Peck is live (feathers, hat and item all chosen).
- **Shown to others:** rooms send each account seat's avatar (`RoomSnapshot.avatars`, read by the server from its progression, owned parts only), and the friend list carries each friend's (`Friend.avatar`). Online match banners, the VS intro and the match chat show it. The Friends list shows it next to each name. When no avatar is sent, the default pigeon (Rock Dove) shows.

### Story Trinket drops (plan 14, owner decision 3)

- After a Story match win there is a 1 in 6 chance of a Trinket from the drop pool (`collection/drops.ts`). The roll is seeded from the run seed and the match number, so the same win always gives the same answer. A Trinket already owned turns into 5 Mastery XP for the Trinket's own card (`duplicateDrop`), within the card's 24 XP a day. **Changed from design:** section 1.3 says "a card of your choice"; every drop Trinket fits only its own card, so the XP goes there and no picker is needed. Each drop counts once (its key `drop:<seed>:<match>` joins the Mastery save's recent list). A guest's drops are judged in the browser. An account's come only from a server-checked run (below), which also turns its duplicates into XP.
- Drop pool, all Blue Trinkets (one step each): Slow Motion (Bullet Time 1 to 2 uses a game since its rules version 2 on 8 Dec 2026, 2 to 3 before; it was cooldown 8 to 7 until Bullet Time lost its cooldown), Quick Change (Freaky Friday 7 to 6), Fresh Loaf (Wonderbread 6 to 5), Running Start (Leap Of Faith 5 to 4). Gotta Go Fast (4) is left out: a cooldown Trinket needs a base of 5 or more (section 1.2).
- A browser may still report a Tower's clear pieces, boards and keepsakes, so clears from before server-checked runs (and a guest's) carry into an account. Drops, Viktor's Monocle, Goth Gerald and the clear titles, Gerald skins and frames come only from the server (`serverOnlyClearItem`).
- Freaky Friday now applies the Trinket to the partner piece's cooldown too. Tests check every cooldown Trinket gives its card one less, only for its holder, and that Quick Change also shortens the partner piece's wait.

### Trinkets in casual online games (owner decision 1)

- The Settings toggle "Upgraded Cards" now also covers casual online games. Each player's setting is sent to the room (`room:upgraded`, like skins) and counts only during the draft.
- When the draft ends in a casual room where both seats are accounts with it on, the server adds each player's Trinkets for their own picks, read from that account's sockets, Mastery and items (`matchTrinkets`), never from the browser. They ride on the match relics, so replays keep them (the online replay record now carries `relics`).
- Ranked never gets Trinkets, whatever the settings. Guests never bring them.
- In the draft, a quiet line near the bottom says whether Trinkets come in. Nothing shows when nobody turned it on. Only signed-in players can turn it on in a room.
- Both players see the Trinkets in the online modifier panel (see Mastery flair).

### Mastery flair (plan 11, part)

- `collection/flair.ts`: Bronze frame from Mastery 2, Silver from 4, Gold and a card title at 5. Titles are in `data/upgrades.json` (`titles`); cards not listed get "Master of <card>".
- Shown in the Scrapbook Cards tab, and on your own cards in the modifier panel in bot and Story games ("Mastery 5 · Gold · Lava Lord").
- **Online:** drafted online 1v1 matches have the modifier panel too (beside the board on desktop, the Modifiers tab of the drawer on phones), with "Your Draft" for your own side. Once the draft is over the server sends each account seat's Mastery level per drafted card (`RoomSnapshot.mastery`), so flair shows on both sides, in ranked too (owner decision 7: cosmetic). Casual Trinkets show under each card by side. The frames are text for now; drawn frames are for the graphic artist.

### Server-checked Story runs

For signed-in players the server owns Story rewards (`apps/server/src/storyRuns.ts`). Guests keep local runs as before.

- **Start:** `POST /api/story/runs` (Towers 1 to 5) makes the run: the server picks the seed and keeps the id, map choice, rules version, bonuses and built cards. It also picks a second, secret seed for Trinket drops that the browser never sees, so a player cannot try seeds until one drops what they want. (Guests' local runs still roll drops on the run seed.) One open run per Tower; a new one closes the old. At most 40 runs a day.
- **Sync:** `POST /api/story/runs/:id/sync` with the run's choices, after each match and at the end. Each match choice carries its proof (cards, Trinkets, every action). The server plays the whole run again with `verifyStoryRun` (docs/story/README.md section 11) against the run it started. Choices already checked may not change; a run only grows. A late or repeated sync of choices already checked answers OK and pays nothing new, without replaying. Each account may ask for 20 full checks a minute; past that the answer is "try again later".
- **What it pays, once each:** for every new match, Mastery XP and achievements from game facts read off the replayed board (so Tower Walker counts only checked matches); for every won match, its Trinket drop, or 5 Mastery XP for its card when already owned; at the run's end, Prestige, the Tower clear items on a first clear, and Viktor's Monocle (`monocleEarned`). The account's Story tally (Prestige, runs finished, Towers cleared) is in `story_progress` (`GET /api/story/progress`).
- **Trinkets** in a checked match must be owned and fit an open slot of a card Viktor brought, one per slot. The check covers the whole run at once and is generous, so a run synced late never fails it: Trinkets the run itself drops count as owned, and each card's Mastery may have grown by the most a run's matches could add (13 XP a match).
- **First clears:** a Tower counts as already cleared if a checked run beat it, or the account owns its clear items from before checked runs. So an old local clear does not pay the first-clear Prestige again.
- **Facts** for Story matches are read off the replayed board, with the account's Mastery and its saved skin choice (for Mismatched Socks).
- **Fail safe:** a run that does not check out pays nothing more and is closed. The reply is `{ ok: false, note }` with a friendly line, never an error status; what was already paid stays. An unknown run, or another player's, gets the same reply. A bad request body or a server error also answers `{ ok: false, note, retry: true }`, but decides nothing: the run stays open and the browser sends it again later. The Story screen shows the note under the run header; the run itself carries on.
- **Browser:** signed-in players start runs on the server (a run that cannot be started there is played locally, with a note). After each match and at the run's end the browser sends the choices with each match's proof, and reads the account's saves again when the server pays. Runs started before this, and runs played signed out, stay local: they still pay this device's Prestige, but give no account rewards (a note says so).
- **The browser may no longer** report Story games for achievements and Mastery (`/api/achievements/game` ignores `matchMode: 'story'`), or Story drops and the Monocle in a progression merge. A Tower's clear pieces, boards and keepsakes still merge, so old clears are not lost. Its title (Bird-Approved and the others), Gerald skin (Coo-rporate Gerald) and frame come only from a Tower the server saw cleared: at the end of a checked run, or from the sign-in top-up (`backfill`) for a checked clear. A clear known only by browser-sent items gets none of them; once the player clears that Tower on a checked run, they all arrive. This is a deliberate change (Dec 2026): older clears from before checked runs that were not topped up yet, and a guest's clears brought in on sign-in, now need one checked clear for their title, Gerald skin and frame. Items already owned are never taken away. The Tower boss cards (`ach_tower_1` to `ach_tower_5`) are server-only too, since they also show the Story titles. In the browser, an account's copy drops clear titles, Gerald skins and frames the server did not give, so it never shows what the account does not own.
- **Limit:** the server checks that every move was legal and the result follows, not that the opponent's moves were the bot's own choices.

### Crayon set and Wren's Playroom (Tower 1 reward art)

- **Crayon Set** (`pieces:crayon`, `game/src/skins/crayonArt.ts`): Wren's crayon drawings of the six classic silhouettes, outline drawn twice and scribbled shading. Mixable. White and Black use the shared side colours. `planned` is off, so Fridge Worthy is live (`LIVE_FEATURES.crayonSet`), and the app reports `fullCrayon` when all six types use the Crayon set.
- **Wren's Playroom** (`board:playroom`): drawing paper and peach crayon squares on a purple carpet frame. Every set passes the readability tests on it.
- Sheet: `docs/art/mockups/crayon-set-sheet.png`.

### Mythic boards and move effect (art)

- **Gilded Gerald** (`board:gilded_gerald`): cream and gold squares, a dark gold frame, and a gold statue of Gerald standing outside the frame's bottom right corner (`game/src/assets/boards/gilded-gerald.png`, recoloured from his own sprite). Two glints twinkle on him.
- **Moonlit Park** (`board:moonlit_park`): moonlight and deep blue squares, a crescent moon and three stars above the frame's top right corner.
- **Feather Storm** (`move:feather_storm`): feathers swirl along the path behind the piece and gold flecks burst where it lands, about 350 ms, under the pieces.
- Decorations sit in a strip the frame reserves for them, never over a square or label. Every Mythic animation stops with Reduce Motion. The Settings Looks tab now lists reward packs only once owned (achievement rewards included).
- Mockups: `docs/art/mockups/mythic-boards-phone.png`, `mythic-boards-desk.png`.

### Clockwork set (Tower 2 reward art)

- **Clockwork Set** (`pieces:clockwork`, `game/src/skins/clockworkArt.ts`): wind-up automatons with the classic silhouettes, gear-toothed plinths, rivets, small clock faces and a winding key in the Knight's back. Brass details use the accent colour (`#c08e2c` on White, `#7a5418` on Black), at least 3:1 from the outline. Mixable. A Tower 2 clear reward, not a starter.
- Sheet: `docs/art/mockups/clockwork-set-sheet.png`.

### Trinket and Mastery balance (plan 15)

Harness: `pnpm --filter @pigeon-chess/game-core balance:trinkets` (`src/balance/trinkets.ts`, `scripts/trinket-balance.run.ts`). It plays each Trinket on its card against the base card on the same seeds, and measures Mastery XP per game for every built card. Full numbers are in `docs/balance-report.md` (Trinkets and Mastery).

- **Trinkets:** all 7 are inside the 5-point limit, at depth 1 (400 games each) and depth 2 (60 each; 260 for Fresh Loaf, which looked like +5 on the first 60 and came out +1). Bots use most of these abilities 0 to 3 times a game (Wonderbread 7 to 9 at depth 2), so a one-step cooldown rarely binds. Quick Change is the one that bites when the swap is spammed (+5 score points under forced use). No Trinket numbers changed.
- **Base cards:** at depth 2 Bullet Time (67%), Leap Of Faith (63%) sit above 60% with or without their Trinket, and Freaky Friday is 61% (58% with Quick Change). That is a card-table question, on 60 games.
- **Mastery pace:** typical play earns about 3.9 XP a game, so about 41 games to Mastery 5 (target 40). Cards that fire or have an ability take about 36; skilled play about 29 (20 to 41). Passive cards that never fire take about 55 (owner decision pending, see the report). No XP values changed.
- **Passive cards (owner decision, follow-up):** a card with no ability now counts as fired in every game that counts (`isPassiveCard`, `ABILITY_CARDS` in `collection/mastery.ts`). Passive cards that never fire went from about 54 games to Mastery 5 to about 40; all cards average about 37. Anti-farming and the daily cap are unchanged, and the server uses the same code.
- **Depth-2 recheck (320 games each):** Leap Of Faith is 50% (no change). Freaky Friday was 66%, so its cost went from 2 to 3 (60% in testing). Bullet Time is 74% and cost cannot fix it (66% even at cost 6), so a rule change is proposed to the owner. Trinkets stay as they are until playtests. *Since then: Bullet Time has 2 uses a game instead of a cooldown (59% at depth 2), and Slow Motion gave a third use (docs/balance-report.md). Since Bullet Time's rules version 2 (8 Dec 2026) it has 1 use a game, and Slow Motion gives the second.*
- **Anti-farming:** the 24 a day cap makes Mastery 5 take at least 7 days per card. Games under 10 moves give 0.

### Fungal set and the Glasshouse (Tower 3 reward art)

- **Fungal Set** (`pieces:fungal`, `game/src/skins/fungalArt.ts`): grown, not carved. Classic silhouettes on a mossy mound with root threads: a puffball Pawn, a cut-stump Rook with shelf fungus, a morel Bishop, a Knight with a mane of little mushrooms, a Queen with a cap on each crown point and a King with a gilled cap under his cross. Mushroom details use the accent colour (`#c8603e` on White, `#7a2c20` on Black), at least 3:1 from the outline. Mixable. A Tower 3 clear reward, not a starter.
- **The Glasshouse** (`board:glasshouse`): pale stone `#e2e6da` and damp slate `#4a5e54` squares in a mossy frame. The slate is dark enough that every piece set passes the 3:1 rule on it.
- Sheet: `docs/art/mockups/fungal-set-sheet.png`. In a match: `glasshouse-board-phone.png`, `-desk.png`.

### House Parchment (Tower 4 reward art)

- **House Parchment** (`pieces:house_parchment`, `game/src/skins/parchmentArt.ts`): the White Court from `docs/characters.md`, inked like engravings and standing on a rolled score sheet. King Coo-ward has his crown, cross and ermine cape; Queen Featherine a taller crown of pearls and a lace collar; Bishop Pecksniff a leaning mitre, spectacles and stole; Sir Lance-a-Coo a horse-head helmet and a tiny lance; Lady Roostwell a tower hat and a shield; Private Pecks a round helmet. Each keeps the classic landmark on top. Accents `#b08a3e` on White and `#6e2a24` on Black, at least 3:1 from the outline. Mixable. A Tower 4 clear reward (Epic), not a starter.
- Sheet: `docs/art/mockups/house-parchment-sheet.png`.
- **Hall of Mirrors** (`board:mirror_hall`, Tower 4 clear): pearl `#e6e8ef` and slate `#545a74` squares in a violet-slate frame with a silver border. No cyan or teal, so fog stands out. Every piece set passes 3:1 on both squares.
- **The Ink Murmuration** (`pieces:ink_murmuration`, Tower 5 clear): the Black Flock from `docs/characters.md` in brush ink (`game/src/skins/inkArt.ts`). Each pigeon stands on a pool of ink with three tiny birds lifting off it. The landmarks stay: Coo-lius's laurel, crown and cross, Coo-leopatra's tall crown with a cobra, Friar Tuck-in's mitre over his hood, Sir Pidgeval's horse-head helm and plume, Count Rookula's tower hat and high collar, and Corporal Crumb's spiked helmet. Cream and ink with a plum accent. Every board passes the 3:1 rule. Mockups: `docs/art/mockups/ink-murmuration-boards.png` and `-sheet.png`.
- **ASCII Set** (`pieces:ascii`, free like every pack): each piece is drawn from characters on a 14 by 16 grid (`game/src/skins/asciiArt.ts`), after the owner's ASCII clownfish (`docs/art/feedback/2026-12-03/6-ascii-inspiration.jpg`). A brightness ramp (`: - = + * o 0 8 $ % # @`) shapes the body, lit from the top left, and `| / \ _ ^` trace the edges. White is amber glyphs on cream cells, Black is cyan glyphs on navy cells, each with a solid outline, so the side colours follow 3.1. Mixable.
  - **Motion:** on the board each piece is a sprite sheet of 16 frames (`asciiCanvas.ts`, glyphs copied from a cached atlas). A slow wave of glyph changes runs through it and across the board, at 10 fps. The outline, the cells and the edge glyphs never move. A taken piece's characters scatter (300 ms) and the piece that took it re-forms from its own (200 ms). Reduce Motion holds frame 0 and skips both. Phaser stops its clock when the tab is hidden, so the loop stops too.
  - **Cost:** 12 sheets of 512 by 512 (about 12 MB of texture), built one per task on load, and a failed sheet only leaves that piece on the classic stand-in (about 340 ms in total at 4x CPU throttle, never more than one sheet per task). Idle frame rate with 32 ASCII pieces matched the classic set in the same test.
  - Mockups: `docs/art/mockups/ascii-set-sheet.png`, `-phone.png`, `-desktop.png`, `-2v1.png`, `-capture.png` and `-capture.webm`.
- **Terminal** (`board:terminal`, free): a dark green-grey and near-black grid in a black frame with a phosphor-green border. One still image puts faint characters (`. : - = + * 0 1`) and thin grid lines over the squares, drawn once per board shape. The page's legal-move colour does not show on these squares, so the board sets its own (`legal: '#7dffa8'`, at least 3:1 on both squares, checked by a test). Every piece set passes the 3:1 rule on it. Mockups: `docs/art/mockups/ascii-set-terminal-phone.png`, `-terminal-desktop.png` and `-terminal.webm`.
- **Typed Trail** (`move:ascii_trail`, free): characters print along the path behind the piece, from `.` to `>`, then fade, and `[ ]` close around the landing square. About 300 ms, under the pieces, ringed in the side's outline colour so they read on any square. Skipped with Reduce Motion. It works with every piece set.

### Avatar frames

- **What:** a round badge behind the pigeon: a pale backdrop and a thick ring. Round, so it fits square and round avatar holders. It reads at 24 px in chat and banners, and shows its detail at 96 px and up. Hats can poke out over the top of the ring.
- **Items:** every `frame:` item can be worn in the avatar's `frame` slot (`fitsAvatarSlot` in `collection/avatar.ts`). The Skins page has a Frame menu under Your pigeon. The Scrapbook lists them on the "Titles and frames" page, with a picture.
- **The 14 frames:** Bronze (Level Up, Coo), Complete Set, Fridge Magnet (secret), Gold-edged Parchment (Purist), Full Deck (Mythic), Aurora (Mythic, Scrapbook Keeper), one per Tower clear (Crayon, Clockwork, Garden, Mirror, Ink), Climber's Frame (Ladder Climber, 1400 ELO), City Master Frame (City Master, 1600 ELO) and the Graduate Frame (the Coach's graduation match, either track).
- **Unlocks are server-checked:** achievement frames follow from the server's unlocks (ELO is a server stat), Tower frames from checked Story clears, and the Graduate frame from the graduation match the server sees. A Tower frame needs a clear the server saw; a clear known only by browser-sent items does not get one. A browser may never report a frame itself. Guests who graduated before frames existed get the Graduate Frame on load, as accounts do on sign-in.
- **Breadcrumb Bloom** (`frame:breadcrumb_bloom`, Mythic): a toasted crust ring with a small cloud of crumbs rising at the upper left, clear of the pigeon's head. The art is in, and the server grants it with the secret achievement that gives it (`docs/design/tactical-nuke.md` section 5). Mockup: `docs/art/mockups/avatar-frame-breadcrumb-bloom.png`.
- **Motion:** the two Mythic frames glow slowly on big avatars (64 px and up: the editor, Scrapbook and profile). Small ones in chat, banners and Friends stay still. Reduce Motion stops it.
- **Art:** `game/scripts/draw-avatar-frames.py` writes `game/src/assets/avatar-frames/<name>.png`. Mockups: `docs/art/mockups/avatar-frames.png`, `avatar-frames-skins-phone.png`, `avatar-frames-scrapbook-phone.png`.

### Uber-rare skins

Three Mythic rewards for the hardest collections. Each is an achievement reward, so the server grants it from its own unlocks. All three goals read server-only stats (`mythicsHeld`, `framesHeld`, `pigeonPageHeld` in `collection/stats.ts`), and all three are mega-rare, so they post to the Discord feed. Locked cards in the Scrapbook say what to do ("Hold 10 Mythic items").

- **Phosphor Set** (`pieces:phosphor`, Mythic Hoard: hold 10 Mythic items). The ASCII Set on an old monitor. Its characters roll through amber, green and cyan in bands, one full cycle per loop, with faint scanlines over the cells. White is a pale screen with dark glyphs, Black a dark screen with bright ones, so the sides read apart. It reuses the ASCII sheets (`renderAsciiSheet` with a set id, one glyph atlas per band), so the cost is the same as the ASCII Set. On the Terminal board a soft scanline rolls down the board (CSS, only a transform animates). Reduce Motion holds frame 0 and hides the rolling line. Menus show it still, in green.
- **Prism Feathers** (`avatar:prism_feathers`, Hall of Frames: collect every avatar frame). Pearly feathers with a soft rainbow. On big avatars the colour sways between pink and gold-green. It never reaches cyan or teal, which mean fog.
- **The Halo** (`avatar:halo`, Fully Feathered: fill the Pigeon parts page of the Scrapbook, every avatar part except the Coach's whistles, the Halo itself and parts that cannot be got yet, like the event hat). A gold ring over the head that glows on big avatars.
- Mythics are now 13: about 10 from launch plus these 3.
- Breadcrumb Bloom (Mythic frame, from the secret Big Finish card) makes 14. Its art is in. It does not count toward Hall of Frames until the feature is announced (`UNANNOUNCED_ACHIEVEMENTS`).
- Mockups: `docs/art/mockups/uber-rare-phosphor-phone.png`, `-phosphor-desk.png`, `-phosphor-loop.png` (four moments of the loop), `uber-rare-pigeon.png` and `uber-rare-scrapbook-locked.png`.
