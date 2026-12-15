/**
 * The tutorial coach's lessons (docs/design/tutorial-coach.md sections 5 and 6.2).
 *
 * Lessons are data (`data/coach-lessons.json`), so the Godot port can use the
 * same file. A board lesson is one or more stages. Each stage is a small
 * position, maybe with real cards, a few coach lines, and a goal. Chick's
 * replies are scripted, so a lesson always plays out the same.
 *
 * Everything here is pure: the web client plays it, and tests play every
 * lesson's solution to show it reaches its goal.
 */
import lessonsJson from '../../data/coach-lessons.json';
import { chessEngine } from '../engine/ChessEngine';
import { cloneState, passTurn, positionKey } from '../engine/gameLoop';
import { getHiddenPieceIds, getVisibleSquares } from '../engine/visibility';
import { getWinner } from '../engine/result';
import type { Color, GameState, Move, PieceType, Square } from '../engine/types';
import { fromFen } from '../vectors/perft';
import { MODIFIER_IDS } from '../modifiers/ids';
import { isSharedDraftModifier } from '../modifiers/scope';
import { touching } from '../modifiers/definitions/minesweeper';
import { canCtrlZ, ctrlZ } from '../modifiers/definitions/ctrl-z';
import type { CoachTrack, ListTrack } from './save';
import type { ScreenLesson } from './tour';

export type CoachGoal =
  /** A piece (of `piece` type, if given) of the player's stands on `square`. */
  | { type: 'reach'; square: Square; piece?: PieceType }
  /** The enemy piece that started on `square` is gone. */
  | { type: 'capture'; square: Square }
  /** Every square was stood on by the player's `piece` (breadcrumbs). */
  | { type: 'collect'; squares: Square[]; piece?: PieceType }
  /** A pawn promoted. */
  | { type: 'promote' }
  /** The player was in check and is not any more, by the given way if set. */
  | { type: 'escape-check'; way?: 'move' | 'block' | 'capture' }
  /** The player checkmated Chick. */
  | { type: 'mate' }
  /** The game is drawn by threefold repetition (a perpetual check). */
  | { type: 'draw' }
  /** The player used this card's ability. */
  | { type: 'use-ability'; card: string }
  /** The player shooed Gerald. */
  | { type: 'shoo' }
  /** The player's piece that started on `square` is still on the board after `plies` plies. */
  | { type: 'keep'; square: Square; plies: number }
  /** No enemy piece is hidden from the player any more (a bump, a capture...). */
  | { type: 'reveal' }
  /** The player's move bumped into a hidden piece (the move did not happen; it is their turn again). */
  | { type: 'bump' }
  /** The player played one of these moves (castling, en passant). */
  | { type: 'play'; moves: string[] }
  /** Screen tasks (M9): open the panel, read a square, read the feed. Ticked by the screen. */
  | { type: 'read'; tasks: ReadTask[] };

export type ReadTask = 'panel' | 'square' | 'feed';

export interface LessonCard {
  id: string;
  /** Who drafted it. Shared cards always have no owner. */
  owner: Color | null;
}

export interface LessonStage {
  /** Board, side to move, castling and en passant, as in FEN. The player is always White. */
  fen: string;
  seed?: number;
  /**
   * Start partway into a match: this round, White to move, as if each side had made
   * round - 1 moves. Cards that act every Nth move or on set rounds (curses, tides,
   * nights) then act in the lesson's first move or two.
   */
  round?: number;
  /**
   * Real moves played from the position before the lesson starts, White first, in
   * lesson notation. For cards timed by the number of moves played (the storm,
   * gravity): the lesson starts with that history, as a real game would have it.
   */
  before?: string[];
  cards?: LessonCard[];
  /** A card's starting state, so the lesson fits in a few minutes (see applyCardState). */
  cardState?: Record<string, Record<string, unknown>>;
  /** What the coach says before the task. `{tap}` and `{hold}` read right on phones and desktops. */
  lines: string[];
  /**
   * Squares each line points at, by line: a piece pulses, an empty square glows. Squares named in
   * the line ("d4") and the goal's stars or breadcrumbs (when the line says so) are found on their own.
   */
  points?: Square[][];
  /** The goal, one line above the board. */
  goalText: string;
  /** What the Coach says once Start is tapped: the task, in words for the hand ({Tap}). Defaults to the last talk line. */
  task?: string;
  /** Every goal must be met. */
  goals: CoachGoal[];
  /** The player's moves that solve it. Used by Show me and the tests. */
  solution: string[];
  /** Only the solution's moves are taken; anything else is a wrong move. */
  strict?: boolean;
  /** Most player moves before the stage starts over. */
  maxMoves?: number;
  /** A move that loses one of the player's pieces (lava, a mine) is a wrong move. */
  keepPieces?: boolean;
  /** Chick's scripted moves, in order. */
  replies?: string[];
  /** Chick passes instead of moving, so nothing on the board moves but the player's piece (B1). */
  chickStill?: boolean;
  /** Tried in order when a scripted reply is not legal. */
  fallback?: string[];
  /** Lines for particular wrong moves. */
  wrong?: Record<string, string>;
  /** The line for any other wrong move. */
  wrongLine?: string;
  /** The square ringed after two wrong tries. */
  hint: Square;
  /** Said when the stage is done. */
  praise?: string;
}

interface LessonBase {
  id: string;
  track: ListTrack;
  title: string;
  minutes: number;
  optional?: boolean;
  /** Said when the lesson is done. */
  done: string;
}

export interface BoardLesson extends LessonBase {
  kind: 'board';
  stages: LessonStage[];
}

/** M2: draft cards within a budget, on a small draft board. */
export interface DraftLesson extends LessonBase {
  kind: 'draft';
  lines: string[];
  goalText: string;
  cards: string[];
  budget: number;
  pick: number;
  hint: string;
}

/** Graduation: a real match against Chick (with a draft in Modifier School). */
export interface MatchLesson extends LessonBase {
  kind: 'match';
  /** Only Modifier School and Chess Basics end with a match. */
  track: CoachTrack;
  lines: string[];
  draft: boolean;
}

/** Screen lessons (the later lessons) are in tour.ts. */
export type CoachLesson = BoardLesson | DraftLesson | MatchLesson | ScreenLesson;

export const COACH_LESSONS: readonly CoachLesson[] = (lessonsJson as unknown as { lessons: CoachLesson[] }).lessons;

export function getLesson(id: string): CoachLesson | undefined {
  return COACH_LESSONS.find(lesson => lesson.id === id);
}

const PLAYER: Color = 'white';
const CHICK: Color = 'black';

// ─────────────────────────────────────────────────────────────────────────────
// Building a stage
// ─────────────────────────────────────────────────────────────────────────────

const isSquare = (value: unknown): value is Square => typeof value === 'string' && /^[a-l][1-8]$/.test(value);
const squares = (value: unknown): Square[] => (Array.isArray(value) ? value.filter(isSquare) : []);

/**
 * Sets a card's state after it is turned on, so the lesson fits in a few
 * minutes and never depends on a lucky roll. Only the cards lessons use.
 */
function applyCardState(state: GameState, cardId: string, spec: Record<string, unknown>): GameState {
  // The card's own preset first, then the generic ones, for every card.
  return withPresets(applyOwnCardState(state, cardId, spec), cardId, spec);
}

function applyOwnCardState(state: GameState, cardId: string, spec: Record<string, unknown>): GameState {
  const next = cloneState(state);
  switch (cardId) {
    case MODIFIER_IDS.floorIsLava: {
      // { lava: [...], next: [...] }: where lava is now and where it moves next.
      for (const [sq, tile] of next.tiles) {
        const effects = tile.effects.filter(e => e.type !== 'lava');
        if (effects.length === 0) next.tiles.delete(sq);
        else next.tiles.set(sq, { ...tile, effects });
      }
      for (const sq of squares(spec.lava)) {
        const tile = next.tiles.get(sq);
        next.tiles.set(sq, { ...(tile ?? { square: sq, effects: [] }), effects: [...(tile?.effects ?? []), { type: 'lava', turnsRemaining: -1 }] });
      }
      next.modifierState = { ...next.modifierState, [cardId]: { next: squares(spec.next) } };
      return next;
    }
    case MODIFIER_IDS.minesweeper:
      // { mines: [...], clues: [...] }: clues are numbers already showing, so the first move can be read.
      {
        const mines = squares(spec.mines);
        const clues = squares(spec.clues).map(square => ({ square, count: touching(square, mines), pieceId: 'coach' }));
        next.modifierState = { ...next.modifierState, [cardId]: { mines, clues } };
      }
      return next;
    case MODIFIER_IDS.hatofulGambit: {
      // { plans: { "c6": "d4" }, shift }: announced hops by the Pigeon's square, and the schedule.
      const plans: Record<string, Square> = {};
      for (const [from, to] of Object.entries((spec.plans as Record<string, unknown>) ?? {})) {
        const piece = isSquare(from) ? next.pieces.get(from) : undefined;
        if (piece && isSquare(to)) plans[piece.id] = to;
      }
      next.modifierState = { ...next.modifierState, [cardId]: { plans, shift: Number(spec.shift) || 0 } };
      return next;
    }
    default: {
      // { cooldowns: { "a1": 2 } }: an ability card's cooldown on a piece.
      for (const [sq, turns] of Object.entries((spec.cooldowns as Record<string, unknown>) ?? {})) {
        const piece = isSquare(sq) ? next.pieces.get(sq) : undefined;
        if (piece) next.pieces.set(piece.square, { ...piece, cooldowns: { ...piece.cooldowns, [cardId]: Number(turns) || 0 } });
      }
      return next;
    }
  }
}

/** "@d5" in a preset names the piece standing on d5; it becomes that piece's id. */
function resolvePieceRefs(state: GameState, value: unknown): unknown {
  if (typeof value === 'string' && /^@[a-l][1-8]$/.test(value)) {
    const id = state.pieces.get(value.slice(1) as Square)?.id;
    // A typo in a lesson must fail its tests, not build a state that matches no piece.
    if (!id) throw new Error(`Lesson preset names ${value}, but no piece stands there.`);
    return id;
  }
  if (Array.isArray(value)) return value.map(item => resolvePieceRefs(state, item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [String(resolvePieceRefs(state, key)), resolvePieceRefs(state, item)]));
  }
  return value;
}

/**
 * Generic presets, for cards whose timing or random picks live in their state:
 * - `state`: written over the card's modifierState ("@d5" names the piece on d5),
 * - `clearTiles`: tile fields to remove everywhere first (a random vent, a flock warning),
 * - `tiles`: { "d4": { isVent: true } } fields set on a square,
 * - `pieces`: { "c6": { isTraitor: true } } fields set on a piece.
 */
function withPresets(state: GameState, cardId: string, spec: Record<string, unknown>): GameState {
  const next = state;
  for (const field of (Array.isArray(spec.clearTiles) ? spec.clearTiles : []) as string[]) {
    if (field === 'square' || field === 'effects') throw new Error(`Lesson preset cannot clear tile ${field}.`);
    for (const [sq, tile] of next.tiles) {
      if (!(field in tile)) continue;
      const { [field]: _gone, ...rest } = tile as unknown as Record<string, unknown>;
      next.tiles.set(sq, rest as unknown as typeof tile);
    }
  }
  for (const [sq, fields] of Object.entries((spec.tiles as Record<string, Record<string, unknown>>) ?? {})) {
    if (!isSquare(sq)) continue;
    const tile = next.tiles.get(sq) ?? { square: sq, effects: [] };
    next.tiles.set(sq, { ...tile, ...(resolvePieceRefs(next, fields) as object) });
  }
  for (const [sq, fields] of Object.entries((spec.pieces as Record<string, Record<string, unknown>>) ?? {})) {
    const piece = isSquare(sq) ? next.pieces.get(sq) : undefined;
    if (!piece) continue;
    if ('square' in fields || 'id' in fields) throw new Error('Lesson preset cannot change a piece square or id.');
    next.pieces.set(piece.square, { ...piece, ...(resolvePieceRefs(next, fields) as object) });
  }
  if (spec.state !== undefined) {
    const preset = resolvePieceRefs(next, spec.state);
    const current = next.modifierState[cardId];
    next.modifierState = {
      ...next.modifierState,
      [cardId]: Array.isArray(preset) || !current || typeof current !== 'object' || Array.isArray(current) ? preset : { ...(current as object), ...(preset as object) },
    };
  }
  return next;
}

/** The stage's start: the position, its cards on, card states set, and the player's first turn begun. */
export function buildStageState(stage: LessonStage, id = 'lesson'): GameState {
  let state = fromFen(stage.fen.split(' ').length >= 4 ? stage.fen : `${stage.fen} w - -`);
  state.id = id;
  const seed = stage.seed ?? 1;
  state.prngSeed = seed;
  state.prngState = seed;
  state.positionHistory = { [positionKey(state)]: 1 };
  if (stage.round && stage.round > 1) {
    const made = Math.floor(stage.round) - 1;
    state.turnNumber = 2 * made + 1;
    state.ownMoves = { white: made, black: made };
    // Round-counted cards (tide, night) read the full move number.
    state.flags = { ...state.flags, fullMoveNumber: made + 1 };
  }
  const cards = stage.cards ?? [];
  if (cards.length > 0) {
    state = chessEngine.activateDraftModifiers(
      state,
      cards.map(card => ({ id: card.id, sourceColor: isSharedDraftModifier(card.id) ? null : card.owner })),
    );
  }
  for (const [cardId, spec] of Object.entries(stage.cardState ?? {})) state = applyCardState(state, cardId, spec);
  state = chessEngine.beginTurn(state);
  if (stage.before?.length && stage.round) throw new Error('A lesson stage sets either `round` or `before`, not both.');
  for (const text of stage.before ?? []) {
    const action = parseAction(state, text);
    const next = action && playAction(state, action);
    if (!next) throw new Error(`Lesson history move ${text} is not legal.`);
    state = next;
  }
  return state;
}

// ─────────────────────────────────────────────────────────────────────────────
// Actions: "e2e4", "e7e8q", "!MOD-C009:a4a5" (an ability), "shoo", "undo"
// ─────────────────────────────────────────────────────────────────────────────

export type LessonAction = { t: 'move'; move: Move } | { t: 'shoo' } | { t: 'undo' };

const PROMOTIONS: Record<string, PieceType> = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' };

/** Reads an action written in lesson notation. Null when it is malformed. */
export function parseAction(state: GameState, text: string): LessonAction | null {
  if (text === 'shoo') return { t: 'shoo' };
  if (text === 'undo') return { t: 'undo' };
  // Files go to l on the 2v1 board (L3); an 8-wide board keeps a to h, so a typo is still caught.
  const f = (state.board?.files ?? 8) > 8 ? 'a-l' : 'a-h';
  const ability = new RegExp(`^!([A-Z0-9-]+):([${f}][1-8])([${f}][1-8])$`).exec(text);
  if (ability) {
    return { t: 'move', move: { from: ability[2] as Square, to: ability[3] as Square, playerColor: state.turn, ability: ability[1] } };
  }
  // "e2e4>g1": the move, and (Spoiler Alert) the piece marked to move next.
  const plain = new RegExp(`^([${f}][1-8])([${f}][1-8])([qrbn])?(?:>([${f}][1-8]))?$`).exec(text);
  if (!plain) return null;
  const from = plain[1] as Square;
  const to = plain[2] as Square;
  const move: Move = state.pieces.has(from) ? buildWith(state, from, to, plain[3]) : { from, to, playerColor: state.turn };
  if (plain[4]) move.spoiler = plain[4] as Square;
  return { t: 'move', move };
}

function buildWith(state: GameState, from: Square, to: Square, promo?: string): Move {
  const piece = state.pieces.get(from)!;
  const move: Move = { from, to, playerColor: state.turn };
  if (piece.type === 'king' && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2) {
    move.isCastle = to[0] === 'g' ? 'kingside' : 'queenside';
  }
  if (piece.type === 'pawn' && to === state.flags.enPassantSquare && to[0] !== from[0]) move.isEnPassant = true;
  if (promo) move.promotion = PROMOTIONS[promo];
  else if (chessEngine.isPromotionMove(state, from, to)) move.promotion = 'queen';
  return move;
}

/** Writes an action in lesson notation, to compare with the solution. */
export function actionText(action: LessonAction): string {
  if (action.t === 'shoo') return 'shoo';
  if (action.t === 'undo') return 'undo';
  const { move } = action;
  if (move.ability) return `!${move.ability}:${move.from}${move.to}`;
  const promo = move.promotion && move.promotion !== 'queen' ? Object.entries(PROMOTIONS).find(([, type]) => type === move.promotion)?.[0] ?? '' : '';
  return `${move.from}${move.to}${promo}${move.spoiler ? `>${move.spoiler}` : ''}`;
}

/** Plays an action. Null when the rules refuse it. */
export function playAction(state: GameState, action: LessonAction): GameState | null {
  if (state.status !== 'active') return null;
  if (action.t === 'shoo') return chessEngine.canShooGerald(state) ? chessEngine.shooGerald(state) : null;
  // Ctrl+Z (MOD-C015): undo the last round.
  if (action.t === 'undo') return canCtrlZ(state) ? ctrlZ(state) : null;
  if (!chessEngine.validateMove(state, action.move).valid) return null;
  return chessEngine.applyMove(state, action.move);
}

/** Every legal move for the side to move, in board order. */
function legalMoves(state: GameState): Move[] {
  const moves: Move[] = [];
  const pieces = [...state.pieces.values()].filter(piece => piece.color === state.turn).sort((a, b) => a.square.localeCompare(b.square));
  for (const piece of pieces) {
    for (const to of [...chessEngine.getLegalMoves(state, piece.square)].sort()) {
      const move = buildWith(state, piece.square, to);
      if (chessEngine.validateMove(state, move).valid) moves.push(move);
    }
  }
  return moves;
}

/**
 * Chick's reply: the scripted move if it is legal, else the first legal one
 * from the fallback list, else the first legal move on the board. A Gerald
 * turn with no move shoos him.
 */
export function chickReply(state: GameState, stage: LessonStage, index: number): GameState {
  if (state.status !== 'active' || state.turn !== CHICK) return state;
  if (stage.chickStill) {
    const passed = passTurn(state);
    if (passed !== state) return passed;
  }
  const tries = [stage.replies?.[index], ...(stage.fallback ?? [])].filter((text): text is string => Boolean(text));
  for (const text of tries) {
    const action = parseAction(state, text);
    const next = action && playAction(state, action);
    if (next) return next;
  }
  const first = legalMoves(state)[0];
  if (first) return chessEngine.applyMove(state, first);
  if (chessEngine.canShooGerald(state)) return chessEngine.shooGerald(state);
  return state;
}

// ─────────────────────────────────────────────────────────────────────────────
// Playing a stage
// ─────────────────────────────────────────────────────────────────────────────

/** Where the player is in a stage. Every state is kept, so a wrong move is taken back exactly. */
export interface StageRun {
  start: GameState;
  state: GameState;
  /** The player's actions so far, in lesson notation. */
  played: string[];
  /** Chick's replies so far. */
  replies: number;
  /** Screen tasks ticked (read goals). */
  read: ReadTask[];
  /** A player move bumped into a hidden piece. */
  bumped?: boolean;
  wrongTries: number;
}

export function startStage(stage: LessonStage, id?: string): StageRun {
  const start = buildStageState(stage, id);
  return { start, state: start, played: [], replies: 0, read: [], wrongTries: 0 };
}

/**
 * Enemy pieces the player cannot see: hidden pieces (a cloak, camouflage) and
 * pieces standing in the dark (fog, night).
 */
export function unseenEnemies(state: GameState): Set<string> {
  const ids = getHiddenPieceIds(state, PLAYER);
  const visible = getVisibleSquares(state, PLAYER);
  if (visible) for (const piece of piecesOf(state, CHICK)) if (!visible.has(piece.square)) ids.add(piece.id);
  return ids;
}

/** Moves played since the stage started (not the `before` history). */
function stageMoves(run: StageRun) {
  return run.state.moveHistory.slice(run.start.moveHistory.length);
}

/**
 * Does the player's action match the expected one? A move the board sends with a
 * Spoiler Alert mark ("g1f3>e4") matches an expected move written without one.
 */
function sameAction(expected: string | undefined, text: string): boolean {
  if (expected === undefined) return false;
  return expected === text || (!expected.includes('>') && text.replace(/>.*$/, '') === expected);
}

function piecesOf(state: GameState, color: Color) {
  return [...state.pieces.values()].filter(piece => piece.color === color);
}

function goalMet(goal: CoachGoal, run: StageRun): boolean {
  const { start, state, played } = run;
  switch (goal.type) {
    case 'reach': {
      const piece = state.pieces.get(goal.square);
      return piece?.color === PLAYER && (!goal.piece || piece.type === goal.piece);
    }
    case 'capture': {
      const id = start.pieces.get(goal.square)?.id;
      return id !== undefined && !piecesOf(state, CHICK).some(piece => piece.id === id);
    }
    case 'collect': {
      // Squares the player's pieces of that type ended a move on.
      const visited = new Set<string>();
      for (const record of stageMoves(run)) {
        if (record.move.playerColor !== PLAYER) continue;
        if (!goal.piece || record.pieceMoved.type === goal.piece) visited.add(record.move.to);
      }
      return goal.squares.every(sq => visited.has(sq));
    }
    case 'promote':
      return stageMoves(run).some(record => record.move.playerColor === PLAYER && record.move.promotion);
    case 'escape-check': {
      // Judged right after the player's first move, before Chick replies.
      if (!chessEngine.isInCheck(start, PLAYER) || played.length !== 1 || run.replies > 0) return false;
      const first = stageMoves(run).find(record => record.move.playerColor === PLAYER);
      if (!first || chessEngine.isInCheck(state, PLAYER)) return false;
      if (!goal.way) return true;
      const king = piecesOf(start, PLAYER).find(piece => piece.type === 'king');
      const captured = start.pieces.get(first.move.to)?.color === CHICK || first.move.isEnPassant === true;
      if (goal.way === 'capture') return captured;
      if (goal.way === 'move') return first.move.from === king?.square && !captured;
      return first.move.from !== king?.square && !captured;
    }
    case 'mate':
      return getWinner(state) === PLAYER;
    case 'draw':
      return state.status === 'draw' && state.drawReason === 'threefold';
    case 'use-ability':
      return played.some(text => text.startsWith(`!${goal.card}:`));
    case 'shoo':
      return played.includes('shoo');
    case 'keep': {
      const id = start.pieces.get(goal.square)?.id;
      const alive = piecesOf(state, PLAYER).some(piece => piece.id === id);
      return alive && state.moveHistory.length - start.moveHistory.length >= goal.plies;
    }
    case 'bump':
      return run.bumped === true;
    case 'reveal':
      return played.length > 0 && unseenEnemies(state).size === 0;
    case 'play':
      return played.some(text => goal.moves.some(move => sameAction(move, text)));
    case 'read':
      return goal.tasks.every(task => run.read.includes(task));
  }
}

export function stageDone(stage: LessonStage, run: StageRun): boolean {
  return stage.goals.every(goal => goalMet(goal, run));
}

export type MoveVerdict =
  /** The move counts. `run` holds it and Chick's reply. */
  | { kind: 'ok'; run: StageRun; done: boolean }
  /** Taken back: the board is as it was. `line` says why. */
  | { kind: 'wrong'; run: StageRun; line: string; reset: boolean }
  /** The rules refuse it (the board shows its own reason). */
  | { kind: 'illegal' };

const DEFAULT_WRONG = 'Not quite. Try again.';

function lostPiece(before: GameState, after: GameState): boolean {
  const ids = new Set(piecesOf(after, PLAYER).map(piece => piece.id));
  return piecesOf(before, PLAYER).some(piece => !ids.has(piece.id) && piece.type !== 'king');
}

/**
 * A Kings-only stage (B1, chickStill) is a draw by insufficient material in a real game. Here
 * the board is only for walking, so that draw is ignored.
 */
function keepWalking(stage: LessonStage, run: StageRun): StageRun {
  const state = walkingState(stage, run.state);
  return state === run.state ? run : { ...run, state };
}

/** The board after a step on a Kings-only stage, without the draw (see keepWalking). The board shows this. */
export function walkingState(stage: LessonStage, state: GameState): GameState {
  if (!stage.chickStill || state.status !== 'draw' || state.drawReason !== 'insufficient') return state;
  const next = cloneState(state);
  next.status = 'active';
  delete next.drawReason;
  return next;
}

/** Plays Chick's turns until it is the player's turn again (cards can skip or repeat turns). */
function playChick(stage: LessonStage, run: StageRun): StageRun {
  let { state, replies } = run;
  for (let guard = 0; guard < 4 && state.status === 'active' && state.turn === CHICK; guard++) {
    const next = chickReply(state, stage, replies);
    if (next === state) break;
    // applyMove already plays any move a card makes for the player (YOU DIED).
    state = next;
    replies++;
  }
  return { ...run, state, replies };
}

/**
 * Judges one player action (section 5.1). A right move is kept and Chick
 * replies. A wrong one is taken back, random state and card states included,
 * because the run keeps the state from before it.
 */
export function judgeAction(stage: LessonStage, run: StageRun, action: LessonAction): MoveVerdict {
  if (run.state.turn !== PLAYER) return { kind: 'illegal' };
  const text = actionText(action);
  const wrong = (line: string, reset = false): MoveVerdict => {
    const tries = run.wrongTries + 1;
    const back = reset ? { ...run, state: run.start, played: [], replies: 0 } : run;
    return { kind: 'wrong', run: { ...back, wrongTries: tries }, line, reset };
  };
  const step = run.played.length;
  const wrongLine = Object.entries(stage.wrong ?? {}).find(([move]) => sameAction(move, text))?.[1];
  if (wrongLine) {
    return playAction(run.state, action) ? wrong(wrongLine) : { kind: 'illegal' };
  }
  if (stage.strict && !sameAction(stage.solution[step], text)) {
    return playAction(run.state, action) ? wrong(stage.wrongLine ?? DEFAULT_WRONG) : { kind: 'illegal' };
  }
  const after = playAction(run.state, action);
  if (!after) return { kind: 'illegal' };
  if (stage.keepPieces && lostPiece(run.state, after)) return wrong(stage.wrongLine ?? 'You lost a piece there. Try again.');

  // A bump: the move did not happen, a hidden piece showed, and it is the player's turn again.
  const bumped = action.t === 'move' && after.turn === PLAYER && after.moveHistory.length === run.state.moveHistory.length;
  let next: StageRun = { ...run, state: after, played: [...run.played, text], ...(bumped ? { bumped: true } : {}) };
  if (action.t === 'undo') {
    // Ctrl+Z took moves off: drop them from the run too, so goals and Chick's script stay in step.
    const undone = run.state.moveHistory.slice(after.moveHistory.length);
    const mine = undone.filter(record => record.move.playerColor === PLAYER).length;
    const chicks = undone.length - mine;
    next = { ...next, played: [...run.played.slice(0, Math.max(0, run.played.length - mine)), text], replies: Math.max(0, run.replies - chicks) };
  }
  next = keepWalking(stage, next);
  if (stageDone(stage, next)) return { kind: 'ok', run: next, done: true };
  next = keepWalking(stage, playChick(stage, next));
  if (stage.keepPieces && lostPiece(run.state, next.state)) return wrong(stage.wrongLine ?? 'You lost a piece there. Try again.');
  if (stageDone(stage, next)) return { kind: 'ok', run: next, done: true };
  if (next.state.status === 'draw' && next.state.drawReason === 'stalemate' && next.state.turn === CHICK) return wrong('Stalemate: Chick has no move but is not in check. That is a draw. Try again.', true);
  if (next.state.status !== 'active') return wrong(stage.wrongLine ?? 'The game ended. Try again.', true);
  if (stage.maxMoves && next.played.length >= stage.maxMoves) {
    return wrong(stage.wrongLine ?? `Do it in ${stage.maxMoves} moves. Again from the start.`, true);
  }
  return { kind: 'ok', run: next, done: false };
}

/** Ticks a screen task (read goals). */
export function tickRead(stage: LessonStage, run: StageRun, task: ReadTask): { run: StageRun; done: boolean } {
  if (run.read.includes(task)) return { run, done: stageDone(stage, run) };
  const next = { ...run, read: [...run.read, task] };
  return { run: next, done: stageDone(stage, next) };
}

/**
 * Show me (section 5.1): the next solution move from here, when the player is
 * still on the solution's path. Otherwise the stage starts over and the first
 * move is shown. The caller plays it, then puts `before` back.
 */
export function showMe(stage: LessonStage, run: StageRun): { before: StageRun; action: LessonAction } | null {
  const onPath = run.played.every((text, i) => sameAction(stage.solution[i], text));
  const before = onPath ? run : { ...run, state: run.start, played: [], replies: 0 };
  const text = stage.solution[before.played.length];
  const action = text ? parseAction(before.state, text) : null;
  return action ? { before, action } : null;
}

/** A square the board marks for the goal: a star to reach, a breadcrumb still to collect. */
export interface GoalMark {
  square: Square;
  kind: 'star' | 'crumb';
}

/** The squares to mark on the board for the stage's goals, given the run so far. */
export function goalMarks(stage: LessonStage, run: StageRun): GoalMark[] {
  const marks: GoalMark[] = [];
  for (const goal of stage.goals) {
    if (goal.type === 'reach' && !goalMet(goal, run)) marks.push({ square: goal.square, kind: 'star' });
    if (goal.type === 'collect') {
      const visited = new Set(
        stageMoves(run)
          .filter(record => record.move.playerColor === PLAYER && (!goal.piece || record.pieceMoved.type === goal.piece))
          .map(record => record.move.to),
      );
      for (const square of goal.squares) if (!visited.has(square)) marks.push({ square, kind: 'crumb' });
    }
  }
  return marks;
}

/** The squares the coach's line `line` talks about: its `points`, squares it names, and stars or breadcrumbs it mentions. */
export function linePoints(stage: LessonStage, line: number, run: StageRun): Square[] {
  const text = stage.lines[line] ?? '';
  const found = new Set<Square>(stage.points?.[line] ?? []);
  for (const match of text.matchAll(/\b([a-h][1-8])\b/g)) found.add(match[1] as Square);
  const stars = /\bstars?\b/i.test(text);
  const crumbs = /\bbreadcrumbs?\b/i.test(text);
  if (stars || crumbs) {
    for (const mark of goalMarks(stage, run)) if ((mark.kind === 'star' && stars) || (mark.kind === 'crumb' && crumbs)) found.add(mark.square);
  }
  return [...found];
}

/**
 * The Coach's line while the player works on a step: its task when it names one (first-time
 * audit, B1), or else the last talk line, which is usually the how-to ("{Tap} the pawn...").
 */
export function taskLine(step: { task?: string; lines: string[] }): string {
  return step.task ?? step.lines[step.lines.length - 1];
}

/** Fills `{tap}` and `{hold}` for a phone or a mouse. */
export function coachText(line: string, touch: boolean): string {
  return line
    .replace(/\{Tap\}/g, touch ? 'Tap' : 'Click')
    .replace(/\{tap\}/g, touch ? 'tap' : 'click')
    .replace(/\{Hold\}/g, touch ? 'Hold your finger on' : 'Hover over')
    .replace(/\{hold\}/g, touch ? 'hold your finger on' : 'hover over');
}
