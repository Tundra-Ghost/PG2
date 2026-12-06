import type { Color, GameState, Move, Square } from './types';
import { allSquares, boardShape, fileIndex, rankIndex, squareAt } from './board';
import { boonRandom, boonSide, hasBoon, MATCH_BOONS, type BoonSide } from './boons';
import { roundNumber } from './seats';
import { MODIFIER_IDS } from '../modifiers/ids';
import { ROUNDABOUT_SQUARES } from '../modifiers/definitions/magic-roundabout';
import { ROOMBA_RING } from '../modifiers/definitions/the-roomba';
import { oppositeSquare } from '../modifiers/definitions/vent-tiles';

/**
 * Terrain Boons (docs/design/story-run-shop.md section 1.4, B4 to B6). Their
 * squares are drawn from the match seed once the drafted cards are set up, never
 * next to a King and never on a square a card or the boss already uses. They
 * live on the Boon side (`BoonSide.terrain`), not on the tiles, so no card reads
 * them by mistake. The hooks are in engine/boonRules.ts.
 */

const { picnicBlanket, breadcrumbTrail, wetPaint } = MATCH_BOONS;

/** Picnic Blanket keeps Viktor's piece safe up to and including this round. */
export const BLANKET_LAST_ROUND = 20;
/** Wet Paint stays wet up to and including this round. */
export const PAINT_LAST_ROUND = 10;
/** Breadcrumb Trail: crumbs placed, and Feathers each one pays. */
export const CRUMB_COUNT = 3;
export const CRUMB_FEATHERS = 3;
/** Wet Paint squares. */
export const PAINT_COUNT = 2;

export interface BoonTerrain {
  /** B4: the blanket square. */
  blanket?: Square;
  /** B5: crumbs still on the board. */
  crumbs?: Square[];
  /** B5: crumbs picked up so far. */
  crumbsTaken?: number;
  /** B6: the wet squares. */
  paint?: Square[];
}

const other = (color: Color): Color => (color === 'white' ? 'black' : 'white');

export function terrainOf(state: Pick<GameState, 'boons'>, color: Color): BoonTerrain | undefined {
  return boonSide(state, color)?.terrain;
}

/**
 * Squares a card or the boss already uses at match start: any tile with
 * something on it (lava, a vent, a portal, a wall, the statue, closed squares),
 * and any square a card remembers in its state (mines, hidden traps).
 */
export function cardSquares(state: GameState): Set<string> {
  const used = new Set<string>();
  for (const [sq, tile] of state.tiles) {
    const { square: _square, effects, ...flags } = tile;
    if (effects.length > 0 || Object.values(flags).some(v => v !== undefined && v !== false)) used.add(sq);
  }
  let json = '';
  try {
    json = JSON.stringify(state.modifierState) ?? '';
  } catch {
    json = '';
  }
  for (const match of json.matchAll(/"([a-l](?:10|[1-9]))"/g)) used.add(match[1]);
  // A vent sends a piece to its exit, so the exit is the card's square too.
  for (const [sq, tile] of state.tiles) if (tile.isVent || tile.ventOpen) used.add(oppositeSquare(sq));
  // Cards whose squares are fixed in their rules, with no tile at the start.
  for (const inst of state.activeModifiers) for (const sq of FIXED_CARD_SQUARES[inst.id]?.(state) ?? []) used.add(sq);
  return used;
}

/** Ranks 4 and 5 on this board: the Tide's water and the Factory's belts. */
function middleRanks(state: GameState): Square[] {
  return [...rankSquares(state, 3), ...rankSquares(state, 4)];
}

/** Squares some cards use for the whole match without marking a tile. Read lazily: these modules load after this one. */
const FIXED_CARD_SQUARES: Readonly<Record<string, (state: GameState) => readonly Square[]>> = {
  [MODIFIER_IDS.magicRoundabout]: () => ROUNDABOUT_SQUARES,
  [MODIFIER_IDS.tideGoesIn]: middleRanks,
  [MODIFIER_IDS.factoryMustGrow]: middleRanks,
  [MODIFIER_IDS.theRoomba]: () => ROOMBA_RING,
};

/** True when `sq` is on or next to any King. */
function nearKing(state: GameState, sq: Square): boolean {
  const f = fileIndex(sq);
  const r = rankIndex(sq);
  for (const piece of state.pieces.values()) {
    if (piece.type !== 'king' && !piece.isRealKing) continue;
    if (Math.abs(fileIndex(piece.square) - f) <= 1 && Math.abs(rankIndex(piece.square) - r) <= 1) return true;
  }
  return false;
}

/** `count` distinct squares from `options`, drawn in order from `next`. */
function draw(options: Square[], count: number, next: () => number): Square[] {
  const pool = [...options];
  const picked: Square[] = [];
  while (picked.length < count && pool.length > 0) picked.push(pool.splice(Math.floor(next() * pool.length), 1)[0]);
  return picked;
}

/** A rank counted from `color`'s side: 0 is its back rank. */
function ownRank(state: GameState, color: Color, n: number): number {
  return color === 'white' ? n : boardShape(state).ranks - 1 - n;
}

function rankSquares(state: GameState, rank: number): Square[] {
  const shape = boardShape(state);
  const out: Square[] = [];
  for (let f = 0; f < shape.files; f++) out.push(squareAt(shape, f, rank)!);
  return out;
}

export interface TerrainPlacement {
  terrain: BoonTerrain;
  /** Terrain Boons that found no legal square this match. */
  failed: string[];
}

/** Draws the terrain squares for `color`'s Boons. Pure: the caller stores them. */
export function placeTerrain(state: GameState, color: Color): TerrainPlacement {
  const taken = cardSquares(state);
  const free = (sq: Square) => !taken.has(sq) && !state.tiles.get(sq)?.isVoid && !nearKing(state, sq);
  const terrain: BoonTerrain = {};
  const failed: string[] = [];

  if (hasBoon(state, color, picnicBlanket)) {
    const [sq] = draw(rankSquares(state, ownRank(state, color, 2)).filter(free), 1, boonRandom(state, color, picnicBlanket));
    if (sq) {
      terrain.blanket = sq;
      taken.add(sq);
    } else failed.push(picnicBlanket);
  }
  if (hasBoon(state, color, wetPaint)) {
    const options = rankSquares(state, ownRank(state, color, 3)).filter(sq => free(sq) && !state.pieces.has(sq));
    const squares = draw(options, PAINT_COUNT, boonRandom(state, color, wetPaint));
    if (squares.length > 0) {
      terrain.paint = squares;
      squares.forEach(sq => taken.add(sq));
    } else failed.push(wetPaint);
  }
  if (hasBoon(state, color, breadcrumbTrail)) {
    const ranks = boardShape(state).ranks;
    const half = allSquares(boardShape(state)).filter(sq => {
      const r = rankIndex(sq);
      return color === 'white' ? r >= ranks / 2 : r < ranks / 2;
    });
    const squares = draw(half.filter(sq => free(sq) && !state.pieces.has(sq)), CRUMB_COUNT, boonRandom(state, color, breadcrumbTrail));
    if (squares.length > 0) {
      terrain.crumbs = squares;
      terrain.crumbsTaken = 0;
    } else failed.push(breadcrumbTrail);
  }
  return { terrain, failed };
}

/** B4: the blanket square while it is out (to round 20), else null. */
export function activeBlanket(state: GameState, color: Color): Square | null {
  const sq = terrainOf(state, color)?.blanket;
  return sq && roundNumber(state) <= BLANKET_LAST_ROUND ? sq : null;
}

/** B6: the wet squares while they are wet (to round 10). */
export function activePaint(state: GameState, color: Color): Square[] {
  const paint = terrainOf(state, color)?.paint;
  return paint && roundNumber(state) <= PAINT_LAST_ROUND ? paint : [];
}

/** B5: Feathers `color` picked up this match. The Story run adds them after the match. */
export function crumbFeathers(state: Pick<GameState, 'boons'>, color: Color): number {
  return (terrainOf(state, color)?.crumbsTaken ?? 0) * CRUMB_FEATHERS;
}

/**
 * B4: why `move` may not be played: it would capture a piece on an enemy's
 * blanket. `capturedIds` is passed in to keep this file free of the engine loop.
 */
export function blanketBlock(state: GameState, move: Move, captured: string[]): string | null {
  const owner = other(move.playerColor);
  const sq = activeBlanket(state, owner);
  if (!sq || captured.length === 0) return null;
  const onBlanket = state.pieces.get(sq);
  if (!onBlanket || onBlanket.color !== owner || onBlanket.type === 'king') return null;
  return captured.includes(onBlanket.id) ? 'Picnic Blanket: that piece is safe on the blanket.' : null;
}

/** B6: true when an enemy of `owner` would end a move on a wet square. Kings ignore it. */
export function paintBlocks(state: GameState, owner: Color, landed: { type: string; square: Square }[]): boolean {
  const wet = activePaint(state, owner);
  if (wet.length === 0) return false;
  return landed.some(p => p.type !== 'king' && wet.includes(p.square));
}

/** Stores placed terrain on `color`'s side. Returns a new state. */
export function withTerrain(state: GameState, color: Color, terrain: BoonTerrain): GameState {
  const side = boonSide(state, color);
  if (!side) return state;
  const next: BoonSide = { ...side, terrain };
  return { ...state, boons: { ...state.boons, [color]: next } };
}
