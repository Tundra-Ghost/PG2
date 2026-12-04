import type { ModifierDefinition } from '../types';
import type { GameState, Piece, Square } from '../../engine/types';
import { appendGameEvent, cloneState } from '../../engine/gameLoop';
import { canMovePieceTo, offset, ORTHOGONAL_DIRECTIONS, shiftPiece } from '../../engine/push';
import { boardShape } from '../../engine/board';
import { getVisibleSquares } from '../../engine/visibility';
import { MODIFIER_IDS } from '../ids';
import { maskedName } from './masquerade';
import { isQuietZoneClosedTo } from './quiet-quitting';
import { getShownType } from './sus';
import { quirkOf, quirkValue } from '../../collection/quirks';
import { isLavaSquare } from '../../engine/push';

const ID = MODIFIER_IDS.yeet;

/** Quirks (docs/design/modifier-upgrades.md 5.4), for the rook's owner. */
export const YEET_QUIRKS = {
  longThrow: 'quirk:yeet_long_throw',
  followThrough: 'quirk:yeet_follow_through',
  sideArm: 'quirk:yeet_side_arm',
} as const;

/** Own turns the rook waits after a shove. */
export const YEET_COOLDOWN = 6;

export interface YeetShove {
  from: Square;
  to: Square;
  /** Follow Through: the rook steps into `from`. */
  rookTo?: Square;
}

/**
 * Side Arm: the two squares beside `sq`, across the line of the shove, the one
 * nearer the middle of the board first.
 */
function sideSquares(state: GameState, sq: Square, df: number): Square[] {
  const shape = boardShape(state);
  // A shove along a rank goes up or down a file; a shove along a file goes across ranks.
  const across: [number, number][] = df !== 0 ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]];
  const middle = (df !== 0 ? shape.ranks - 1 : shape.files - 1) / 2;
  const at = (s: Square) => (df !== 0 ? Number(s.slice(1)) - 1 : s.charCodeAt(0) - 97);
  return across
    .map(([f, r]) => offset(sq, f, r, shape))
    .filter((s): s is Square => s !== null)
    .sort((a, b) => Math.abs(at(a) - middle) - Math.abs(at(b) - middle));
}

/**
 * Enemy pieces orthogonally next to the rook that can be shoved, each with
 * where it lands. Never a King. The landing square must be empty and real;
 * Lava is allowed (that is what it is for). Pieces the rook's owner cannot
 * see are left alone, so the button reveals nothing.
 *
 * Quirks change where it lands: Long Throw goes 2 squares when the second is
 * open too (lava on the first stops it there), Side Arm goes sideways and
 * never onto lava, and Follow Through needs the rook to step in behind.
 */
export function getYeetShoves(state: GameState, rook: Piece): YeetShove[] {
  const shoves: YeetShove[] = [];
  const visible = getVisibleSquares(state, rook.color);
  const quirk = quirkOf(state, ID, rook.color);
  const shape = boardShape(state);
  const inView = (sq: Square | null) => !visible || (sq !== null && visible.has(sq));
  for (const [df, dr] of ORTHOGONAL_DIRECTIONS) {
    const sq = offset(rook.square, df, dr, shape);
    const piece = sq ? state.pieces.get(sq) : undefined;
    if (!sq || !piece || piece.color === rook.color || piece.type === 'king') continue;
    if (visible && !visible.has(sq)) continue;
    const shownType = getShownType(state, piece, rook.color);
    const lands = (to: Square | null, allowLava = true) =>
      to !== null && inView(to) && !isQuietZoneClosedTo(state, to, piece.color) && canMovePieceTo(state, piece, to, { allowLava, shownType });

    if (quirk === YEET_QUIRKS.sideArm) {
      const to = sideSquares(state, sq, df).find(s => lands(s, false));
      if (to) shoves.push({ from: sq, to });
      continue;
    }
    const beyond = offset(sq, df, dr, shape);
    if (visible && beyond && !visible.has(beyond)) continue;
    if (!lands(beyond)) continue;
    let to = beyond as Square;
    if (quirk === YEET_QUIRKS.longThrow && !isLavaSquare(state, to)) {
      let further: Square | null = to;
      for (let step = 2; step <= quirkValue(YEET_QUIRKS.longThrow, 'reach'); step++) {
        further = offset(further!, df, dr, shape);
        if (!lands(further)) break;
        to = further!;
        if (isLavaSquare(state, to)) break;
      }
    }
    if (quirk === YEET_QUIRKS.followThrough) {
      // The rook steps into the square the piece left: never onto lava or into a closed zone.
      if (isLavaSquare(state, sq) || isQuietZoneClosedTo(state, sq, rook.color)) continue;
      shoves.push({ from: sq, to, rookTo: sq });
      continue;
    }
    shoves.push({ from: sq, to });
  }
  return shoves;
}

/** MOD-C009: the rook shoves an adjacent enemy piece one square straight away. */
export const yeetDef: ModifierDefinition = {
  id: ID,
  name: 'YEET',
  category: 'C',
  pointCost: 3,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  ability: {
    label: 'YEET',
    hint: 'Pick an enemy piece next to the rook (not the King). It is shoved one square straight away, if that square is empty.',
    pieceTypes: ['rook'],
    entersTarget: false,
    cooldown: YEET_COOLDOWN,
    getTargets: (state, rook) => getYeetShoves(state, rook).map(s => s.from),
    apply(state, move) {
      const rook = state.pieces.get(move.from)!;
      const shove = getYeetShoves(state, rook).find(s => s.from === move.to)!;
      const victim = state.pieces.get(shove.from)!;
      const next = cloneState(state);
      shiftPiece(next, shove.from, shove.to);
      // Follow Through: the rook has moved, so castling on its side ends (shiftPiece).
      if (shove.rookTo) shiftPiece(next, rook.square, shove.rookTo);
      next.flags.enPassantSquare = null;
      next.flags.halfMoveClock++;
      const quirk = quirkOf(state, ID, rook.color);
      const base = `The ${rook.color} ${maskedName(state, rook)} shoves the ${victim.color} ${maskedName(state, victim)} from ${shove.from} to ${shove.to}.`;
      const far = Math.max(Math.abs(shove.to.charCodeAt(0) - shove.from.charCodeAt(0)), Math.abs(Number(shove.to.slice(1)) - Number(shove.from.slice(1))));
      const message =
        quirk === YEET_QUIRKS.longThrow && far > 1 ? `Long Throw: ${base} It flies ${far} squares.`
        : quirk === YEET_QUIRKS.followThrough ? `Follow Through: ${base} The rook steps in behind.`
        : quirk === YEET_QUIRKS.sideArm ? `Side Arm: ${base}`
        : base;
      return {
        state: appendGameEvent(next, {
          ply: state.moveHistory.length + 1,
          type: 'modifier',
          modifierId: ID,
          title: 'YEET',
          message,
          squares: shove.rookTo ? [rook.square, shove.from, shove.to] : [shove.from, shove.to],
        }),
      };
    },
    notation: (_state, move) => `R${move.from}>${move.to}`,
  },
};
