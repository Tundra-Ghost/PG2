import type { ModifierDefinition } from '../../modifiers/types';
import { earlyWarningRounds, spendEarlyWarning } from '../../engine/napkins';
import type { Color, DraftModifierPick, GameState, Move, Piece, PieceType, Square } from '../../engine/types';
import { appendGameEvent, buildMove, cloneState, hasAnyValidMove } from '../../engine/gameLoop';
import { isInCheck } from '../../engine/moveGenerator';
import { validateMove } from '../../engine/moveValidator';
import { chessEngine } from '../../engine/ChessEngine';
import { prngPickIndex, seededRandom } from '../../engine/prng';
import { hasRelic, MATCH_RELICS } from '../../engine/relics';
import { getPigeonBotMove, searchLine } from '../../engine/bot';
import { registerBossChoiceResolver } from '../../engine/bossChoice';
import { modifierRegistry } from '../../modifiers/registry';
import { moveRuleHooks, registerMoveRule } from '../../modifiers/move-rules';
import { affectsColor } from '../../modifiers/owner';
import { MODIFIER_IDS } from '../../modifiers/ids';
import { roundOf } from './prodigy';
import {
  clearDoubleJump,
  closingTimeRule,
  floodBlockReason,
  grantDoubleJump,
  pendulumOnce,
  rearmostPawn,
  SECOND_HAND_NAME,
  snapBack,
  taxMarkedPawns,
  WATER_SQUARES,
} from './oneShot';
import {
  CHAPTER_2,
  CHAPTER_3,
  CHAPTERS,
  FOOTNOTES,
  ARCHIVIST_TUNING,
  type Chapter,
  type FootnoteId,
} from './archivistData';
import { houseRuleBusy, registerEffectSlot } from '../house/framework';

/**
 * Tower 2's boss, Ignatius Ledger the Archivist (docs/story/tower-2.md section 9).
 * It Is Written: he reveals his next moves as a Script with a Footnote, plays
 * them while they are legal, and a broken Script strikes the Footnote out.
 *
 * The Script comes from his bot's search, which the rules never run: at a
 * reveal the match waits for a boss choice (engine/bossChoice.ts) holding the
 * line, and the match record keeps it, so replays rebuild it without search.
 * Every other choice (Footnotes, marked pieces) uses the match's seeded generator.
 *
 * Viktor is White and the Archivist Black.
 */

export const ARCHIVIST_ID = 'BOSS-archivist';
/** The Archive Stacks, "Put it back": his first Script is one move shorter. */
export const ARCHIVIST_SHORT_ID = 'BOSS-archivist-short';

const VIKTOR: Color = 'white';
const ARCHIVIST: Color = 'black';

/** A move as the Script stores it. */
export interface ScriptMove {
  from: Square;
  to: Square;
  promotion?: PieceType;
  ability?: string;
}

/** A Footnote with every choice made when it was announced. */
export interface FootnotePlan {
  id: FootnoteId;
  /** The round it happens at. Null while its Script is still being played. */
  fireRound: number | null;
  /** Marked squares (water, the middle, the Rewind ghost, marked pieces). */
  squares: Square[];
  /** Marked pieces: the Rewind piece, the Second Hand knight, the Overdue pawns. */
  pieceIds: string[];
  /** Rewind: the square the marked piece snaps back to. */
  ghost?: Square;
}

export interface Script {
  moves: ScriptMove[];
  /** Short labels for the strip: "Nf6", "Bc5". */
  labels: string[];
  /** Moves played so far. */
  index: number;
  footnote: FootnotePlan;
  /** Chapter 2: the move he predicts for Viktor. */
  prophecy: ScriptMove | null;
  prophecyResult: 'pending' | 'kept' | 'refused' | null;
  /** Viktor played the Prophecy: breaking this Script no longer strikes its Footnote. */
  underlined: boolean;
}

export interface ActiveFootnote {
  id: FootnoteId;
  /** It ends at the start of the turn with this turnNumber. */
  endsAt: number;
  squares: Square[];
  pieceIds: string[];
}

export type ChapterReason = 'start' | 'material' | 'broken' | 'round';

export interface ArchivistStats {
  broken: number;
  completed: number;
  /** Footnotes that happened. */
  footnotes: number;
  /** Prophecies Viktor did not play. */
  refused: number;
}

export interface ArchivistState {
  chapter: Chapter;
  chapterReason: ChapterReason;
  /** Scripts broken in the current Chapter. */
  brokenInChapter: number;
  /** Length of the next Script (Rattled makes it shorter). */
  nextLength: number;
  /** The next Script is revealed at the start of this round (Chapter 3: the next Footnote is announced). */
  nextReveal: number;
  /** A reveal waits for its boss choice. */
  awaiting: boolean;
  script: Script | null;
  /** A Footnote waiting to happen: its Script completed, or announced in Chapter 3. */
  footnote: FootnotePlan | null;
  active: ActiveFootnote | null;
  lastFootnote: FootnoteId | null;
  /** The last Viktor turnNumber acted on, so a second onTurnStart is a no-op. */
  tick: number;
  /** The last Archivist turnNumber checked for a broken Script. */
  archTick: number;
  stats: ArchivistStats;
}

const VALUES: Partial<Record<PieceType, number>> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };
/** 8 pawns, 2 knights, 2 bishops, 2 rooks, a queen. */
const ARCHIVIST_START = 39;


export function getArchivistState(state: GameState): ArchivistState | null {
  return (state.modifierState[ARCHIVIST_ID] as ArchivistState | undefined) ?? null;
}

function save(state: GameState, s: ArchivistState): void {
  state.modifierState = { ...state.modifierState, [ARCHIVIST_ID]: s };
}

export function archivistMaterialLost(state: GameState): number {
  let total = 0;
  for (const piece of state.pieces.values()) if (piece.color === ARCHIVIST) total += VALUES[piece.type] ?? 3;
  return Math.max(0, ARCHIVIST_START - total);
}

function findPiece(state: GameState, id: string): Piece | undefined {
  for (const piece of state.pieces.values()) if (piece.id === id) return piece;
  return undefined;
}

function pickIndex(state: GameState, length: number): number {
  const [idx, prng] = prngPickIndex(state.prngState, length);
  state.prngState = prng;
  return idx;
}

function event(state: GameState, title: string, message: string, squares: Square[] = []): GameState {
  return appendGameEvent(state, {
    ply: state.moveHistory.length + 1,
    type: 'modifier',
    modifierId: ARCHIVIST_ID,
    title,
    message,
    ...(squares.length ? { squares: [...new Set(squares)] } : {}),
  });
}

/** Rounds of warning for a Chapter 3 Footnote: 1, or 2 with the Pocket Watch or the Crayon of Truth. */
function lead(state: GameState): number {
  // Early Warning (a Story Napkin) adds a round, until a Footnote is announced with it.
  return (hasRelic(state, VIKTOR, MATCH_RELICS.pocketWatch) || hasRelic(state, VIKTOR, MATCH_RELICS.crayonOfTruth) ? 2 : 1) + earlyWarningRounds(state);
}

function targetChapter(state: GameState, s: ArchivistState): { chapter: Chapter; reason: ChapterReason } {
  const lost = archivistMaterialLost(state);
  const round = roundOf(state);
  const broken3 = s.chapter === 2 && s.brokenInChapter >= CHAPTER_3.broken;
  const broken2 = s.chapter === 1 && s.brokenInChapter >= CHAPTER_2.broken;
  if (lost >= CHAPTER_3.lost) return { chapter: 3, reason: 'material' };
  if (broken3) return { chapter: 3, reason: 'broken' };
  if (round >= CHAPTER_3.round) return { chapter: 3, reason: 'round' };
  if (s.chapter >= 2) return { chapter: s.chapter, reason: s.chapterReason };
  if (lost >= CHAPTER_2.lost) return { chapter: 2, reason: 'material' };
  if (broken2) return { chapter: 2, reason: 'broken' };
  if (round >= CHAPTER_2.round) return { chapter: 2, reason: 'round' };
  return { chapter: s.chapter, reason: s.chapterReason };
}

// ── Footnotes ───────────────────────────────────────────────────────────────

const MIDDLE: Square[] = ['d4', 'e4', 'e5', 'd5'];

/** Fills in a Footnote's marks, or null if it cannot be played now. Draws from `state`'s generator. */
function planFootnote(state: GameState, id: FootnoteId): FootnotePlan | null {
  const plan: FootnotePlan = { id, fireRound: null, squares: [], pieceIds: [] };
  const pieces = [...state.pieces.values()];
  switch (id) {
    case 'already':
      plan.squares = [...WATER_SQUARES];
      return plan;
    case 'closing':
      plan.squares = pieces.filter(p => p.type === 'rook' || p.type === 'queen').map(p => p.square);
      return plan.squares.length ? plan : null;
    case 'pendulum':
      plan.squares = [...MIDDLE];
      return plan;
    case 'rewind': {
      const targets = pieces.filter(p => p.color === VIKTOR && p.type !== 'king' && p.type !== 'pawn');
      if (!targets.length) return null;
      const target = targets[pickIndex(state, targets.length)];
      plan.pieceIds = [target.id];
      plan.ghost = target.square;
      plan.squares = [target.square];
      return plan;
    }
    case 'secondHand': {
      const knights = pieces.filter(p => p.color === ARCHIVIST && p.type === 'knight');
      if (!knights.length) return null;
      const knight = knights[pickIndex(state, knights.length)];
      plan.pieceIds = [knight.id];
      plan.squares = [knight.square];
      return plan;
    }
    case 'overdue': {
      const marked = [rearmostPawn(state, VIKTOR), rearmostPawn(state, ARCHIVIST)].filter((p): p is Piece => !!p);
      if (!marked.length) return null;
      plan.pieceIds = marked.map(p => p.id);
      plan.squares = marked.map(p => p.square);
      return plan;
    }
  }
}

function drawFootnote(state: GameState, s: ArchivistState): FootnotePlan | null {
  const deck = CHAPTERS[s.chapter].deck.filter(id => id !== s.lastFootnote);
  while (deck.length) {
    const id = deck.splice(pickIndex(state, deck.length), 1)[0];
    const plan = planFootnote(state, id);
    if (plan) return plan;
  }
  return null;
}

/** Makes a Footnote happen on `next`. Returns the active Footnote (if it lasts) and what the strip says. */
function fire(next: GameState, plan: FootnotePlan): { state: GameState; active: ActiveFootnote | null; message: string; squares: Square[] } {
  const lasting = (squares: Square[]): ActiveFootnote => ({ id: plan.id, endsAt: next.turnNumber + FOOTNOTES[plan.id].plies, squares, pieceIds: plan.pieceIds });
  switch (plan.id) {
    case 'already':
      return { state: next, active: lasting(WATER_SQUARES), message: `Ranks 4 and 5 flood for 1 round. Only knights and Kings may stop there.`, squares: WATER_SQUARES };
    case 'closing': {
      const squares = [...next.pieces.values()].filter(p => p.type === 'rook' || p.type === 'queen').map(p => p.square);
      return { state: next, active: lasting(squares), message: `No rook or Queen moves this round, on either side. Not for a side in check.`, squares };
    }
    case 'pendulum': {
      const r = pendulumOnce(next);
      return { state: r.state, active: null, message: r.moved.length ? `The middle turns one step clockwise.` : `Nothing in the middle can turn.`, squares: MIDDLE };
    }
    case 'rewind': {
      const piece = findPiece(next, plan.pieceIds[0]);
      const r = snapBack(next, plan.pieceIds[0], plan.ghost!);
      if (!r.done) return { state: next, active: null, message: `Nothing happens. ${r.reason}`, squares: plan.ghost ? [plan.ghost] : [] };
      return { state: r.state, active: null, message: `Your ${piece!.type} goes back to ${plan.ghost}.`, squares: [piece!.square, plan.ghost!] };
    }
    case 'secondHand': {
      const knight = findPiece(next, plan.pieceIds[0]);
      if (!knight) return { state: next, active: null, message: `The marked knight is gone. Nothing happens.`, squares: [] };
      return { state: grantDoubleJump(next, ARCHIVIST), active: lasting([knight.square]), message: `The knight on ${knight.square} may jump twice on his next move.`, squares: [knight.square] };
    }
    case 'overdue': {
      const r = taxMarkedPawns(next, plan.pieceIds);
      const message = r.taken.length ? `The pawn${r.taken.length > 1 ? 's' : ''} on ${r.taken.join(' and ')} ${r.taken.length > 1 ? 'are' : 'is'} taken.${r.missed.length ? ' A marked pawn is gone or safe: nothing for that side.' : ''}` : `The marked pawns are gone or safe. Nothing happens.`;
      return { state: r.state, active: null, message, squares: r.taken };
    }
  }
}

function endFootnote(state: GameState, active: ActiveFootnote): GameState {
  return active.id === 'secondHand' ? clearDoubleJump(state) : state;
}

// ── Scripts ─────────────────────────────────────────────────────────────────

const LETTER: Partial<Record<PieceType, string>> = { king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N' };

function toMove(state: GameState, m: ScriptMove, color: Color): Move {
  if (m.ability) return { from: m.from, to: m.to, playerColor: color, ability: m.ability };
  const move: Move = { ...buildMove(state, m.from, m.to), playerColor: color };
  if (m.promotion) move.promotion = m.promotion;
  return move;
}

function sameMove(a: Pick<Move, 'from' | 'to' | 'ability' | 'promotion'>, b: ScriptMove): boolean {
  return a.from === b.from && a.to === b.to && (a.ability ?? null) === (b.ability ?? null) && (!b.promotion || a.promotion === b.promotion);
}

/** The Script's next move as a full move, or null. */
function nextScripted(state: GameState, s: ArchivistState): Move | null {
  const m = s.script?.moves[s.script.index];
  return m ? toMove(state, m, ARCHIVIST) : null;
}

function isSquare(value: unknown): value is Square {
  return typeof value === 'string' && /^[a-h][1-8]$/.test(value);
}

function readScriptMove(raw: unknown): ScriptMove | null {
  const m = raw as Record<string, unknown> | null;
  if (!m || typeof m !== 'object' || !isSquare(m.from) || !isSquare(m.to)) return null;
  const out: ScriptMove = { from: m.from, to: m.to };
  if (m.promotion !== undefined) {
    if (typeof m.promotion !== 'string' || m.promotion.length > 20) return null;
    out.promotion = m.promotion as PieceType;
  }
  if (m.ability !== undefined) {
    if (typeof m.ability !== 'string' || m.ability.length > 40) return null;
    out.ability = m.ability;
  }
  return out;
}

/** Breaks the Script: the Footnote is struck out unless Underlined, and he is Rattled. */
function breakScript(next: GameState, s: ArchivistState, round: number, why: string): GameState {
  const script = s.script!;
  s.stats = { ...s.stats, broken: s.stats.broken + 1 };
  s.brokenInChapter += 1;
  s.nextLength = Math.max(1, script.moves.length - 1);
  s.script = null;
  if (script.underlined) {
    s.footnote = { ...script.footnote, fireRound: round + 1 };
    return event(next, 'Script broken', `${why} The Script is broken, but the Footnote is Underlined: ${FOOTNOTES[script.footnote.id].name} still happens next round.`, script.footnote.squares);
  }
  s.nextReveal = round + 1 + CHAPTERS[s.chapter].rest;
  return event(next, 'Script broken', `${why} The Script is broken. ${FOOTNOTES[script.footnote.id].name} is struck out. He is Rattled: his next Script is ${s.nextLength} move${s.nextLength === 1 ? '' : 's'}.`);
}

// ── Turn start ──────────────────────────────────────────────────────────────

function turnStart(state: GameState): GameState {
  const prev = getArchivistState(state);
  if (!prev || state.status !== 'active') return state;
  if (state.turn === ARCHIVIST) return archivistTurnStart(state, prev);
  if (state.turn !== VIKTOR || prev.tick === state.turnNumber) return state;
  let next = cloneState(state);
  const s: ArchivistState = { ...prev, tick: state.turnNumber };
  const round = roundOf(state);

  // Chapters only move forward. On a Chapter round nothing else happens.
  const target = targetChapter(next, s);
  if (target.chapter > s.chapter) {
    s.chapter = target.chapter;
    s.chapterReason = target.reason;
    s.brokenInChapter = 0;
    s.awaiting = false;
    if (s.script) {
      next = event(next, 'Script closed', `The Chapter ends mid-Script. ${FOOTNOTES[s.script.footnote.id].name} is struck out.`);
      s.script = null;
    }
    if (s.footnote) s.footnote = { ...s.footnote, fireRound: Math.max(s.footnote.fireRound ?? round + 1, round + 1) };
    // A Footnote due to end ends quietly: ending is not a new effect.
    if (s.active && state.turnNumber >= s.active.endsAt) {
      next = endFootnote(next, s.active);
      s.active = null;
    }
    s.nextReveal = s.chapter === 3 ? round + ARCHIVIST_TUNING.chapter3Every - 1 : round + 1;
    if (s.chapter === 3) s.nextLength = 0;
    save(next, s);
    const every = s.chapter === 3 ? `No more Scripts. A Footnote every ${ARCHIVIST_TUNING.chapter3Every} rounds, announced ${lead(next)} round${lead(next) === 1 ? '' : 's'} ahead.` : `Scripts now come after ${CHAPTERS[2].rest} rounds of rest, with a Prophecy.`;
    return event(next, `Chapter ${s.chapter}`, `"${CHAPTERS[s.chapter].name}". ${every}`);
  }

  if (s.active && state.turnNumber >= s.active.endsAt) {
    next = endFootnote(next, s.active);
    next = event(next, FOOTNOTES[s.active.id].name, 'The Footnote is over.', s.active.squares);
    s.active = null;
  }

  if (s.footnote && s.footnote.fireRound !== null && s.footnote.fireRound <= round) {
    const plan = s.footnote;
    const before = next;
    const tried = cloneState(next);
    let fired = fire(tried, plan);
    // A Footnote never checks or mates Viktor by happening: if it would, nothing happens.
    const trial = cloneState(fired.state);
    save(trial, { ...s, active: fired.active });
    const inCheck = isInCheck(fired.state, VIKTOR);
    if ((inCheck && !isInCheck(before, VIKTOR)) || (inCheck && !hasAnyValidMove(trial))) {
      fired = { state: before, active: null, message: `That would check Viktor's King. Nothing happens.`, squares: [] };
    }
    next = fired.state;
    s.active = fired.active;
    s.footnote = null;
    s.lastFootnote = plan.id;
    s.stats = { ...s.stats, footnotes: s.stats.footnotes + 1 };
    s.nextReveal = Math.max(s.nextReveal, s.chapter === 3 ? round + ARCHIVIST_TUNING.chapter3Every - lead(next) : round + 1 + CHAPTERS[s.chapter].rest);
    next = event(next, FOOTNOTES[plan.id].name, fired.message, fired.squares);
  } else if (s.chapter === 3) {
    if (!s.footnote && !s.active && round >= s.nextReveal && !houseRuleBusy(next)) {
      const plan = drawFootnote(next, s);
      if (plan) {
        const ahead = lead(next);
        s.footnote = { ...plan, fireRound: round + ahead };
        spendEarlyWarning(next);
        s.nextReveal = round + ARCHIVIST_TUNING.chapter3Every;
        next = event(next, FOOTNOTES[plan.id].name, `Footnote in ${ahead} round${ahead === 1 ? '' : 's'}: ${FOOTNOTES[plan.id].effect}`, plan.squares);
      }
    }
  } else if (!s.script && !s.footnote && !s.active && !s.awaiting && round >= s.nextReveal && !houseRuleBusy(next)) {
    // A reveal: the match waits for the Script (a boss choice made by his bot).
    s.awaiting = true;
  }
  save(next, s);
  return next;
}

/** At the Archivist's turn: a scripted move that is now illegal breaks the Script. */
function archivistTurnStart(state: GameState, prev: ArchivistState): GameState {
  if (prev.archTick === state.turnNumber || !prev.script) return state;
  const next = cloneState(state);
  const s: ArchivistState = { ...prev, archTick: state.turnNumber };
  const move = nextScripted(next, s);
  if (move && validateMove(next, move).valid) {
    save(next, s);
    return next;
  }
  const m = s.script!.moves[s.script!.index];
  const out = breakScript(next, s, roundOf(state), `${m.from}-${m.to} is not possible now.`);
  save(out, s);
  return out;
}

// ── The boss choice: the Script ─────────────────────────────────────────────

/** The data a Script choice holds. */
export interface ScriptChoice {
  line: ScriptMove[];
  prophecy?: ScriptMove | null;
}

function applyScript(state: GameState, data: unknown): GameState | null {
  const s0 = getArchivistState(state);
  if (!s0?.awaiting || state.turn !== VIKTOR) return null;
  const raw = data as { line?: unknown; prophecy?: unknown } | null;
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.line) || raw.line.length > ARCHIVIST_TUNING.scriptLength) return null;
  const line = raw.line.map(readScriptMove);
  if (line.some(m => !m)) return null;
  const moves = (line as ScriptMove[]).slice(0, s0.nextLength);
  // The first scripted move starts from one of his pieces.
  if (moves.length && state.pieces.get(moves[0].from)?.color !== ARCHIVIST) return null;
  let prophecy: ScriptMove | null = null;
  if (CHAPTERS[s0.chapter].prophecy && raw.prophecy) {
    prophecy = readScriptMove(raw.prophecy);
    if (!prophecy || !validateMove(state, toMove(state, prophecy, VIKTOR)).valid) return null;
  }
  let next = cloneState(state);
  const s: ArchivistState = { ...s0, awaiting: false };
  const round = roundOf(state);
  if (!moves.length) {
    // No line to read (the game is nearly over): try again next round.
    s.nextReveal = round + 1;
    save(next, s);
    return next;
  }
  const footnote = drawFootnote(next, s);
  if (!footnote) {
    s.nextReveal = round + 1;
    save(next, s);
    return next;
  }
  const labels = labelLine(state, moves);
  s.script = { moves, labels, index: 0, footnote, prophecy, prophecyResult: prophecy ? 'pending' : null, underlined: false };
  s.lastFootnote = footnote.id;
  save(next, s);
  const text = labels.map((l, i) => `${i + 1}. ...${l}`).join(' ');
  const proph = prophecy ? ` "You will play ${labelOne(state, prophecy)}."` : '';
  next = event(next, 'It Is Written', `The Archivist reads: ${text}. Footnote after his last scripted move: ${FOOTNOTES[footnote.id].name}. ${FOOTNOTES[footnote.id].effect}${proph}`, [...moves.flatMap(m => [m.from, m.to]), ...footnote.squares]);
  return next;
}

function labelOne(state: GameState, m: ScriptMove): string {
  const piece = state.pieces.get(m.from);
  return `${piece ? LETTER[piece.type] ?? '' : ''}${m.to}`;
}

/** Labels for each scripted move, read along the line he expects. */
function labelLine(state: GameState, moves: readonly ScriptMove[]): string[] {
  return moves.map((m, i) => {
    // Later moves start where earlier ones landed.
    const earlier = moves.slice(0, i).reverse().find(e => e.to === m.from);
    const piece = earlier ? state.pieces.get(earlier.from) : state.pieces.get(m.from);
    return `${piece ? LETTER[piece.type] ?? '' : ''}${m.to}`;
  });
}

// ── After a move ────────────────────────────────────────────────────────────

function postMove(state: GameState, move: Move): GameState {
  const prev = getArchivistState(state);
  if (!prev) return state;
  if (move.playerColor === VIKTOR) {
    const script = prev.script;
    if (!script || script.prophecyResult !== 'pending' || !script.prophecy) return state;
    const next = cloneState(state);
    const kept = sameMove(move, script.prophecy);
    const s: ArchivistState = {
      ...prev,
      script: { ...script, prophecyResult: kept ? 'kept' : 'refused', underlined: kept },
      stats: kept ? prev.stats : { ...prev.stats, refused: prev.stats.refused + 1 },
    };
    save(next, s);
    return kept
      ? event(next, 'Prophecy', 'Archivist: "Yes." The Footnote is Underlined: breaking this Script no longer strikes it out.')
      : event(next, 'Prophecy', 'The Archivist writes something in the margin.');
  }
  let next = cloneState(state);
  const s: ArchivistState = { ...prev };
  const round = roundOf(state);
  if (s.active?.id === 'secondHand') {
    next = clearDoubleJump(next);
    s.active = null;
  }
  if (s.script) {
    const expected = s.script.moves[s.script.index];
    if (!sameMove(move, expected)) {
      next = breakScript(next, s, round, 'He could not follow it.');
    } else if (s.script.index + 1 >= s.script.moves.length) {
      s.stats = { ...s.stats, completed: s.stats.completed + 1 };
      s.footnote = { ...s.script.footnote, fireRound: round + 1 };
      s.nextLength = ARCHIVIST_TUNING.scriptLength;
      s.script = null;
      next = event(next, 'As written', `The Script is complete. ${FOOTNOTES[s.footnote.id].name} happens at the start of next round.`, s.footnote.squares);
    } else {
      s.script = { ...s.script, index: s.script.index + 1 };
    }
  }
  save(next, s);
  return next;
}

// ── Move rules: the Script and Closing Time ─────────────────────────────────

registerMoveRule(ARCHIVIST_ID, (state, color) => {
  const s = getArchivistState(state);
  if (!s) return null;
  if (s.active?.id === 'closing') return closingTimeRule();
  if (color === ARCHIVIST && s.script) {
    const expected = s.script.moves[s.script.index];
    if (!expected) return null;
    return { allows: (_st, move) => sameMove(move, expected), reason: 'It is written: he plays his Script.', demand: true };
  }
  return null;
});

const rules = moveRuleHooks(ARCHIVIST_ID);

export const archivistDef: ModifierDefinition = {
  id: ARCHIVIST_ID,
  name: 'It Is Written',
  category: 'A',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  onActivate(state) {
    const next = cloneState(state);
    const short = affectsColor(next, ARCHIVIST_SHORT_ID, ARCHIVIST);
    save(next, {
      chapter: 1,
      chapterReason: 'start',
      brokenInChapter: 0,
      nextLength: short ? ARCHIVIST_TUNING.scriptLength - 1 : ARCHIVIST_TUNING.scriptLength,
      nextReveal: ARCHIVIST_TUNING.firstScriptRound,
      awaiting: false,
      script: null,
      footnote: null,
      active: null,
      lastFootnote: null,
      tick: 0,
      archTick: 0,
      stats: { broken: 0, completed: 0, footnotes: 0, refused: 0 },
    });
    return next;
  },

  onTurnStart: turnStart,

  onPreMoveValidate(state, move) {
    const ruled = rules.onPreMoveValidate!(state, move);
    if (ruled.blocked) return ruled;
    const s = getArchivistState(state);
    if (!s?.active) return { blocked: false };
    if (s.active.id === 'already') {
      const reason = floodBlockReason(state, WATER_SQUARES, move);
      if (reason) return { blocked: true, reason };
    }
    if (s.active.id === 'secondHand' && move.ability === MODIFIER_IDS.bulletTime && move.playerColor === ARCHIVIST
      && state.activeModifiers.some(m => m.name === SECOND_HAND_NAME)) {
      const piece = state.pieces.get(move.from);
      if (!piece || !s.active.pieceIds.includes(piece.id)) return { blocked: true, reason: 'Second Hand: only the marked knight jumps twice.' };
    }
    return { blocked: false };
  },

  blocksPass: rules.blocksPass,

  onPostMove: postMove,

  bossChoicePending(state) {
    const s = getArchivistState(state);
    return s?.awaiting && state.turn === VIKTOR && state.status === 'active' ? { id: ARCHIVIST_ID, kind: 'script', by: 'bot' } : null;
  },

  onBossChoice: applyScript,

  scriptedMove(state, color) {
    const s = getArchivistState(state);
    if (color !== ARCHIVIST || !s?.script) return null;
    return nextScripted(state, s);
  },
};

const shortDef: ModifierDefinition = {
  id: ARCHIVIST_SHORT_ID,
  name: 'Put Back',
  category: 'A',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',
};

modifierRegistry.registerHidden(archivistDef);
// The shared one-at-a-time slot: a House Rule waits while a Script or Footnote is out.
registerEffectSlot(ARCHIVIST_ID, state => { const s = getArchivistState(state); return !!(s?.script || s?.footnote || s?.active || s?.awaiting); });
modifierRegistry.registerHidden(shortDef);

/** Plies the Script search looks ahead. */
export const SCRIPT_SEARCH_DEPTH = 2;

const strip = (m: Move): ScriptMove => ({ from: m.from, to: m.to, ...(m.promotion ? { promotion: m.promotion } : {}), ...(m.ability ? { ability: m.ability } : {}) });

/**
 * Writes the Script (the boss choice's data): the bot's best move for Viktor
 * (Chapter 2 shows it as the Prophecy), then the Archivist's own line after it.
 * Seeded and with no time limit, so the same position always gives the same Script.
 */
export function writeScript(state: GameState): ScriptChoice {
  const s = getArchivistState(state);
  if (!s) return { line: [] };
  const random = seededRandom(Math.imul(state.prngSeed, 0x2c1b3c6d) ^ Math.imul(state.moveHistory.length + 1, 0x297a2d39));
  const viktor = getPigeonBotMove(state, VIKTOR, { depth: SCRIPT_SEARCH_DEPTH, timeBudgetMs: Infinity, random });
  if (!viktor) return { line: [] };
  const after = chessEngine.applyMove(state, viktor);
  const line = after.status === 'active' && after.turn === ARCHIVIST ? searchLine(after, ARCHIVIST, { depth: SCRIPT_SEARCH_DEPTH, length: s.nextLength }).own : [];
  return { line: line.map(strip), prophecy: CHAPTERS[s.chapter].prophecy ? strip(viktor) : null };
}

registerBossChoiceResolver(ARCHIVIST_ID, state => writeScript(state));

/** The Archivist's fixed cards, in activation order: Black's side of the boss match. */
export function archivistCards(options: { short?: boolean } = {}): DraftModifierPick[] {
  return [
    { id: MODIFIER_IDS.forgiveMe, sourceColor: ARCHIVIST },
    { id: MODIFIER_IDS.heavyIsTheCrown, sourceColor: ARCHIVIST },
    ...(options.short ? [{ id: ARCHIVIST_SHORT_ID, sourceColor: ARCHIVIST }] : []),
    { id: ARCHIVIST_ID, sourceColor: ARCHIVIST },
  ];
}

/** What the boss screen shows. */
export interface ArchivistView {
  round: number;
  chapter: Chapter;
  chapterName: string;
  chapterReason: ChapterReason;
  writing: boolean;
  script: (Script & { next: ScriptMove | null }) | null;
  footnote: (FootnotePlan & { roundsLeft: number | null }) | null;
  active: ActiveFootnote | null;
  stats: ArchivistStats;
  nextLength: number;
}

export function getArchivistView(state: GameState): ArchivistView | null {
  const s = getArchivistState(state);
  if (!s) return null;
  const round = roundOf(state);
  const pending = s.script?.footnote ?? s.footnote;
  return {
    round,
    chapter: s.chapter,
    chapterName: CHAPTERS[s.chapter].name,
    chapterReason: s.chapterReason,
    writing: s.awaiting,
    script: s.script ? { ...s.script, next: s.script.moves[s.script.index] ?? null } : null,
    footnote: pending ? { ...pending, roundsLeft: pending.fireRound === null ? null : Math.max(0, pending.fireRound - round) } : null,
    active: s.active,
    stats: s.stats,
    nextLength: s.nextLength,
  };
}
