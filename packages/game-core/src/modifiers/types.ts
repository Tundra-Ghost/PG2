import type { Color, GameState, ModifierID, Move, Piece, PieceType, Square } from '../engine/types';

export interface PreMoveResult {
  blocked: boolean;
  reason?: string;
}

export interface PreMoveApplyResult {
  state: GameState;
  move: Move;
}

export interface AbilityResult {
  state: GameState;
  /** The piece removed by the ability, if any. Runs onCapture hooks. */
  captured?: Piece;
}

/**
 * An active ability (category C). The player selects a piece, presses the
 * ability button, then picks a target square. It is played as a Move with
 * `ability` set, costs the turn, and then cools down for that piece.
 */
export interface AbilitySpec {
  /** Short button label, such as "Rook move". */
  label: string;
  /** One line shown under the button. */
  hint: string;
  pieceTypes: PieceType[];
  /** Own turns the piece must wait after using it. */
  cooldown: number;
  /**
   * False when this use starts no cooldown (MOD-C016 counts uses instead, but
   * a Story boss grant still rests its knight). Default true. Note a cooldown
   * of 0 still means a one-turn wait (it rounds up to 1).
   */
  startsCooldown?: (state: GameState, color: Color) => boolean;
  /** Candidate target squares (self-check is filtered by the engine). */
  getTargets: (state: GameState, piece: Piece) => Square[];
  /**
   * False when the target is a piece acted on from a distance (a shove or a
   * pull), so the ability's own piece never enters the target square. Zone
   * cards such as Quiet Quitting then ignore the target. Default true.
   */
  entersTarget?: boolean;
  /** Physical effect. Default: the piece moves to the target like a normal move. */
  apply?: (state: GameState, move: Move) => AbilityResult;
  /** Move-list text. Default: piece letter, from, x or -, to. */
  notation?: (state: GameState, move: Move) => string;
  /** Pieces the player picks from for this target (sent as `move.dropType`). */
  getChoices?: (state: GameState, piece: Piece, to: Square) => PieceType[];
  /** Replaces "ready" on the button, such as a token count. */
  status?: (state: GameState, piece: Piece) => string;
  /**
   * True when using it does not cost the move (MOD-D012 Flashlight): the turn
   * stays, nothing is added to the move list and no move counter ticks. It
   * never counts as a move for stalemate, bots or Commitment Issues.
   */
  free?: boolean;
}

export interface QuirkAbilitySpec extends AbilitySpec {
  /** The Quirk that gives this choice. */
  quirk: string;
  /**
   * Not tied to a piece the player picks: the button always shows in the
   * ability bar, and the move starts from the side's King (Flag It).
   */
  boardWide?: boolean;
  /** Short line for the confirm bar, such as "Flag d4?". */
  confirmText: (state: GameState, move: Move) => string;
}

/**
 * Full 9-hook modifier interface per TDD §4.2.
 * All hooks are optional — only implement what the modifier needs.
 *
 * Turn execution sequence:
 *   onTurnStart → (player input) → onPreMoveValidate → (engine validation)
 *   → onPreMoveApply → (board update) → onCapture → onPromotion
 *   → onPostMove → (check/game-end detection) → onTurnEnd → (emit)
 */
export interface ModifierDefinition {
  id: ModifierID;
  name: string;
  category: 'A' | 'B' | 'C' | 'D' | 'E';
  pointCost: number;       // negative = grants budget (curse)
  curseRating: 0 | 1 | 2 | 3;
  activeFor: Color | 'both';
  draftScope?: 'shared' | 'owned';
  ability?: AbilitySpec;
  /**
   * An in-match choice only a Quirk gives (docs/design/modifier-upgrades.md 6.3):
   * Flag It and Carrier Pigeon. It is played as an ability move,
   * so the server checks it and replays keep it, but only the side that
   * brought `quirk` can use it. Never counts as an ability card in the draft.
   */
  quirkAbility?: QuirkAbilitySpec;

  /** Called once when modifier is selected in the draft. */
  onActivate?: (state: GameState) => GameState;

  /** Called at the start of each turn (before player input). */
  onTurnStart?: (state: GameState) => GameState;

  /** Called during move validation — can block a move. */
  onPreMoveValidate?: (state: GameState, move: Move) => PreMoveResult;

  /**
   * Called once a turn is ready for input: after onTurnStart and any skipped
   * turns, before a takeover plays (MOD-C015 saves the game here). It can run
   * twice for one turn (a reload), so it must not change anything the second time.
   */
  onTurnReady?: (state: GameState) => GameState;

  /**
   * Called once a move's record is in moveHistory, at the very end of a move. onTurnReady
   * runs before that (for the next side's turn), so a card that saved the game there can
   * complete the save with the record here (MOD-C015).
   */
  onMoveRecorded?: (state: GameState) => GameState;

  /** Called after validation, before board update — can mutate the move. */
  onPreMoveApply?: (state: GameState, move: Move) => PreMoveApplyResult;

  /**
   * Ability moves skip onPreMoveApply. Set this for a card whose onPreMoveApply
   * must also see them (Spoiler Alert stores the mark sent with any move).
   */
  preMoveApplyOnAbilities?: boolean;

  /** Called after a capture occurs (state is post-move). */
  onCapture?: (state: GameState, move: Move, captured: Piece) => GameState;

  /** Called after a promotion occurs (state is post-move). */
  onPromotion?: (state: GameState, move: Move) => GameState;

  /** Called after the move is applied to the board. */
  onPostMove?: (state: GameState, move: Move) => GameState;

  /** Run this card's onPostMove after every other card's, whatever the draft order (MOD-B018). */
  postMoveLast?: boolean | ((state: GameState) => boolean);

  /**
   * A board event (The Storm, Gravity): pieces its onPostMove removes belong to
   * nobody. They reset their owner's capture streak but never count for the mover.
   */
  streakNeutral?: boolean;

  /**
   * Return a reason when the side to move may not spend its turn without a
   * move (shooing Gerald), such as a forced capture. Null allows it.
   */
  blocksPass?: (state: GameState) => string | null;

  /** Called at the end of a turn, after game-end detection. */
  onTurnEnd?: (state: GameState) => GameState;

  /**
   * Called once the side to move is known and its turn has begun. Return a
   * move to play for that side instead of waiting for input (MOD-B001), with
   * the state it should be played from (PRNG advanced, events added).
   */
  takeOverTurn?: (state: GameState) => { state: GameState; move: Move } | null;

  /**
   * Story bosses (engine/bossChoice.ts): a choice the match waits for before
   * the side to move may play, e.g. the Archivist writing his Script. Null
   * when nothing is waiting. While one waits, no move may be played: replays
   * refuse it (replay.ts) and the client applies the choice first. The rules
   * do not block moves themselves, or the engine would read a skipped turn.
   */
  bossChoicePending?: (state: GameState) => BossChoiceRequest | null;

  /**
   * Applies a boss choice (a `bossChoice` replay action). Returns null if the
   * data does not fit what is waiting, so a made-up record never applies.
   */
  onBossChoice?: (state: GameState, data: unknown) => GameState | null;

  /**
   * Story bosses: a move this side must play now if it is legal (a Script).
   * Bots play it instead of searching and never slip on it.
   */
  scriptedMove?: (state: GameState, color: Color) => Move | null;

  /** Called when the match ends (checkmate, draw, abandon). */
  onMatchEnd?: (state: GameState) => void;

  /**
   * Fog-of-war: return the set of squares visible to `color`.
   * Return null to use default full visibility.
   */
  getVisibleSquares?: (state: GameState, color: Color) => Square[] | null;

  /**
   * Fog-of-war: squares shown to `color` even through fog. Added after every
   * fog card has limited the view.
   */
  getRevealedSquares?: (state: GameState, color: Color) => Square[];

  /**
   * Hidden pieces (MOD-D009, MOD-D015): ids of pieces their opponent cannot
   * see. The square looks empty to that opponent. Kings are never hidden.
   */
  getHiddenPieces?: (state: GameState) => string[];

  /** Hidden pieces: show these pieces again (a bump, a capture, a check). */
  revealPieces?: (state: GameState, pieceIds: string[]) => GameState;

  /**
   * Online play (net/redact.ts): return `modifierState[id]` with anything
   * `viewer` may not know removed, such as which enemy piece is hidden or
   * disguised. `state` is the full state. Return undefined to drop the entry.
   */
  redactState?: (state: GameState, viewer: Color) => unknown;
}

/** What a waiting boss choice asks for (engine/bossChoice.ts). */
export interface BossChoiceRequest {
  /** The modifier (boss) that waits. */
  id: ModifierID;
  /** What kind of choice, e.g. 'script'. */
  kind: string;
  /** Who makes it: the boss's bot (computed by the client), or the player. */
  by: 'bot' | 'player';
}
