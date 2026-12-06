import type { Color, GameState, Piece, Square } from '../../engine/types';
import type { ModifierDefinition } from '../../modifiers/types';
import { cloneState } from '../../engine/gameLoop';
import { getLegalMovesForPiece, isInCheck, isSquareAttacked } from '../../engine/moveGenerator';
import { pieceValue } from '../../engine/pieceValue';
import { getFlockState } from '../boss/flock';
import { HOUSE_RULE_IDS } from '../shopIds';
import { HOUSE_RULE_INFO } from '../houseRules';
import {
  FULL_ROUND,
  findPieceById,
  foeOf,
  getHouseState,
  houseSide,
  registerHouseRule,
  registerHouseView,
  registerMatchNapkinBlocker,
  saveHouseState,
  timedHouseRule,
} from './framework';
import { pieces, rankOf, sq, fileOf } from './tower12';

/**
 * The House Rules of Tower 5 (docs/design/story-run-shop.md section 2.4,
 * H13 to H15). As before, the bot plays each through these rules.
 */

const H = HOUSE_RULE_IDS;

// ── H13 Murmuration Swap ────────────────────────────────────────────────────

/** The Sitting each swap was announced in. The Flock swaps once per fight (owner, 6 Dec; was once per Sitting). Anyone else, once a match. */
const swapSittings = (state: GameState) => (getHouseState(state, H.murmurationSwap)?.data.sittings as number[] | undefined) ?? [];

/**
 * The best swap by a fixed rule: it saves the most value from attack (a piece
 * under attack goes to a square that is not), minus what it puts under attack.
 * Only swaps that gain are used. Changed from design: no search.
 */
/**
 * The en passant square after a rule effect: kept while the pawn that just
 * made the double step still stands where it landed, so the side to move keeps
 * its legal capture; cleared otherwise.
 */
function keptEnPassant(before: GameState, after: GameState): Square | null {
  const ep = before.flags.enPassantSquare;
  if (!ep) return null;
  const pawnSquare = sq(fileOf(ep), rankOf(ep) === 3 ? 4 : 5);
  const was = before.pieces.get(pawnSquare);
  const now = after.pieces.get(pawnSquare);
  return was && now && was.id === now.id ? ep : null;
}

const lastRank = (s: Square) => rankOf(s) === 1 || rankOf(s) === 8;
const anyCheck = (state: GameState) => isInCheck(state, 'white') || isInCheck(state, 'black');

const ROOK_CORNERS: Readonly<Record<string, { color: Color; side: 'kingSide' | 'queenSide' }>> = {
  a1: { color: 'white', side: 'queenSide' }, h1: { color: 'white', side: 'kingSide' },
  a8: { color: 'black', side: 'queenSide' }, h8: { color: 'black', side: 'kingSide' },
};

/** The board after `a` and `b` swap squares. A rook leaving its corner loses that castling right. */
function swapped(state: GameState, a: Piece, b: Piece): GameState {
  const next = cloneState(state);
  next.pieces.set(a.square, { ...b, square: a.square });
  next.pieces.set(b.square, { ...a, square: b.square });
  next.flags = { ...next.flags, enPassantSquare: keptEnPassant(state, next) };
  for (const p of [a, b]) {
    const corner = p.type === 'rook' ? ROOK_CORNERS[p.square] : undefined;
    if (corner && corner.color === p.color) {
      const rights = next.flags.castlingRights;
      next.flags = { ...next.flags, castlingRights: { ...rights, [corner.color]: { ...rights[corner.color], [corner.side]: false } } };
    }
  }
  return next;
}

function bestSwap(state: GameState, enemy: Color): [Piece, Piece] | null {
  const foe = foeOf(enemy);
  const mine = pieces(state, enemy).filter(p => p.type !== 'king');
  const attacked = new Map(mine.map(p => [p.square, isSquareAttacked(state, p.square, foe)]));
  let best: { pair: [Piece, Piece]; gain: number } | null = null;
  for (let i = 0; i < mine.length; i++) {
    for (let j = i + 1; j < mine.length; j++) {
      const a = mine[i];
      const b = mine[j];
      if (a.type === b.type) continue;
      // A pawn never lands on a last rank (it could not move or promote there).
      if ((a.type === 'pawn' && lastRank(b.square)) || (b.type === 'pawn' && lastRank(a.square))) continue;
      // After the swap a stands on b's square and b on a's.
      const gain = (attacked.get(a.square) ? pieceValue(a) : 0) + (attacked.get(b.square) ? pieceValue(b) : 0)
        - (attacked.get(b.square) ? pieceValue(a) : 0) - (attacked.get(a.square) ? pieceValue(b) : 0);
      if (gain <= 0 || (best && gain <= best.gain)) continue;
      // Never a swap that would give check: it would only be called off.
      if (anyCheck(swapped(state, a, b))) continue;
      best = { pair: [a, b], gain };
    }
  }
  return best?.pair ?? null;
}

export const murmurationSwapDef: ModifierDefinition = timedHouseRule({
  id: H.murmurationSwap,
  on: 'enemy',
  maxUses: Infinity,
  lasts: 0,
  fizzleKeepsUse: true,
  ready: (state, s) => {
    const flock = getFlockState(state);
    if (!flock) return s.uses === 0;
    return swapSittings(state).length === 0;
  },
  plan(state, s, enemy) {
    const pair = bestSwap(state, enemy);
    if (!pair) return null;
    // For the Flock, the fight's one swap is spent once it is announced.
    s.data = { ...s.data, sittings: [...swapSittings(state), getFlockState(state)?.sitting ?? 0] };
    return { squares: pair.map(p => p.square), pieceIds: pair.map(p => p.id) };
  },
  announceLine: (state, plan) => {
    const [a, b] = plan.pieceIds.map(id => findPieceById(state, id));
    return `The flock wheels: next round the ${a?.type ?? 'piece'} on ${plan.squares[0]} and the ${b?.type ?? 'piece'} on ${plan.squares[1]} swap places.`;
  },
  start(next, plan, enemy) {
    const [a, b] = plan.pieceIds.map(id => findPieceById(next, id));
    // Only the swap that was announced: if either bird moved, it is called off.
    if (!a || !b || a.color !== enemy || b.color !== enemy || a.square !== plan.squares[0] || b.square !== plan.squares[1]) {
      return { line: 'The birds have moved. The swap is called off.', fizzle: true };
    }
    const [sa, sb] = [a.square, b.square];
    const after = swapped(next, a, b);
    next.pieces = after.pieces;
    next.flags = after.flags;
    return { line: `Murmuration: the ${a.type} and the ${b.type} swap, ${sa} and ${sb}.`, squares: [sa, sb], pieceIds: [a.id, b.id] };
  },
});

// ── H14 Updraft ─────────────────────────────────────────────────────────────

/** Where a pawn would land, two squares forward, or null (past its 5th rank, off the board, or not empty). */
function updraftSquare(state: GameState, pawn: Piece): Square | null {
  const dir = pawn.color === 'white' ? 1 : -1;
  const own = pawn.color === 'white' ? rankOf(pawn.square) : 9 - rankOf(pawn.square);
  if (pawn.type !== 'pawn' || own > 5) return null;
  const to = sq(fileOf(pawn.square), rankOf(pawn.square) + 2 * dir);
  if (state.pieces.has(to) || state.tiles.get(to)?.isVoid) return null;
  return to;
}

/**
 * The pawn to lift, by a fixed rule: one landing on a fork (it would attack two
 * of Viktor's pieces worth 3 or more), else one whose path is blocked (a
 * blockade). A landing Viktor attacks and does not pay back is never chosen.
 */
function updraftPick(state: GameState, enemy: Color): { pawn: Piece; to: Square } | null {
  const foe = foeOf(enemy);
  let best: { pawn: Piece; to: Square; score: number } | null = null;
  const dir = enemy === 'white' ? 1 : -1;
  for (const pawn of pieces(state, enemy).filter(p => p.type === 'pawn')) {
    const to = updraftSquare(state, pawn);
    if (!to) continue;
    // Cheap test first (this runs inside the bot search): a blocked pawn, or two Viktor pieces on the landing's attack squares.
    const front = sq(fileOf(pawn.square), rankOf(pawn.square) + dir);
    const blocked = state.pieces.has(front);
    const diag = [-1, 1].map(df => fileOf(to) + df).filter(f => f >= 0 && f < 8).map(f => state.pieces.get(sq(f, rankOf(to) + dir)));
    const maybeFork = diag.filter(p => p && p.color === foe && p.type !== 'king' && pieceValue(p) >= 300).length >= 2;
    if (!blocked && !maybeFork) continue;
    const trial = cloneState(state);
    trial.pieces.delete(pawn.square);
    trial.pieces.set(to, { ...pawn, square: to });
    const hits = getLegalMovesForPiece(trial, trial.pieces.get(to)!).map(s => trial.pieces.get(s)).filter(p => p && p.color === foe && p.type !== 'king' && pieceValue(p) >= 300).length;
    const safe = (!isSquareAttacked(trial, to, foe) || isSquareAttacked(trial, to, enemy)) && !anyCheck(trial);
    const score = hits >= 2 ? 100 : blocked ? 10 : 0;
    if (score > 0 && safe && (!best || score > best.score || (score === best.score && to < best.to))) best = { pawn, to, score };
  }
  return best ? { pawn: best.pawn, to: best.to } : null;
}

export const updraftDef: ModifierDefinition = timedHouseRule({
  id: H.updraft,
  on: 'enemy',
  maxUses: 1,
  lasts: 0,
  fizzleKeepsUse: true,
  plan(state, _s, enemy) {
    const pick = updraftPick(state, enemy);
    return pick ? { squares: [pick.pawn.square, pick.to], pieceIds: [pick.pawn.id] } : null;
  },
  announceLine: (_s, plan) => `An updraft: next round the pawn on ${plan.squares[0]} jumps to ${plan.squares[1]}.`,
  start(next, plan, enemy) {
    const state0 = cloneState(next);
    const pawn = findPieceById(next, plan.pieceIds[0]);
    if (!pawn || pawn.color !== enemy || pawn.square !== plan.squares[0]) return { line: 'The pawn is not where it was. The updraft passes.', fizzle: true };
    const to = updraftSquare(next, pawn);
    if (to !== plan.squares[1]) return { line: `${plan.squares[1]} is taken. The updraft passes.`, fizzle: true };
    next.pieces.delete(pawn.square);
    next.pieces.set(to, { ...pawn, square: to });
    // A rule effect: a pawn moved, so the 50-move count restarts; no en passant square.
    next.flags = { ...next.flags, enPassantSquare: keptEnPassant(state0, next), halfMoveClock: 0 };
    return { line: `Updraft: the pawn on ${pawn.square} jumps to ${to}.`, squares: [pawn.square, to] };
  },
});

// ── H15 No Tricks ───────────────────────────────────────────────────────────

/** Viktor cannot play match Napkins for the first 6 rounds. */
export const NO_TRICKS_ROUNDS = 6;

/**
 * Why `color` may not play a match Napkin now, or null. The match Napkin rules
 * (story-run-shop.md section 3.3) ask this before a Napkin is played, in the
 * engine, so a replay and the server refuse it too.
 */
function noTricksBlocker(state: GameState, color: Color): string | null {
  if (!state.activeModifiers.some(m => m.id === H.noTricks)) return null;
  if (color === houseSide(state, H.noTricks)) return null;
  const round = Math.ceil(state.turnNumber / FULL_ROUND);
  if (round > NO_TRICKS_ROUNDS) return null;
  return `No Tricks: no match Napkins until round ${NO_TRICKS_ROUNDS + 1}.`;
}

registerMatchNapkinBlocker(noTricksBlocker);

export const noTricksDef: ModifierDefinition = {
  id: H.noTricks,
  name: HOUSE_RULE_INFO[H.noTricks].name,
  category: 'A',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',
  onActivate(state) {
    const next = cloneState(state);
    saveHouseState(next, H.noTricks, { uses: 0, plan: null, active: null, tick: 0, data: {} });
    return next;
  },
};

/** Murmuration Swap: spent once announced (the Flock) or used (anyone else), for the match. */
registerHouseView(H.murmurationSwap, (state, s) => {
  if (!s || s.plan || s.active) return {};
  const flock = getFlockState(state);
  const spent = flock ? swapSittings(state).length > 0 : s.uses > 0;
  return spent ? { status: 'used' } : {};
});

/** The crossed-out napkin chip with its round countdown. */
registerHouseView(H.noTricks, state => {
  const round = Math.ceil(state.turnNumber / FULL_ROUND);
  return round > NO_TRICKS_ROUNDS ? { status: 'used' } : { status: 'active', inRounds: NO_TRICKS_ROUNDS - round + 1 };
});

/** Updraft: the wing badge on the pawn while it is announced comes from the plan; nothing else to mark. */

for (const def of [murmurationSwapDef, updraftDef, noTricksDef]) registerHouseRule(def);
