import type { ModifierDefinition } from '../modifiers/types';
import type { Color, GameState, Piece } from './types';
import { appendGameEvent, positionKey } from './gameLoop';
import { boardMoves, isInCheck } from './moveGenerator';
import { boonEventId, boonReady, boonTargetSquare, boonUsedBy, isBoonPiece, markBoonUsed, MATCH_BOONS, setupBoons, type BoonPick } from './boons';

/**
 * The match hooks of Story Boons (engine/boons.ts). The engine runs this
 * definition after the drafted cards whenever a game has Boons. It is never in
 * the card registry, a draft or a pool.
 */

export const BOON_RULES_ID = 'STORY-BOONS';

const other = (color: Color): Color => (color === 'white' ? 'black' : 'white');

const TITLES: Record<string, string> = {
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
};

/**
 * Puts match Boons on a match before it starts, before the drafted cards
 * activate (engine/boons.ts). A new start position counts once for threefold
 * repetition.
 */
export function withBoons(state: GameState, boons: Partial<Record<Color, readonly BoonPick[]>> | undefined): GameState {
  if (!boons) return state;
  const next = setupBoons(state, boons);
  if (next === state || next.moveHistory.length > 0) return next;
  return { ...next, positionHistory: { [positionKey(next)]: 1 } };
}
