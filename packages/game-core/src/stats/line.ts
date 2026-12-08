import type { TimeControlId } from '../clock/clock';
import type { Color, DrawReason, GameState, MoveRecord, PieceType, Seat } from '../engine/types';
import { ALL_MODIFIERS } from '../modifiers/data';
import { cardCost } from '../story/costs';
import type { GameFacts } from '../achievements/facts';
import { eventIsSeats, gameResultFor } from '../achievements/facts';

/**
 * Player statistics (docs/stats/catalog.md). One finished game, from one
 * player's side, boiled down to the numbers the Stats screen adds up. The
 * server builds a line from its own board where it has one (online, 2v1,
 * Story), and a thinner line from a browser's report for bot and local games.
 */

/** What kind of game a line comes from. Only some kinds count for records. */
export type StatKind = 'ranked' | 'casual' | 'bot' | 'story' | 'team' | 'local' | 'coach';
export const STAT_KINDS: readonly StatKind[] = ['ranked', 'casual', 'bot', 'story', 'team', 'local', 'coach'];

export type StatResult = 'win' | 'loss' | 'draw';

/** The Tower bosses, by Tower. */
export const STORY_BOSSES = ['prodigy', 'archivist', 'groundskeeper', 'diplomat', 'flock'] as const;
export type StoryBoss = (typeof STORY_BOSSES)[number];

export interface StatMate {
  /** The piece type that moved to give mate. */
  by: PieceType;
  castle: boolean;
  enPassant: boolean;
  promotion: boolean;
  ability: boolean;
}

export interface GameStatLine {
  v: 1;
  /** Unique per player: the same game is never counted twice. */
  gameKey: string;
  kind: StatKind;
  /** Built from the board (true) or from a browser's summary (false). */
  detail: boolean;
  finishedAt: number;
  /** Real time from start to finish, when known. */
  durationMs: number | null;
  color: Color | null;
  result: StatResult;
  ending: GameState['status'];
  drawReason: DrawReason | null;
  /** This player let the game expire. */
  abandonedByMe: boolean;
  /** The game ended by expiry, either side. */
  abandoned: boolean;
  plies: number;
  myMoves: number;
  theirMoves: number;
  timeControl: TimeControlId;
  clockLeftMs: number | null;
  /** Own move times (online games). */
  think: { totalMs: number; count: number; fastestMs: number; slowestMs: number } | null;
  /** Enemy pieces taken, by type. */
  captured: Partial<Record<PieceType, number>>;
  /** Own pieces lost, by type. */
  lost: Partial<Record<PieceType, number>>;
  /** Own piece types that made captures. */
  capturedBy: Partial<Record<PieceType, number>>;
  checksGiven: number;
  checksReceived: number;
  /** Set when this player gave checkmate. */
  mate: StatMate | null;
  castles: { kingside: number; queenside: number };
  promotions: Partial<Record<PieceType, number>>;
  enPassant: number;
  abilityMoves: number;
  abilityCaptures: number;
  extraTurns: number;
  /** Own first move (SAN), null if none. */
  firstMove: string | null;
  /** First four plies of the game, SAN, space separated. */
  opening: string | null;
  drafted: string[];
  draftCost: number;
  curses: number;
  usedRandom: boolean;
  fog: boolean;
  /** Events from own cards, by card. */
  events: Record<string, number>;
  /** Most material behind / ahead at any point (pawn 1, minor 3, rook 5, queen 9). */
  maxDeficit: number;
  maxLead: number;
  /** Biggest change in balance over the game: maxLead + maxDeficit. */
  swing: number;
  piecesLeft: number;
  /** Squares travelled by own pieces (king steps). */
  distance: number;
  /** Own move number of the first capture, or null. */
  firstCaptureMove: number | null;
  opponent: {
    /** Internal only. Never sent to a browser. */
    id: string | null;
    guest: boolean;
    bot: string | null;
    eloBefore: number | null;
  };
  eloBefore: number | null;
  eloDelta: number | null;
  friendChallenge: boolean;
  story: { tower: number; boss: StoryBoss | null; cleared: boolean } | null;
  bossStats: { flockSitting?: number; scriptsBroken?: number; hedges?: number; trampled?: number; treatiesLaid?: number; treatiesAccepted?: number } | null;
  coachTrack: string | null;
  revived: boolean;
}

const VALUE: Partial<Record<PieceType, number>> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9 };
const valueOf = (type: PieceType) => VALUE[type] ?? 0;
const bump = <K extends string>(map: Partial<Record<K, number>>, key: K, by = 1) => {
  map[key] = (map[key] ?? 0) + by;
};
const CARD_BY_ID = new Map(ALL_MODIFIERS.map(card => [card.id, card]));

function squareDistance(from: string, to: string): number {
  const f = (s: string) => s.charCodeAt(0) - 97;
  const r = (s: string) => Number.parseInt(s.slice(1), 10) - 1;
  if (!/^[a-z]\d+$/.test(from) || !/^[a-z]\d+$/.test(to)) return 0;
  return Math.max(Math.abs(f(from) - f(to)), Math.abs(r(from) - r(to)));
}

/** Castling, from the flag or a King moving two files (a move sent without flags). */
function castleOf(record: MoveRecord): 'kingside' | 'queenside' | null {
  if (record.move.isCastle) return record.move.isCastle;
  if (record.pieceMoved.type !== 'king' || record.move.ability) return null;
  const step = record.move.to.charCodeAt(0) - record.move.from.charCodeAt(0);
  if (record.move.from[1] !== record.move.to[1] || Math.abs(step) !== 2) return null;
  return step > 0 ? 'kingside' : 'queenside';
}

/** En passant, from the flag or a pawn taking a piece off another square. */
function isEnPassant(record: MoveRecord): boolean {
  if (record.move.isEnPassant) return true;
  const taken = record.pieceCaptured;
  return record.pieceMoved.type === 'pawn' && !record.move.ability && !!taken && taken.type === 'pawn' && taken.square !== record.move.to;
}

/** Context the board does not know. */
export interface StatLineContext {
  gameKey: string;
  kind: StatKind;
  finishedAt: number;
  /** Game time: both sides' move times added up. */
  durationMs?: number | null;
  /** Overrides the result read from the board. */
  result?: StatResult;
  timeControl?: TimeControlId;
  clockLeftMs?: number | null;
  thinkMs?: readonly number[];
  drafted?: readonly string[] | null;
  usedRandom?: boolean;
  opponent?: Partial<GameStatLine['opponent']>;
  eloBefore?: number | null;
  eloDelta?: number | null;
  friendChallenge?: boolean;
  story?: { tower: number; kind: 'match' | 'tough' | 'boss'; cleared: boolean } | null;
  coachTrack?: string | null;
  /** 2v1: the friend this line is for. Card events count for that friend's seat only (as Mastery does). */
  seat?: Seat;
}

/** Game time from both sides' move times, or null when none were kept. */
export function gameTimeMs(...sides: (readonly number[] | undefined)[]): number | null {
  const all = sides.flatMap(side => [...(side ?? [])]).filter(ms => Number.isFinite(ms) && ms >= 0);
  return all.length > 0 ? all.reduce((a, b) => a + b, 0) : null;
}

function thinkOf(samples: readonly number[] | undefined): GameStatLine['think'] {
  const ok = (samples ?? []).filter(ms => Number.isFinite(ms) && ms >= 0);
  if (ok.length === 0) return null;
  return { totalMs: ok.reduce((a, b) => a + b, 0), count: ok.length, fastestMs: Math.min(...ok), slowestMs: Math.max(...ok) };
}

function storyOf(ctx: StatLineContext): GameStatLine['story'] {
  if (!ctx.story) return null;
  const boss = ctx.story.kind === 'boss' ? (STORY_BOSSES[ctx.story.tower - 1] ?? null) : null;
  return { tower: ctx.story.tower, boss, cleared: ctx.story.cleared };
}

function bossStatsOf(state: GameState): GameStatLine['bossStats'] {
  const ms = state.modifierState as Record<string, unknown>;
  const out: NonNullable<GameStatLine['bossStats']> = {};
  const flock = ms['BOSS-flock'] as { sitting?: number } | undefined;
  if (typeof flock?.sitting === 'number') out.flockSitting = flock.sitting;
  const archivist = ms['BOSS-archivist'] as { stats?: { broken?: number } } | undefined;
  if (typeof archivist?.stats?.broken === 'number') out.scriptsBroken = archivist.stats.broken;
  const garden = ms['BOSS-groundskeeper'] as { stats?: { hedges?: number; trampled?: number } } | undefined;
  if (typeof garden?.stats?.hedges === 'number') out.hedges = garden.stats.hedges;
  if (typeof garden?.stats?.trampled === 'number') out.trampled = garden.stats.trampled;
  const diplomat = ms['BOSS-diplomat'] as { stats?: { laid?: number; accepted?: Record<string, number> } } | undefined;
  if (typeof diplomat?.stats?.laid === 'number') out.treatiesLaid = diplomat.stats.laid;
  if (diplomat?.stats?.accepted) out.treatiesAccepted = Object.values(diplomat.stats.accepted).reduce((a, b) => a + b, 0);
  return Object.keys(out).length > 0 ? out : null;
}

/**
 * One player's line for a finished game, read from the final board.
 * Returns null while the game is still going.
 */
export function statLineFromState(state: GameState, color: Color, ctx: StatLineContext): GameStatLine | null {
  const result = ctx.result ?? gameResultFor(state, color);
  if (!result) return null;
  const captured: GameStatLine['captured'] = {};
  const lost: GameStatLine['lost'] = {};
  const capturedBy: GameStatLine['capturedBy'] = {};
  const promotions: GameStatLine['promotions'] = {};
  const castles = { kingside: 0, queenside: 0 };
  let myMoves = 0;
  let theirMoves = 0;
  let checksGiven = 0;
  let checksReceived = 0;
  let enPassant = 0;
  let abilityMoves = 0;
  let abilityCaptures = 0;
  let extraTurns = 0;
  let distance = 0;
  let firstCaptureMove: number | null = null;
  let firstMove: string | null = null;
  let mate: StatMate | null = null;
  let balance = 0;
  let maxLead = 0;
  let maxDeficit = 0;
  const history = state.moveHistory;
  history.forEach((record, index) => {
    const mine = record.move.playerColor === color;
    const notation = record.notation ?? '';
    const checks = notation.endsWith('+') || notation.endsWith('#');
    if (mine) {
      myMoves += 1;
      if (firstMove === null) firstMove = notation || null;
      if (checks) checksGiven += 1;
      const castle = castleOf(record);
      if (castle) castles[castle] += 1;
      if (isEnPassant(record)) enPassant += 1;
      if (record.move.promotion) bump(promotions, record.move.promotion);
      if (record.move.ability) abilityMoves += 1;
      if (record.move.extraTurn) extraTurns += 1;
      distance += squareDistance(record.move.from, record.move.to);
      if (record.pieceCaptured && record.pieceCaptured.color !== color) {
        bump(captured, record.pieceCaptured.type);
        bump(capturedBy, record.pieceMoved.type);
        if (record.move.ability) abilityCaptures += 1;
        if (firstCaptureMove === null) firstCaptureMove = myMoves;
      }
      if (index === history.length - 1 && state.status === 'checkmate' && result === 'win') {
        mate = {
          by: record.pieceMoved.type,
          castle: castleOf(record) !== null,
          enPassant: isEnPassant(record),
          promotion: Boolean(record.move.promotion),
          ability: Boolean(record.move.ability),
        };
      }
    } else {
      theirMoves += 1;
      if (checks) checksReceived += 1;
    }
    if (record.pieceCaptured) {
      const value = valueOf(record.pieceCaptured.type);
      if (record.pieceCaptured.color === color) {
        if (!mine) bump(lost, record.pieceCaptured.type);
        balance -= value;
      } else {
        balance += value;
      }
      // A card that makes a side take its own piece still counts as a loss.
      if (mine && record.pieceCaptured.color === color) bump(lost, record.pieceCaptured.type);
    }
    if (record.move.promotion) balance += (mine ? 1 : -1) * (valueOf(record.move.promotion) - 1);
    maxLead = Math.max(maxLead, balance);
    maxDeficit = Math.max(maxDeficit, -balance);
  });

  const drafted = [...(ctx.drafted ?? [])];
  const events: Record<string, number> = {};
  for (const event of state.eventHistory) {
    if (!drafted.includes(event.modifierId)) continue;
    if (event.color && event.color !== color) continue;
    // 2v1: a teammate who drafted the same card keeps their own events.
    if (!eventIsSeats(state, event, ctx.seat)) continue;
    events[event.modifierId] = (events[event.modifierId] ?? 0) + 1;
  }
  const cards = state.activeModifiers.map(mod => CARD_BY_ID.get(mod.id));
  const abandoned = state.status === 'abandoned';
  return {
    v: 1,
    gameKey: ctx.gameKey,
    kind: ctx.kind,
    detail: true,
    finishedAt: ctx.finishedAt,
    durationMs: ctx.durationMs ?? null,
    color,
    result,
    ending: state.status,
    drawReason: state.drawReason ?? null,
    abandonedByMe: abandoned && result === 'loss',
    abandoned,
    plies: history.length,
    myMoves,
    theirMoves,
    timeControl: ctx.timeControl ?? 'untimed',
    clockLeftMs: ctx.clockLeftMs ?? null,
    think: thinkOf(ctx.thinkMs),
    captured,
    lost,
    capturedBy,
    checksGiven,
    checksReceived,
    mate,
    castles,
    promotions,
    enPassant,
    abilityMoves,
    abilityCaptures,
    extraTurns,
    firstMove,
    opening: history.length > 0 ? history.slice(0, 4).map(r => r.notation).join(' ') : null,
    drafted,
    draftCost: drafted.reduce((sum, id) => sum + (cardCost(id) ?? 0), 0),
    curses: drafted.filter(id => (CARD_BY_ID.get(id)?.curseLevel ?? 0) > 0).length,
    usedRandom: ctx.usedRandom ?? false,
    fog: cards.some(card => card?.category === 'D'),
    events,
    maxDeficit,
    maxLead,
    swing: maxLead + maxDeficit,
    piecesLeft: [...state.pieces.values()].filter(piece => piece.color === color).length,
    distance,
    firstCaptureMove,
    opponent: { id: null, guest: false, bot: null, eloBefore: null, ...ctx.opponent },
    eloBefore: ctx.eloBefore ?? null,
    eloDelta: ctx.eloDelta ?? null,
    friendChallenge: ctx.friendChallenge ?? false,
    story: storyOf(ctx),
    bossStats: bossStatsOf(state),
    coachTrack: ctx.coachTrack ?? null,
    revived: state.moveHistory.some(r => r.move.revive === true && r.move.playerColor === color),
  };
}

/**
 * A thinner line from a browser's report of a bot, local or Coach game.
 * Counts toward totals, never toward records.
 */
export function statLineFromFacts(facts: GameFacts, finishedAt: number): GameStatLine {
  const promotions: GameStatLine['promotions'] = {};
  for (const type of facts.promotions) bump(promotions, type);
  const kind: StatKind = facts.coachTrack ? 'coach' : facts.opponent === 'local' ? 'local' : 'bot';
  const drafted = [...(facts.drafted ?? [])];
  const events: Record<string, number> = {};
  for (const [id, use] of Object.entries(facts.cardUse ?? {})) if (use.events > 0) events[id] = use.events;
  return {
    v: 1,
    gameKey: `client:${facts.gameId}`,
    kind,
    detail: false,
    finishedAt,
    durationMs: null,
    color: null,
    result: facts.result,
    ending: facts.ending,
    drawReason: facts.drawReason,
    abandonedByMe: false,
    abandoned: facts.ending === 'abandoned',
    plies: facts.myMoves + (facts.theirMoves ?? 0),
    myMoves: facts.myMoves,
    theirMoves: facts.theirMoves ?? 0,
    timeControl: facts.timeControl,
    clockLeftMs: facts.clockLeftMs,
    think: null,
    captured: {},
    lost: {},
    capturedBy: {},
    checksGiven: 0,
    checksReceived: 0,
    mate: null,
    castles: { kingside: 0, queenside: 0 },
    promotions,
    enPassant: facts.enPassant,
    abilityMoves: 0,
    abilityCaptures: 0,
    extraTurns: 0,
    firstMove: null,
    opening: null,
    drafted,
    draftCost: facts.draftCost,
    curses: drafted.filter(id => (CARD_BY_ID.get(id)?.curseLevel ?? 0) > 0).length,
    usedRandom: facts.usedRandom,
    fog: facts.fog,
    events,
    maxDeficit: facts.maxDeficit,
    maxLead: 0,
    swing: facts.maxDeficit,
    piecesLeft: facts.piecesLeft,
    distance: 0,
    firstCaptureMove: null,
    opponent: { id: null, guest: false, bot: facts.bot, eloBefore: null },
    eloBefore: null,
    eloDelta: null,
    friendChallenge: false,
    story: null,
    bossStats: null,
    coachTrack: facts.coachTrack ?? null,
    revived: facts.partnerRevived === true,
  };
}

/** A line for an online game whose board is gone (no replay kept): only what `game_result` holds. */
export interface ResultRowLine {
  gameKey: string;
  kind: 'ranked' | 'casual';
  finishedAt: number;
  color: Color;
  status: GameState['status'];
  winner: Color | 'draw';
  plies: number;
  timeControl: TimeControlId;
  thinkMs: readonly number[];
  opponentThinkMs: readonly number[];
  opponentId: string | null;
  eloBefore: number | null;
  eloDelta: number | null;
  opponentEloBefore: number | null;
}

export function statLineFromResult(row: ResultRowLine): GameStatLine {
  const result: StatResult = row.winner === 'draw' ? 'draw' : row.winner === row.color ? 'win' : 'loss';
  // White moves on even plies: White made ceil(plies / 2).
  const whiteMoves = Math.ceil(row.plies / 2);
  const myMoves = row.color === 'white' ? whiteMoves : row.plies - whiteMoves;
  const abandoned = row.status === 'abandoned';
  return {
    v: 1,
    gameKey: row.gameKey,
    kind: row.kind,
    detail: false,
    finishedAt: row.finishedAt,
    durationMs: gameTimeMs(row.thinkMs, row.opponentThinkMs),
    color: row.color,
    result,
    ending: row.status,
    drawReason: null,
    abandonedByMe: abandoned && result === 'loss',
    abandoned,
    plies: row.plies,
    myMoves,
    theirMoves: row.plies - myMoves,
    timeControl: row.timeControl,
    clockLeftMs: null,
    think: thinkOf(row.thinkMs),
    captured: {},
    lost: {},
    capturedBy: {},
    checksGiven: 0,
    checksReceived: 0,
    mate: null,
    castles: { kingside: 0, queenside: 0 },
    promotions: {},
    enPassant: 0,
    abilityMoves: 0,
    abilityCaptures: 0,
    extraTurns: 0,
    firstMove: null,
    opening: null,
    drafted: [],
    draftCost: 0,
    curses: 0,
    usedRandom: false,
    fog: false,
    events: {},
    maxDeficit: 0,
    maxLead: 0,
    swing: 0,
    piecesLeft: 0,
    distance: 0,
    firstCaptureMove: null,
    opponent: { id: row.opponentId, guest: row.opponentId === null, bot: null, eloBefore: row.opponentEloBefore },
    eloBefore: row.eloBefore,
    eloDelta: row.eloDelta,
    friendChallenge: false,
    story: null,
    bossStats: null,
    coachTrack: null,
    revived: false,
  };
}

/** Online 1v1 games the server judged itself, against a real account, not expired. Bots (2v1 too) never count. */
export function countsForRecords(line: GameStatLine): boolean {
  if (line.abandoned || line.opponent.guest) return false;
  return line.kind === 'ranked' || line.kind === 'casual';
}
