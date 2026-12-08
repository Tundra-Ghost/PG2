import type { BoardShape, Color, GameState, Piece, Square } from './types';
import { boardShape, castlingAllowedOn, fileIndex, homeRankIndex, rankIndex, squareAt } from './board';
import { seededRandom } from './prng';
import type { BoonTerrain } from './boonTerrain';
import { rulesVersion } from './rulesVersions';
import { MODIFIER_IDS } from '../modifiers/ids';

/**
 * Story run Boons that change a match (docs/design/story-run-shop.md section 1.4).
 * Viktor buys them between fights. A Story match brings the side's match Boons in
 * on `state.boons`, like relics. Each rule here is keyed by Boon id, so a replay
 * rebuilds it from the same list. Perks (run numbers) never reach a match.
 *
 * Piece Boons pick a target when bought: a starting square, written from White's
 * side ("b1"). When Viktor plays Black it mirrors to his own side ("b8").
 * At match start the target becomes that piece's id, so the Boon follows the
 * piece wherever it goes. No piece of the right type on the square: the Boon
 * does nothing this match.
 *
 * The rules that act on a move (once-per-match uses, Pawn Helmet) are in
 * engine/boonRules.ts. This file holds ids, setup and the extra moves.
 */

/** Match Boon ids. The same as the shop's ids (story/shopIds.ts BOON_IDS). */
export const MATCH_BOONS = {
  /** B1: 9 files. */
  foldingLeaf: 'boon:folding-leaf',
  /** B2: 10 files. */
  bothLeavesOut: 'boon:both-leaves-out',
  /** B3: 10 ranks. */
  longTable: 'boon:long-table',
  /** B4: one square on Viktor's 3rd rank keeps his piece safe from capture. */
  picnicBlanket: 'boon:picnic-blanket',
  /** B5: three crumbs in the opponent's half pay Feathers. */
  breadcrumbTrail: 'boon:breadcrumb-trail',
  /** B6: two squares on Viktor's 4th rank enemy pieces cannot stop on. */
  wetPaint: 'boon:wet-paint',
  /** P1: the chosen pawn may step straight back once. */
  trainingWheels: 'boon:training-wheels',
  /** P2: the chosen pawn's first capture sends it home instead. */
  pawnHelmet: 'boon:pawn-helmet',
  /** P3: the chosen knight may also step one square straight. */
  knightSchool: 'boon:knight-school',
  /** P4: the chosen bishop may step one square straight, once. */
  bishopsUmbrella: 'boon:bishops-umbrella',
  /** P5: castle with the chosen rook once, even after the King or rook moved. */
  movingDay: 'boon:moving-day',
  /** P6: the chosen piece cannot be moved by effects it does not own. */
  stickyFeet: 'boon:sticky-feet',
  /** P7: an extra pawn on a seeded square of the 3rd rank. */
  sparePawn: 'boon:spare-pawn',
} as const;

export type MatchBoonId = (typeof MATCH_BOONS)[keyof typeof MATCH_BOONS];

const { trainingWheels, pawnHelmet, knightSchool, bishopsUmbrella, movingDay, stickyFeet, sparePawn, foldingLeaf, bothLeavesOut } = MATCH_BOONS;

/** A match Boon as the run brings it. `target` is a starting square from White's side. */
export interface BoonPick {
  id: string;
  target?: Square;
}

/** One side's match Boons in a game. */
export interface BoonSide {
  /** As brought, targets from White's side. Replays and records keep this list. */
  picks: BoonPick[];
  /** Piece Boons: Boon id to the id of the piece it belongs to. */
  pieces: Record<string, string>;
  /** Once-per-match Boons already used. */
  used: string[];
  /** Terrain Boons' squares, placed once the cards are set up (engine/boonTerrain.ts). */
  terrain?: BoonTerrain;
}

export type MatchBoons = Partial<Record<Color, BoonSide>>;

/**
 * Piece families. A card that changes a piece's type when it activates (Knight
 * Rider, Lawrence Of Arabia, Elephant In The Room, Holy Knight, Equivalent
 * Exchange, Overseas Hire, and Hopscotch under its rules v2) keeps its Boon:
 * the Boon goes with the family.
 */
const KNIGHTS: readonly Piece['type'][] = ['knight', 'nightrider', 'camel'];
const BISHOPS: readonly Piece['type'][] = ['bishop', 'elephant', 'archbishop'];
const ROOKS: readonly Piece['type'][] = ['rook', 'chancellor', 'cannon'];

/** Rook family after the cards are set up. Hopscotch's Grasshopper joins it under rules v2, when it moves like a rook. */
function rookFamily(state: GameState, type: Piece['type']): boolean {
  return ROOKS.includes(type) || (type === 'grasshopper' && rulesVersion(state, MODIFIER_IDS.hopscotch) >= 2);
}

/** Piece Boons and the piece types their target must hold. */
const PIECE_BOON_TYPES: Readonly<Record<string, readonly Piece['type'][]>> = {
  [trainingWheels]: ['pawn'],
  [pawnHelmet]: ['pawn'],
  [knightSchool]: KNIGHTS,
  [bishopsUmbrella]: BISHOPS,
  [movingDay]: ROOKS,
  [stickyFeet]: [...KNIGHTS, ...BISHOPS, ...ROOKS],
};

/** True for a Boon that needs a target piece. */
export function isPieceBoon(id: string): boolean {
  return id in PIECE_BOON_TYPES;
}

/** Event id for Boon messages in the event log: the Boon id itself (it starts with "boon:"). */
export function boonEventId(id: string): string {
  return id;
}

/**
 * P6 Sticky Feet: true when `piece` is its side's Sticky Feet piece. No card
 * effect may move it: pushes, pulls, slides, swaps, teleports. Its own moves
 * and its own abilities still move it.
 */
export function isStuck(state: Pick<GameState, 'boons'>, piece: Piece): boolean {
  return !!state.boons && boonSide(state, piece.color)?.pieces[stickyFeet] === piece.id;
}

/** A target square from White's side, mirrored to `color`'s side of a board with `shape`. */
export function mirrorTarget(target: Square, color: Color, shape: BoardShape): Square | null {
  const f = fileIndex(target);
  const r = rankIndex(target);
  return squareAt(shape, f, color === 'white' ? r : shape.ranks - 1 - r);
}

export function boonSide(state: Pick<GameState, 'boons'>, color: Color): BoonSide | undefined {
  return state.boons?.[color];
}

export function hasBoon(state: Pick<GameState, 'boons'>, color: Color, id: string): boolean {
  return boonSide(state, color)?.picks.some(p => p.id === id) ?? false;
}

/** True if `color` has the Boon and has not used it this match. */
export function boonReady(state: Pick<GameState, 'boons'>, color: Color, id: string): boolean {
  const side = boonSide(state, color);
  return !!side && side.picks.some(p => p.id === id) && !side.used.includes(id);
}

/** The id of the piece a Piece Boon belongs to, if it found one at match start. */
export function boonPieceId(state: Pick<GameState, 'boons'>, color: Color, id: string): string | undefined {
  return boonSide(state, color)?.pieces[id];
}

/** True when `piece` is the one `color`'s Piece Boon `id` belongs to. */
export function isBoonPiece(state: Pick<GameState, 'boons'>, piece: Piece, id: string): boolean {
  return boonPieceId(state, piece.color, id) === piece.id;
}

/** The target square of `color`'s Boon `id`, on `color`'s side. */
export function boonTargetSquare(state: Pick<GameState, 'boons' | 'board'>, color: Color, id: string): Square | null {
  const target = boonSide(state, color)?.picks.find(p => p.id === id)?.target;
  return target ? mirrorTarget(target, color, boardShape(state)) : null;
}

/** Marks a once-per-match Boon as used. Returns a new state; `state` is not changed. */
export function markBoonUsed(state: GameState, color: Color, id: string): GameState {
  const side = boonSide(state, color);
  if (!side || side.used.includes(id)) return state;
  return { ...state, boons: { ...state.boons, [color]: { ...side, used: [...side.used, id] } } };
}

/** A seeded number source for one Boon in one match. It never touches the game's PRNG state. */
export function boonRandom(state: Pick<GameState, 'prngSeed'>, color: Color, id: string): () => number {
  let salt = color === 'white' ? 0x51ed27 : 0x2c1b3c6d;
  for (let i = 0; i < id.length; i++) salt = Math.imul(salt ^ id.charCodeAt(i), 0x01000193);
  return seededRandom(state.prngSeed ^ salt);
}

/**
 * Sets up match Boons before the drafted cards activate: Spare Pawn's pawn is
 * part of the starting position. Piece targets are found here. A side with no
 * Boons is left out. Use `withBoons` (engine/boonRules.ts), which also resets
 * the repetition count for the new start position.
 */
export function setupBoons(state: GameState, boons: Partial<Record<Color, readonly BoonPick[]>>, { wideBoard = false }: { wideBoard?: boolean } = {}): GameState {
  let next = state;
  // Board Boons first: the extra files hold pieces that Piece Boons may target.
  const files = Math.max(8, ...(['white', 'black'] as const).map(c => boardFiles(boons[c] ?? [])));
  if (files > 8 && wideBoard) next = widenBoard(next, files, boons);
  for (const color of ['white', 'black'] as const) {
    const picks = (boons[color] ?? []).map(p => (p.target ? { id: p.id, target: p.target } : { id: p.id }));
    if (picks.length === 0) continue;
    const side: BoonSide = { picks, pieces: {}, used: [] };
    next = { ...next, boons: { ...next.boons, [color]: side } };
    if (picks.some(p => p.id === sparePawn)) next = placeSparePawn(next, color);
    for (const pick of picks) {
      const types = PIECE_BOON_TYPES[pick.id];
      if (!types || !pick.target) continue;
      const sq = mirrorTarget(pick.target, color, boardShape(next));
      const piece = sq ? next.pieces.get(sq) : undefined;
      if (piece && piece.color === color && types.includes(piece.type)) side.pieces[pick.id] = piece.id;
    }
    // Moving Day castles on the home rank only, from a corner.
    const rookSq = boonTargetSquare(next, color, movingDay);
    if (side.pieces[movingDay] && (!rookSq || rankIndex(rookSq) !== homeRankIndex(boardShape(next), color) || !CASTLE_ROOK_FILES.includes(fileIndex(rookSq)))) {
      delete side.pieces[movingDay];
    }
  }
  return next;
}

/** Files a side's Board Boon asks for: 9 with Folding Leaf, 10 with Both Leaves Out, else 8. */
export function boardFiles(picks: readonly BoonPick[]): number {
  if (picks.some(p => p.id === bothLeavesOut)) return 10;
  if (picks.some(p => p.id === foldingLeaf)) return 9;
  return 8;
}

/**
 * B1 Folding Leaf and B2 Both Leaves Out: the board gets 9 or 10 files. Both
 * sides get a pawn on each new file. The side with the Boon also gets a Knight
 * on its i back-rank square, and a Bishop on j with Both Leaves Out. The other
 * side's new back-rank squares stay empty. The King and the h rook keep their
 * squares, so castling is unchanged.
 */
function widenBoard(state: GameState, files: number, boons: Partial<Record<Color, readonly BoonPick[]>>): GameState {
  const shape = { files, ranks: boardShape(state).ranks };
  const pieces = new Map(state.pieces);
  for (const color of ['white', 'black'] as const) {
    const own = boardFiles(boons[color] ?? []);
    const pawnRank = color === 'white' ? 1 : shape.ranks - 2;
    const backRank = color === 'white' ? 0 : shape.ranks - 1;
    for (let f = 8; f < files; f++) {
      const pawnSq = squareAt(shape, f, pawnRank)!;
      pieces.set(pawnSq, { id: `boon-leaf-${color}-pawn-${pawnSq}`, type: 'pawn', color, square: pawnSq, cooldowns: {} });
      if (f >= own) continue;
      const backSq = squareAt(shape, f, backRank)!;
      const type = f === 8 ? 'knight' : 'bishop';
      pieces.set(backSq, { id: `boon-leaf-${color}-${type}-${backSq}`, type, color, square: backSq, cooldowns: {} });
    }
  }
  return { ...state, board: shape, pieces };
}

/** P7 Spare Pawn: one extra pawn on a seeded empty square of `color`'s 3rd rank. */
function placeSparePawn(state: GameState, color: Color): GameState {
  const shape = boardShape(state);
  const rank = color === 'white' ? 2 : shape.ranks - 3;
  const empty: Square[] = [];
  for (let f = 0; f < shape.files; f++) {
    const sq = squareAt(shape, f, rank)!;
    if (!state.pieces.has(sq) && !state.tiles.get(sq)?.isVoid) empty.push(sq);
  }
  if (empty.length === 0) return state;
  const sq = empty[Math.floor(boonRandom(state, color, sparePawn)() * empty.length)];
  const pieces = new Map(state.pieces);
  pieces.set(sq, { id: `boon-${sparePawn}-${color}`, type: 'pawn', color, square: sq, cooldowns: {} });
  return { ...state, pieces };
}

/** Moving Day: the rook files castling uses (a and h). */
const CASTLE_ROOK_FILES = [0, 7];

/** The empty, real square one step from `piece` by (df, dr). */
function emptyStep(state: GameState, piece: Piece, df: number, dr: number): Square | null {
  const sq = squareAt(boardShape(state), fileIndex(piece.square) + df, rankIndex(piece.square) + dr);
  if (!sq || state.pieces.has(sq) || state.tiles.get(sq)?.isVoid) return null;
  return sq;
}

const STRAIGHT: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Extra pseudo-legal moves a Piece Boon gives (self-check is filtered by the
 * engine, like any move). None of them captures, so they never count as attacks.
 */
export function boonMoves(state: GameState, piece: Piece): Square[] {
  const side = boonSide(state, piece.color);
  if (!side) return [];
  const result: Square[] = [];
  const mine = (id: string) => side.pieces[id] === piece.id;
  const ready = (id: string) => !side.used.includes(id);

  // P1 Training Wheels: one square straight back, never onto the 1st rank.
  if (piece.type === 'pawn' && mine(trainingWheels) && ready(trainingWheels)) {
    const back = piece.color === 'white' ? -1 : 1;
    const sq = emptyStep(state, piece, 0, back);
    if (sq && rankIndex(sq) !== homeRankIndex(boardShape(state), piece.color)) result.push(sq);
  }
  // P3 Knight School (any number of times), P4 Bishop's Umbrella (once): one square straight, no capture.
  if ((KNIGHTS.includes(piece.type) && mine(knightSchool)) || (BISHOPS.includes(piece.type) && mine(bishopsUmbrella) && ready(bishopsUmbrella))) {
    for (const [df, dr] of STRAIGHT) {
      const sq = emptyStep(state, piece, df, dr);
      if (sq) result.push(sq);
    }
  }
  // P5 Moving Day: castle with the chosen rook even without castling rights.
  if (piece.type === 'king' && ready(movingDay) && side.pieces[movingDay]) result.push(...movingDayCastles(state, piece, side.pieces[movingDay]));
  return result;
}

/**
 * Moving Day castles for `king`: the King on its e-file home square, the chosen
 * rook on its own corner, the squares between empty, and normal castling on that
 * side not already allowed. Not in check and not through check are checked by
 * the engine, as for every castle.
 */
function movingDayCastles(state: GameState, king: Piece, rookId: string): Square[] {
  const shape = boardShape(state);
  const home = homeRankIndex(shape, king.color);
  if (!castlingBoard(state) || fileIndex(king.square) !== 4 || rankIndex(king.square) !== home) return [];
  const rook = [...state.pieces.values()].find(p => p.id === rookId);
  if (!rook || !rookFamily(state, rook.type) || rook.color !== king.color || rankIndex(rook.square) !== home) return [];
  const rookFile = fileIndex(rook.square);
  // Only from the rook's own starting corner, even if it left and came back.
  const corner = boonTargetSquare(state, king.color, movingDay);
  if (!corner || fileIndex(corner) !== rookFile) return [];
  const rights = state.flags.castlingRights[king.color];
  const between = (files: number[]) => files.every(f => {
    const sq = squareAt(shape, f, home)!;
    return !state.pieces.has(sq) && !state.tiles.get(sq)?.isVoid;
  });
  if (rookFile === 7 && !rights.kingSide && between([5, 6])) return [squareAt(shape, 6, home)!];
  if (rookFile === 0 && !rights.queenSide && between([1, 2, 3])) return [squareAt(shape, 2, home)!];
  return [];
}

/** Boards castling works on (engine/board.ts). */
function castlingBoard(state: GameState): boolean {
  return castlingAllowedOn(state);
}

/**
 * The Boon a move would use up, read before the move is made: a Training Wheels
 * step back, a Bishop's Umbrella straight step or a Moving Day castle toward the
 * chosen rook. The caller also checks the move is not one the piece has anyway
 * (engine/boonRules.ts), so a normal move never spends a Boon.
 */
export function boonUsedBy(state: GameState, from: Square, to: Square): string | null {
  const piece = state.pieces.get(from);
  if (!piece) return null;
  const side = boonSide(state, piece.color);
  if (!side) return null;
  const df = fileIndex(to) - fileIndex(from);
  const dr = rankIndex(to) - rankIndex(from);
  if (piece.type === 'pawn' && side.pieces[trainingWheels] === piece.id && df === 0 && dr === (piece.color === 'white' ? -1 : 1)) return trainingWheels;
  if (BISHOPS.includes(piece.type) && side.pieces[bishopsUmbrella] === piece.id && Math.abs(df) + Math.abs(dr) === 1) return bishopsUmbrella;
  if (piece.type === 'king' && Math.abs(df) === 2 && dr === 0 && side.pieces[movingDay]) {
    const corner = boonTargetSquare(state, piece.color, movingDay);
    if (corner && (fileIndex(corner) === 7) === df > 0) return movingDay;
  }
  return null;
}

/** Unused once-per-match Boons, for the repetition key: a position with a Boon left is not the same position. */
export function boonPositionToken(state: Pick<GameState, 'boons'>): string {
  if (!state.boons) return '';
  const parts: string[] = [];
  for (const color of ['white', 'black'] as const) {
    const side = state.boons[color];
    if (!side) continue;
    const left = side.picks.map(p => p.id).filter(id => ONCE_PER_MATCH.includes(id) && !side.used.includes(id)).sort();
    if (left.length > 0) parts.push(`${color[0]}${left.join('+')}`);
  }
  return parts.length > 0 ? `|o${parts.join(',')}` : '';
}

const ONCE_PER_MATCH: readonly string[] = [trainingWheels, pawnHelmet, bishopsUmbrella, movingDay];
