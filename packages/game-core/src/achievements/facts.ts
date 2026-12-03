import type { ClockState, TimeControlId } from '../clock/clock';
import type { Color, DrawReason, GameState, PieceType, Seat } from '../engine/types';
import { ALL_MODIFIERS } from '../modifiers/data';
import type { CardUse } from '../collection/mastery';

/**
 * What one finished game looked like from one player's side. Achievement checks
 * read only this, so the server (online games) and the browser (bot and local
 * games) judge a game the same way.
 */
export interface GameFacts {
  /** Each game counts once. */
  gameId: string;
  /** Who the player faced. */
  opponent: 'bot' | 'local' | 'online';
  /** The menu mode the game was started from. */
  matchMode: 'story' | 'quick' | 'online';
  ranked: boolean;
  /** Bot id ('chick', 'pigeon', ...) or null. */
  bot: string | null;
  /** An online game opened from a friend challenge. */
  friendChallenge: boolean;
  result: 'win' | 'loss' | 'draw';
  ending: GameState['status'];
  drawReason: DrawReason | null;
  /** Moves this player made. */
  myMoves: number;
  /** This player's pieces captured. */
  piecesLost: number;
  /** The most material (pawn 1, minor 3, rook 5, queen 9) this player was ever behind by. */
  maxDeficit: number;
  enPassant: number;
  promotions: PieceType[];
  /** This player's pieces on the final board, King included. */
  piecesLeft: number;
  /** Every modifier in play this game. */
  modifiers: string[];
  /** This player's own draft picks, or null for a game with no draft. */
  drafted: string[] | null;
  /** Net cost of this player's picks (curses give points back). */
  draftCost: number;
  usedRandom: boolean;
  /** A Fog of War card was in play. */
  fog: boolean;
  /** A curse was on this player. */
  cursed: boolean;
  timeControl: TimeControlId;
  /** Time left on this player's clock at the end, or null without a clock. */
  clockLeftMs: number | null;
  /** This player brought Trinkets. Such a game never counts as ranked or Pigeon+ (docs/progression.md 1.4). */
  upgraded?: boolean;
  /** Moves the other side made. Mastery needs both sides to play (docs/progression.md 1.1). */
  theirMoves?: number;
  /** How each of this player's drafted cards was used, for Mastery. */
  cardUse?: Record<string, CardUse>;
  /** 2v1 only, once it ships. */
  twoVsOne?: boolean;
  partnerRevived?: boolean;
}

const VALUE: Record<string, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9 };
const valueOf = (type: string) => VALUE[type] ?? 0;

export interface GameFactsContext {
  gameId?: string;
  opponent: GameFacts['opponent'];
  matchMode: GameFacts['matchMode'];
  ranked?: boolean;
  bot?: string | null;
  friendChallenge?: boolean;
  /** Overrides the result read from the board, e.g. a game left early counts as a loss. */
  result?: GameFacts['result'];
  drafted?: string[] | null;
  usedRandom?: boolean;
  timeControl?: TimeControlId;
  clock?: ClockState | null;
  /** 2v1: the friend's seat. Their moves and revives are counted, not the partner's. */
  seat?: Seat;
}

/** Who won a finished game, from `color`'s side. Abandoned games are lost by the side to move. */
export function gameResultFor(state: GameState, color: Color): GameFacts['result'] | null {
  const loser =
    state.status === 'checkmate' || state.status === 'abandoned' ? state.turn
    : state.status === 'resigned' ? state.resignedBy
    : state.status === 'timeout' ? state.timedOut
    : null;
  if (state.status === 'draw') return 'draw';
  if (!loser) return null;
  return loser === color ? 'loss' : 'win';
}

/** Works out the facts of a finished game for one side. Returns null while the game is still going. */
export function gameFacts(state: GameState, color: Color, ctx: GameFactsContext): GameFacts | null {
  const result = ctx.result ?? gameResultFor(state, color);
  if (!result) return null;

  let myMoves = 0;
  let theirMoves = 0;
  let piecesLost = 0;
  let enPassant = 0;
  const promotions: PieceType[] = [];
  // Running material balance: positive means this player is behind.
  let behind = 0;
  let maxDeficit = 0;
  for (const record of state.moveHistory) {
    const mine = record.move.playerColor === color && (!ctx.seat || record.pieceMoved.seat === ctx.seat);
    if (record.move.playerColor !== color) theirMoves += 1;
    if (mine) {
      myMoves += 1;
      if (record.move.isEnPassant) enPassant += 1;
      if (record.move.promotion) promotions.push(record.move.promotion);
    }
    if (record.pieceCaptured) {
      const value = valueOf(record.pieceCaptured.type);
      if (record.pieceCaptured.color === color) {
        piecesLost += 1;
        behind += value;
      } else {
        behind -= value;
      }
    }
    // A partner's promotion (2v1) is on this player's side too.
    if (record.move.promotion) behind += (record.move.playerColor === color ? -1 : 1) * (valueOf(record.move.promotion) - 1);
    maxDeficit = Math.max(maxDeficit, behind);
  }

  const piecesLeft = [...state.pieces.values()].filter(piece => piece.color === color).length;
  const modifiers = [...new Set(state.activeModifiers.map(mod => mod.id))];
  const cards = state.activeModifiers.map(mod => ({ mod, card: ALL_MODIFIERS.find(card => card.id === mod.id) }));
  const drafted = ctx.drafted ?? null;
  const cardUse: Record<string, CardUse> = {};
  for (const id of new Set(drafted ?? [])) {
    const uses = state.moveHistory.filter(
      record => record.move.ability === id && record.move.playerColor === color && (!ctx.seat || record.pieceMoved.seat === ctx.seat),
    );
    cardUse[id] = {
      events: state.eventHistory.filter(event => event.modifierId === id).length,
      abilityUses: uses.length,
      abilityCaptures: uses.filter(record => record.pieceCaptured).length,
    };
  }
  const draftCost = (drafted ?? []).reduce((sum, id) => sum + (ALL_MODIFIERS.find(card => card.id === id)?.cost ?? 0), 0);

  return {
    gameId: ctx.gameId ?? state.id,
    opponent: ctx.opponent,
    matchMode: ctx.matchMode,
    ranked: ctx.ranked ?? false,
    bot: ctx.bot ?? null,
    friendChallenge: ctx.friendChallenge ?? false,
    result,
    ending: state.status,
    drawReason: state.drawReason ?? null,
    myMoves,
    piecesLost,
    maxDeficit,
    enPassant,
    promotions,
    piecesLeft,
    modifiers,
    drafted,
    draftCost,
    usedRandom: ctx.usedRandom ?? false,
    fog: cards.some(({ card }) => card?.category === 'D'),
    cursed: cards.some(({ mod, card }) => (card?.curseLevel ?? 0) > 0 && (mod.activeFor === color || mod.activeFor === 'both')),
    timeControl: ctx.timeControl ?? ctx.clock?.control ?? 'untimed',
    clockLeftMs: ctx.clock ? ctx.clock.remaining[color] : null,
    theirMoves,
    cardUse,
    upgraded: state.relics?.[color]?.some(id => id.startsWith('trinket:')) ?? false,
    ...(state.seats
      ? {
          twoVsOne: true,
          partnerRevived: state.moveHistory.some(record => record.move.revive === true && (!ctx.seat || record.pieceMoved.seat === ctx.seat)),
        }
      : {}),
  };
}
