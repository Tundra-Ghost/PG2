import type { Color, GameState, Move, Piece, PieceType, Square } from '../../engine/types';
import type { ModifierDefinition } from '../../modifiers/types';
import { applyMoveInternal, buildMove, cloneState } from '../../engine/gameLoop';
import { getLegalMovesForPiece, isInCheck, isSquareAttacked } from '../../engine/moveGenerator';
import { validateMove } from '../../engine/moveValidator';
import { canHoldBarrier, clearBarrier, cutsOffAKing, getBarriers, placeBarriers } from '../../engine/barriers';
import { capturedIds } from '../../modifiers/captures';
import type { Barrier } from '../../engine/types';
import { prngPickIndex } from '../../engine/prng';
import { PIECE_VALUE, pieceValue } from '../../engine/pieceValue';
import { getProdigyState } from '../boss/prodigy';
import { getArchivistState } from '../boss/archivist';
import { HOUSE_RULE_IDS } from '../shopIds';
import {
  findPieceById,
  foeOf,
  getHouseState,
  houseSide,
  registerHouseRule,
  registerHouseView,
  saveHouseState,
  timedHouseRule,
  type HouseState,
} from './framework';

/**
 * The House Rules of Towers 1 and 2 (docs/design/story-run-shop.md section 2.4,
 * H1 to H6). The bot "plays" each one through these rules: every choice is
 * made here by a fixed rule from the position, or (Second Guess) offered as an
 * ability the bot's search weighs like any move.
 */

const H = HOUSE_RULE_IDS;

export const FILES = 'abcdefgh';
export const sq = (file: number, rank: number) => `${FILES[file]}${rank}` as Square;
export const fileOf = (s: Square) => FILES.indexOf(s[0]);
export const rankOf = (s: Square) => Number(s.slice(1));

export function pieces(state: GameState, color: Color): Piece[] {
  return [...state.pieces.values()].filter(p => p.color === color);
}

export function kings(state: GameState): Piece[] {
  return [...state.pieces.values()].filter(p => p.type === 'king');
}

export const nextToAKing = (state: GameState, s: Square) =>
  kings(state).some(k => Math.abs(fileOf(k.square) - fileOf(s)) <= 1 && Math.abs(rankOf(k.square) - rankOf(s)) <= 1);

/** Legal moves of one piece (full validation). */
export function legalMoves(state: GameState, piece: Piece): Move[] {
  return getLegalMovesForPiece(state, piece)
    .map(to => ({ ...buildMove(state, piece.square, to), playerColor: piece.color }))
    .filter(move => validateMove(state, move).valid);
}

/** How many of `color`'s moves (before validation) land on one of `targets`. Cheap: no validation. */
export function movesInto(state: GameState, color: Color, targets: readonly Square[]): number {
  let n = 0;
  for (const p of pieces(state, color)) for (const to of getLegalMovesForPiece(state, p)) if (targets.includes(to)) n++;
  return n;
}

/** `color`'s moves before validation, counted. */
export function moveCount(state: GameState, color: Color): number {
  let n = 0;
  for (const p of pieces(state, color)) n += getLegalMovesForPiece(state, p).length;
  return n;
}

export function withBarrier(state: GameState, squares: Square[]): GameState {
  const after = { ...state, tiles: new Map(state.tiles) };
  placeBarriers(after, squares, { kind: 'wall', until: Infinity });
  return after;
}

export function seededPick<T>(state: GameState, items: readonly T[]): T {
  const [i, prng] = prngPickIndex(state.prngState, items.length);
  state.prngState = prng;
  return items[i];
}

/** A quiet move: no capture (en passant included), no promotion, no check on either King. */
export function isQuiet(state: GameState, move: Move): boolean {
  if (state.pieces.has(move.to) || move.isEnPassant || move.promotion) return false;
  const after = applyMoveInternal(cloneState(state), move);
  return !isInCheck(after, 'white') && !isInCheck(after, 'black');
}

/**
 * Lifts every barrier of `kind` whose time is up, unless lifting it would put
 * either King in check: then it stays a turn longer (a House Rule never gives
 * check by itself, not even by going away).
 */
export function liftHouseBarriers(state: GameState, kind: Barrier['kind']): GameState {
  const due = getBarriers(state, kind).filter(b => state.turnNumber >= b.barrier.until);
  if (!due.length) return state;
  const next = { ...state, tiles: new Map(state.tiles) };
  for (const { square } of due) {
    const tile = next.tiles.get(square)!;
    const checked = (['white', 'black'] as Color[]).map(c => isInCheck(next, c));
    clearBarrier(next, square);
    if ((['white', 'black'] as Color[]).some((c, i) => isInCheck(next, c) && !checked[i])) next.tiles.set(square, tile);
  }
  return next;
}

/** True once none of the effect's squares still holds a barrier of `kind`. */
export const barriersGone = (kind: Barrier['kind']) => (state: GameState, active: { squares: Square[] }) =>
  !active.squares.some(s => state.tiles.get(s)?.barrier?.kind === kind);

// ── H1 Blanket Fort ─────────────────────────────────────────────────────────

/** Rounds the fort stands: 2 rounds, 4 plies. */
export const FORT_PLIES = 4;

/** Enemy pieces worth 3 or more that are attacked and have no safe square to go to, most attackers first. */
function fortCandidates(state: GameState, enemy: Color): Piece[] {
  const foe = foeOf(enemy);
  // One pass over Viktor's moves: how many of his pieces reach each square.
  const reach = new Map<Square, number>();
  for (const a of pieces(state, foe)) for (const to of getLegalMovesForPiece(state, a)) reach.set(to, (reach.get(to) ?? 0) + 1);
  const attackers = (p: Piece) => reach.get(p.square) ?? 0;
  return pieces(state, enemy)
    .filter(p => p.type !== 'king' && pieceValue(p) >= 300)
    .map(p => ({ p, n: attackers(p) }))
    .filter(({ p, n }) => n > 0 && !legalMoves(state, p).some(m => !isSquareAttacked(applyMoveInternal(cloneState(state), m), m.to, foe)))
    .sort((a, b) => b.n - a.n || pieceValue(b.p) - pieceValue(a.p) || a.p.square.localeCompare(b.p.square))
    .map(({ p }) => p);
}

export const blanketFortDef: ModifierDefinition = timedHouseRule({
  id: H.blanketFort,
  on: 'enemy',
  maxUses: 1,
  lasts: FORT_PLIES,
  fizzleKeepsUse: true,
  // Wren uses it in phase 2 only; an Elite whenever it fits.
  ready: state => {
    const wren = getProdigyState(state);
    return !wren || wren.phase === 2;
  },
  plan(state, _s, enemy) {
    const piece = fortCandidates(state, enemy)[0];
    return piece ? { squares: [piece.square], pieceIds: [piece.id] } : null;
  },
  announceLine: (state, plan) => {
    const piece = findPieceById(state, plan.pieceIds[0]);
    return `A blanket fort goes up round the ${piece?.type ?? 'piece'} on ${plan.squares[0]}. It closes next round, for 2 rounds.`;
  },
  start(next, plan, enemy) {
    const piece = findPieceById(next, plan.pieceIds[0]);
    if (!piece || piece.color !== enemy) return { line: 'The piece is gone. The fort folds up.', fizzle: true };
    return { line: `The ${piece.type} on ${piece.square} is in its fort for 2 rounds. It cannot be captured or move.`, squares: [piece.square], pieceIds: [piece.id] };
  },
  validate(state, move, active, enemy) {
    const piece = findPieceById(state, active.pieceIds[0]);
    // Any capture, also an ability that takes a piece away from its target square.
    // In check Viktor may take it: a fort never stands between him and the answer to a check.
    if (piece && move.playerColor !== enemy && !isInCheck(state, move.playerColor) && (move.to === piece.square || capturedIds(state, move).includes(piece.id))) {
      return { blocked: true, reason: 'Blanket Fort: that piece is in its fort. It cannot be captured.' };
    }
    return { blocked: false };
  },
  moveRule: (_state, active, enemy, color) => (color !== enemy ? null : {
    allows: (s, move) => findPieceById(s, active.pieceIds[0])?.square !== move.from,
    reason: 'Blanket Fort: that piece is in its fort. It cannot move.',
    demand: false,
  }),
  endLine: 'The blanket fort comes down.',
});

// ── H2 Crayon Wall ──────────────────────────────────────────────────────────

/** The wall stands 2 rounds; another may come 3 rounds after it is gone. */
export const CRAYON_PLIES = 4;
export const CRAYON_REST_ROUNDS = 3;

/** Every row of 3 squares on rank 4 or rank 5. */
const CRAYON_LINES: Square[][] = [4, 5].flatMap(rank => [0, 1, 2, 3, 4, 5].map(f => [sq(f, rank), sq(f + 1, rank), sq(f + 2, rank)]));

function crayonOk(state: GameState, line: Square[]): boolean {
  return line.every(s => canHoldBarrier(state, s) && !state.tiles.get(s)?.barrier && !nextToAKing(state, s)) && !cutsOffAKing(state, line);
}

export const crayonWallDef: ModifierDefinition = timedHouseRule({
  id: H.crayonWall,
  on: 'viktor',
  maxUses: Infinity,
  lasts: CRAYON_PLIES,
  cooldown: CRAYON_REST_ROUNDS,
  eachTurn: state => liftHouseBarriers(state, 'crayon'),
  canEnd: barriersGone('crayon'),
  ready: state => {
    const wren = getProdigyState(state);
    return !wren || wren.phase === 3;
  },
  // The row that takes away the most of Viktor's moves. Changed from design: a count in the rules, not a search.
  plan(state, _s, enemy) {
    const foe = foeOf(enemy);
    const base = moveCount(state, foe);
    const scored = CRAYON_LINES.filter(line => crayonOk(state, line)).map(line => ({ line, n: base - moveCount(withBarrier(state, line), foe) }));
    const best = Math.max(0, ...scored.map(x => x.n));
    if (best <= 0) return null;
    return { squares: [...seededPick(state, scored.filter(x => x.n === best)).line], pieceIds: [] };
  },
  announceLine: (_s, plan) => `A crayon wall is drawn on ${plan.squares.join(', ')}. It goes up next round, for 2 rounds.`,
  start(next, plan) {
    if (!crayonOk(next, plan.squares)) return { line: 'Someone is standing on the line. The wall is rubbed out.', fizzle: true };
    placeBarriers(next, plan.squares, { kind: 'crayon', until: next.turnNumber + CRAYON_PLIES });
    return { line: `A crayon wall stands on ${plan.squares.join(', ')} for 2 rounds. Nobody may cross it.` };
  },
  endLine: 'The crayon wall is rubbed out.',
});

// ── H3 Imaginary Friend ─────────────────────────────────────────────────────

/** The ghost pawn stays 4 rounds, 8 plies. */
export const FRIEND_PLIES = 8;

function kingZone(state: GameState, color: Color): Square[] {
  const king = kings(state).find(k => k.color === color);
  if (!king) return [];
  const out: Square[] = [];
  for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) {
    const f = fileOf(king.square) + df;
    const r = rankOf(king.square) + dr;
    if (f >= 0 && f < 8 && r >= 1 && r <= 8) out.push(sq(f, r));
  }
  return out;
}

export const imaginaryFriendDef: ModifierDefinition = timedHouseRule({
  id: H.imaginaryFriend,
  on: 'enemy',
  maxUses: 1,
  lasts: FRIEND_PLIES,
  fizzleKeepsUse: true,
  eachTurn: state => liftHouseBarriers(state, 'ghost'),
  canEnd: barriersGone('ghost'),
  // The square on its 3rd rank that blocks the most of Viktor's moves into its King's corner.
  plan(state, _s, enemy) {
    const foe = foeOf(enemy);
    const rank = enemy === 'white' ? 3 : 6;
    const zone = kingZone(state, enemy);
    const base = movesInto(state, foe, zone);
    if (base === 0) return null;
    // Cheap count first; the King's-move check only for the best squares.
    const scored: { s: Square; n: number }[] = [];
    for (let f = 0; f < 8; f++) {
      const s = sq(f, rank);
      if (!canHoldBarrier(state, s) || state.tiles.get(s)?.barrier) continue;
      const n = base - movesInto(withBarrier(state, [s]), foe, zone);
      if (n > 0) scored.push({ s, n });
    }
    scored.sort((a, b) => b.n - a.n || a.s.localeCompare(b.s));
    const best = scored.find(x => !cutsOffAKing(state, [x.s]));
    return best ? { squares: [best.s], pieceIds: [] } : null;
  },
  announceLine: (_s, plan) => `A faint pawn shape appears on ${plan.squares[0]}. An imaginary friend arrives next round, for 4 rounds.`,
  start(next, plan) {
    const s = plan.squares[0];
    if (!canHoldBarrier(next, s) || cutsOffAKing(next, [s])) return { line: `Someone is on ${s}. The imaginary friend stays home.`, fizzle: true };
    placeBarriers(next, [s], { kind: 'ghost', until: next.turnNumber + FRIEND_PLIES });
    return { line: `An imaginary friend stands on ${s} for 4 rounds. It blocks the square. Nothing can move it or take it.` };
  },
  endLine: 'The imaginary friend goes home.',
});

// ── H4 Stopwatch Freeze ─────────────────────────────────────────────────────

/** Viktor's non-King piece with the best capture now, or null. */
function freezeTarget(state: GameState, foe: Color): Piece | null {
  let best: { p: Piece; v: number } | null = null;
  for (const p of pieces(state, foe)) {
    if (p.type === 'king') continue;
    // Raw moves first: only captures are validated, so most turns cost one move generation.
    for (const to of getLegalMovesForPiece(state, p)) {
      const victim = state.pieces.get(to);
      if (!victim || victim.color === foe) continue;
      if (!validateMove(state, { ...buildMove(state, p.square, to), playerColor: foe }).valid) continue;
      const v = pieceValue(victim);
      if (!best || v > best.v || (v === best.v && p.square < best.p.square)) best = { p, v };
    }
  }
  return best?.p ?? null;
}

/** True when `piece` is the only piece of its side with a legal move. */
function onlyMover(state: GameState, piece: Piece): boolean {
  return !pieces(state, piece.color).some(p => p.id !== piece.id && legalMoves(state, p).length > 0);
}

export const stopwatchFreezeDef: ModifierDefinition = timedHouseRule({
  id: H.stopwatchFreeze,
  on: 'viktor',
  maxUses: 1,
  lasts: 1,
  fizzleKeepsUse: true,
  plan(state, _s, enemy) {
    const foe = foeOf(enemy);
    if (isInCheck(state, foe)) return null;
    const piece = freezeTarget(state, foe);
    return piece ? { squares: [piece.square], pieceIds: [piece.id] } : null;
  },
  announceLine: (state, plan) => `The stopwatch is set on your ${findPieceById(state, plan.pieceIds[0])?.type ?? 'piece'} on ${plan.squares[0]}. Next round it cannot move.`,
  start(next, plan, enemy) {
    const foe = foeOf(enemy);
    const piece = findPieceById(next, plan.pieceIds[0]);
    if (!piece || piece.color !== foe) return { line: 'The frozen piece is gone. The stopwatch stops.', fizzle: true };
    // Never while Viktor is in check, or when it is his only piece that can move: it waits a round.
    if (isInCheck(next, foe) || onlyMover(next, piece)) return { line: '', wait: true };
    return { line: `The stopwatch freezes your ${piece.type} on ${piece.square}. It cannot move this turn. It still gives check.`, squares: [piece.square], pieceIds: [piece.id] };
  },
  moveRule: (_state, active, enemy, color) => (color !== foeOf(enemy) ? null : {
    allows: (s, move) => findPieceById(s, active.pieceIds[0])?.square !== move.from,
    reason: 'Stopwatch Freeze: that piece is frozen this turn.',
    demand: false,
  }),
});

// ── H5 Second Guess ─────────────────────────────────────────────────────────

export const NOT_KINGS = Object.keys(PIECE_VALUE).filter(t => t !== 'king') as PieceType[];

/** The square `piece` may go back to now, or null (see the rule's conditions). */
export function secondGuessSquare(state: GameState, piece: Piece): Square | null {
  const s = getHouseState(state, H.secondGuess);
  if (!s || s.uses > 0 || piece.type === 'king' || piece.color !== houseSide(state, H.secondGuess)) return null;
  let last: (typeof state.moveHistory)[number] | undefined;
  for (let i = state.moveHistory.length - 1; i >= 0 && !last; i--) if (state.moveHistory[i].move.playerColor === piece.color) last = state.moveHistory[i];
  if (!last || last.pieceMoved.id !== piece.id || last.pieceMoved.type !== piece.type || piece.square !== last.move.to) return null;
  if (last.pieceCaptured || last.move.promotion || last.move.isCastle || last.move.isEnPassant || last.move.ability || last.move.dropType) return null;
  const back = last.move.from;
  const tile = state.tiles.get(back);
  if (state.pieces.has(back) || tile?.isVoid) return null;
  const after = putBack(state, piece, back);
  if (isInCheck(after, foeOf(piece.color))) return null;
  return back;
}

function putBack(state: GameState, piece: Piece, to: Square): GameState {
  const next = cloneState(state);
  next.pieces.delete(piece.square);
  next.pieces.set(to, { ...piece, square: to });
  next.flags = { ...next.flags, enPassantSquare: null };
  return next;
}

export const secondGuessDef: ModifierDefinition = {
  id: H.secondGuess,
  name: 'Second Guess',
  category: 'C',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',
  onActivate(state) {
    const next = cloneState(state);
    saveHouseState(next, H.secondGuess, { uses: 0, plan: null, active: null, tick: 0, data: {} });
    return next;
  },
  ability: {
    label: 'Second Guess',
    hint: 'Put this piece back where it came from last move. Once a match.',
    pieceTypes: NOT_KINGS,
    cooldown: 0,
    startsCooldown: () => false,
    getTargets(state, piece) {
      const back = secondGuessSquare(state, piece);
      return back ? [back] : [];
    },
    apply(state, move) {
      const piece = state.pieces.get(move.from)!;
      const next = putBack(state, piece, move.to);
      const s = getHouseState(next, H.secondGuess)!;
      saveHouseState(next, H.secondGuess, { ...s, uses: s.uses + 1 });
      return { state: next };
    },
    notation: (_state, move) => `Second Guess ${move.from}-${move.to}`,
  },
};

// ── H6 Overtime ─────────────────────────────────────────────────────────────

function scoredQuietPawnMoves(state: GameState, pawn: Piece): { m: Move; score: number }[] {
  const foe = foeOf(pawn.color);
  const dir = pawn.color === 'white' ? 1 : -1;
  return legalMoves(state, pawn)
    .filter(m => isQuiet(state, m))
    .map(m => ({ m, score: (rankOf(m.to) - rankOf(pawn.square)) * dir + (isSquareAttacked(applyMoveInternal(cloneState(state), m), m.to, foe) ? -10 : 0) }))
    .sort((a, b) => b.score - a.score || a.m.to.localeCompare(b.m.to));
}

/** A pawn's best quiet move by a fixed rule: the furthest step forward onto a square Viktor does not attack. */
function bestQuietPawnMove(state: GameState, pawn: Piece): Move | null {
  return scoredQuietPawnMoves(state, pawn)[0]?.m ?? null;
}

function quietScore(state: GameState, pawn: Piece): number | null {
  return scoredQuietPawnMoves(state, pawn)[0]?.score ?? null;
}

export const overtimeDef: ModifierDefinition = timedHouseRule({
  id: H.overtime,
  on: 'enemy',
  maxUses: 1,
  lasts: 1,
  // The Archivist calls it in Chapter 3 only.
  ready: state => {
    const arch = getArchivistState(state);
    return !arch || arch.chapter === 3;
  },
  plan(state, _s, enemy) {
    // The two pawns with the best quiet steps (furthest, safe), ties by square.
    const scored = pieces(state, enemy)
      .filter(p => p.type === 'pawn')
      .map(p => ({ p, score: quietScore(state, p) }))
      .filter((x): x is { p: Piece; score: number } => x.score !== null)
      .sort((a, b) => b.score - a.score || a.p.square.localeCompare(b.p.square));
    if (scored.length < 2) return null;
    const two = scored.slice(0, 2).map(x => x.p);
    return { squares: two.map(p => p.square), pieceIds: two.map(p => p.id) };
  },
  announceLine: (_s, plan) => `Overtime next round: the pawns on ${plan.squares.join(' and ')} will both move, one after the other.`,
  start(next, plan, enemy) {
    const [a, b] = plan.pieceIds.map(id => findPieceById(next, id)).map(p => (p?.color === enemy && p.type === 'pawn' ? p : undefined));
    const first = a && bestQuietPawnMove(next, a) ? a : b && bestQuietPawnMove(next, b) ? b : undefined;
    if (!first) return { line: 'No pawn can make a quiet move. Overtime is called off.', fizzle: true };
    const move = bestQuietPawnMove(next, first)!;
    next.pieces.delete(first.square);
    next.pieces.set(move.to, { ...first, square: move.to });
    // A rule effect, like Margaret's hop: not a move in the move list, but a pawn moved, so the 50-move count restarts.
    next.flags = { ...next.flags, enPassantSquare: null, halfMoveClock: 0 };
    const second = first === a ? b : a;
    return {
      line: `Overtime: the pawn on ${move.from} steps to ${move.to}.${second ? ` The next move is the pawn on ${second.square}, with no capture and no check.` : ''}`,
      squares: [move.from, move.to],
      pieceIds: second ? [second.id] : [],
    };
  },
  // The second move: the other marked pawn, quiet. If it has none, the rule does not bind (move-rule rulings).
  moveRule: (_state, active, enemy, color) => (color !== enemy || !active.pieceIds.length ? null : {
    allows: (s, move) => {
      const piece = s.pieces.get(move.from);
      return !!piece && piece.id === active.pieceIds[0] && !move.ability && isQuiet(s, move);
    },
    reason: 'Overtime: this move is the marked pawn, with no capture and no check.',
    demand: true,
  }),
});

// ── What the screens show for the passive marks ─────────────────────────────

/** Second Guess: the clock hand on the piece it could put back. */
registerHouseView(H.secondGuess, (state: GameState, s: HouseState | null) => {
  if (!s || s.uses > 0) return { status: 'used' };
  const enemy = houseSide(state, H.secondGuess);
  const piece = pieces(state, enemy).find(p => secondGuessSquare(state, p) !== null);
  return { status: 'passive', pieceIds: piece ? [piece.id] : [] };
});

for (const def of [blanketFortDef, crayonWallDef, imaginaryFriendDef, stopwatchFreezeDef, secondGuessDef, overtimeDef]) registerHouseRule(def);
