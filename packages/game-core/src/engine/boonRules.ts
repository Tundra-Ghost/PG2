import type { ModifierDefinition } from '../modifiers/types';
import type { Color, GameState, Move, Piece } from './types';
import { appendGameEvent, cloneState, positionKey } from './gameLoop';
import { boardShape } from './board';
import { boardMoves, isInCheck } from './moveGenerator';
import { capturedIds } from '../modifiers/captures';
import { checkAbilityMove, performAbility } from './abilities';
import { activeBlanket, activePaint, blanketBlock, CRUMB_FEATHERS, paintBlocks, placeTerrain, terrainOf, withTerrain } from './boonTerrain';
import { boonEventId, boonReady, boonTargetSquare, boonUsedBy, isBoonPiece, markBoonUsed, MATCH_BOONS, setupBoons, type BoonPick } from './boons';

/**
 * The match hooks of Story Boons (engine/boons.ts). The engine runs this
 * definition after the drafted cards whenever a game has Boons. It is never in
 * the card registry, a draft or a pool.
 */

export const BOON_RULES_ID = 'STORY-BOONS';

const other = (color: Color): Color => (color === 'white' ? 'black' : 'white');

const TITLES: Record<string, string> = {
  [MATCH_BOONS.foldingLeaf]: 'Folding Leaf',
  [MATCH_BOONS.bothLeavesOut]: 'Both Leaves Out',
  [MATCH_BOONS.picnicBlanket]: 'Picnic Blanket',
  [MATCH_BOONS.breadcrumbTrail]: 'Breadcrumb Trail',
  [MATCH_BOONS.wetPaint]: 'Wet Paint',
  [MATCH_BOONS.trainingWheels]: 'Training Wheels',
  [MATCH_BOONS.bishopsUmbrella]: "Bishop's Umbrella",
  [MATCH_BOONS.movingDay]: 'Moving Day',
  [MATCH_BOONS.pawnHelmet]: 'Pawn Helmet',
};

const USE_MESSAGES: Record<string, string> = {
  [MATCH_BOONS.trainingWheels]: 'The pawn steps back. Training Wheels is used up for this match.',
  [MATCH_BOONS.bishopsUmbrella]: "The bishop steps straight. Bishop's Umbrella is used up for this match.",
  [MATCH_BOONS.movingDay]: 'The King castles again. Moving Day is used up for this match.',
};

function boonEvent(state: GameState, color: Color, id: string, message: string, squares: Piece['square'][]): GameState {
  return appendGameEvent(state, {
    ply: state.moveHistory.length + 1,
    type: 'modifier',
    modifierId: boonEventId(id),
    title: TITLES[id] ?? id,
    message,
    squares,
    color,
  });
}

/**
 * P2 Pawn Helmet: the first time the chosen pawn is captured, it goes back to
 * its starting square if that square is empty. It never comes back when it
 * would give check to the capturing side: then it is captured as normal.
 * The returned pawn is a new piece: the capture still counts as a loss.
 */
function pawnHelmet(state: GameState, captured: Piece): GameState {
  const id = MATCH_BOONS.pawnHelmet;
  const color = captured.color;
  if (captured.type !== 'pawn' || !isBoonPiece(state, captured, id) || !boonReady(state, color, id)) return state;
  let next = markBoonUsed(state, color, id);
  const home = boonTargetSquare(next, color, id);
  if (!home || next.pieces.has(home) || next.tiles.get(home)?.isVoid) {
    return boonEvent(next, color, id, 'The helmet could not save the pawn: its starting square is taken.', [captured.square]);
  }
  const pieces = new Map(next.pieces);
  const returned: Piece = { id: `${captured.id}~helmet`, type: 'pawn', color, square: home, cooldowns: {} };
  pieces.set(home, returned);
  const trial = { ...next, pieces };
  if (isInCheck(trial, other(color))) {
    return boonEvent(next, color, id, 'The helmet could not save the pawn: it would give check.', [captured.square]);
  }
  next = trial;
  return boonEvent(next, color, id, `The helmet saves the pawn. It goes back to ${home}.`, [captured.square, home]);
}

export const boonRulesDef: ModifierDefinition = {
  id: BOON_RULES_ID,
  name: 'Boons',
  category: 'E',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',

  // Once-per-match moves are spent as they are made. The board before the move tells which.
  onPreMoveApply(state, move) {
    const id = boonUsedBy(state, move.from, move.to);
    if (!id || !boonReady(state, move.playerColor, id)) return { state, move };
    // A move the piece has anyway (a normal castle, a card's move) spends nothing.
    const piece = state.pieces.get(move.from);
    if (!piece || boardMoves(state, piece).includes(move.to)) return { state, move };
    const used = markBoonUsed(state, move.playerColor, id);
    return { state: boonEvent(used, move.playerColor, id, USE_MESSAGES[id], [move.from, move.to]), move };
  },

  onCapture(state, _move, captured) {
    return pawnHelmet(state, captured);
  },

  onPreMoveValidate(state, move) {
    const owner = other(move.playerColor);
    // B4 Picnic Blanket: the owner's piece on the blanket cannot be captured.
    if (activeBlanket(state, owner)) {
      const reason = blanketBlock(state, move, capturedIds(state, move));
      if (reason) return { blocked: true, reason };
    }
    // B6 Wet Paint: the mover's pieces cannot end a move on the owner's wet squares.
    if (activePaint(state, owner).length > 0 && paintBlocks(state, owner, landedPieces(state, move))) {
      return { blocked: true, reason: 'Wet Paint: no stopping on the wet squares.' };
    }
    return { blocked: false };
  },

  // B5 Breadcrumb Trail: a crumb goes to the first of its owner's pieces to end a move on it.
  onPostMove(state, move) {
    const color = move.playerColor;
    const terrain = terrainOf(state, color);
    if (!terrain?.crumbs?.length) return state;
    const picked = terrain.crumbs.filter(sq => state.pieces.get(sq)?.color === color);
    if (picked.length === 0) return state;
    let next = withTerrain(state, color, {
      ...terrain,
      crumbs: terrain.crumbs.filter(sq => !picked.includes(sq)),
      crumbsTaken: (terrain.crumbsTaken ?? 0) + picked.length,
    });
    for (const sq of picked) next = boonEvent(next, color, MATCH_BOONS.breadcrumbTrail, `A crumb on ${sq}: +${CRUMB_FEATHERS} Feathers.`, [sq]);
    return next;
  },
};

/**
 * The mover's pieces that end on a new square with `move`: the moving piece for
 * a normal move, every own piece an ability moves for an ability.
 */
function landedPieces(state: GameState, move: Move): Piece[] {
  if (!move.ability) {
    const piece = state.pieces.get(move.from);
    return piece ? [{ ...piece, square: move.to }] : [];
  }
  // An ability the engine would refuse anyway gets its own reason, not Wet Paint's.
  if (checkAbilityMove(state, move)) return [];
  const before = new Map([...state.pieces.values()].map(p => [p.id, p.square]));
  let after: GameState;
  try {
    after = performAbility(cloneState(state), move).state;
  } catch {
    return [];
  }
  return [...after.pieces.values()].filter(p => p.color === move.playerColor && before.get(p.id) !== p.square);
}

/**
 * Places Terrain Boons once the drafted cards are set up (engine/boonTerrain.ts).
 * A Boon with no legal square does nothing this match, and the feed says so.
 */
export function withBoonTerrain(state: GameState): GameState {
  let next = state;
  for (const color of ['white', 'black'] as const) {
    if (!next.boons?.[color]) continue;
    const { terrain, failed } = placeTerrain(next, color);
    if (Object.keys(terrain).length === 0 && failed.length === 0) continue;
    next = withTerrain(next, color, terrain);
    if (terrain.blanket) next = boonEvent(next, color, MATCH_BOONS.picnicBlanket, `A picnic blanket is spread on ${terrain.blanket}.`, [terrain.blanket]);
    if (terrain.paint) next = boonEvent(next, color, MATCH_BOONS.wetPaint, `Wet paint on ${terrain.paint.join(' and ')}.`, terrain.paint);
    if (terrain.crumbs) next = boonEvent(next, color, MATCH_BOONS.breadcrumbTrail, `Crumbs on ${terrain.crumbs.join(', ')}.`, terrain.crumbs);
    for (const id of failed) next = boonEvent(next, color, id, `${TITLES[id]}: no free square this match, so it does nothing.`, []);
  }
  return next;
}

/**
 * Puts match Boons on a match before it starts, before the drafted cards
 * activate (engine/boons.ts). A new start position counts once for threefold
 * repetition.
 */
export function withBoons(
  state: GameState,
  boons: Partial<Record<Color, readonly BoonPick[]>> | undefined,
  /**
   * True when every card in the match works on a wide board (draft/rules.ts
   * wideBoardReady). Otherwise Folding Leaf and Both Leaves Out do nothing this
   * match and the feed says so.
   */
  { wideBoard = false }: { wideBoard?: boolean } = {},
): GameState {
  if (!boons) return state;
  let next = setupBoons(state, boons, { wideBoard });
  if (next === state) return next;
  if (next.moveHistory.length === 0) next = { ...next, positionHistory: { [positionKey(next)]: 1 } };
  for (const color of ['white', 'black'] as const) {
    const id = boons[color]?.find(p => p.id === MATCH_BOONS.bothLeavesOut || p.id === MATCH_BOONS.foldingLeaf)?.id;
    if (!id) continue;
    next = wideBoard
      ? boonEvent(next, color, id, `${TITLES[id]}: the board has ${boardShape(next).files} files.`, [])
      : boonEvent(next, color, id, `${TITLES[id]}: a card in this match needs the normal board, so it does nothing this match.`, []);
  }
  return next;
}
