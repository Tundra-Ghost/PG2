# 2. Rules spec

This doc tells you how to rebuild the rules in GDScript. It covers plain chess, the turn pipeline, how modifiers hook in, events, randomness, hidden information, the draft and the bots. It ends with every modifier by id, with links to its code and its bible entry.

**Source of truth.** The TypeScript in `packages/game-core/src/` is the reference. When this doc and the code disagree, the code wins, and this doc should be fixed. The design intent of each card is in [modifier-bible.md](../modifier-bible.md). Do not copy the bible into the Godot repo; link to it.

**Parity.** Every rule here is tested by the conformance vectors in [06-testing-ci-and-migration.md](06-testing-ci-and-migration.md). A port is done when the Godot rules pass every vector.

## 2.1 The state

`GameState` (`engine/types.ts`) is the whole match. The GDScript port keeps the same fields and names in snake_case, so vectors and wire data map one to one.

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Match id |
| `board` | `{files, ranks}` or unset | Unset means 8 by 8. 2v1 uses wider boards, up to file `l`. |
| `seats` | `SeatModel` or unset | 2v1 only. Its presence is the 2v1 flag. |
| `pieces` | map square to `Piece` | One piece per square. **Insertion order matters** (cards pick randomly from lists built in this order); see 1.4. |
| `tiles` | map square to `TileState` | Tile effects, vents, void, swamp, storm, statue, barriers, portals, tide, crop circles, ice |
| `turn` | `white` or `black` | Side to move (in 2v1, the team of the seat to move) |
| `turnNumber` | int | Plies played, passes and skips included |
| `activeModifiers` | `ModifierInstance[]` | Drafted cards, each with `sourceColor` (who drafted it) and `activeFor` |
| `modifierState` | map id to any | Each card's private state. Must stay plain JSON. |
| `moveHistory` | `MoveRecord[]` | Move, piece moved, piece captured, notation, `hidden` |
| `eventHistory` | `GameEvent[]` | Card events (2.6) |
| `status` | `draft`, `active`, `checkmate`, `draw`, `resigned`, `abandoned`, `timeout` | |
| `drawReason` | `stalemate`, `50-move`, `threefold`, `insufficient`, `agreement`, `timeout-insufficient` | |
| `resignedBy`, `timedOut` | color | |
| `flags` | en passant square, castling rights, half-move clock, full-move number | As in FEN |
| `positionHistory` | map key to count | For threefold repetition. Keys from `positionKey` (2.3). |
| `prngSeed`, `prngState` | int32 (signed) | Seeded randomness (2.7). Store the state exactly as `prngStep` returns it; it is negative about half the time. Do not normalise to unsigned. |
| `madnessMeter` | 0 to 100 | Story Madness |
| `tempoTokens`, `mercTokens` | per color | MOD-C007 and MOD-E008 |
| `ownMoves` | per color | Moves each side made (moves, abilities, passes, skips) |
| `relics`, `relicsUsed` | per color | Story relics and Trinkets in a match (2.10) |

`Piece` has a stable `id`, `type`, `color`, `square`, optional `seat` (2v1), `cooldowns` (per card), `abilityCooldowns`, and flags set by cards: `isGhost`, `isBerserker`, `isPacifist`, `isRealKing`, `isAmazon`, `isTouched`, `isShielded`, `isDoubting`, `isTraitor`, `hasPromotionChain`, `isFlying`, `bannedEP`.

Piece types: the six standard ones plus `pigeon` (E001), `chancellor` (E004), `archbishop` (E010), `elephant` (E020), `camel` (E011), `nightrider` (E019), `egg` (E016), `cannon` (E013), `grasshopper` (E012), `bodyguard` (E017), `royal_guard` (E003). Move patterns are in `engine/moveGenerator.ts`.

Quiet knight jumps (`hasQuietJump`): the Amazon (E009), the Archbishop (E010) and the Chancellor (E004), each from its card's rules version 2, jump like a knight only to an empty square. The jump never captures, never gives check and attacks nothing (so it does not stop castling through that square), and under fog it lands only on a square the mover can see. Their other moves capture as usual. Rules version 1 games keep the capturing jump.

Bullet Time (C016) counts uses per side: 1 a game from rules version 2 (2 on version 1), plus the Slow Motion Trinket's one. A Story boss grant (Second Hand) has no limit.

`Move` has `from`, `to`, `playerColor`, and optional `promotion`, `isCastle`, `isEnPassant`, `ability` (card id), `extraTurn` (C007), `dropType` (E008), `timedOut` (B009), `revive` (2v1), `spoiler` (D019).

**Piece ids are random UUIDs** (`ChessEngine.ts` `makePiece`). Do not compare ids across engines. Vectors compare by square, type and colour.

**Copy on write.** The TS engine never mutates a state it was given. It clones (`cloneState`) and returns a new one. Keep this in GDScript: use `duplicate(true)` on the state Dictionary, or a `GameState` class with a `clone()` method. Bugs from shared state are the most likely port bugs.

## 2.2 Plain chess

| Rule | Where | Notes |
|---|---|---|
| Start position | `ChessEngine.ts` `buildInitialPieces` | Standard. Puzzles and 2v1 set up their own. |
| Move generation | `engine/moveGenerator.ts` | Pseudo-legal moves per piece, fairy pieces, board shape, void squares, barriers |
| Validation | `engine/moveValidator.ts` | Piece legality, modifier blocks, self-check against the move after `onPreMoveApply` |
| Castling | `moveGenerator.ts`, `gameLoop.ts` `buildMove` | Standard rights. Cards can block it (frozen home rows). No castling in 2v1. |
| En passant | same | `flags.enPassantSquare`. C008 can bank one. |
| Promotion | `gameLoop.ts` `getValidPromotionTypes` | Queen, rook, bishop, knight. The board asks the player (promotion picker). |
| Check, mate, stalemate | `gameLoop.ts` `isCheckmate`, `isStalemate`, `hasAnyValidMove` | Mate and stalemate use the full pipeline with card blocks, not plain chess. |
| 50-move rule | `seats.ts` `noProgressMoveLimit` | 100 plies of no progress (50 per seat-cycle step in 2v1) |
| Threefold | `gameLoop.ts` `positionKey` | Third time a key is seen |
| Insufficient material | `gameLoop.ts` `isInsufficientMaterial` | K v K, K+minor v K (minor includes pigeon, elephant, camel, egg), K+B v K+B same colour. Not in 2v1. |
| Resign, timeout, agreement | `engine/result.ts` | `resign`, `resignSeat`, `flagOnTime`, `drawByAgreement`, `getWinner` |
| Notation | `gameLoop.ts` `buildNotation`, `abilities.ts` `buildAbilityNotation` | SAN with `+` and `#`, ability notation per card |
| Clocks | `clock/clock.ts` | Bullet 60 s, Blitz 180 s +2, Rapid 600 s +5, untimed |

## 2.3 Position key

Threefold repetition and replays use `positionKey(state)` in `gameLoop.ts`. Port it exactly:

1. Piece tokens `square:colorLetter[seat]symbol`, sorted. Egg symbols add their hatch count.
2. Side to move: `w` or `b`. In 2v1: acting seat, seat, index, and the out seats.
3. Castling rights `KQkq` or `-`.
4. En passant file or `-`.
5. `|g<square>` if Gerald's statue stands (A016).
6. `|b...` for walls and flocks (C018, A009), sorted.

## 2.4 The turn pipeline

One move runs these steps, in this order (`gameLoop.ts` `applyMove` then `applyMoveOnce`):

| Step | What | Hook |
|---|---|---|
| 1 | Turn starts for the side to move. At the end of `beginTurn`, hidden pieces are revealed if they give check, hide a check, or leave the side with no move (`revealIfStuck`). Camouflage rules version 2 also reveals its hidden piece here (and after every move) when an enemy piece its owner can see attacks it. | `onTurnStart` (in `beginTurn`) |
| 2 | If the side still has no valid move: mate (in check) or skip the turn. Two skips in a row is a stalemate draw. | `resolveBlockedTurn` |
| 3 | Turn ready for input. A card may save the game here (C015). Must be safe to run twice. | `onTurnReady` |
| 4 | A card may play the turn instead of the player (B001 YOU DIED) | `takeOverTurn` (in `playTakenOverTurns`) |
| 5 | A story boss may wait for a choice before any move | `bossChoicePending` |
| 6 | Player input becomes a `Move` (`buildMove` sets castle and en passant flags) | |
| 7 | Card blocks | `onPreMoveValidate` |
| 8 | Engine piece legality, then self-check against the rewritten move | `validateMove` |
| 9 | Cards may rewrite the move or state. Abilities skip this unless the card sets `preMoveApplyOnAbilities`. | `onPreMoveApply` |
| 10 | Board update: normal move (`applyMoveInternal`) or ability (`performAbility`) | |
| 11 | Ability cooldowns tick for the mover, and the used ability starts its cooldown | |
| 12 | If something was captured | `onCapture` |
| 13 | If the move promoted | `onPromotion` |
| 14 | After the move. Cards with `postMoveLast` run last (B018). | `onPostMove` |
| 15 | Hidden pieces that used an ability or give check are revealed | |
| 16 | Turn switch, tempo token (C007), 2v1 seat advance and HP check, counters | |
| 17 | Position history, then end checks: mate, stalemate, 50-move, threefold, insufficient material | |
| 18 | The side that just moved ends its turn (the state's `turn` already points to the next side) | `onTurnEnd` |
| 19 | If the game goes on, go to step 1 for the next side. Otherwise run end hooks. | `onMatchEnd` |
| 20 | Notation is built from the final state (for `+` and `#`), and the move is recorded | |

Passing a turn (shooing Gerald, B002) runs `passTurn`: no board change, cooldowns tick, the turn switches, end checks run, then `onTurnEnd` and the next turn start. A pass is refused while in check. `startTurn` runs steps 1 to 4 for turn changes outside a move.

A "free" ability (D012 Flashlight, `AbilitySpec.free`) does not cost the turn: no move record, no counters.

## 2.5 How modifiers hook in

Every card is a `ModifierDefinition` (`modifiers/types.ts`) registered in `modifierRegistry` (`modifiers/registry.ts`, list in `modifiers/index.ts`). All hooks are optional.

| Hook | Returns | Used for |
|---|---|---|
| `onActivate(state)` | state | Match start: place lava, mark a pawn, rebuild an army. Runs once per drafted instance. |
| `onTurnStart(state)` | state | Recurring hazards, picking targets |
| `onTurnReady(state)` | state | Saving the position (C015). Idempotent. |
| `onPreMoveValidate(state, move)` | `{blocked, reason}` | Blocking moves (frozen, Gerald, pacifist) |
| `onPreMoveApply(state, move)` | `{state, move}` | Rewriting a move |
| `onCapture(state, move, captured)` | state | Reactions to captures |
| `onPromotion(state, move)` | state | Keeping flags through promotion |
| `onPostMove(state, move)` | state | Landing effects, cleanup |
| `onTurnEnd(state)` | state | Cooldowns for the side that moved |
| `onMatchEnd(state)` | nothing | End of match |
| `takeOverTurn(state)` | `{state, move}` or null | Playing a move for a side |
| `blocksPass(state)` | reason or null | Forbids passing (a forced capture) |
| `getVisibleSquares(state, color)` | squares or null | Fog |
| `getRevealedSquares(state, color)` | squares | Squares shown through fog |
| `getHiddenPieces(state)` | piece ids | Cloaked pieces. Kings are never hidden. |
| `revealPieces(state, ids)` | state | Unhide after a bump, capture or check |
| `redactState(state, viewer)` | data | Online: remove secrets from this card's `modifierState` |
| `ability` | `AbilitySpec` | Active abilities (2.8) |
| `bossChoicePending`, `onBossChoice`, `scriptedMove` | | Story bosses only |

Other definition fields: `id`, `name`, `category` (A to E), `pointCost` (negative grants budget), `curseRating` (0 to 3), `activeFor`, `draftScope` (`shared` or `owned`), `preMoveApplyOnAbilities`, `postMoveLast`.

**Rules for hooks:**

- **One run per card per event.** If both sides drafted the same owned card, there are two instances in `activeModifiers`, but each hook (except `onActivate`) runs once (`getActiveDefinitions`). The card checks each owner itself with `affectsColor` and `affectsPiece` (`modifiers/owner.ts`).
- **Order is draft order.** Hooks run in the order of `activeModifiers`, except `postMoveLast`. Keep the same order in GDScript, or vectors will differ.
- **Self-check is never skipped.** Even after `onPreMoveApply` rewrites a move.
- **No hook may take the last legal move.** Move-limiting curses go through `modifiers/move-rules.ts`: in check they do not apply, a rule only applies if a legal move keeps it, and when two apply the order is A020, B016, B011, B014, B019, B010, B020.
- **Some cards have no hooks.** The engine, the UI or the bot reads them by id (for example Crab Rave and Zerg Rush in `moveGenerator.ts`, army swaps in `modifiers/army.ts`, Tells in `net/redact.ts`). Search for the card's `MODIFIER_IDS` key when porting.

Shared helpers to port with the hooks: `modifiers/army.ts` (army swaps), `boots.ts`, `captures.ts`, `flow.ts`, `move-rules.ts`, `owner.ts`, `scope.ts`, `timed.ts` (timed board events and previews), `summaries.ts` (card text in the match panel), and in `engine/`: `abilities.ts`, `barriers.ts`, `conveyor.ts`, `elimination.ts`, `hops.ts`, `push.ts`, `statue.ts`, `teleport.ts`, `visibility.ts`, `team.ts`, `seats.ts`.

## 2.6 Events, tied to sides

Cards report what they did with `appendGameEvent(state, event)` (`gameLoop.ts`). A `GameEvent` is:

| Field | Meaning |
|---|---|
| `id` | Random UUID |
| `ply` | The ply it happened on |
| `type` | Always `modifier` |
| `modifierId` | The card (or `ENGINE` for engine events such as a 2v1 revive) |
| `title`, `message` | Feed text |
| `squares` | Squares to animate |
| `color` | The side whose card made it (PR #494) |

**How `color` is set** (`eventSide`, PR #494):

1. If the card names a side, use it. If the card passes `null`, the event is about both sides and has no side (50 First Moves).
2. Else, if only one side drafted the card, it is that side.
3. Else (both drafted it), it is the side whose move or turn ran the hook. The runners mark that side with `asActor`: the mover for `onPreMoveApply`, `onCapture`, `onPromotion`, `onPostMove`; the side ending for `onTurnEnd`; the side to move for `onTurnStart` and `onTurnReady`.
4. Else unset.

Known limit: when both sides own a card and it fires on the opponent's turn, the event goes to the side that moved.

**Why it matters.** Mastery XP counts an ability card as "fired" only from events of the player's own side (`achievements/facts.ts` `gameFacts`, and the balance harness). Cards with no ability (not in `ABILITY_CARDS`) always count as fired once in a game that counts; "fired 3 or more times" still needs real events. Events with no side (old games) count as before.

**In GDScript**, keep `actor` as a field on the rules object, set and restored around each hook call (a `try/finally` becomes "set, call, restore"; GDScript has no exceptions, so just restore after the call). In TS it is a module global. **Never share it between threads:** use one rules instance per thread (the bot search gets its own), or make no rules calls on the main thread while a bot searches. Otherwise events get the wrong side.

The board animates each new event's `squares` in order. The feed shows `title` and `message`. Online, events on squares the viewer could not see arrive as "Something happens out of sight."

## 2.7 Randomness

All randomness is seeded so replays, the server and the client agree.

- **Mulberry32** in `engine/prng.ts`. The state is one signed int32 in `prngState`. Every random draw advances it and stores the new state in the returned game state.
- Bots use `botRandom(state)`: seed, PRNG state and ply mixed, so a replay gets the same bot moves.
- The draft's Random uses `seededRandom(seed)`.

GDScript ints are 64-bit, so 32-bit maths must be masked. A safe port:

```gdscript
# prng.gd
static func u32(x: int) -> int:
    return x & 0xFFFFFFFF

static func i32(x: int) -> int:
    x &= 0xFFFFFFFF
    return x - 0x100000000 if x >= 0x80000000 else x

static func imul(a: int, b: int) -> int:
    # Math.imul without 64-bit overflow: split into 16-bit halves.
    a = u32(a); b = u32(b)
    var lo := (a & 0xFFFF) * (b & 0xFFFF)
    var mid := ((a >> 16) * (b & 0xFFFF) + (a & 0xFFFF) * (b >> 16)) & 0xFFFF
    return i32(lo + (mid << 16))

## Returns [float in 0..1, next_state]
static func step(state: int) -> Array:
    var s := i32(state + 0x6D2B79F5)
    var z := imul(s ^ (u32(s) >> 15), 1 | s)
    z = i32(z + imul(z ^ (u32(z) >> 7), 61 | z)) ^ z
    z = i32(z)
    return [float(u32(z ^ (u32(z) >> 14))) / 4294967296.0, s]

static func pick_index(state: int, length: int) -> Array:
    var r := step(state)
    return [int(floor(r[0] * length)), r[1]]

## seededRandom: a stream of floats from a seed
class Seeded:
    var state: int
    func _init(seed: int) -> void:
        state = i32(seed)
    func next() -> float:
        var r := step(state)
        state = r[1]
        return r[0]

## botRandom: seed, PRNG state and ply mixed
static func bot_random(prng_seed: int, prng_state: int, ply_count: int) -> Seeded:
    return Seeded.new(i32(imul(prng_seed, 0x85ebca6b) ^ prng_state ^ imul(ply_count + 1, 0x9e3779b1)))
```

This port was checked against the TS `prngStep` for several seeds, negative ones included.

Test it first: the vectors include the first 1000 outputs for several seeds.

Never use `randi()` or `randf()` in rules code. Only animation and ambient art may use unseeded randomness.

## 2.8 Active abilities (category C)

An ability is a `Move` with `ability` set to the card id (`engine/abilities.ts`). The player selects a piece, presses the ability button, then picks a target.

| `AbilitySpec` field | Meaning |
|---|---|
| `label`, `hint` | Button text and one line under it |
| `pieceTypes` | Which pieces can use it |
| `cooldown` | Own turns before reuse. 0 still means a one-turn wait. |
| `startsCooldown` | False if this use starts no cooldown (C016 counts uses) |
| `getTargets(state, piece)` | Target squares (self-check filtered by the engine) |
| `entersTarget` | False if the piece acts from a distance (shove, pull) |
| `apply(state, move)` | The effect. Default: move like a normal move. |
| `notation` | Move-list text |
| `getChoices` | Piece types to pick from (sent as `dropType`) |
| `status` | Text in place of "ready", such as a token count |
| `free` | Does not cost the turn (D012) |

UI helpers: `getAbilityOptions(state, square)`, `getAbilityChoices`, `abilityCooldownLeft`. Trinkets can shift cooldowns (`oilCanDelta`, 2.10).

## 2.9 Hidden information

- **Fog.** `engine/visibility.ts` `getVisibleSquares(state, viewer)` combines every fog card's `getVisibleSquares`, then adds `getRevealedSquares`.
- **Hidden pieces.** `getHiddenPieceIds(state, viewer)`. Kings are never hidden. A hidden piece is revealed when it gives check, uses an ability, is bumped into, or when the side to move would otherwise have no move or see a false check (`revealIfStuck`). Camouflage rules version 2: an attack by an enemy piece the owner can see also reveals, checked after every move and at turn start; the owner has one hidden piece at most (one per seat in 2v1), picked at the end of the owner's move once it has stood still for 6 of the owner's moves (4 on version 1; longest still, not attacked, not shielding its King; seeded tie break).
- **Disguises.** Sus, Shell Game and Masquerade show a different piece type to the enemy.
- **Redaction.** `net/redact.ts` `redactForViewer(state, viewer)` builds what one side may know. The server sends only that. Offline, the Godot client must also draw only the redacted view of the human's side, and bots must think on their own view (`engine/bot.ts` `botView`). Full redaction rules are in [01-architecture.md](01-architecture.md#18-online-protocol).

## 2.10 Story-only rules

| Thing | Where | Notes |
|---|---|---|
| Hidden modifiers | `modifierRegistry.registerHidden` | Never drafted or listed (2.13) |
| Boss choices | `engine/bossChoice.ts` | `bossChoicePending`, `onBossChoice`, `scriptedMove`. A replay action `bossChoice` applies a choice. While one waits, no move may be played. |
| Match relics | `engine/relics.ts` | `state.relics[color]` holds relic ids. Once-per-match relics go in `relicsUsed` as `color:relicId`. |
| Trinkets | `collection/trinkets.ts`, `engine/relics.ts` | Trinkets ride on `state.relics` too. Each total is clamped to one step (`MAX_STEP`). Never in ranked. |
| Madness | `madnessMeter` | 0 to 100 |

## 2.11 2v1

Two friends (seats A and B, both White) play one bot (Black) on a 12 by 8 board. Each friend has a 6-file army with 2 kings and 26 HP (material); the bot has 23 pieces (one queen) and 1 king. Friendly fire is off (`engine/seats.ts`, `engine/team.ts`, `modes/twoVsOneSetup.ts`, rules in [docs/modes/2v1.md](../modes/2v1.md)).

- Turn order repeats A, bot, B, bot. `seats.index` points into `order`. A "round" is one cycle.
- Each friend has HP. At 0 HP or with no king a friend goes out and their turns are skipped. A promotion can revive the partner (`move.revive`).
- Team check: if a friend cannot stop a check on their last king, the move passes to the partner (`actingFor`).
- No castling. No insufficient-material draw. A seat with no move is skipped, not stalemated.
- The bot is `modes/twoVsOneBot.ts` `getTwoVsOneBotMove`. It plays a seeded random legal move on 20% of its moves (`TWO_VS_ONE_BOT_SLIP`).

## 2.12 The draft

`draft/rules.ts` holds the caps and conflicts. Port the data as a JSON or `.tres` file, and the checks as code.

| Rule | Value |
|---|---|
| Budget | 8 points (`BUDGET`). Curses have negative cost, so they raise the room left. |
| Max cards | 5 (`MAX_COUNT`) |
| Max per category | 2 (`MAX_PER_CATEGORY`) |
| 2v1 bot seat | budget 12, 6 cards, 3 per category |
| Practice | `unlimited` skips all caps |
| Shared cards | A shared card already drafted by the other side cannot be picked |
| Own conflicts | `OWN_CONFLICTS`: one side cannot hold both (39 pairs) |
| Match conflicts | `MATCH_CONFLICTS`: only one per match, either side (28 pairs) |
| Prerequisites | D006 needs D001 or D010. D011 and D012 need a fog card. D017 needs a timed-event card. D018 needs an opponent card with an ability. |
| Bot never drafts | `HUMAN_ONLY`: C015 |
| Not online | `OFFLINE_ONLY`: B009 |
| 2v1 bans | A005, A008, C015, B009 for every seat. E005 for friends, B006 for the bot. `TWO_VS_ONE_READY` lists cards cleared for 2v1. Balance holds (`TWO_VS_ONE_BALANCE_HOLDS`): C003, D015, E014, C002, E019, C013, E011, C010 not for the bot; E010, D014, D005, E013, D001, D010, D020, D002, D006 not for any seat. |
| Player messages | `pickBlocker()` gives the reason a pick is refused |
| Random | `draft/online.ts` and the client: seeded picks that respect every rule above |
| Story costs | `story/costs.ts`: a run keeps the costs it started with |
| Story Tiers | `story/tiers.ts`: a run keeps the card Tiers it started with (Tower 5 offers draw by Tier) |

The Tower 1 Story draft is 8 points and up to 3 cards (docs/story/README.md).

## 2.13 Bots

| Bot | Function | How it plays |
|---|---|---|
| Egg | `getEggBotMove` | Random legal moves, captures 35% of the time (`EGG_CAPTURE_RATE`) |
| Chick | `getChickBotMove` | Depth 1, material only, blunders 30% (`CHICK_BLUNDER_RATE`) |
| Pigeon | `getPigeonBotMove` | Depth 3 alpha-beta with a time budget, material plus position, optional "lean" style (`DEFAULT_LEAN_MARGIN` 50) |
| Magnus Carl-seed | `engine/magnus.ts` | Deep search. Strongest bot. As the Tower 5 gatekeeper: depth 4, 28% seeded slip. |
| Story opponents | `story/botMove.ts` | Per-NPC style, slips (`botSlipMove`), scripted boss moves |
| 2v1 bot | `modes/twoVsOneBot.ts` | Bot seat in 2v1 |

All bots use `botRandom(state)`, and think on `botView` (they never see hidden pieces). Run bot search on a `WorkerThreadPool` task in Godot, so the frame never stalls. Give it the same time budget as the web (see `game/src/bot/`).

## 2.14 Every modifier

All 100 cards are built and registered, 20 per category. The catalog id and the runtime id are the same string. In code each definition takes its id from `MODIFIER_IDS` in `modifiers/ids.ts`. Card text and costs for the UI are in `modifiers/data.ts`. Costs and curse ratings in the definitions match `data.ts` for every card.

"Hooks" lists the hooks each definition sets, taken from the code. "ability" means it has an `AbilitySpec`. Cost is positive when it spends budget. Scope `shared` means one copy affects both sides.

Watch for stale comments in the TS: the `data.ts` header still says "40 modifiers", some section comments still say "Design cards (not built yet)", and `scope.ts` has a fallback for unbuilt cards that is never reached.

### Category A: Board Mutations

| Id | Name | Cost | Curse | Scope | Hooks | Code | Bible |
|---|---|---|---|---|---|---|---|
| MOD-A001 | The Cordyceptic Spread | 4 | 1 | shared | validate, postMove | [cordyceptic-spread.ts](../../packages/game-core/src/modifiers/definitions/cordyceptic-spread.ts) | [A001](../modifier-bible.md#mod-a001--the-cordyceptic-spread) |
| MOD-A002 | The Floor Is Lava | 3 | 1 | shared | activate, turnStart, postMove | [floor-is-lava.ts](../../packages/game-core/src/modifiers/definitions/floor-is-lava.ts) | [A002](../modifier-bible.md#mod-a002--the-floor-is-lava) |
| MOD-A003 | Vent Tiles | 2 | 0 | shared | activate, postMove | [vent-tiles.ts](../../packages/game-core/src/modifiers/definitions/vent-tiles.ts) | [A003](../modifier-bible.md#mod-a003--vent-tiles) |
| MOD-A004 | Winter Is Coming | 2 | 0 | shared | validate, postMove, turnEnd | [winter-is-coming.ts](../../packages/game-core/src/modifiers/definitions/winter-is-coming.ts) | [A004](../modifier-bible.md#mod-a004--winter-is-coming) |
| MOD-A005 | The Storm Closes In | 3 | 1 | shared | postMove | [storm-closes-in.ts](../../packages/game-core/src/modifiers/definitions/storm-closes-in.ts) | [A005](../modifier-bible.md#mod-a005--the-storm-closes-in) |
| MOD-A006 | This Is My Swamp | 2 | 0 | shared | activate, validate, postMove, turnEnd | [this-is-my-swamp.ts](../../packages/game-core/src/modifiers/definitions/this-is-my-swamp.ts) | [A006](../modifier-bible.md#mod-a006--this-is-my-swamp) |
| MOD-A007 | Gravitational Anomaly | 5 | 2 | shared | postMove | [gravitational-anomaly.ts](../../packages/game-core/src/modifiers/definitions/gravitational-anomaly.ts) | [A007](../modifier-bible.md#mod-a007--gravitational-anomaly) |
| MOD-A008 | Bandersnatch Protocol | 3 | 1 | shared | postMove | [bandersnatch.ts](../../packages/game-core/src/modifiers/definitions/bandersnatch.ts) | [A008](../modifier-bible.md#mod-a008--bandersnatch-protocol) |
| MOD-A009 | The Birds | 2 | 0 | shared | turnStart | [the-birds.ts](../../packages/game-core/src/modifiers/definitions/the-birds.ts) | [A009](../modifier-bible.md#mod-a009--the-birds) |
| MOD-A010 | The Factory Must Grow | 3 | 1 | shared | turnStart | [factory-must-grow.ts](../../packages/game-core/src/modifiers/definitions/factory-must-grow.ts) | [A010](../modifier-bible.md#mod-a010--the-factory-must-grow) |
| MOD-A011 | Thinking With Portals | 2 | 0 | shared | activate, preApply, postMove | [thinking-with-portals.ts](../../packages/game-core/src/modifiers/definitions/thinking-with-portals.ts) | [A011](../modifier-bible.md#mod-a011--thinking-with-portals) |
| MOD-A012 | Let It Go | 3 | 1 | shared | activate, preApply, postMove | [let-it-go.ts](../../packages/game-core/src/modifiers/definitions/let-it-go.ts) | [A012](../modifier-bible.md#mod-a012--let-it-go) |
| MOD-A013 | The Magic Roundabout | 2 | 0 | shared | turnStart | [magic-roundabout.ts](../../packages/game-core/src/modifiers/definitions/magic-roundabout.ts) | [A013](../modifier-bible.md#mod-a013--the-magic-roundabout) |
| MOD-A014 | Minesweeper | 3 | 1 | shared | activate, preApply, postMove, redact | [minesweeper.ts](../../packages/game-core/src/modifiers/definitions/minesweeper.ts) | [A014](../modifier-bible.md#mod-a014--minesweeper) |
| MOD-A015 | The Roomba | 2 | 0 | shared | activate, turnStart | [the-roomba.ts](../../packages/game-core/src/modifiers/definitions/the-roomba.ts) | [A015](../modifier-bible.md#mod-a015--the-roomba) |
| MOD-A016 | Monument To Gerald | 1 | 0 | shared | activate, postMove | [monument-to-gerald.ts](../../packages/game-core/src/modifiers/definitions/monument-to-gerald.ts) | [A016](../modifier-bible.md#mod-a016--monument-to-gerald) |
| MOD-A017 | Tide Goes In, Tide Goes Out | 3 | 1 | shared | turnStart, validate, postMove | [tide.ts](../../packages/game-core/src/modifiers/definitions/tide.ts) | [A017](../modifier-bible.md#mod-a017--tide-goes-in-tide-goes-out) |
| MOD-A018 | Shake It Off | 4 | 2 | shared | turnStart, redact | [shake-it-off.ts](../../packages/game-core/src/modifiers/definitions/shake-it-off.ts) | [A018](../modifier-bible.md#mod-a018--shake-it-off) |
| MOD-A019 | Crop Circles | 2 | 0 | shared | turnStart, validate | [crop-circles.ts](../../packages/game-core/src/modifiers/definitions/crop-circles.ts) | [A019](../modifier-bible.md#mod-a019--crop-circles) |
| MOD-A020 | One Way Street | 2 | 1 | shared | validate, blocksPass | [one-way-street.ts](../../packages/game-core/src/modifiers/definitions/one-way-street.ts) | [A020](../modifier-bible.md#mod-a020--one-way-street) |

### Category B: Cursed

| Id | Name | Cost | Curse | Scope | Hooks | Code | Bible |
|---|---|---|---|---|---|---|---|
| MOD-B001 | YOU DIED | -3 | 3 | owned | takeOver | [you-died.ts](../../packages/game-core/src/modifiers/definitions/you-died.ts) | [B001](../modifier-bible.md#mod-b001--you-died) |
| MOD-B002 | Distracted Piece | -2 | 2 | owned | turnStart, validate, turnEnd | [gerald.ts](../../packages/game-core/src/modifiers/definitions/gerald.ts) | [B002](../modifier-bible.md#mod-b002--distracted-piece) |
| MOD-B003 | No, I Don't Think I Will | -1 | 1 | owned | postMove | [no-i-dont-think-i-will.ts](../../packages/game-core/src/modifiers/definitions/no-i-dont-think-i-will.ts) | [B003](../modifier-bible.md#mod-b003--no-i-dont-think-i-will) |
| MOD-B004 | Heavy Is The Crown | -2 | 2 | owned | validate, postMove, ability | [heavy-is-the-crown.ts](../../packages/game-core/src/modifiers/definitions/heavy-is-the-crown.ts) | [B004](../modifier-bible.md#mod-b004--heavy-is-the-crown) |
| MOD-B005 | 50 First Moves | -2 | 2 | owned | validate, turnEnd | [fifty-first-moves.ts](../../packages/game-core/src/modifiers/definitions/fifty-first-moves.ts) | [B005](../modifier-bible.md#mod-b005--50-first-moves) |
| MOD-B006 | They Were The Traitor | -3 | 3 | owned | turnStart | [traitor.ts](../../packages/game-core/src/modifiers/definitions/traitor.ts) | [B006](../modifier-bible.md#mod-b006--they-were-the-traitor) |
| MOD-B007 | Conscientious Objector | -1 | 1 | owned | activate, validate | [conscientious-objector.ts](../../packages/game-core/src/modifiers/definitions/conscientious-objector.ts) | [B007](../modifier-bible.md#mod-b007--conscientious-objector) |
| MOD-B008 | 7/10 — Too Many Pieces | 0 | 0 | owned | capture, postMove | [reginald-beak.ts](../../packages/game-core/src/modifiers/definitions/reginald-beak.ts) | [B008](../modifier-bible.md#mod-b008--710--too-many-pieces) |
| MOD-B009 | Speedrun Any% | -2 | 2 | owned | validate, postMove | [speedrun.ts](../../packages/game-core/src/modifiers/definitions/speedrun.ts) | [B009](../modifier-bible.md#mod-b009--speedrun-any) |
| MOD-B010 | Main Character Syndrome | -1 | 1 | owned | turnStart, validate, postMove, blocksPass | [main-character-syndrome.ts](../../packages/game-core/src/modifiers/definitions/main-character-syndrome.ts) | [B010](../modifier-bible.md#mod-b010--main-character-syndrome) |
| MOD-B011 | Case Of The Mondays | -1 | 1 | owned | turnStart, validate, blocksPass | [case-of-the-mondays.ts](../../packages/game-core/src/modifiers/definitions/case-of-the-mondays.ts) | [B011](../modifier-bible.md#mod-b011--case-of-the-mondays) |
| MOD-B012 | Bless You | -1 | 1 | owned | preApply, postMove | [bless-you.ts](../../packages/game-core/src/modifiers/definitions/bless-you.ts) | [B012](../modifier-bible.md#mod-b012--bless-you) |
| MOD-B013 | Death And Taxes | -3 | 3 | owned | turnStart, postMove | [death-and-taxes.ts](../../packages/game-core/src/modifiers/definitions/death-and-taxes.ts) | [B013](../modifier-bible.md#mod-b013--death-and-taxes) |
| MOD-B014 | Imposter Syndrome | -2 | 1 | owned | validate, preApply, capture, postMove, blocksPass | [imposter-syndrome.ts](../../packages/game-core/src/modifiers/definitions/imposter-syndrome.ts) | [B014](../modifier-bible.md#mod-b014--imposter-syndrome) |
| MOD-B015 | Commitment Issues | -1 | 1 | owned | validate, postMove, blocksPass | [commitment-issues.ts](../../packages/game-core/src/modifiers/definitions/commitment-issues.ts) | [B015](../modifier-bible.md#mod-b015--commitment-issues) |
| MOD-B016 | Lunch Break | -2 | 2 | owned | turnStart, validate, blocksPass | [lunch-break.ts](../../packages/game-core/src/modifiers/definitions/lunch-break.ts) | [B016](../modifier-bible.md#mod-b016--lunch-break) |
| MOD-B017 | MINE! | -2 | 2 | owned | postMove | [mine.ts](../../packages/game-core/src/modifiers/definitions/mine.ts) | [B017](../modifier-bible.md#mod-b017--mine) |
| MOD-B018 | Rubber Banding | -3 | 2 | owned | preApply, postMove | [rubber-banding.ts](../../packages/game-core/src/modifiers/definitions/rubber-banding.ts) | [B018](../modifier-bible.md#mod-b018--rubber-banding) |
| MOD-B019 | Peer Pressure | -2 | 2 | owned | validate, blocksPass | [peer-pressure.ts](../../packages/game-core/src/modifiers/definitions/peer-pressure.ts) | [B019](../modifier-bible.md#mod-b019--peer-pressure) |
| MOD-B020 | Roll For Initiative | -3 | 3 | owned | turnStart, validate, blocksPass | [roll-for-initiative.ts](../../packages/game-core/src/modifiers/definitions/roll-for-initiative.ts) | [B020](../modifier-bible.md#mod-b020--roll-for-initiative) |

### Category C: Active Abilities

| Id | Name | Cost | Curse | Scope | Hooks | Code | Bible |
|---|---|---|---|---|---|---|---|
| MOD-C001 | I Hereby Declare | 4 | 0 | owned | validate, turnEnd, ability | [no-fly-zone.ts](../../packages/game-core/src/modifiers/definitions/no-fly-zone.ts) | [C001](../modifier-bible.md#mod-c001--i-hereby-declare) |
| MOD-C002 | Forgive Me, For I Have Moved | 3 | 0 | owned | validate, preApply, postMove, revealed, ability | [forgive-me.ts](../../packages/game-core/src/modifiers/definitions/forgive-me.ts) | [C002](../modifier-bible.md#mod-c002--forgive-me-for-i-have-moved) |
| MOD-C003 | Did I Do That? | 3 | 0 | owned | ability | [oops-knight.ts](../../packages/game-core/src/modifiers/definitions/oops-knight.ts) | [C003](../modifier-bible.md#mod-c003--did-i-do-that) |
| MOD-C004 | Retaliatory Swipe | 2 | 0 | owned | ability | [retaliatory-swipe.ts](../../packages/game-core/src/modifiers/definitions/retaliatory-swipe.ts) | [C004](../modifier-bible.md#mod-c004--retaliatory-swipe) |
| MOD-C005 | Quiet Quitting | 5 | 0 | owned | validate, turnEnd, ability | [quiet-quitting.ts](../../packages/game-core/src/modifiers/definitions/quiet-quitting.ts) | [C005](../modifier-bible.md#mod-c005--quiet-quitting) |
| MOD-C006 | FOR THE EMPEROR | 4 | 1 | owned | ability | [for-the-emperor.ts](../../packages/game-core/src/modifiers/definitions/for-the-emperor.ts) | [C006](../modifier-bible.md#mod-c006--for-the-emperor) |
| MOD-C007 | This Is Necessary | 4 | 0 | owned | validate, postMove, ability | [the-snap.ts](../../packages/game-core/src/modifiers/definitions/the-snap.ts) | [C007](../modifier-bible.md#mod-c007--this-is-necessary) |
| MOD-C008 | I've Been Waiting For This | 2 | 0 | owned | postMove, turnEnd, ability | [banked-en-passant.ts](../../packages/game-core/src/modifiers/definitions/banked-en-passant.ts) | [C008](../modifier-bible.md#mod-c008--ive-been-waiting-for-this) |
| MOD-C009 | YEET | 3 | 0 | owned | ability | [yeet.ts](../../packages/game-core/src/modifiers/definitions/yeet.ts) | [C009](../modifier-bible.md#mod-c009--yeet) |
| MOD-C010 | Leap Of Faith | 3 | 0 | owned | ability | [leap-of-faith.ts](../../packages/game-core/src/modifiers/definitions/leap-of-faith.ts) | [C010](../modifier-bible.md#mod-c010--leap-of-faith) |
| MOD-C011 | GET OVER HERE! | 4 | 0 | owned | ability | [get-over-here.ts](../../packages/game-core/src/modifiers/definitions/get-over-here.ts) | [C011](../modifier-bible.md#mod-c011--get-over-here) |
| MOD-C012 | Freaky Friday | 3 | 0 | owned | validate, postMove, ability | [freaky-friday.ts](../../packages/game-core/src/modifiers/definitions/freaky-friday.ts) | [C012](../modifier-bible.md#mod-c012--freaky-friday) |
| MOD-C013 | Wonderbread | 2 | 0 | owned | validate, postMove, turnEnd, ability | [hold-my-bread.ts](../../packages/game-core/src/modifiers/definitions/hold-my-bread.ts) | [C013](../modifier-bible.md#mod-c013--wonderbread) |
| MOD-C014 | Run, Forrest, Run | 2 | 0 | owned | ability | [run-forrest-run.ts](../../packages/game-core/src/modifiers/definitions/run-forrest-run.ts) | [C014](../modifier-bible.md#mod-c014--run-forrest-run) |
| MOD-C015 | Ctrl+Z | 4 | 0 | owned | turnReady, redact | [ctrl-z.ts](../../packages/game-core/src/modifiers/definitions/ctrl-z.ts) | [C015](../modifier-bible.md#mod-c015--ctrlz) |
| MOD-C016 | Bullet Time | 4 | 0 | owned | postMove, ability | [bullet-time.ts](../../packages/game-core/src/modifiers/definitions/bullet-time.ts) | [C016](../modifier-bible.md#mod-c016--bullet-time) |
| MOD-C017 | Get Off My Lawn | 3 | 0 | owned | ability | [get-off-my-lawn.ts](../../packages/game-core/src/modifiers/definitions/get-off-my-lawn.ts) | [C017](../modifier-bible.md#mod-c017--get-off-my-lawn) |
| MOD-C018 | Dirt Hut | 3 | 0 | owned | turnStart, ability | [dirt-hut.ts](../../packages/game-core/src/modifiers/definitions/dirt-hut.ts) | [C018](../modifier-bible.md#mod-c018--dirt-hut) |
| MOD-C019 | Everyone Has A Price | 5 | 0 | owned | ability | [everyone-has-a-price.ts](../../packages/game-core/src/modifiers/definitions/everyone-has-a-price.ts) | [C019](../modifier-bible.md#mod-c019--everyone-has-a-price) |
| MOD-C020 | Gotta Go Fast | 2 | 0 | owned | ability | [gotta-go-fast.ts](../../packages/game-core/src/modifiers/definitions/gotta-go-fast.ts) | [C020](../modifier-bible.md#mod-c020--gotta-go-fast) |

### Category D: Fog of War

| Id | Name | Cost | Curse | Scope | Hooks | Code | Bible |
|---|---|---|---|---|---|---|---|
| MOD-D001 | It's Dark And I'm Scared | 4 | 1 | shared | visible | [dark-and-scared.ts](../../packages/game-core/src/modifiers/definitions/dark-and-scared.ts) | [D001](../modifier-bible.md#mod-d001--its-dark-and-im-scared) |
| MOD-D002 | I'm Literally Right Here | 3 | 0 | owned | activate, validate, capture | [ghosts.ts](../../packages/game-core/src/modifiers/definitions/ghosts.ts) | [D002](../modifier-bible.md#mod-d002--im-literally-right-here) |
| MOD-D003 | What's In The Cloud, Bro | 2 | 0 | shared | capture, postMove, visible | [smoke-cloud.ts](../../packages/game-core/src/modifiers/definitions/smoke-cloud.ts) | [D003](../modifier-bible.md#mod-d003--whats-in-the-cloud-bro) |
| MOD-D004 | Known Unknowns | 2 | 1 | shared | activate, postMove, visible | [known-unknowns.ts](../../packages/game-core/src/modifiers/definitions/known-unknowns.ts) | [D004](../modifier-bible.md#mod-d004--known-unknowns) |
| MOD-D005 | Sus | 3 | 0 | owned | activate, capture, promotion, redact | [sus.ts](../../packages/game-core/src/modifiers/definitions/sus.ts) | [D005](../modifier-bible.md#mod-d005--sus) |
| MOD-D006 | Cat Mode | 1 | 0 | owned | none (helpers read by engine or UI) | [cat-mode.ts](../../packages/game-core/src/modifiers/definitions/cat-mode.ts) | [D006](../modifier-bible.md#mod-d006--cat-mode) |
| MOD-D007 | Recalculating… | 3 | 1 | shared | none (helpers read by engine or UI) | [recalculating.ts](../../packages/game-core/src/modifiers/definitions/recalculating.ts) | [D007](../modifier-bible.md#mod-d007--recalculating) |
| MOD-D008 | Big Beak Is Watching | 2 | 0 | shared | activate, postMove, revealed | [big-beak.ts](../../packages/game-core/src/modifiers/definitions/big-beak.ts) | [D008](../modifier-bible.md#mod-d008--big-beak-is-watching) |
| MOD-D009 | Invisibility Cloak | 3 | 0 | owned | activate, turnStart, capture, promotion, hidden, reveal, redact | [invisibility-cloak.ts](../../packages/game-core/src/modifiers/definitions/invisibility-cloak.ts) | [D009](../modifier-bible.md#mod-d009--invisibility-cloak) |
| MOD-D010 | Night Shift | 3 | 1 | shared | turnStart, visible | [night-shift.ts](../../packages/game-core/src/modifiers/definitions/night-shift.ts) | [D010](../modifier-bible.md#mod-d010--night-shift) |
| MOD-D011 | Footprints | 1 | 0 | owned | postMove | [footprints.ts](../../packages/game-core/src/modifiers/definitions/footprints.ts) | [D011](../modifier-bible.md#mod-d011--footprints) |
| MOD-D012 | Flashlight | 2 | 0 | owned | revealed, ability | [flashlight.ts](../../packages/game-core/src/modifiers/definitions/flashlight.ts) | [D012](../modifier-bible.md#mod-d012--flashlight) |
| MOD-D013 | Poker Face | 1 | 0 | owned | none (helpers read by engine or UI) | [poker-face.ts](../../packages/game-core/src/modifiers/definitions/poker-face.ts) | [D013](../modifier-bible.md#mod-d013--poker-face) |
| MOD-D014 | Shell Game | 5 | 0 | owned | activate, turnStart, postMove, redact | [shell-game.ts](../../packages/game-core/src/modifiers/definitions/shell-game.ts) | [D014](../modifier-bible.md#mod-d014--shell-game) |
| MOD-D015 | Camouflage | 3 | 0 | owned | activate, turnStart, postMove, hidden, reveal, redact | [camouflage.ts](../../packages/game-core/src/modifiers/definitions/camouflage.ts) | [D015](../modifier-bible.md#mod-d015--camouflage) |
| MOD-D016 | Jump Scare | 2 | 1 | shared | turnStart, hidden, reveal | [jump-scare.ts](../../packages/game-core/src/modifiers/definitions/jump-scare.ts) | [D016](../modifier-bible.md#mod-d016--jump-scare) |
| MOD-D017 | Crystal Ball | 1 | 0 | owned | redact | [crystal-ball.ts](../../packages/game-core/src/modifiers/definitions/crystal-ball.ts) | [D017](../modifier-bible.md#mod-d017--crystal-ball) |
| MOD-D018 | Tells | 1 | 0 | owned | none (helpers read by engine or UI) | [tells.ts](../../packages/game-core/src/modifiers/definitions/tells.ts) | [D018](../modifier-bible.md#mod-d018--tells) |
| MOD-D019 | Spoiler Alert | 3 | 1 | shared | validate, preApply, redact | [spoiler-alert.ts](../../packages/game-core/src/modifiers/definitions/spoiler-alert.ts) | [D019](../modifier-bible.md#mod-d019--spoiler-alert) |
| MOD-D020 | Masquerade | 4 | 2 | shared | turnStart | [masquerade.ts](../../packages/game-core/src/modifiers/definitions/masquerade.ts) | [D020](../modifier-bible.md#mod-d020--masquerade) |

### Category E: Asymmetric Armies

| Id | Name | Cost | Curse | Scope | Hooks | Code | Bible |
|---|---|---|---|---|---|---|---|
| MOD-E001 | Hatoful Gambit | 5 | 0 | owned | activate, postMove | [hatoful-gambit.ts](../../packages/game-core/src/modifiers/definitions/hatoful-gambit.ts) | [E001](../modifier-bible.md#mod-e001--hatoful-gambit) |
| MOD-E002 | The Small Council | 3 | 0 | owned | activate | [small-council.ts](../../packages/game-core/src/modifiers/definitions/small-council.ts) | [E002](../modifier-bible.md#mod-e002--the-small-council) |
| MOD-E003 | Yeah, There Are Three Of Them | 3 | 0 | owned | activate | [three-kings.ts](../../packages/game-core/src/modifiers/definitions/three-kings.ts) | [E003](../modifier-bible.md#mod-e003--yeah-there-are-three-of-them) |
| MOD-E004 | Equivalent Exchange | 5 | 0 | owned | activate | [chancellor.ts](../../packages/game-core/src/modifiers/definitions/chancellor.ts) | [E004](../modifier-bible.md#mod-e004--equivalent-exchange) |
| MOD-E005 | Twin Telepathy | 2 | 0 | shared | postMove | [twin-telepathy.ts](../../packages/game-core/src/modifiers/definitions/twin-telepathy.ts) | [E005](../modifier-bible.md#mod-e005--twin-telepathy) |
| MOD-E006 | BOY. | 4 | 0 | owned | activate, capture, promotion | [berserker.ts](../../packages/game-core/src/modifiers/definitions/berserker.ts) | [E006](../modifier-bible.md#mod-e006--boy) |
| MOD-E007 | Reject Queen, Embrace Knight | 2 | 1 | owned | validate, capture, promotion | [reject-queen.ts](../../packages/game-core/src/modifiers/definitions/reject-queen.ts) | [E007](../modifier-bible.md#mod-e007--reject-queen-embrace-knight) |
| MOD-E008 | Moneyball | 6 | 0 | owned | validate, capture, ability | [moneyball.ts](../../packages/game-core/src/modifiers/definitions/moneyball.ts) | [E008](../modifier-bible.md#mod-e008--moneyball) |
| MOD-E009 | Slay Queen | 6 | 0 | owned | activate | [slay-queen.ts](../../packages/game-core/src/modifiers/definitions/slay-queen.ts) | [E009](../modifier-bible.md#mod-e009--slay-queen) |
| MOD-E010 | Holy Knight | 5 | 0 | owned | activate | [holy-knight.ts](../../packages/game-core/src/modifiers/definitions/holy-knight.ts) | [E010](../modifier-bible.md#mod-e010--holy-knight) |
| MOD-E011 | Lawrence Of Arabia | 1 | 0 | owned | activate | [lawrence-of-arabia.ts](../../packages/game-core/src/modifiers/definitions/lawrence-of-arabia.ts) | [E011](../modifier-bible.md#mod-e011--lawrence-of-arabia) |
| MOD-E012 | Hopscotch | 2 | 0 | owned | activate | [hopscotch.ts](../../packages/game-core/src/modifiers/definitions/hopscotch.ts) | [E012](../modifier-bible.md#mod-e012--hopscotch) |
| MOD-E013 | Overseas Hire | 3 | 0 | owned | activate | [overseas-hire.ts](../../packages/game-core/src/modifiers/definitions/overseas-hire.ts) | [E013](../modifier-bible.md#mod-e013--overseas-hire) |
| MOD-E014 | Crab Rave | 3 | 0 | owned | none (helpers read by engine or UI) | [crab-rave.ts](../../packages/game-core/src/modifiers/definitions/crab-rave.ts) | [E014](../modifier-bible.md#mod-e014--crab-rave) |
| MOD-E015 | Stonks | 3 | 0 | owned | activate | [stonks.ts](../../packages/game-core/src/modifiers/definitions/stonks.ts) | [E015](../modifier-bible.md#mod-e015--stonks) |
| MOD-E016 | Hatchery | 4 | 0 | owned | activate, postMove | [hatchery.ts](../../packages/game-core/src/modifiers/definitions/hatchery.ts) | [E016](../modifier-bible.md#mod-e016--hatchery) |
| MOD-E017 | The Bodyguard | 3 | 0 | owned | activate, validate, postMove, ability | [the-bodyguard.ts](../../packages/game-core/src/modifiers/definitions/the-bodyguard.ts) | [E017](../modifier-bible.md#mod-e017--the-bodyguard) |
| MOD-E018 | Zerg Rush | 3 | 0 | owned | none (helpers read by engine or UI) | [zerg-rush.ts](../../packages/game-core/src/modifiers/definitions/zerg-rush.ts) | [E018](../modifier-bible.md#mod-e018--zerg-rush) |
| MOD-E019 | Knight Rider | 4 | 0 | owned | activate | [knight-rider.ts](../../packages/game-core/src/modifiers/definitions/knight-rider.ts) | [E019](../modifier-bible.md#mod-e019--knight-rider) |
| MOD-E020 | Elephant In The Room | -3 | 1 | owned | activate | [elephant-in-the-room.ts](../../packages/game-core/src/modifiers/definitions/elephant-in-the-room.ts) | [E020](../modifier-bible.md#mod-e020--elephant-in-the-room) |

### Story and boss modifiers (hidden)

These are registered with `registerHidden`, so `get()` finds them but they are never drafted or listed. Each story module registers its own when loaded. All cost 0.

| Id | Name | Cat | Code | Design |
|---|---|---|---|---|
| STORY-full-flock | Full Flock | B | [story/fullFlock.ts](../../packages/game-core/src/story/fullFlock.ts) | bible "Secret cards"; Tower 5 only, never in the boss fight |
| BOSS-prodigy | Make-Believe | A | [story/boss/prodigy.ts](../../packages/game-core/src/story/boss/prodigy.ts) | [tower-1.md](../story/tower-1.md) |
| BOSS-prodigy-margaret-early | Margaret Remembers | A | same file | tower-1.md |
| BOSS-archivist | It Is Written | A | [story/boss/archivist.ts](../../packages/game-core/src/story/boss/archivist.ts) | [tower-2.md](../story/tower-2.md) |
| BOSS-archivist-short | Put Back | A | same file | tower-2.md |
| BOSS-groundskeeper | Pruning Season | A | [story/boss/groundskeeper.ts](../../packages/game-core/src/story/boss/groundskeeper.ts) | [tower-3.md](../story/tower-3.md) |
| BOSS-groundskeeper-notebook | Her Plans | A | same file | tower-3.md |
| BOSS-diplomat | Terms | D | [story/boss/diplomat.ts](../../packages/game-core/src/story/boss/diplomat.ts) | [tower-4.md](../story/tower-4.md) |
| BOSS-diplomat-gossip | The Gossip | D | same file (marker) | tower-4.md |
| BOSS-diplomat-dossier | "No" | D | same file (marker) | tower-4.md |
| BOSS-flock | The Vote | E | [story/boss/flock.ts](../../packages/game-core/src/story/boss/flock.ts) | [tower-5.md](../story/tower-5.md) |

## 2.15 Port order for the rules

Port in this order. Each step ends with its vectors green.

1. Types, `prng.gd`, board helpers, `positionKey`. Vectors: PRNG outputs, position keys.
2. Plain chess: move generation, validation, apply, end checks, notation. Vectors: perft counts and full games.
3. The hook pipeline and registry, with no cards. Vectors: plain games still pass.
4. Cards one category at a time, starting with A and B (most hook use), then E (new piece types), then C (abilities), then D (fog and redaction). Each card's vectors come from its TS tests.
5. Draft rules and Random.
6. Bots. Vectors: same position, same seed, same move.
7. Story: relics, Trinkets, boss hooks, then each boss.
8. 2v1.
