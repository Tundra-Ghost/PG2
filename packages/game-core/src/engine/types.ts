/** Files a to h on a standard board; wider boards (2v1, #256) go up to l. */
type File = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h' | 'i' | 'j' | 'k' | 'l';
type Rank = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8';
export type Square = `${File}${Rank}`;

export type PieceType =
  | 'king'
  | 'queen'
  | 'rook'
  | 'bishop'
  | 'knight'
  | 'pawn'
  | 'pigeon'       // future: MOD-E001 Hatoful Gambit
  | 'chancellor'   // MOD-E004 Equivalent Exchange
  | 'archbishop'   // MOD-E010 Holy Knight
  | 'elephant'     // MOD-E020 Elephant In The Room
  | 'camel'        // MOD-E011 Lawrence Of Arabia
  | 'nightrider'   // MOD-E019 Knight Rider
  | 'egg'          // MOD-E016 Hatchery: cannot move, hatches into a pigeon
  | 'cannon'       // MOD-E013 Overseas Hire: rook moves, captures over one screen
  | 'grasshopper'  // MOD-E012 Hopscotch: hops one piece along queen lines; v2 also slides like a rook
  | 'bodyguard'    // MOD-E017 The Bodyguard: steps like a King, swaps with it
  | 'royal_guard'; // future: MOD-E003 Royal Guard

export type Color = 'white' | 'black';
/** A player in 2v1 (#256): Friend A, Friend B or the bot. Normal games have no seats. */
export type Seat = 'A' | 'B' | 'bot';

/** The 2v1 turn model (engine/seats.ts). Its presence on a state is the 2v1 mode flag. */
export interface SeatModel {
  /** Turn order, repeated: A, Bot, B, Bot. */
  order: Seat[];
  /** Index in `order` of the seat to move. */
  index: number;
  /** Cycles started, from 1. One cycle is one pass through `order`. "Round" reads this in 2v1. */
  cycle: number;
  /** Seats that are out of the game; their turns are skipped. */
  out: Seat[];
  /**
   * A friend moving in the partner's turn: the partner could not stop a check
   * on this friend's last king, so the move passed to them (2v1 doc, Team check).
   */
  actingFor?: Seat;
}
export type ModifierID = string;
export type TileEffectType = 'lava' | 'infected' | 'frozen';

export interface TileEffect {
  type: TileEffectType;
  turnsRemaining: number;
}

export interface Piece {
  id: string;            // uuid — stable across modifier effects
  type: PieceType;
  color: Color;
  square: Square;
  /** 2v1: the seat that owns this piece. Its colour is that seat's team. */
  seat?: Seat;
  isGhost?: boolean;     // MOD-D002: decoy, never captures or gives check
  isBerserker?: boolean; // future: MOD-E006
  isPacifist?: boolean;  // future: MOD-B007
  isRealKing?: boolean;  // future: MOD-E003
  isAmazon?: boolean;    // MOD-E009: a queen that also moves like a knight
  isTouched?: boolean;   // MOD-B015: touched this turn, so it must move
  isShielded?: boolean;  // MOD-C013: cannot be captured during the opponent's next move
  isDoubting?: boolean;  // MOD-B014: this Queen's next move is one square
  isTraitor?: boolean;   // MOD-B006: warned, defects next turn
  hasPromotionChain?: boolean; // MOD-E007: chain-captures on its next capture
  isFlying?: boolean;    // Story boss "My Horse Can Fly": also moves like a rook
  cooldowns: Record<ModifierID, number>;
  /** Own turns left before each active ability (C cards) can be used again. */
  abilityCooldowns?: Record<ModifierID, number>;
  bannedEP?: Square;     // future: MOD-C008
}

export interface TileState {
  square: Square;
  effects: TileEffect[];
  isVent?: boolean;       // MOD-A003: hidden, unused vent
  ventOpen?: boolean;     // MOD-A003: a vent that has been used; shown to both players and still works
  isVoid?: boolean;       // off the board: storm, walls, flocks, the statue
  isClosed?: boolean;     // never part of the board: puzzle board shapes (also isVoid)
  isSwamp?: boolean;      // future: MOD-A006
  storm?: 'warning' | 'active'; // MOD-A005: warning before a wave, active once consumed (also isVoid)
  isSurveilled?: boolean; // future: MOD-D008
  noFlyZone?: Color;      // future: MOD-C001
  statue?: boolean;       // MOD-A016: Gerald's statue (also isVoid)
  barrier?: Barrier;      // MOD-C018 wall, MOD-A009 flock: timed, also isVoid
  flockWarning?: boolean; // MOD-A009: a flock lands here next round
  portal?: 'blue' | 'orange'; // MOD-A011: a fixed portal
  tide?: 'warning' | 'active'; // MOD-A017: water next round, or water now
  cropCircle?: 'warning' | 'active'; // MOD-A019: a crop circle next round, or now
  ice?: boolean;          // MOD-A012: sliders keep sliding
}

/**
 * A timed blocked square: a Dirt Hut wall (MOD-C018) or a flock of birds
 * (MOD-A009). See engine/barriers.ts.
 */
export interface Barrier {
  /** crayon and ghost: Story House Rules (Crayon Wall, Imaginary Friend). */
  kind: 'wall' | 'flock' | 'hedge' | 'crayon' | 'ghost';
  /** The side that built a wall. Flocks belong to nobody. */
  owner?: Color;
  /** 2v1: the friend who built a wall, so its events count for that friend only. */
  seat?: Seat;
  /** The barrier lifts at the start of the turn with this turnNumber. */
  until: number;
}

export interface CastlingRights {
  kingSide: boolean;
  queenSide: boolean;
}

export interface GameFlags {
  enPassantSquare: Square | null;
  castlingRights: Record<Color, CastlingRights>;
  halfMoveClock: number;
  fullMoveNumber: number;
}

export interface ModifierInstance {
  id: ModifierID;
  name: string;
  activeFor: Color | 'both';
  sourceColor?: Color | null;
  /** 2v1: the seat that drafted it. */
  sourceSeat?: Seat;
}

export interface DraftModifierPick {
  id: ModifierID;
  sourceColor: Color | null;
  /** 2v1: the seat that drafted it. */
  sourceSeat?: Seat;
}

export interface BerserkerChainEvent {
  counter: number;
  from: Square;
  to: Square;
  capturedType: PieceType | null;
}

export interface GameEvent {
  id: string;
  ply: number;
  type: 'modifier';
  modifierId: ModifierID;
  title: string;
  message: string;
  /** Board squares the event happened on, so the board can animate them. */
  squares?: Square[];
  /**
   * The side whose card made it (gameLoop.ts eventSide). Unset when unknown, or in older games.
   * A card may pass null for an event about both sides: it is then stored with no side.
   */
  color?: Color | null;
  /**
   * 2v1: the seat whose card made it (gameLoop.ts eventSeat). Two friends share
   * white, so Mastery credits a friend's card events to that friend only.
   */
  seat?: Seat;
}

export interface MoveRecord {
  move: Move;
  pieceMoved: Piece;
  pieceCaptured?: Piece;
  notation: string;
  /** Online play: a move the receiving player may not see, sent as a blank (net/redact.ts). */
  hidden?: boolean;
}

export type DrawReason = 'stalemate' | '50-move' | 'threefold' | 'insufficient' | 'agreement' | 'timeout-insufficient';

/** The board's size (engine/board.ts). Standard chess is 8 by 8. */
export interface BoardShape {
  files: number;
  ranks: number;
}

import type { StreakState } from './streakView';
import type { MatchNapkins } from './napkins';
import type { MatchBoons } from './boons';

export interface GameState {
  id: string;
  /** Board size. Unset means a standard 8x8 board. */
  board?: BoardShape;
  /** 2v1 only: seats and turn order. `turn` is the team colour of the seat to move. */
  seats?: SeatModel;
  /**
   * 2v1, on a redacted view only: per friend, the HP of their pieces the view
   * leaves out (fogged or hidden). HP bars are public, so a view keeps each
   * friend's real HP and nobody goes out just because their pieces are unseen.
   */
  unseenHP?: Partial<Record<Seat, number>>;
  pieces: Map<Square, Piece>;
  tiles: Map<Square, TileState>;
  turn: Color;
  turnNumber: number;
  activeModifiers: ModifierInstance[];
  modifierState: Record<ModifierID, unknown>;
  moveHistory: MoveRecord[];
  eventHistory: GameEvent[];
  status: 'draft' | 'active' | 'checkmate' | 'draw' | 'resigned' | 'abandoned' | 'timeout';
  drawReason?: DrawReason;
  /** Set when status is 'resigned'. */
  resignedBy?: Color;
  /** Set when status is 'timeout': the side whose clock ran out. */
  timedOut?: Color;
  flags: GameFlags;
  /** FEN-like position keys → occurrence count, used for threefold repetition. */
  positionHistory: Record<string, number>;
  /** Seeded PRNG — seed set at game start, state advances with every random draw. */
  prngSeed: number;
  prngState: number;
  madnessMeter: number;               // 0–100, reserved for modifier system
  tempoTokens: Record<Color, number>; // reserved: MOD-C007
  /**
   * Moves each side has made: piece moves, abilities, passes and skipped
   * turns, extra turns included. Unset until the first move; see ownMovesMade.
   */
  ownMoves?: Record<Color, number>;
  mercTokens: Record<Color, number>;  // reserved: MOD-E008
  /** Story match relics each side brought (engine/relics.ts). Unset in other modes. */
  relics?: Partial<Record<Color, string[]>>;
  /** Once-per-match relics already used, as `color:relicId`. */
  relicsUsed?: string[];
  /** Story Match Napkins (engine/napkins.ts). Unset in other modes. */
  napkins?: MatchNapkins;
  /** Story match Boons each side brought (engine/boons.ts). Unset in other modes. */
  boons?: MatchBoons;
  /** The capture streak (engine/streak.ts). Unset when it is off (Ranked, puzzles, lessons). */
  streak?: StreakState;
  /**
   * Older card rules this game plays under, by card id (engine/rulesVersions.ts).
   * Set only when replaying a game played before a card's rules changed. Unset: current rules.
   */
  rules?: Record<string, number>;
}

export interface Move {
  from: Square;
  to: Square;
  playerColor: Color;
  promotion?: PieceType;
  isCastle?: 'kingside' | 'queenside';
  isEnPassant?: boolean;
  /** Set when the move is an active ability (C cards) instead of a normal move. */
  ability?: ModifierID;
  /** MOD-C007: spend a tempo token so the same side moves again right after. */
  extraTurn?: boolean;
  /** MOD-E008: the piece an ability places on the board (a Moneyball drop). */
  dropType?: PieceType;
  /** MOD-B009: the clock ran out and this is the seeded random move played instead. */
  timedOut?: boolean;
  /** 2v1: this promotion revives the out partner, who gets the promoted piece. */
  revive?: boolean;
  /** MOD-D019: square (before this move) of the mover's own piece they will move next. */
  spoiler?: Square;
  /**
   * MOD-A008 Bandersnatch: the mirror twin's echo, checked with validateMove. It is the card's
   * doing, not the player's choice, so "your move must be X" rules (demands, a touched piece, a
   * Spoiler Alert mark) do not apply to it. Never sent by a player.
   */
  echo?: boolean;
  /**
   * The streak payoff (engine/streak.ts): uses the move to win the game at once.
   * `from` and `to` are the mover's King square.
   */
  nuke?: boolean;
}

export interface ValidationResult {
  valid: boolean;
  reason?: string;
  /** Hidden pieces: the move bumps into a piece its player cannot see (MOD-D009, MOD-D015). */
  bump?: boolean;
}
