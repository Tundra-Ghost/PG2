# Conformance vectors

JSON files that prove another rules engine (the Godot port) plays exactly like game-core. Plan: `docs/godot/06-testing-ci-and-migration.md` 6.2.

## Run it

```
pnpm --filter @pigeon-chess/game-core vectors
```

It writes to `packages/game-core/vectors/` (ignored by git). It takes about 4 minutes. It also runs the test suite, so `recordVector` calls in tests land in `card_cases/`.

Settings (environment):

| Variable | Default | What |
|---|---|---|
| `PG2_VECTORS_OUT` | `packages/game-core/vectors` | Output folder |
| `VECTORS_PLAIN_GAMES` | 200 | Plain games |
| `VECTORS_GAMES_PER_CARD` | 20 | Games per card |
| `VECTORS_MAX_PLIES` | 60 | Actions per game, at most |
| `VECTORS_CARDS` | all | Comma-separated card ids |
| `VECTORS_COMMIT` | `git rev-parse HEAD` | Commit written to the manifest |
| `VECTORS_GZIP` | off | `1` writes `game/*.json.gz` |

The full set is about 180 MB as plain JSON. Ctrl+Z (`MOD-C015`) is 40 MB of it, since it keeps whole past states in its card state. Gzip makes it about ten times smaller.

Everything is seeded. Same commit and settings, same files. The export clears only the files it writes (and `card_cases/`), so other files in the folder are safe. It stops on an unknown card id, on a published perft count game-core does not match, and on two `recordVector` cases with the same name.

## Files

| File | Kind | What |
|---|---|---|
| `manifest.json` | | `format`, `pg2_commit`, `counts` per kind, `files`, `pending` kinds, `options` |
| `prng.json` | `prng` | 20 seeds: `step` is 1000 `[float, nextState]` from `prngStep`; `pick_index` is `[length, index, nextState]` from `prngPickIndex`; `bot_random` is `botRandom` output for given seed, state and history length |
| `position_key.json` | `position_key` | A full `state` and its `key` |
| `perft.json` | `perft` | A `state` (and `fen` for the published ones) and `nodes` per depth from 1. Odd positions come from card games (fairy pieces, wide boards, voids) |
| `game/plain.json`, `game/<card id>.json` | `game` | Seeded bot games (below) |
| `bot.json` | `bot` | A `state`, a `bot` (`egg` or `chick`) and the `move` it picks |
| `draft.json` | `draft` | Online draft steps: `pick` or `finish`, the side, the card, and `ok` or the `error` text. `final` is the draft state after the last step |
| `card_cases/<name>.json` | `card_case` | Scenarios from tests (below) |

Not written yet (listed in the manifest as `pending`): `ability`, `visibility`, `redact`, `replay`, `story_run`, `boss`, `two_vs_one`, `mastery`.

### Perft

Moves are `getLegalMoves` for each piece of the side to move. A promotion counts once per type `getValidPromotionTypes` allows. Abilities, passes and drops do not count.

### States

A `state` is the whole `GameState` as JSON. `pieces` and `tiles` are `[square, value]` arrays in insertion order. Piece ids are renamed: pieces on the board are `p0`, `p1`, ... in order, and any other UUID (captured pieces in the history, event ids, the game id) is `x0`, `x1`, ... in the order met. A `Map` is `{"$map": entries}` and a `Set` is `{"$set": values}`.

### Games

```
{ kind, name, seed, picks: [{id, source_color}], bots: {white, black},
  start, start_state, actions, expected }
```

To replay: take the initial position, set `prngSeed` and `prngState` to `seed`, run `activateDraftModifiers(picks)`, then the engine's `beginTurn` (`chessEngine.beginTurn`, which also runs the turn-ready hooks). Compare with `start`. Then apply each action and compare with its `expected` entry.

Bots take turns: Egg and Chick, swapping colours each game. Card games put the card on White, on Black, then on both, in turn (a shared card is always one pick for White).

An action is `{type: "move", move}` (a Move, abilities included), `{type: "pass"}` or `{type: "shoo"}`.

### Snapshots

`start` is a full snapshot. Each `expected` entry has `ply` and only the fields that changed since the entry before. Lay each over the last to get the full expected state. `events` and `notation` belong to their ply: when missing, they are `[]` and `null`.

| Field | What |
|---|---|
| `position_key`, `turn`, `turn_number`, `status`, `draw_reason`, `flags` | As in `GameState` |
| `pieces` | `[square, type, color, extras?]` in insertion order. `extras` holds every other field set on the piece (seat, flags, `cooldowns`, `abilityCooldowns`), never `id`. Flags set to `false` and empty cooldown objects are left out, and `extras` is left out when empty |
| `tiles` | `[square, tile]` in insertion order |
| `active_modifiers` | `{id, active_for, source_color, source_seat?}` |
| `modifier_state` | Card state, with ids written as squares (below) |
| `events` | This ply's events: `modifier_id`, `title`, `message`, `squares`, `color` |
| `notation` | This ply's move, or null |
| `prng_state`, `tempo_tokens`, `merc_tokens`, `own_moves`, `madness_meter`, `relics_used`, `seats` | As in `GameState` |

Ids in snapshots: a piece on the board at the start of the ply is `@<square>`, the square it stood on then. A piece made during the ply is `@new:<square>`. A piece no longer on the board is `@gone:<n>`: pieces are numbered in the order first seen (the start position in insertion order, then new pieces as they appear), so two pieces never share a name. Any other UUID is `@id`.

### Card cases

A test calls `recordVector(name, state, actions)` (from `modifiers/testHelpers.ts`) with the state before the actions. The file has `state` (as above), `start`, `actions` and `expected` (as in games). The call does nothing to the test; it saves only during the export. Names must be unique across tests.
