import type { ModifierDefinition } from '../../modifiers/types';
import { earlyWarningRounds, spendEarlyWarning } from '../../engine/napkins';
import type { Color, DraftModifierPick, GameState, Move, Piece, PieceType, Square } from '../../engine/types';
import { appendGameEvent, applyMoveInternal, buildMove, cloneState } from '../../engine/gameLoop';
import { getLegalMovesForPiece, isInCheck, isSquareAttacked } from '../../engine/moveGenerator';
import { prngPickIndex } from '../../engine/prng';
import { hasRelic, MATCH_RELICS } from '../../engine/relics';
import { slidePieceSafely } from '../../engine/conveyor';
import { abilityCooldownLeft } from '../../engine/abilities';
import { moveRuleHooks, registerMoveRule } from '../../modifiers/move-rules';
import { capturedIds } from '../../modifiers/captures';
import { getBestCaptureTarget } from '../../modifiers/definitions/berserker';
import { getFlockPreview } from '../../modifiers/definitions/the-birds';
import { MODIFIER_IDS } from '../../modifiers/ids';
import { modifierRegistry } from '../../modifiers/registry';
import { clearDoubleJump, closingTimeRule, grantDoubleJump, SECOND_HAND_NAME } from './oneShot';
import { BLOC_DEFS, BLOCS, FLOCK_TUNING, MOTION_CLASH, MOTIONS, SITTINGS, VOTERS, type Bloc, type MotionId, type Sitting } from './flockData';
import { houseRuleBusy, registerEffectSlot } from '../house/framework';

/**
 * Tower 5's boss, the Flock (docs/story/tower-5.md section 9). The Vote:
 * eleven Black pieces are voters in three blocs; the bloc with the most
 * voters left leads, sets the bot's lean (`flockLean`) and tables Motions
 * from its deck. A Motion is announced a full round before it starts. One at
 * a time. Captures change who leads, never an announced Motion. Sittings move
 * on with material, wiped-out blocs or the round; in Full Flock Gerald votes
 * and the lean is gone.
 *
 * Every mark comes from the match's seeded generator when the Motion is
 * tabled. Rounds are `flags.fullMoveNumber`; Motions are tabled and start at
 * the start of Viktor's turn. Viktor is White, the Flock Black.
 */

export const FLOCK_ID = 'BOSS-flock';

const VIKTOR: Color = 'white';
const FLOCK: Color = 'black';
const FILES = 'abcdefgh';

export type SittingReason = 'start' | 'material' | 'bloc' | 'round';

export interface FlockMotion {
  id: MotionId;
  bloc: Bloc;
  announced: number;
  startRound: number;
  /** First round it no longer runs (Tea Break, Lunch Recess). */
  endRound: number;
  started: boolean;
  /** Marked pieces by id: the Motion's own targets, in its order. */
  pieces: string[];
  /** Squares shown with the announcement. */
  squares: Square[];
  /** Set once each side has moved while it runs. */
  viktorMoved?: boolean;
  flockMoved?: boolean;
  /** An instant Motion, or one whose piece is gone: it is over. */
  done?: boolean;
}

export interface FlockStats {
  tabled: number;
  fizzled: number;
  byBloc: Record<Bloc, number>;
  wipedAt: Partial<Record<Bloc, number>>;
}

export interface FlockState {
  sitting: Sitting;
  sittingReason: SittingReason;
  /** Voter piece ids, mapped to their VOTERS index. Followed through moves and promotion by id. */
  voters: Record<string, number>;
  leader: Bloc;
  /** The Bread square the Crumbs lean toward (ranks 3 to 6). */
  bread: Square;
  motion: FlockMotion | null;
  /** The next Motion starts at the start of this round (or later, if one still runs). */
  nextStart: number;
  /** Motions tabled in Filibuster, to take turns between the top two blocs. */
  coalition: number;
  lastMotion: MotionId | null;
  tick: number;
  stats: FlockStats;
}

const VALUES: Partial<Record<PieceType, number>> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };
const FLOCK_START = 39;

export function getFlockState(state: GameState): FlockState | null {
  return (state.modifierState[FLOCK_ID] as FlockState | undefined) ?? null;
}

function save(state: GameState, s: FlockState): void {
  state.modifierState = { ...state.modifierState, [FLOCK_ID]: s };
}

export function flockMaterialLost(state: GameState): number {
  let total = 0;
  for (const piece of state.pieces.values()) if (piece.color === FLOCK) total += VALUES[piece.type] ?? 3;
  return Math.max(0, FLOCK_START - total);
}

const roundOf = (state: GameState): number => state.flags.fullMoveNumber;
const rankOf = (sq: Square): number => Number(sq[1]);
const fileOf = (sq: Square): number => FILES.indexOf(sq[0]);
const at = (f: number, r: number): Square | null => (f >= 0 && f < 8 && r >= 1 && r <= 8 ? (`${FILES[f]}${r}` as Square) : null);
const dist = (a: Square, b: Square): number => Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));

function event(state: GameState, title: string, message: string, squares: Square[] = []): GameState {
  return appendGameEvent(state, {
    ply: state.moveHistory.length + 1,
    type: 'modifier',
    modifierId: FLOCK_ID,
    title,
    message,
    ...(squares.length ? { squares: [...new Set(squares)] } : {}),
  });
}

function pick<T>(state: GameState, items: readonly T[]): T | null {
  if (!items.length) return null;
  const [idx, prng] = prngPickIndex(state.prngState, items.length);
  state.prngState = prng;
  return items[idx];
}

function findPiece(state: GameState, id: string): Piece | undefined {
  for (const piece of state.pieces.values()) if (piece.id === id) return piece;
  return undefined;
}

/** Rounds a Motion is tabled ahead of its start: 1, or 2 with a warning relic (Ballot Box and the others). */
function lead(state: GameState): number {
  const relics = [MATCH_RELICS.ballotBox, MATCH_RELICS.lorgnette, MATCH_RELICS.almanac, MATCH_RELICS.pocketWatch, MATCH_RELICS.crayonOfTruth];
  // Early Warning (a Story Napkin) adds a round, until a Motion is tabled with it.
  return (relics.some(id => hasRelic(state, VIKTOR, id)) ? 2 : 1) + earlyWarningRounds(state);
}

// ── The tally ───────────────────────────────────────────────────────────────

/** Voters left on the board, by bloc. A captured voter flies to the gallery; a promoted one keeps its vote. */
export function flockTally(state: GameState, s: Pick<FlockState, 'voters'>): Record<Bloc, number> {
  const out: Record<Bloc, number> = { doves: 0, hawks: 0, crumbs: 0 };
  const present = new Set([...state.pieces.values()].filter(p => p.color === FLOCK).map(p => p.id));
  for (const [id, index] of Object.entries(s.voters)) {
    const bloc = VOTERS[index]?.bloc;
    if (bloc && present.has(id)) out[bloc]++;
  }
  return out;
}

/** The bloc with the most voters leads; in a tie the bloc that led before keeps the lead. */
export function leadingBloc(state: GameState, s: Pick<FlockState, 'voters' | 'leader'>): Bloc {
  const tally = flockTally(state, s);
  const top = Math.max(...BLOCS.map(b => tally[b]));
  const tied = BLOCS.filter(b => tally[b] === top);
  return tied.includes(s.leader) ? s.leader : tied[0];
}

function wiped(state: GameState, s: FlockState): Bloc[] {
  const tally = flockTally(state, s);
  return BLOCS.filter(b => tally[b] === 0);
}

// ── The lean ────────────────────────────────────────────────────────────────

type Lean = (state: GameState, move: Move) => number;

const hawkLean: Lean = (state, move) => {
  if (move.ability) return 0;
  if (capturedIds(state, move).length) return 3;
  try {
    if (isInCheck(applyMoveInternal(state, move), VIKTOR)) return 2;
  } catch {
    return 0;
  }
  return rankOf(move.to) < rankOf(move.from) ? 1 : 0;
};

const doveLean: Lean = (state, move) => {
  if (move.ability) return 0;
  const piece = state.pieces.get(move.from);
  if (!piece) return 0;
  if (piece.type === 'king' && Math.abs(fileOf(move.to) - fileOf(move.from)) === 2) return 1;
  // Saving a threatened piece: it leaves an attacked square for a safe one.
  if (piece.type !== 'king' && isSquareAttacked(state, move.from, VIKTOR) && !isSquareAttacked(state, move.to, VIKTOR)) return 3;
  return rankOf(move.to) > rankOf(move.from) ? 2 : 0;
};

function crumbLean(bread: Square): Lean {
  return (_state, move) => {
    if (move.ability) return 0;
    if (move.to === bread) return 2;
    return dist(move.to, bread) < dist(move.from, bread) ? 1 : 0;
  };
}

/**
 * The bot's lean for the Flock (tower-5.md section 9, The Vote): null when
 * there is no Flock or in Full Flock, where Gerald votes and the Flock plays
 * its best move.
 */
export function flockLean(state: GameState): Lean | null {
  const s = getFlockState(state);
  if (!s || s.sitting === 3) return null;
  const leader = leadingBloc(state, s);
  return leader === 'hawks' ? hawkLean : leader === 'doves' ? doveLean : crumbLean(s.bread);
}

// ── Sittings ────────────────────────────────────────────────────────────────

function targetSitting(state: GameState, s: FlockState): { sitting: Sitting; reason: SittingReason } {
  const round = roundOf(state);
  const lost = flockMaterialLost(state);
  const gone = wiped(state, s).length;
  let sitting = s.sitting;
  let reason = s.sittingReason;
  for (const n of [2, 3] as Sitting[]) {
    if (n <= sitting) continue;
    const def = SITTINGS[n];
    const why: SittingReason | null = lost >= def.lost ? 'material' : gone >= def.blocs ? 'bloc' : round >= def.round ? 'round' : null;
    if (!why) continue;
    sitting = n;
    reason = why;
  }
  return { sitting, reason };
}

// ── Tabling a Motion ────────────────────────────────────────────────────────

const orth: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Where Dive shoves a piece next to a rook: one square further along the line. */
function diveTarget(state: GameState, rook: Piece, target: Piece): Square | null {
  const df = fileOf(target.square) - fileOf(rook.square);
  const dr = rankOf(target.square) - rankOf(rook.square);
  if (Math.abs(df) + Math.abs(dr) !== 1) return null;
  const to = at(fileOf(target.square) + df, rankOf(target.square) + dr);
  if (!to || state.pieces.has(to) || getFlockPreview(state).includes(to)) return null;
  if (target.type === 'pawn' && (rankOf(to) === 1 || rankOf(to) === 8)) return null;
  return to;
}

/** One square back toward its own side, for a pawn that is pushed or dragged. */
function backSquare(state: GameState, pawn: Piece): Square | null {
  const to = at(fileOf(pawn.square), rankOf(pawn.square) + (pawn.color === 'white' ? -1 : 1));
  if (!to || state.pieces.has(to) || getFlockPreview(state).includes(to)) return null;
  if (rankOf(to) === (pawn.color === 'white' ? 1 : 8)) return null;
  return to;
}

function mostAdvancedPawn(state: GameState, color: Color): Piece | null {
  const pawns = [...state.pieces.values()].filter(p => p.color === color && p.type === 'pawn' && backSquare(state, p));
  if (!pawns.length) return null;
  const ahead = (p: Piece) => (color === 'white' ? rankOf(p.square) : 9 - rankOf(p.square));
  return pawns.sort((a, b) => ahead(b) - ahead(a) || fileOf(a.square) - fileOf(b.square))[0];
}

function flockKing(state: GameState): Piece | undefined {
  return [...state.pieces.values()].find(p => p.color === FLOCK && p.type === 'king');
}

function spacePawns(state: GameState): Piece[] {
  const king = flockKing(state);
  if (!king) return [];
  return [...state.pieces.values()].filter(p => p.color === VIKTOR && p.type === 'pawn' && dist(p.square, king.square) === 1 && backSquare(state, p));
}

/** Pieces of `color` (not the King) that have a legal move. */
function movers(state: GameState, color: Color): Piece[] {
  return [...state.pieces.values()].filter(p => p.color === color && p.type !== 'king' && getLegalMovesForPiece(state, p).length > 0);
}

/** The marks for a Motion, or null when it cannot be tabled now. Draws from the seeded generator. */
function markMotion(state: GameState, id: MotionId): { pieces: string[]; squares: Square[] } | null {
  const own = (pred: (p: Piece) => boolean) => [...state.pieces.values()].filter(p => p.color === FLOCK && pred(p));
  const clash = MOTION_CLASH[id];
  if (clash && state.activeModifiers.some(m => m.id === clash)) return null;
  switch (id) {
    case 'dive': {
      const pairs: [Piece, Piece][] = [];
      for (const rook of own(p => p.type === 'rook')) {
        for (const [df, dr] of orth) {
          const sq = at(fileOf(rook.square) + df, rankOf(rook.square) + dr);
          const target = sq ? state.pieces.get(sq) : undefined;
          if (target && target.color === VIKTOR && target.type !== 'king' && !target.isRealKing && diveTarget(state, rook, target)) pairs.push([rook, target]);
        }
      }
      const chosen = pick(state, pairs);
      return chosen ? { pieces: [chosen[0].id, chosen[1].id], squares: [chosen[0].square, chosen[1].square] } : null;
    }
    case 'talons': {
      // A knight still resting from an earlier double jump cannot be marked.
      const knight = pick(state, own(p => p.type === 'knight' && abilityCooldownLeft(p, MODIFIER_IDS.bulletTime) === 0));
      return knight ? { pieces: [knight.id], squares: [knight.square] } : null;
    }
    case 'berserk': {
      const piece = pick(state, own(p => p.type !== 'king' && p.type !== 'queen'));
      return piece ? { pieces: [piece.id], squares: [piece.square] } : null;
    }
    case 'shield': {
      const pawns = own(p => p.type === 'pawn');
      const guarded = own(p => p.type !== 'king' && p.type !== 'pawn' && pawns.some(pw => dist(pw.square, p.square) === 1));
      const out: Piece[] = [];
      for (let i = 0; i < 2 && guarded.length; i++) {
        const g = pick(state, guarded)!;
        out.push(g);
        guarded.splice(guarded.indexOf(g), 1);
      }
      return out.length ? { pieces: out.map(p => p.id), squares: out.map(p => p.square) } : null;
    }
    case 'tea': {
      const queens = [...state.pieces.values()].filter(p => p.type === 'queen');
      return queens.length ? { pieces: [], squares: queens.map(q => q.square) } : null;
    }
    case 'space': {
      const pawns = spacePawns(state);
      return pawns.length ? { pieces: pawns.map(p => p.id), squares: pawns.map(p => p.square) } : null;
    }
    case 'lunch': {
      const heavy = [...state.pieces.values()].filter(p => p.type === 'rook' || p.type === 'queen');
      return heavy.length ? { pieces: [], squares: heavy.map(p => p.square) } : null;
    }
    case 'seagull': {
      const pawns = [mostAdvancedPawn(state, VIKTOR), mostAdvancedPawn(state, FLOCK)].filter((p): p is Piece => Boolean(p));
      return pawns.length ? { pieces: pawns.map(p => p.id), squares: pawns.map(p => p.square) } : null;
    }
    case 'feeding': {
      const mine = movers(state, VIKTOR);
      // Never Viktor's only legal mover.
      const white = mine.length > 1 ? pick(state, mine) : null;
      const black = pick(state, own(p => p.type !== 'king'));
      if (!white || !black) return null;
      return { pieces: [white.id, black.id], squares: [white.square, black.square] };
    }
  }
}

/** The decks a Motion may come from now (tower-5.md section 9, Sittings). */
function deckFor(state: GameState, s: FlockState): MotionId[] {
  const all = Object.keys(MOTIONS) as MotionId[];
  if (s.sitting === 3) return all;
  const tally = flockTally(state, s);
  const leader = leadingBloc(state, s);
  let bloc = leader;
  if (s.sitting === 2) {
    // Coalition: the top two blocs take turns, leader first.
    const second = BLOCS.filter(b => b !== leader).sort((a, b) => tally[b] - tally[a])[0];
    bloc = s.coalition % 2 === 0 ? leader : second;
  }
  return all.filter(id => MOTIONS[id].bloc === bloc && (!MOTIONS[id].fromSitting || s.sitting >= MOTIONS[id].fromSitting!));
}

function tableMotion(next: GameState, s: FlockState, round: number): GameState {
  const deck = deckFor(next, s);
  // Never the same Motion twice running when another fits.
  const order = [...deck.filter(id => id !== s.lastMotion), ...deck.filter(id => id === s.lastMotion)];
  const fits: MotionId[] = [];
  for (const id of order) if (markMotion(cloneState(next), id)) fits.push(id);
  const fresh = fits.filter(id => id !== s.lastMotion);
  const id = pick(next, fresh.length ? fresh : fits);
  if (!id) {
    // Nothing fits: the floor waits for the next chance.
    s.nextStart = round + SITTINGS[s.sitting].every;
    return next;
  }
  const marks = markMotion(next, id)!;
  const startRound = Math.max(s.nextStart, round + lead(next));
  const def = MOTIONS[id];
  s.motion = { id, bloc: def.bloc, announced: round, startRound, endRound: startRound + Math.max(1, def.rounds), started: false, ...marks };
  s.nextStart = startRound + SITTINGS[s.sitting].every;
  s.lastMotion = id;
  if (s.sitting === 2) s.coalition++;
  s.stats = { ...s.stats, tabled: s.stats.tabled + 1, byBloc: { ...s.stats.byBloc, [def.bloc]: s.stats.byBloc[def.bloc] + 1 } };
  return event(next, `${BLOC_DEFS[def.bloc].name}: ${def.name}`, `Motion tabled, starts in round ${startRound}: ${def.text}`, marks.squares);
}

// ── Starting a Motion ───────────────────────────────────────────────────────

/** Slides a piece if it leaves no King in check (a Motion never checks anyone by starting). */
function safeSlide(next: GameState, from: Square, to: Square): boolean {
  const trial = cloneState(next);
  if (!slidePieceSafely(trial, from, to)) return false;
  if (isInCheck(trial, VIKTOR) || isInCheck(trial, FLOCK)) return false;
  next.pieces = trial.pieces;
  next.flags = trial.flags;
  return true;
}

function startMotion(state: GameState, s: FlockState): GameState {
  const m = s.motion!;
  const def = MOTIONS[m.id];
  let next = state;
  const fizzle = (why: string) => {
    s.motion = { ...m, started: true, done: true };
    s.stats = { ...s.stats, fizzled: s.stats.fizzled + 1 };
    return event(next, def.name, `Nothing happens. ${why}`);
  };
  const marked = m.pieces.map(id => findPiece(next, id));
  switch (m.id) {
    case 'dive': {
      const [rook, target] = marked;
      if (!rook || !target) return fizzle('A marked piece is gone.');
      const to = diveTarget(next, rook, target);
      if (!to || !safeSlide(next, target.square, to)) return fizzle('The shove is blocked or would leave a King in check.');
      s.motion = { ...m, started: true, done: true };
      return event(next, def.name, `Your ${target.type} is shoved from ${target.square} to ${to}.`, [target.square, to]);
    }
    case 'space': {
      const moved: Square[] = [];
      // Only the marked pawns, and only while they are still next to Gerald.
      const near = new Set(spacePawns(next).map(p => p.id));
      for (const pawn of marked.filter((p): p is Piece => Boolean(p) && near.has(p!.id))) {
        const to = backSquare(next, pawn);
        if (to && safeSlide(next, pawn.square, to)) moved.push(pawn.square, to);
      }
      if (!moved.length) return fizzle('No pawn of yours can step back.');
      s.motion = { ...m, started: true, done: true };
      return event(next, def.name, `Your pawns next to Gerald step back.`, moved);
    }
    case 'seagull': {
      const moved: Square[] = [];
      for (const pawn of marked) {
        // A marked pawn that has promoted since is not dragged.
        if (!pawn || pawn.type !== 'pawn') continue;
        const to = backSquare(next, pawn);
        if (to && safeSlide(next, pawn.square, to)) moved.push(pawn.square, to);
      }
      if (!moved.length) return fizzle('The marked pawns are gone or cannot be dragged back.');
      s.motion = { ...m, started: true, done: true };
      return event(next, def.name, `The marked pawns are dragged one square back.`, moved);
    }
    case 'talons': {
      const knight = marked[0];
      if (!knight) return fizzle('The marked knight is gone.');
      if (abilityCooldownLeft(knight, MODIFIER_IDS.bulletTime) > 0) return fizzle('The marked knight is still catching its breath.');
      next = grantDoubleJump(next, FLOCK);
      s.motion = { ...m, started: true, squares: [knight.square] };
      return event(next, def.name, `The knight on ${knight.square} may jump twice on its next move.`, [knight.square]);
    }
    case 'berserk': {
      const piece = marked[0];
      if (!piece) return fizzle('The marked piece is gone.');
      s.motion = { ...m, started: true, squares: [piece.square] };
      return event(next, def.name, `If the ${piece.type} on ${piece.square} captures on the Flock's next move, it captures once more.`, [piece.square]);
    }
    case 'shield': {
      const left = marked.filter((p): p is Piece => Boolean(p));
      if (!left.length) return fizzle('The marked pieces are gone.');
      s.motion = { ...m, started: true, squares: left.map(p => p.square) };
      return event(next, def.name, `The Flock pieces on ${left.map(p => p.square).join(' and ')} cannot be captured on your next move.`, left.map(p => p.square));
    }
    case 'feeding': {
      const left = marked.filter((p): p is Piece => Boolean(p));
      if (!left.length) return fizzle('The marked pieces are gone.');
      s.motion = { ...m, started: true, squares: left.map(p => p.square) };
      return event(next, def.name, `A pigeon sits on ${left.map(p => p.square).join(' and ')}. Each waits one move.`, left.map(p => p.square));
    }
    case 'tea':
    case 'lunch':
      s.motion = { ...m, started: true };
      return event(next, def.name, `Starts now: ${def.text}`, m.squares);
  }
}

/** Whether a started Motion is over. */
function finished(m: FlockMotion, round: number): boolean {
  if (m.done) return true;
  switch (m.id) {
    case 'tea':
    case 'lunch':
      return round >= m.endRound;
    case 'talons':
    case 'berserk':
      return Boolean(m.flockMoved);
    case 'shield':
      return Boolean(m.viktorMoved);
    case 'feeding':
      return Boolean(m.viktorMoved && m.flockMoved);
    default:
      return true;
  }
}

/** The Motion that is running now, if any. */
function running(s: FlockState | null, state: GameState): FlockMotion | null {
  const m = s?.motion;
  return m && m.started && !finished(m, roundOf(state)) ? m : null;
}

function moveBread(next: GameState, s: FlockState): void {
  const squares: Square[] = [];
  for (let r = 3; r <= 6; r++) for (let f = 0; f < 8; f++) squares.push(`${FILES[f]}${r}` as Square);
  const options = squares.filter(sq => sq !== s.bread && !getFlockPreview(next).includes(sq));
  s.bread = pick(next, options) ?? s.bread;
}

// ── Turn start ──────────────────────────────────────────────────────────────

function turnStart(state: GameState): GameState {
  const prev = getFlockState(state);
  if (!prev || state.status !== 'active' || prev.tick === state.turnNumber) return state;
  let next = cloneState(state);
  const s: FlockState = { ...prev, tick: state.turnNumber };
  s.leader = leadingBloc(next, s);
  if (state.turn !== VIKTOR) {
    save(next, s);
    return next;
  }
  const round = roundOf(state);
  for (const b of wiped(next, s)) if (s.stats.wipedAt[b] === undefined) s.stats = { ...s.stats, wipedAt: { ...s.stats.wipedAt, [b]: round } };

  // A Motion that is over: clear it, and the Bread square moves.
  if (s.motion?.started && finished(s.motion, round)) {
    const def = MOTIONS[s.motion.id];
    if (s.motion.id === 'talons') next = clearDoubleJump(next);
    if (!s.motion.done) next = event(next, def.name, 'The Motion ends.');
    s.motion = null;
    moveBread(next, s);
  }

  // Sittings only move forward. On a Sitting round nothing else happens.
  const target = targetSitting(next, s);
  if (target.sitting > s.sitting) {
    s.sitting = target.sitting;
    s.sittingReason = target.reason;
    s.coalition = 0;
    if (s.motion && !s.motion.started && s.motion.startRound <= round) s.motion = { ...s.motion, startRound: round + 1, endRound: s.motion.endRound + (round + 1 - s.motion.startRound) };
    const text = s.sitting === 2 ? 'Motions every 4 rounds; the top two blocs take turns, and Berserk is on the table.' : 'Gerald votes. Every voter votes as one, so there is no lean. Motions come from every bloc.';
    next = event(next, SITTINGS[s.sitting].name, text);
    save(next, s);
    return next;
  }

  if (s.motion && !s.motion.started && round >= s.motion.startRound) next = startMotion(next, s);
  if (!s.motion && round >= s.nextStart - lead(next) && !houseRuleBusy(next)) {
    next = tableMotion(next, s, round);
    if (s.motion) spendEarlyWarning(next);
  }
  save(next, s);
  return next;
}

function postMove(state: GameState, move: Move): GameState {
  const s = getFlockState(state);
  const m = s?.motion;
  if (!s || !m || !m.started || m.done) return state;
  const side = move.playerColor === VIKTOR ? { viktorMoved: true } : { flockMoved: true };
  let next = cloneState(state);
  if (m.id === 'talons' && move.playerColor === FLOCK) next = clearDoubleJump(next);
  save(next, { ...s, motion: { ...m, ...side } });
  return next;
}

function onCapture(state: GameState, move: Move): GameState {
  const s = getFlockState(state);
  const m = running(s, state);
  if (!s || !m || m.id !== 'berserk' || move.playerColor !== FLOCK || m.flockMoved) return state;
  const piece = state.pieces.get(move.to);
  if (!piece || piece.id !== m.pieces[0]) return state;
  const chainTo = getBestCaptureTarget(state, move.to);
  const victim = chainTo ? state.pieces.get(chainTo) : undefined;
  if (!chainTo || !victim || victim.type === 'king' || victim.isRealKing) return state;
  const chained = applyMoveInternal(state, buildMove(state, move.to, chainTo));
  // Recorded as done so the chain happens once.
  save(chained, { ...s, motion: { ...m, flockMoved: true } });
  return event(chained, 'Berserk', `The ${piece.type} captures again on ${chainTo}.`, [move.to, chainTo]);
}

// ── Move rules ──────────────────────────────────────────────────────────────

registerMoveRule(FLOCK_ID, (state, color) => {
  const s = getFlockState(state);
  const m = running(s, state);
  if (!m) return null;
  switch (m.id) {
    case 'lunch':
      return closingTimeRule('Lunch Recess: no rook or Queen moves this round.');
    case 'tea':
      return { allows: (st, move) => st.pieces.get(move.from)?.type !== 'queen' || capturedIds(st, move).length === 0, reason: 'Tea Break: Queens cannot capture.', demand: false };
    case 'shield': {
      if (color !== VIKTOR || m.viktorMoved) return null;
      const shielded = new Set(m.pieces);
      return { allows: (st, move) => !capturedIds(st, move).some(id => shielded.has(id)), reason: 'Shield Wall: that piece cannot be captured this move.', demand: false };
    }
    case 'feeding': {
      const held = color === VIKTOR ? (m.viktorMoved ? null : m.pieces[0]) : m.flockMoved ? null : m.pieces[1];
      if (!held) return null;
      return { allows: (st, move) => st.pieces.get(move.from)?.id !== held, reason: 'Feeding Time: a pigeon is sitting on that piece.', demand: false };
    }
    default:
      return null;
  }
});

const rules = moveRuleHooks(FLOCK_ID);

export const flockDef: ModifierDefinition = {
  id: FLOCK_ID,
  name: 'The Vote',
  category: 'E',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  onActivate(state) {
    const next = cloneState(state);
    const voters: Record<string, number> = {};
    VOTERS.forEach((v, i) => {
      const piece = next.pieces.get(v.square);
      if (v.bloc && piece && piece.color === FLOCK && piece.type === v.piece) voters[piece.id] = i;
    });
    const s: FlockState = {
      sitting: 1,
      sittingReason: 'start',
      voters,
      leader: 'doves',
      bread: 'd5',
      motion: null,
      nextStart: FLOCK_TUNING.firstStartRound,
      coalition: 0,
      lastMotion: null,
      tick: 0,
      stats: { tabled: 0, fizzled: 0, byBloc: { doves: 0, hawks: 0, crumbs: 0 }, wipedAt: {} },
    };
    moveBread(next, s);
    save(next, s);
    return next;
  },

  onTurnStart: turnStart,

  onPreMoveValidate(state, move) {
    const ruled = rules.onPreMoveValidate!(state, move);
    if (ruled.blocked) return ruled;
    const m = running(getFlockState(state), state);
    if (m?.id === 'talons' && move.ability === MODIFIER_IDS.bulletTime && move.playerColor === FLOCK && state.activeModifiers.some(x => x.name === SECOND_HAND_NAME)) {
      const piece = state.pieces.get(move.from);
      if (!piece || piece.id !== m.pieces[0]) return { blocked: true, reason: 'Talons: only the marked knight jumps twice.' };
    }
    return { blocked: false };
  },

  blocksPass: rules.blocksPass,
  onCapture,
  onPostMove: postMove,
};

modifierRegistry.registerHidden(flockDef);
// The shared one-at-a-time slot: a House Rule waits while a Motion is out.
registerEffectSlot(FLOCK_ID, state => !!getFlockState(state)?.motion);

/** The Flock's cards in the fight: The Birds, then The Vote. */
export function flockCards(): DraftModifierPick[] {
  return [
    { id: MODIFIER_IDS.theBirds, sourceColor: FLOCK },
    { id: FLOCK_ID, sourceColor: FLOCK },
  ];
}

/** Viktor's draft against the Flock (tower-5.md section 9, Setup). */
export const FLOCK_DRAFT_BLOCKS = {
  ids: [MODIFIER_IDS.theBirds],
  reason: 'The Flock is using these squares.',
} as const;

// ── The view ────────────────────────────────────────────────────────────────

export interface FlockView {
  round: number;
  sitting: Sitting;
  sittingName: string;
  sittingReason: SittingReason;
  tally: Record<Bloc, number>;
  leader: Bloc;
  /** One line: who leads and how the Flock plays. Gone in Full Flock. */
  lean: string;
  bread: Square;
  motion: null | {
    id: MotionId;
    name: string;
    bloc: Bloc;
    text: string;
    startRound: number;
    started: boolean;
    squares: Square[];
  };
  /** Each voter, with its bloc and whether it is still on the board. */
  voters: { name: string; bloc: Bloc | null; square: Square | null; quirk: string }[];
  stats: FlockStats;
}

export function getFlockView(state: GameState): FlockView | null {
  const s = getFlockState(state);
  if (!s) return null;
  const leader = leadingBloc(state, s);
  const where = new Map([...state.pieces.values()].map(p => [p.id, p.square]));
  const ids = Object.entries(s.voters);
  const m = s.motion && !(s.motion.started && finished(s.motion, roundOf(state))) ? s.motion : null;
  return {
    round: roundOf(state),
    sitting: s.sitting,
    sittingName: SITTINGS[s.sitting].name,
    sittingReason: s.sittingReason,
    tally: flockTally(state, s),
    leader,
    lean: s.sitting === 3 ? 'Gerald votes. The Flock plays as one: no lean.' : BLOC_DEFS[leader].lean,
    bread: s.bread,
    motion: m ? { id: m.id, name: MOTIONS[m.id].name, bloc: m.bloc, text: MOTIONS[m.id].text, startRound: m.startRound, started: m.started, squares: m.squares } : null,
    voters: VOTERS.map((v, i) => {
      const id = ids.find(([, index]) => index === i)?.[0];
      const king = v.bloc === null ? flockKing(state) : undefined;
      return { name: v.name, bloc: v.bloc, square: king ? king.square : id ? where.get(id) ?? null : null, quirk: v.quirk };
    }),
    stats: s.stats,
  };
}
