import type { ModifierDefinition } from '../../modifiers/types';
import { earlyWarningRounds, spendEarlyWarning } from '../../engine/napkins';
import type { Color, DraftModifierPick, GameState, Move, PieceType, Square } from '../../engine/types';
import { appendGameEvent, cloneState, hasAnyValidMove } from '../../engine/gameLoop';
import { getHiddenPieceIds, getVisibleSquares } from '../../engine/visibility';
import { isInCheck, getLegalMovesForPiece } from '../../engine/moveGenerator';
import { prngPickIndex } from '../../engine/prng';
import { hasRelic, MATCH_RELICS } from '../../engine/relics';
import { registerBossChoiceProxy } from '../../engine/bossChoice';
import { modifierRegistry } from '../../modifiers/registry';
import { moveRuleHooks, registerMoveRule } from '../../modifiers/move-rules';
import { affectsColor } from '../../modifiers/owner';
import { capturedIds } from '../../modifiers/captures';
import { darkView } from '../../modifiers/definitions/dark-and-scared';
import { MODIFIER_IDS } from '../../modifiers/ids';
import { DIPLOMAT_TUNING, SESSIONS, TREATIES, type Session, type TreatyId } from './diplomatData';
import { houseRuleBusy, registerEffectSlot } from '../house/framework';

/**
 * Tower 4's boss, the Diplomat (docs/story/tower-4.md section 9). Terms: every
 * few rounds the Diplomat lays a Treaty with an Accept and a Refuse outcome,
 * both shown in full. Viktor answers before his move (a `bossChoice` made by
 * the player, kept in the match record); the outcome starts a round later, so
 * he always moves once knowing what comes. One outcome at a time. Refusals
 * move the Sessions on; from Hard Bargaining a Noted refusal makes the next
 * Refuse outcome a round longer. The Final Offer ends the Treaties.
 *
 * Every mark comes from the match's seeded generator when the Treaty is laid.
 * Rounds are `flags.fullMoveNumber`; everything happens at the start of
 * Viktor's turn. Viktor is White, the Diplomat Black.
 */

export const DIPLOMAT_ID = 'BOSS-diplomat';
/** Lady Lorgnette's Gossip: the first Treaty is laid a round early. */
export const DIPLOMAT_GOSSIP_ID = 'BOSS-diplomat-gossip';
/** The Dossier's "Write No": the first Noted does not count. */
export const DIPLOMAT_DOSSIER_ID = 'BOSS-diplomat-dossier';

const VIKTOR: Color = 'white';
const DIPLOMAT: Color = 'black';
const FILES = 'abcdefgh';

export type Answer = 'accept' | 'refuse';

export interface TreatyMarks {
  /** Marked pieces by side (piece ids): Diplomatic Immunity. */
  pieces?: Partial<Record<Color, string>>;
  /** A closed file: Border Agreement. */
  file?: string;
  /** Where a returned piece lands, by side: Exchange of Prisoners, The Concession. */
  squares?: Partial<Record<Color, Square>>;
  /** The piece type each side gets back. */
  returns?: Partial<Record<Color, PieceType>>;
}

export interface Treaty {
  id: TreatyId;
  laidRound: number;
  /** Viktor answers at the start of this round, before his move. */
  answerRound: number;
  marks: TreatyMarks;
  /** Rounds Noted adds to the Refuse outcome (0 or 1). */
  extend: number;
}

export type EffectKind = 'noCapture' | 'fog' | 'immune' | 'queenBlock' | 'border' | 'lightsOut' | 'night' | 'return';

export interface Effect {
  treaty: TreatyId;
  answer: Answer;
  kind: EffectKind;
  /** The sides it binds. */
  sides: Color[];
  marks: TreatyMarks;
  startRound: number;
  endRound: number;
  started: boolean;
  /** Castling is lost when it starts (The Concession). */
  noCastling?: boolean;
}

export type SessionReason = 'start' | 'material' | 'refusals' | 'round';

export interface DiplomatStats {
  laid: number;
  accepted: Partial<Record<TreatyId, number>>;
  refused: Partial<Record<TreatyId, number>>;
  noted: number;
  /** Parts of an outcome that did nothing (a returned piece with no safe square). */
  fizzled: number;
}

export interface DiplomatState {
  session: Session;
  sessionReason: SessionReason;
  refusedInSession: number;
  /** Rounds the next Refuse outcome gains (Noted, at most 1). */
  extend: number;
  /** The Dossier's free Noted is still unused. */
  dossier: boolean;
  /** The Gossip's early first Treaty is still unused. */
  gossip: boolean;
  treaty: Treaty | null;
  effect: Effect | null;
  /** The next Treaty is answered at the start of this round. */
  nextAt: number;
  /** The Final Offer was answered: no more Treaties. */
  closed: boolean;
  /** Masks the Diplomat has shown: 2 once the Final Offer is refused. */
  masks: 1 | 2;
  /** Pieces brought back so far, by side, so they are not lost twice. */
  returned: { color: Color; type: PieceType }[];
  /** Lights Out: pieces shown this round (a check or a capture reveals). */
  revealed: { round: number; ids: string[] };
  lastTreaty: TreatyId | null;
  tick: number;
  stats: DiplomatStats;
}

const VALUES: Partial<Record<PieceType, number>> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };
const DIPLOMAT_START = 39;

export function getDiplomatState(state: GameState): DiplomatState | null {
  return (state.modifierState[DIPLOMAT_ID] as DiplomatState | undefined) ?? null;
}

function save(state: GameState, s: DiplomatState): void {
  state.modifierState = { ...state.modifierState, [DIPLOMAT_ID]: s };
}

export function diplomatMaterialLost(state: GameState): number {
  let total = 0;
  for (const piece of state.pieces.values()) if (piece.color === DIPLOMAT) total += VALUES[piece.type] ?? 3;
  return Math.max(0, DIPLOMAT_START - total);
}

const roundOf = (state: GameState): number => state.flags.fullMoveNumber;
const other = (c: Color): Color => (c === 'white' ? 'black' : 'white');

function event(state: GameState, title: string, message: string, squares: Square[] = []): GameState {
  return appendGameEvent(state, {
    ply: state.moveHistory.length + 1,
    type: 'modifier',
    modifierId: DIPLOMAT_ID,
    title,
    message,
    ...(squares.length ? { squares: [...new Set(squares)] } : {}),
  });
}

/** Rounds a Treaty is laid ahead of its answer: 1, or 2 with a warning relic (or the Gossip, first Treaty only). */
function lead(state: GameState, s: DiplomatState): number {
  const relic = [MATCH_RELICS.lorgnette, MATCH_RELICS.almanac, MATCH_RELICS.pocketWatch, MATCH_RELICS.crayonOfTruth].some(id => hasRelic(state, VIKTOR, id));
  // Early Warning (a Story Napkin) adds a round, until a Treaty is laid with it.
  return (relic || s.gossip ? 2 : 1) + earlyWarningRounds(state);
}

function pick<T>(state: GameState, items: readonly T[]): T | null {
  if (!items.length) return null;
  const [idx, prng] = prngPickIndex(state.prngState, items.length);
  state.prngState = prng;
  return items[idx];
}

// ── Lost pieces ─────────────────────────────────────────────────────────────

/** Non-pawn, non-King pieces `color` has lost and not had back, by value low to high. */
export function lostPieces(state: GameState, s: Pick<DiplomatState, 'returned'>, color: Color): PieceType[] {
  const lost: PieceType[] = [];
  for (const record of state.moveHistory) {
    const p = record.pieceCaptured;
    if (p && p.color === color && p.type !== 'pawn' && p.type !== 'king') lost.push(p.type);
  }
  for (const r of s.returned) {
    if (r.color !== color) continue;
    const i = lost.indexOf(r.type);
    if (i >= 0) lost.splice(i, 1);
  }
  const order: PieceType[] = ['knight', 'bishop', 'rook', 'queen'];
  return lost.sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

function backRankSquares(state: GameState, color: Color): Square[] {
  const rank = color === 'white' ? '1' : '8';
  return [...FILES].map(f => `${f}${rank}` as Square).filter(x => !state.pieces.has(x) && !state.tiles.get(x)?.isVoid);
}

/** A piece put back for `color` on `square`, or null when it would give check, leave its King in check or the square is taken. */
function withReturn(state: GameState, color: Color, type: PieceType, square: Square): GameState | null {
  if (state.pieces.has(square) || state.tiles.get(square)?.isVoid) return null;
  const next = cloneState(state);
  next.pieces.set(square, { id: `diplomat-${color}-${type}-${state.moveHistory.length + 1}`, type, color, square, cooldowns: {} });
  // It never gives check, and never leaves its own side in a check it was not already in.
  if (isInCheck(next, other(color)) || (isInCheck(next, color) && !isInCheck(state, color))) return null;
  // Nor does it leave the other side with no legal move (an outcome never stalemates or mates by starting).
  if (other(color) === next.turn && !hasAnyValidMove(next)) return null;
  return next;
}

function canCastle(state: GameState, color: Color): boolean {
  const r = state.flags.castlingRights[color];
  return r.kingSide || r.queenSide;
}

// ── Treaties ────────────────────────────────────────────────────────────────

/** Cards whose fog or lights would clash with a fog Treaty. */
const FOG_CLASH: readonly string[] = [MODIFIER_IDS.darkAndScared, MODIFIER_IDS.nightShift, MODIFIER_IDS.jumpScare];

function treatyFits(state: GameState, s: DiplomatState, id: TreatyId): boolean {
  if ((id === 'ceasefire' || id === 'lightsOut') && state.activeModifiers.some(m => FOG_CLASH.includes(m.id))) return false;
  if (id === 'prisoners') return lostPieces(state, s, VIKTOR).length > 0 && lostPieces(state, s, DIPLOMAT).length > 0
    && backRankSquares(state, VIKTOR).length > 0 && backRankSquares(state, DIPLOMAT).length > 0;
  if (id === 'concession') return canCastle(state, VIKTOR) && lostPieces(state, s, VIKTOR).some(t => t !== 'queen') && backRankSquares(state, VIKTOR).length > 0;
  if (id === 'immunity') return ([VIKTOR, DIPLOMAT] as Color[]).every(c => [...state.pieces.values()].some(p => p.color === c && p.type !== 'king' && !p.isRealKing && seenBy(state, other(c), p.id, p.square)));
  if (id === 'embargo') return [...state.pieces.values()].some(p => p.type === 'queen');
  return true;
}

function seenBy(state: GameState, viewer: Color, id: string, square: Square): boolean {
  const visible = getVisibleSquares(state, viewer);
  return (!visible || visible.has(square)) && !getHiddenPieceIds(state, viewer).has(id);
}

function markTreaty(state: GameState, s: DiplomatState, id: TreatyId): TreatyMarks {
  const marks: TreatyMarks = {};
  if (id === 'immunity') {
    marks.pieces = {};
    for (const c of [VIKTOR, DIPLOMAT]) {
      // Only a piece the other side can see, so a mark never gives a hidden piece away.
      const pieces = [...state.pieces.values()].filter(p => p.color === c && p.type !== 'king' && !p.isRealKing && seenBy(state, other(c), p.id, p.square)).sort((a, b) => a.square.localeCompare(b.square)); // By square: piece ids are random, squares are not.
      const p = pick(state, pieces);
      if (p) marks.pieces[c] = p.id;
    }
  } else if (id === 'border') {
    marks.file = pick(state, [...'bcdefg']) ?? 'd';
  } else if (id === 'prisoners' || id === 'concession') {
    marks.squares = {};
    marks.returns = {};
    const sides: Color[] = id === 'prisoners' ? [VIKTOR, DIPLOMAT] : [VIKTOR];
    for (const c of sides) {
      const lost = lostPieces(state, s, c).filter(t => id === 'prisoners' || t !== 'queen');
      const type = id === 'prisoners' ? lost[0] : lost[lost.length - 1];
      const square = pick(state, backRankSquares(state, c));
      if (type && square) {
        marks.returns[c] = type;
        marks.squares[c] = square;
      }
    }
  }
  return marks;
}

function layTreaty(next: GameState, s: DiplomatState, round: number, answerRound: number): GameState {
  const deck = SESSIONS[s.session].deck.filter(id => treatyFits(next, s, id));
  // Never the same Treaty twice in a row when another fits.
  const fresh = deck.length > 1 ? deck.filter(id => id !== s.lastTreaty) : deck;
  const id = pick(next, fresh);
  if (!id) {
    s.nextAt = round + 1;
    return next;
  }
  const marks = markTreaty(next, s, id);
  const extend = id === 'finalOffer' ? 0 : s.extend;
  s.treaty = { id, laidRound: round, answerRound, marks, extend };
  s.lastTreaty = id;
  s.gossip = false;
  s.stats = { ...s.stats, laid: s.stats.laid + 1 };
  const def = TREATIES[id];
  const when = answerRound > round ? ' Answer it next round.' : ' Answer it before your move.';
  return event(next, def.name, `Envoy slides a Treaty across the table. Accept: ${outcomeText(s.treaty, 'accept')} Refuse: ${outcomeText(s.treaty, 'refuse')}${when}`, markSquares(next, s.treaty.marks));
}

/** Rounds an outcome lasts. */
export function outcomeRounds(treaty: Pick<Treaty, 'id' | 'extend'>, answer: Answer): number {
  const base: Partial<Record<TreatyId, [number, number]>> = {
    ceasefire: [1, 2],
    immunity: [2, 1],
    embargo: [2, 1],
    border: [2, 1],
    lightsOut: [1, 2],
  };
  const pair = base[treaty.id];
  if (!pair) return 0;
  return answer === 'accept' ? pair[0] : pair[1] + treaty.extend;
}

/** One plain line for an outcome, with its length. */
export function outcomeText(treaty: Pick<Treaty, 'id' | 'extend'>, answer: Answer): string {
  const def = TREATIES[treaty.id];
  const n = outcomeRounds(treaty, answer);
  const text = answer === 'accept' ? def.accept : def.refuse;
  return text.replace('{n} round(s)', `${n} round${n === 1 ? '' : 's'}`).replace('{n}', String(n));
}

/** Squares a Treaty's marks point at, for the board. */
export function markSquares(state: GameState, marks: TreatyMarks): Square[] {
  const out: Square[] = [];
  for (const id of Object.values(marks.pieces ?? {})) {
    const piece = [...state.pieces.values()].find(p => p.id === id);
    if (piece) out.push(piece.square);
  }
  if (marks.file) for (let r = 1; r <= 8; r++) out.push(`${marks.file}${r}` as Square);
  out.push(...Object.values(marks.squares ?? {}));
  return out;
}

function effectFor(treaty: Treaty, answer: Answer, round: number): Effect | null {
  const both: Color[] = [VIKTOR, DIPLOMAT];
  const len = outcomeRounds(treaty, answer);
  const base = { treaty: treaty.id, answer, startRound: round + 1, endRound: round + 1 + len, started: false, marks: treaty.marks };
  switch (treaty.id) {
    case 'ceasefire':
      return answer === 'accept' ? { ...base, kind: 'noCapture', sides: both } : { ...base, kind: 'fog', sides: both };
    case 'immunity':
      return {
        ...base,
        kind: 'immune',
        sides: both,
        marks: { pieces: answer === 'accept' ? treaty.marks.pieces : { [DIPLOMAT]: treaty.marks.pieces?.[DIPLOMAT] } },
      };
    case 'embargo':
      return { ...base, kind: 'queenBlock', sides: answer === 'accept' ? both : [VIKTOR] };
    case 'border':
      return { ...base, kind: 'border', sides: answer === 'accept' ? both : [VIKTOR] };
    case 'lightsOut':
      return answer === 'accept' ? { ...base, kind: 'lightsOut', sides: both } : { ...base, kind: 'night', sides: both };
    case 'prisoners':
      return answer === 'accept' ? { ...base, kind: 'return', sides: both, endRound: round + 2 } : null;
    case 'concession':
      return answer === 'accept' ? { ...base, kind: 'return', sides: [VIKTOR], endRound: round + 2, noCastling: true } : null;
    default:
      return null;
  }
}

/** An outcome's line with its real length (Noted included). */
export function effectText(e: Pick<Effect, 'treaty' | 'answer' | 'startRound' | 'endRound' | 'kind'>): string {
  if (e.kind === 'return') return '';
  const extend = Math.max(0, e.endRound - e.startRound - outcomeRounds({ id: e.treaty, extend: 0 }, e.answer));
  return outcomeText({ id: e.treaty, extend }, e.answer);
}

/** True while an effect binds the board. */
function live(s: DiplomatState | null, state: GameState): Effect | null {
  const e = s?.effect;
  if (!e || !e.started) return null;
  const round = roundOf(state);
  return round >= e.startRound && round < e.endRound ? e : null;
}

// ── Sessions ────────────────────────────────────────────────────────────────

function targetSession(state: GameState, s: DiplomatState): { session: Session; reason: SessionReason } {
  const round = roundOf(state);
  const lost = diplomatMaterialLost(state);
  let session = s.session;
  let reason = s.sessionReason;
  for (const n of [2, 3] as Session[]) {
    if (n <= session) continue;
    const def = SESSIONS[n];
    const why: SessionReason | null = lost >= def.lost ? 'material' : n === s.session + 1 && s.refusedInSession >= DIPLOMAT_TUNING.refusals ? 'refusals' : round >= def.round ? 'round' : null;
    if (!why) continue;
    session = n;
    reason = why;
  }
  return { session, reason };
}

// ── Turn start ──────────────────────────────────────────────────────────────

function startEffect(next: GameState, s: DiplomatState, e: Effect): GameState {
  const name = TREATIES[e.treaty].name;
  if (e.kind !== 'return') {
    s.effect = { ...e, started: true };
    return event(next, name, `${e.answer === 'accept' ? 'Accepted' : 'Refused'}, and it starts now: ${effectText(e)}`, markSquares(next, e.marks));
  }
  let out = next;
  const done: string[] = [];
  const returnedBefore = s.returned.length;
  for (const c of e.sides) {
    const type = e.marks.returns?.[c];
    const square = e.marks.squares?.[c];
    const back = type && square ? withReturn(out, c, type, square) : null;
    if (back && type && square) {
      out = back;
      s.returned = [...s.returned, { color: c, type }];
      done.push(`${c === VIKTOR ? 'Your' : 'Their'} ${type} comes back on ${square}.`);
    } else {
      s.stats = { ...s.stats, fizzled: s.stats.fizzled + 1 };
      done.push(`${c === VIKTOR ? 'You get' : 'They get'} nothing back: the marked square is taken or not safe.`);
    }
  }
  // The Concession: castling goes only when the piece really comes back.
  if (e.noCastling && s.returned.length > returnedBefore) {
    out.flags = { ...out.flags, castlingRights: { ...out.flags.castlingRights, [VIKTOR]: { kingSide: false, queenSide: false } } };
    done.push('You lose all castling rights.');
  }
  s.effect = { ...e, started: true };
  return event(out, name, done.join(' '), Object.values(e.marks.squares ?? {}));
}

function turnStart(state: GameState): GameState {
  const prev = getDiplomatState(state);
  if (!prev || state.status !== 'active' || state.turn !== VIKTOR || prev.tick === state.turnNumber) return state;
  let next = cloneState(state);
  const s: DiplomatState = { ...prev, tick: state.turnNumber };
  const round = roundOf(state);

  // The running outcome: start it, or end it.
  const e = s.effect;
  if (e && !e.started && round >= e.startRound) next = startEffect(next, s, e);
  else if (e && e.started && round >= e.endRound) {
    s.effect = null;
    if (e.kind !== 'return') next = event(next, TREATIES[e.treaty].name, 'The Treaty ends.');
  }
  if (s.effect && s.effect.started && round >= s.effect.endRound) s.effect = null;

  // Sessions only move forward. On a Session round nothing else is laid, except the Final Offer.
  if (!s.closed) {
    const target = targetSession(next, s);
    if (target.session > s.session) {
      s.session = target.session;
      s.sessionReason = target.reason;
      s.refusedInSession = 0;
      next = event(next, SESSIONS[s.session].name, s.session === 2 ? 'Treaties every 5 rounds, all seven of them, and Noted starts to count.' : 'One last Treaty. Its answer ends the Treaties.');
      if (s.session === 3) {
        // Laid at once, whatever is running: its answer ends the Treaties.
        s.treaty = null;
        next = layTreaty(next, s, round, round);
      }
      save(next, s);
      return next;
    }
  }

  // A new Treaty: one at a time, never while an outcome waits or runs.
  if (!s.closed && s.session < 3 && !s.treaty && !s.effect && round >= s.nextAt - (lead(next, s) - 1) && !houseRuleBusy(next)) {
    // Answered a round after laying with a warning relic, even when a Session round held it back.
    next = layTreaty(next, s, round, Math.max(s.nextAt, round + lead(next, s) - 1));
    if (s.treaty) spendEarlyWarning(next);
  }
  save(next, s);
  return next;
}

// ── The answer ──────────────────────────────────────────────────────────────

function answerTreaty(state: GameState, data: unknown): GameState | null {
  const s0 = getDiplomatState(state);
  const answer = (data as { answer?: unknown } | null)?.answer;
  if (!s0?.treaty || (answer !== 'accept' && answer !== 'refuse')) return null;
  if (roundOf(state) < s0.treaty.answerRound || state.turn !== VIKTOR) return null;
  let next = cloneState(state);
  const s: DiplomatState = { ...s0 };
  const treaty = s0.treaty;
  const round = roundOf(state);
  const def = TREATIES[treaty.id];
  s.treaty = null;
  const count = answer === 'accept' ? s.stats.accepted : s.stats.refused;
  s.stats = { ...s.stats, [answer === 'accept' ? 'accepted' : 'refused']: { ...count, [treaty.id]: (count[treaty.id] ?? 0) + 1 } };

  if (treaty.id === 'finalOffer') {
    s.closed = true;
    if (answer === 'accept') {
      next = event(next, def.name, 'Viktor signs. The match ends in a draw.');
      next.status = 'draw';
      next.drawReason = 'agreement';
    } else {
      s.masks = 2;
      next = event(next, def.name, 'Refused. The Diplomat removes the silver mask. Underneath is another, gold. No more Treaties.');
    }
    save(next, s);
    return next;
  }

  // The Refuse outcome took Noted's extra round: it is spent.
  if (answer === 'refuse' && treaty.extend > 0 && outcomeRounds(treaty, 'refuse') > 0) s.extend = 0;
  const effect = effectFor(treaty, answer, round);
  let note = '';
  if (answer === 'refuse') {
    s.refusedInSession += 1;
    if (!effect) {
      // Noted: nothing now. From Hard Bargaining it makes the next Refuse outcome a round longer.
      s.stats = { ...s.stats, noted: s.stats.noted + 1 };
      if (s.session >= 2) {
        if (s.dossier) {
          s.dossier = false;
          note = ' Noted. (Your "No" on the Dossier: this one does not count.)';
        } else {
          s.extend = 1;
          note = ' Noted. The next Refuse outcome lasts a round longer.';
        }
      } else note = ' Noted.';
    }
  }
  s.effect = effect;
  s.nextAt = Math.max(effect ? effect.endRound : round + 1, round + SESSIONS[s.session].every);
  next = event(next, def.name, `Viktor ${answer === 'accept' ? 'accepts' : 'refuses'}.${effect ? ` It starts next round: ${outcomeText(treaty, answer)}` : ''}${note}`, markSquares(next, treaty.marks));
  save(next, s);
  return next;
}

// ── Move rules ──────────────────────────────────────────────────────────────

function crossesFile(move: Move, file: string, state: GameState): boolean {
  if (move.to[0] === file) return true;
  const piece = state.pieces.get(move.from);
  if (!piece || piece.type === 'knight') return false;
  const a = FILES.indexOf(move.from[0]);
  const b = FILES.indexOf(move.to[0]);
  const f = FILES.indexOf(file);
  if (f > Math.min(a, b) && f < Math.max(a, b)) return true;
  // Castling: the rook crosses too (its corner to the King's start).
  if (piece.type === 'king' && Math.abs(a - b) === 2) {
    const rook = b < a ? 0 : FILES.length - 1;
    return f > Math.min(rook, a) && f < Math.max(rook, a);
  }
  return false;
}

const REASONS: Partial<Record<EffectKind, string>> = {
  noCapture: 'Ceasefire: no captures this round.',
  immune: 'Diplomatic Immunity: the marked piece cannot be captured.',
  queenBlock: 'Trade Embargo: this Queen cannot capture.',
  border: 'Border Agreement: the marked file is closed.',
};

registerMoveRule(DIPLOMAT_ID, (state, color) => {
  const e = live(getDiplomatState(state), state);
  if (!e || !REASONS[e.kind]) return null;
  if (e.kind === 'immune') {
    const immune = new Set(Object.entries(e.marks.pieces ?? {}).filter(([c]) => c !== color).map(([, id]) => id));
    if (!immune.size) return null;
    return { allows: (st, move) => !capturedIds(st, move).some(id => immune.has(id)), reason: REASONS.immune!, demand: false };
  }
  if (!e.sides.includes(color)) return null;
  if (e.kind === 'noCapture') return { allows: (st, move) => capturedIds(st, move).length === 0, reason: REASONS.noCapture!, demand: false };
  if (e.kind === 'queenBlock') {
    return { allows: (st, move) => st.pieces.get(move.from)?.type !== 'queen' || capturedIds(st, move).length === 0, reason: REASONS.queenBlock!, demand: false };
  }
  const file = e.marks.file!;
  return { allows: (st, move) => !crossesFile(move, file, st), reason: REASONS.border!, demand: false };
});

const rules = moveRuleHooks(DIPLOMAT_ID);

export const diplomatDef: ModifierDefinition = {
  id: DIPLOMAT_ID,
  name: 'Terms',
  category: 'D',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  onActivate(state) {
    const next = cloneState(state);
    const s: DiplomatState = {
      session: 1,
      sessionReason: 'start',
      refusedInSession: 0,
      extend: 0,
      dossier: affectsColor(next, DIPLOMAT_DOSSIER_ID, DIPLOMAT),
      gossip: affectsColor(next, DIPLOMAT_GOSSIP_ID, DIPLOMAT),
      treaty: null,
      effect: null,
      nextAt: DIPLOMAT_TUNING.firstAnswerRound,
      closed: false,
      masks: 1,
      returned: [],
      revealed: { round: 0, ids: [] },
      lastTreaty: null,
      tick: 0,
      stats: { laid: 0, accepted: {}, refused: {}, noted: 0, fizzled: 0 },
    };
    save(next, s);
    return next;
  },

  onTurnStart: turnStart,

  bossChoicePending(state) {
    const s = getDiplomatState(state);
    if (!s?.treaty || state.status !== 'active' || state.turn !== VIKTOR) return null;
    return roundOf(state) >= s.treaty.answerRound ? { id: DIPLOMAT_ID, kind: 'treaty', by: 'player' } : null;
  },

  onBossChoice: answerTreaty,

  onPreMoveValidate: rules.onPreMoveValidate,
  blocksPass: rules.blocksPass,

  getVisibleSquares(state, color) {
    const e = live(getDiplomatState(state), state);
    return e && (e.kind === 'fog' || e.kind === 'night') ? darkView(state, color) : null;
  },

  getHiddenPieces(state) {
    const s = getDiplomatState(state);
    const e = live(s, state);
    if (!s || e?.kind !== 'lightsOut') return [];
    const revealed = new Set(s.revealed.round === roundOf(state) ? s.revealed.ids : []);
    return [...state.pieces.values()].filter(p => p.type !== 'king' && !p.isRealKing && !revealed.has(p.id)).map(p => p.id);
  },

  revealPieces(state, pieceIds) {
    const s = getDiplomatState(state);
    if (!s || live(s, state)?.kind !== 'lightsOut') return state;
    const round = roundOf(state);
    const before = s.revealed.round === round ? s.revealed.ids : [];
    return { ...state, modifierState: { ...state.modifierState, [DIPLOMAT_ID]: { ...s, revealed: { round, ids: [...new Set([...before, ...pieceIds])] } } } };
  },
};

const marker = (id: string, name: string): ModifierDefinition => ({ id, name, category: 'D', pointCost: 0, curseRating: 0, activeFor: 'both', draftScope: 'owned' });

modifierRegistry.registerHidden(marker(DIPLOMAT_GOSSIP_ID, 'The Gossip'));
modifierRegistry.registerHidden(marker(DIPLOMAT_DOSSIER_ID, '"No"'));
modifierRegistry.registerHidden(diplomatDef);
// The shared one-at-a-time slot: a House Rule waits while a Treaty or its effect is out.
registerEffectSlot(DIPLOMAT_ID, state => { const s = getDiplomatState(state); return !!(s?.treaty || s?.effect); });

/** The Diplomat's fixed cards, in activation order: Poker Face, Sus, then Terms. */
export function diplomatCards(options: { gossip?: boolean; dossier?: boolean } = {}): DraftModifierPick[] {
  return [
    { id: MODIFIER_IDS.pokerFace, sourceColor: DIPLOMAT },
    { id: MODIFIER_IDS.sus, sourceColor: DIPLOMAT },
    ...(options.gossip ? [{ id: DIPLOMAT_GOSSIP_ID, sourceColor: DIPLOMAT }] : []),
    ...(options.dossier ? [{ id: DIPLOMAT_DOSSIER_ID, sourceColor: DIPLOMAT }] : []),
    { id: DIPLOMAT_ID, sourceColor: DIPLOMAT },
  ];
}

// ── The Viktor proxy (balance runs and simulated runs) ──────────────────────

function material(state: GameState, color: Color): number {
  let total = 0;
  for (const p of state.pieces.values()) if (p.color === color) total += VALUES[p.type] ?? 3;
  return total;
}

function captureCount(state: GameState, color: Color, onlyQueen = false): number {
  let n = 0;
  for (const p of state.pieces.values()) {
    if (p.color !== color || (onlyQueen && p.type !== 'queen')) continue;
    for (const to of getLegalMovesForPiece(state, p)) if (state.pieces.get(to)?.color === other(color)) n++;
  }
  return n;
}

/**
 * How a simple player answers (tower-4.md section 9, Pillar 2): a rule of
 * thumb per Treaty that reads the board, standing in for "accept when Accept
 * scores better for him".
 */
export function diplomatProxyAnswer(state: GameState): Answer {
  const s = getDiplomatState(state);
  const t = s?.treaty;
  if (!t) return 'refuse';
  const ahead = material(state, VIKTOR) - material(state, DIPLOMAT);
  switch (t.id) {
    case 'ceasefire':
      // A pause helps when their pieces have something to take.
      return captureCount(state, DIPLOMAT) > captureCount(state, VIKTOR) ? 'accept' : 'refuse';
    case 'immunity': {
      // Refuse when their marked piece is one he can take now.
      const theirs = t.marks.pieces?.[DIPLOMAT];
      const target = [...state.pieces.values()].find(p => p.id === theirs);
      const hit = target && [...state.pieces.values()].some(p => p.color === VIKTOR && getLegalMovesForPiece(state, p).includes(target.square));
      return hit ? 'refuse' : 'accept';
    }
    case 'embargo':
      return captureCount(state, DIPLOMAT, true) >= captureCount(state, VIKTOR, true) ? 'accept' : 'refuse';
    case 'border': {
      const file = t.marks.file!;
      const onFile = (c: Color) => [...state.pieces.values()].filter(p => p.color === c && p.type !== 'king' && p.square[0] === file).length;
      return onFile(DIPLOMAT) >= onFile(VIKTOR) ? 'accept' : 'refuse';
    }
    case 'lightsOut':
      return ahead >= 0 ? 'accept' : 'refuse';
    case 'prisoners': {
      const mine = VALUES[t.marks.returns?.[VIKTOR] ?? 'pawn'] ?? 0;
      const theirs = VALUES[t.marks.returns?.[DIPLOMAT] ?? 'pawn'] ?? 0;
      return mine >= theirs ? 'accept' : 'refuse';
    }
    case 'concession':
      return t.marks.returns?.[VIKTOR] === 'rook' || state.flags.fullMoveNumber > 20 ? 'accept' : 'refuse';
    case 'finalOffer':
      return ahead <= -6 ? 'accept' : 'refuse';
  }
}

registerBossChoiceProxy(DIPLOMAT_ID, state => ({ answer: diplomatProxyAnswer(state) }));

/** What the boss strip and the Treaty card show. */
export interface DiplomatView {
  round: number;
  session: Session;
  sessionName: string;
  sessionReason: SessionReason;
  refusedInSession: number;
  refusalGoal: number;
  masks: 1 | 2;
  closed: boolean;
  /** Rounds Noted adds to the next Refuse outcome. */
  extend: number;
  treaty: (Treaty & { name: string; line: string; accept: string; refuse: string; due: boolean; acceptSquares: Square[]; refuseSquares: Square[] }) | null;
  effect: (Effect & { name: string; text: string; roundsLeft: number; squares: Square[] }) | null;
  stats: DiplomatStats;
}

export function getDiplomatView(state: GameState): DiplomatView | null {
  const s = getDiplomatState(state);
  if (!s) return null;
  const round = roundOf(state);
  const t = s.treaty;
  const e = s.effect;
  const acceptSquares = (tr: Treaty) => markSquares(state, tr.marks);
  const refuseSquares = (tr: Treaty) => tr.id === 'immunity' ? markSquares(state, { pieces: { [DIPLOMAT]: tr.marks.pieces?.[DIPLOMAT] } }) : tr.id === 'prisoners' || tr.id === 'concession' ? [] : markSquares(state, tr.marks);
  return {
    round,
    session: s.session,
    sessionName: SESSIONS[s.session].name,
    sessionReason: s.sessionReason,
    refusedInSession: s.refusedInSession,
    refusalGoal: DIPLOMAT_TUNING.refusals,
    masks: s.masks,
    closed: s.closed,
    extend: s.extend,
    treaty: t ? {
      ...t,
      name: TREATIES[t.id].name,
      line: TREATIES[t.id].line,
      accept: outcomeText(t, 'accept'),
      refuse: outcomeText(t, 'refuse'),
      due: round >= t.answerRound,
      acceptSquares: acceptSquares(t),
      refuseSquares: refuseSquares(t),
    } : null,
    effect: e ? {
      ...e,
      name: TREATIES[e.treaty].name,
      text: effectText(e),
      roundsLeft: Math.max(0, (e.started ? e.endRound : e.startRound) - round),
      squares: markSquares(state, e.marks),
    } : null,
    stats: s.stats,
  };
}
