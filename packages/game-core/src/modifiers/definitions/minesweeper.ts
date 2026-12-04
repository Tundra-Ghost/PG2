import type { ModifierDefinition } from '../types';
import type { Color, GameState, Square } from '../../engine/types';
import { appendGameEvent, cloneState } from '../../engine/gameLoop';
import { isInCheck } from '../../engine/moveGenerator';
import { prngPickIndex } from '../../engine/prng';
import { ALL_DIRECTIONS, offset } from '../../engine/push';
import { getHiddenPieceIds, getVisibleSquares } from '../../engine/visibility';
import { MODIFIER_IDS } from '../ids';
import { getShownType } from './sus';
import { quirkValue, sharedQuirk } from '../../collection/quirks';

const ID = MODIFIER_IDS.minesweeper;
const FILES = 'abcdefgh';

/** Quirks (docs/design/modifier-upgrades.md 5.2). The drafter's applies to both sides. */
export const MINE_QUIRKS = {
  flagIt: 'quirk:mines_flag_it',
  bigBoard: 'quirk:mines_big_board',
  lateBloom: 'quirk:mines_late_bloom',
} as const;

/** Mines per half: 2, or Big Board's. */
function minesPerHalf(state: GameState): number {
  return sharedQuirk(state, ID) === MINE_QUIRKS.bigBoard ? quirkValue(MINE_QUIRKS.bigBoard, 'perHalf') : 2;
}

/** Late Bloom: the turnNumber whose start places the mines (after the given rounds). */
function bloomTurn(state: GameState): number | null {
  return sharedQuirk(state, ID) === MINE_QUIRKS.lateBloom ? quirkValue(MINE_QUIRKS.lateBloom, 'afterRounds') * 2 + 1 : null;
}

/** Squares a straight move passes over, not counting where it starts and stops. Jumps pass nothing. */
function passedSquares(from: Square, to: Square): Square[] {
  const df = to.charCodeAt(0) - from.charCodeAt(0);
  const dr = Number(to.slice(1)) - Number(from.slice(1));
  const steps = Math.max(Math.abs(df), Math.abs(dr));
  if (steps < 2 || (df !== 0 && dr !== 0 && Math.abs(df) !== Math.abs(dr))) return [];
  const out: Square[] = [];
  for (let i = 1; i < steps; i++) out.push(`${String.fromCharCode(from.charCodeAt(0) + Math.sign(df) * i)}${Number(from.slice(1)) + Math.sign(dr) * i}` as Square);
  return out;
}

/** Picks the mines: `perHalf` on ranks 3-4 and as many on 5-6, never under a piece or next to a King. */
function layMines(state: GameState, perHalf: number): [Square[], number] {
  const kings = [...state.pieces.values()].filter(p => p.type === 'king').map(p => p.square);
  const open = (ranks: string[]) =>
    [...FILES].flatMap(f => ranks.map(r => `${f}${r}` as Square)).filter(sq =>
      !state.pieces.has(sq) && !state.tiles.get(sq)?.isVoid && !kings.some(k => k === sq || touching(k, [sq]) > 0));
  const [low, prng1] = pick(state.prngState, open(['3', '4']), perHalf);
  const [high, prng2] = pick(prng1, open(['5', '6']), perHalf);
  return [[...low, ...high], prng2];
}

/** A number shown on a square: how many live mines touch it. */
export interface MineClue {
  square: Square;
  count: number;
  /** The piece that stopped here, so the clue is not shown while that piece is hidden. */
  pieceId: string;
}

interface MineState {
  /** Secret: never sent to online clients (redactState). */
  mines?: Square[];
  clues?: MineClue[];
  /** The piece making this move, and whether its opponent could not see it, set before the move. */
  mover?: string;
  moverHidden?: boolean;
  /** Late Bloom: true until the mines are placed. */
  waiting?: boolean;
  /** Flag It: sides that have used their flag. */
  flagged?: Color[];
}

function mineState(state: GameState): MineState {
  return (state.modifierState[ID] as MineState | undefined) ?? {};
}

/** How many of `mines` touch `square`. */
export function touching(square: Square, mines: readonly Square[]): number {
  return ALL_DIRECTIONS.filter(([df, dr]) => {
    const sq = offset(square, df, dr);
    return sq !== null && mines.includes(sq);
  }).length;
}

/** Picks `count` mines from `squares`, seeded. */
function pick(prng: number, squares: Square[], count: number): [Square[], number] {
  const pool = [...squares];
  const out: Square[] = [];
  while (out.length < count && pool.length > 0) {
    const [idx, next] = prngPickIndex(prng, pool.length);
    prng = next;
    out.push(pool.splice(idx, 1)[0]);
  }
  return [out, prng];
}

/**
 * MOD-A014: the clue on each square that `viewer` may see: the newest one
 * not left by a piece hidden from `viewer`, and none on a square in fog.
 * Older clues are kept, so a hidden piece stopping on a clue square never
 * makes its number vanish. Null viewer sees the newest on each square.
 */
export function getMineClues(state: GameState, viewer: Color | null): MineClue[] {
  const clues = mineState(state).clues ?? [];
  const hidden = viewer ? getHiddenPieceIds(state, viewer) : new Set<string>();
  const visible = viewer ? getVisibleSquares(state, viewer) : null;
  const newest = new Map<Square, MineClue>();
  for (const clue of clues) {
    if (hidden.has(clue.pieceId) || (visible && !visible.has(clue.square))) continue;
    newest.set(clue.square, clue);
  }
  return [...newest.values()];
}

/**
 * Flag It: squares on ranks 3 to 6 (where mines lie) with no piece `color`
 * can see on them. A piece hidden from `color` (a cloak, or fog) does not
 * block the flag, so the list never gives one away.
 */
export function flagTargets(state: GameState, color: Color): Square[] {
  const hidden = getHiddenPieceIds(state, color);
  const visible = getVisibleSquares(state, color);
  const out: Square[] = [];
  for (const f of FILES) for (const r of ['3', '4', '5', '6']) {
    const sq = `${f}${r}` as Square;
    const piece = state.pieces.get(sq);
    const seen = piece && !hidden.has(piece.id) && (piece.color === color || !visible || visible.has(sq));
    if (state.tiles.get(sq)?.isVoid || seen) continue;
    out.push(sq);
  }
  return out;
}

function side(color: Color): string {
  return color === 'white' ? 'White' : 'Black';
}

/**
 * MOD-A014: four hidden mines, two on ranks 3-4 and two on ranks 5-6,
 * picked with the game seed, never next to a King and never under a piece.
 * The piece that makes a move and stops on a mine is lost (Kings never set
 * one off) and the mine is used up. A piece that stops elsewhere leaves a
 * number on its square: how many live mines touch it. Numbers update when a
 * mine is used. Online, the mines are never sent (redactState).
 */
export const minesweeperDef: ModifierDefinition = {
  id: ID,
  name: 'Minesweeper',
  category: 'A',
  pointCost: 3,
  curseRating: 1,
  activeFor: 'both',
  draftScope: 'shared',

  onActivate(state) {
    // Late Bloom: no mines yet. They are placed at the start of round 7 (onTurnStart).
    if (bloomTurn(state) !== null) return { ...state, modifierState: { ...state.modifierState, [ID]: { mines: [], clues: [], waiting: true } satisfies MineState } };
    const [mines, prng] = layMines(state, minesPerHalf(state));
    return { ...state, prngState: prng, modifierState: { ...state.modifierState, [ID]: { mines, clues: [] } satisfies MineState } };
  },

  onTurnStart(state) {
    const memo = mineState(state);
    const at = bloomTurn(state);
    if (!memo.waiting || at === null || state.turnNumber < at) return state;
    const [mines, prng] = layMines(state, minesPerHalf(state));
    const next = { ...state, prngState: prng, modifierState: { ...state.modifierState, [ID]: { mines, clues: [] } satisfies MineState } };
    return appendGameEvent(next, {
      ply: state.moveHistory.length + 1,
      type: 'modifier',
      modifierId: ID,
      title: 'Late Bloom',
      color: null,
      message: `Late Bloom: ${mines.length} mines are hidden on the middle ranks now.`,
    });
  },

  onPreMoveApply(state, move) {
    const mover = state.pieces.get(move.from);
    if (!mover) return { state, move };
    const moverHidden = getHiddenPieceIds(state, mover.color === 'white' ? 'black' : 'white').has(mover.id);
    return { state: { ...state, modifierState: { ...state.modifierState, [ID]: { ...mineState(state), mover: mover.id, moverHidden } } }, move };
  },

  onPostMove(state, move) {
    const { mover, moverHidden, ...memo } = mineState(state);
    state = { ...state, modifierState: { ...state.modifierState, [ID]: memo } };
    // Only the moving piece, on the square its move ended on. Abilities never set
    // mover. A piece another card has already moved on (whatever the draft order) does nothing.
    const at = move.to;
    const piece = state.pieces.get(at);
    if (!piece || piece.id !== mover) return state;
    const mines = memo.mines ?? [];
    // Late Bloom: no clues before the mines are placed.
    if (memo.waiting) return state;
    // Big Board: every square the piece passed over shows its clue too. Passing never sets a mine off.
    const passed = sharedQuirk(state, ID) === MINE_QUIRKS.bigBoard ? passedSquares(move.from, at) : [];
    // Older clues on this square stay (see getMineClues); only this piece's own old one goes.
    let clues = (memo.clues ?? []).filter(c => !((c.square === at || passed.includes(c.square)) && c.pieceId === piece.id));
    // A pass clue counts its own square too, so a "0" is always safe to stop on.
    clues = [...clues, ...passed.map(square => ({ square, count: touching(square, mines) + (mines.includes(square) ? 1 : 0), pieceId: piece.id }))];

    if (piece.type !== 'king' && mines.includes(at)) {
      const next = cloneState(state);
      next.pieces.delete(at);
      // A mine never leaves its own side's King in check: then it stays hidden.
      if (!isInCheck(next, piece.color)) {
        const left = mines.filter(sq => sq !== at);
        clues = clues.map(c => ({ ...c, count: touching(c.square, left) }));
        next.modifierState = { ...next.modifierState, [ID]: { ...memo, mines: left, clues } satisfies MineState };
        return appendGameEvent(next, {
          ply: state.moveHistory.length + 1,
          type: 'modifier',
          modifierId: ID,
          title: 'Mine!',
          // A piece its opponent could not see is not named (Sus: the type they see).
          message: moverHidden
            ? `${side(piece.color)}'s hidden piece steps on a mine on ${at} and is lost.`
            : `${side(piece.color)}'s ${getShownType(state, piece, piece.color === 'white' ? 'black' : 'white')} steps on a mine on ${at} and is lost.`,
          squares: [at],
        });
      }
    }
    clues = [...clues, { square: at, count: touching(at, mines), pieceId: piece.id }];
    return { ...state, modifierState: { ...state.modifierState, [ID]: { ...memo, mines, clues } satisfies MineState } };
  },

  /**
   * Flag It (Quirk): once a match, the side that brought it spends its move to
   * flag a square on ranks 3 to 6. A mine there is removed. Both players see
   * the answer in the feed, only after the move.
   */
  quirkAbility: {
    quirk: MINE_QUIRKS.flagIt,
    boardWide: true,
    label: 'Flag It',
    hint: 'Once a match: use your move to flag a square on ranks 3 to 6. A mine there is removed.',
    pieceTypes: ['king'],
    cooldown: 0,
    startsCooldown: () => false,
    entersTarget: false,
    getTargets(state, piece) {
      const memo = mineState(state);
      if (memo.waiting || memo.flagged?.includes(piece.color)) return [];
      return flagTargets(state, piece.color);
    },
    status(state, piece) {
      return mineState(state).flagged?.includes(piece.color) ? 'used' : 'once per match';
    },
    apply(state, move) {
      const memo = mineState(state);
      const mines = memo.mines ?? [];
      const hit = mines.includes(move.to);
      const left = mines.filter(sq => sq !== move.to);
      const clues = (memo.clues ?? []).map(c => ({ ...c, count: touching(c.square, left) }));
      const next = cloneState(state);
      next.modifierState = { ...next.modifierState, [ID]: { ...memo, mines: left, clues, flagged: [...(memo.flagged ?? []), move.playerColor] } satisfies MineState };
      return {
        state: appendGameEvent(next, {
          ply: state.moveHistory.length + 1,
          type: 'modifier',
          modifierId: ID,
          title: 'Flag It',
          color: move.playerColor,
          // No squares: the answer is public, and a square list would let redaction blank
          // the line when a hidden piece stands there, which would give that piece away.
          message: hit
            ? `Flag It: ${side(move.playerColor)} flags ${move.to}. A mine was there. It is removed.`
            : `Flag It: ${side(move.playerColor)} flags ${move.to}. No mine there.`,
        }),
      };
    },
    notation: (_state, move) => `Flag ${move.to}`,
    confirmText: (_state, move) => `Flag ${move.to}? It uses your move.`,
  },

  /** Online: never the mines, and no clue the viewer could not see. */
  redactState(state, viewer) {
    const { flagged, waiting } = mineState(state);
    // `waiting` (Late Bloom) says only that no mines are placed yet, which both players are told.
    return { clues: getMineClues(state, viewer), ...(flagged?.length ? { flagged } : {}), ...(waiting ? { waiting } : {}) } satisfies MineState;
  },
};
