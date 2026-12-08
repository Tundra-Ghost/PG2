import type { CoachTrack } from '../coach/save';
import type { ClockState, TimeControlId } from '../clock/clock';
import { cardCost } from '../story/costs';
import type { Color, DrawReason, GameEvent, GameState, PieceType, Seat } from '../engine/types';
import { ALL_MODIFIERS } from '../modifiers/data';
import type { CardUse } from '../collection/mastery';
import { getItem } from '../collection/catalog';
import { VOTERS } from '../story/boss/flockData';
import type { StoryRunFacts } from '../story/runFacts';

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
  /** Most Trinkets this player brought on one card (Fully Loaded). */
  maxTrinketsOnCard?: number;
  /** Highest Mastery level among this player's drafted cards, when known (Purist). */
  draftMastery?: number;
  /** Piece sets this player's pieces were drawn in (Mismatched Socks). */
  setsUsed?: number;
  /** The piece sets this player's pieces were drawn in (Birds of a Feather, Costume Party). */
  pieceSets?: string[];
  /** Every piece was in the Crayon set (Fridge Worthy). */
  fullCrayon?: boolean;
  /** This player brought Trinkets. Such a game never counts as ranked or Pigeon+ (docs/progression.md 1.4). */
  upgraded?: boolean;
  /** Moves the other side made. Mastery needs both sides to play (docs/progression.md 1.1). */
  theirMoves?: number;
  /** How each of this player's drafted cards was used, for Mastery. */
  cardUse?: Record<string, CardUse>;
  /** Tower 2's boss fight: what the Archivist's Scripts did (tower-2.md section 15). */
  archivist?: { broken: number; footnotes: number; refused: number };
  /** Tower 3's boss fight: Viktor's tramples and the hedges that grew (tower-3.md section 15). */
  groundskeeper?: { trampled: number; hedges: number };
  /** Tower 4's boss fight: Treaties laid and accepted (tower-4.md section 15). */
  diplomat?: { laid: number; accepted: number };
  /** Tower 5's boss fight: the Sitting reached and the blocs with a voter left (tower-5.md section 15). */
  flock?: { sitting: number; blocsLeft: number };
  /** The longest capture streak this player had this game (engine/streak.ts). Missing: the streak was off. */
  bestStreak?: number;
  /** This player won with the streak payoff. Only the server sets it (rooms, 2v1, checked Story runs). */
  calledPayoff?: boolean;
  /** Tower 1's boss fight: whether Margaret was captured, and a Pretend Rule was running at the end (tower-1.md section 9). */
  prodigy?: { margaretTaken: boolean; ruleActive: boolean };
  /** The Story opponent's id (Tower 4's Reflection, for Mirror Match). */
  npcId?: string;
  /** A Story match: the run up to the end of it (story/runFacts.ts). */
  story?: StoryRunFacts;
  /** The Coach's graduation match for this track (coach/rewards.ts). */
  coachTrack?: CoachTrack;
  /** 2v1 only, once it ships. */
  twoVsOne?: boolean;
  partnerRevived?: boolean;
  /**
   * Set by the server for ranked and 2v1 games: false when the other player could be this
   * player's second account (a new account, the same device in ranked, or a third win
   * against them today; apps/server farmGuard.ts). Unstoppable and Tag Team skip such a win. Never taken
   * from a browser.
   */
  vetted?: boolean;
}

function maxTrinketsOnCard(relics: readonly string[]): number {
  const perCard = new Map<string, number>();
  for (const id of new Set(relics)) {
    const card = id.startsWith('trinket:') ? getItem(id)?.card : undefined;
    if (card) perCard.set(card, (perCard.get(card) ?? 0) + 1);
  }
  return Math.max(0, ...perCard.values());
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
  /** Highest Mastery level among the drafted cards. */
  draftMastery?: number;
  /** How many piece sets the player's look uses. */
  setsUsed?: number;
  fullCrayon?: boolean;
  /** The piece sets the player's look uses. */
  pieceSets?: string[];
  /** A Story opponent's id (Mirror Match needs the Reflection). */
  npcId?: string;
  /** A Story match: the run up to the end of it. */
  storyRun?: StoryRunFacts | null;
  /** 2v1: the friend's seat. Their moves and revives are counted, not the partner's. */
  seat?: Seat;
  /** The Coach's graduation match for this track. */
  coachTrack?: CoachTrack;
}

/** The Groundskeeper's fight record, read from her boss state ('BOSS-groundskeeper', story/boss/groundskeeper.ts). */
function groundskeeperFacts(state: GameState): Pick<GameFacts, 'groundskeeper'> {
  const s = state.modifierState['BOSS-groundskeeper'] as { stats?: { trampled: number; hedges: number } } | undefined;
  return s?.stats ? { groundskeeper: { trampled: s.stats.trampled, hedges: s.stats.hedges } } : {};
}

/** The Flock's fight record, read from its boss state ('BOSS-flock', story/boss/flock.ts). */
function flockFacts(state: GameState): Pick<GameFacts, 'flock'> {
  const s = state.modifierState['BOSS-flock'] as { sitting?: number; voters?: Record<string, number> } | undefined;
  if (!s?.voters || s.sitting === undefined) return {};
  // The same count as the fight's tally (flockTally): Black voters left on the board.
  const present = new Set([...state.pieces.values()].filter(p => p.color === 'black').map(p => p.id));
  const blocs = new Set(Object.entries(s.voters).filter(([id]) => present.has(id)).map(([, i]) => VOTERS[i]?.bloc).filter(Boolean));
  return { flock: { sitting: s.sitting, blocsLeft: blocs.size } };
}

/** Wren's fight record, read from their boss state ('BOSS-prodigy', story/boss/prodigy.ts). */
function prodigyFacts(state: GameState): Pick<GameFacts, 'prodigy'> {
  const s = state.modifierState['BOSS-prodigy'] as { margaretId?: string | null; margaretCounted?: boolean; active?: unknown } | undefined;
  if (!s) return {};
  // Margaret flies up to the beams when captured: her piece leaves the board.
  const gone = Boolean(s.margaretId) && ![...state.pieces.values()].some(p => p.id === s.margaretId);
  // A rule that has run its course is cleared at the next turn start, so one still set was in play for the last move.
  // No Margaret in the fight (the g8 Pigeon was not Wren's): there was no Margaret to spare, so Professional Courtesy cannot count.
  return { prodigy: { margaretTaken: !s.margaretId || Boolean(s.margaretCounted) || gone, ruleActive: Boolean(s.active) } };
}

/** The Diplomat's fight record, read from its boss state ('BOSS-diplomat', story/boss/diplomat.ts). */
function diplomatFacts(state: GameState): Pick<GameFacts, 'diplomat'> {
  const s = state.modifierState['BOSS-diplomat'] as { stats?: { laid: number; accepted: Record<string, number> } } | undefined;
  return s?.stats ? { diplomat: { laid: s.stats.laid, accepted: Object.values(s.stats.accepted).reduce((a, b) => a + b, 0) } } : {};
}

/** The Archivist's fight record, read from his boss state ('BOSS-archivist', story/boss/archivist.ts). */
function archivistFacts(state: GameState): Pick<GameFacts, 'archivist'> {
  const s = state.modifierState['BOSS-archivist'] as { stats?: { broken: number; footnotes: number; refused: number } } | undefined;
  return s?.stats ? { archivist: { broken: s.stats.broken, footnotes: s.stats.footnotes, refused: s.stats.refused } } : {};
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
      // Only this side's own events: when both sides drafted the card, each fired for its owner (#472).
      events: state.eventHistory.filter(event => event.modifierId === id && (!event.color || event.color === color) && eventIsSeats(state, event, ctx.seat)).length,
      abilityUses: uses.length,
      abilityCaptures: uses.filter(record => record.pieceCaptured).length,
    };
  }
  // A Story run's own costs when checked inside `withCosts` (story/costs.ts); today's otherwise.
  const draftCost = (drafted ?? []).reduce((sum, id) => sum + (ALL_MODIFIERS.some(card => card.id === id) ? cardCost(id) ?? 0 : 0), 0);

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
    // Trinkets or Quirks: never counts as ranked or Pigeon+ (modifier-upgrades.md section 4).
    upgraded: state.relics?.[color]?.some(id => id.startsWith('trinket:') || id.startsWith('quirk:')) ?? false,
    maxTrinketsOnCard: maxTrinketsOnCard(state.relics?.[color] ?? []),
    ...(ctx.draftMastery !== undefined ? { draftMastery: ctx.draftMastery } : {}),
    ...(ctx.setsUsed !== undefined ? { setsUsed: ctx.setsUsed } : {}),
    ...(ctx.fullCrayon ? { fullCrayon: true } : {}),
    ...(ctx.pieceSets?.length ? { pieceSets: [...new Set(ctx.pieceSets)] } : {}),
    ...prodigyFacts(state),
    ...archivistFacts(state),
    ...groundskeeperFacts(state),
    ...diplomatFacts(state),
    ...flockFacts(state),
    ...(ctx.npcId ? { npcId: ctx.npcId } : {}),
    ...(ctx.storyRun ? { story: ctx.storyRun } : {}),
    ...(ctx.coachTrack ? { coachTrack: ctx.coachTrack } : {}),
    ...streakFacts(state, ctx.seat ?? color),
    ...(state.seats
      ? {
          twoVsOne: true,
          partnerRevived: state.moveHistory.some(record => record.move.revive === true && (!ctx.seat || record.pieceMoved.seat === ctx.seat)),
        }
      : {}),
  };
}

/** The capture streak: this player's best, and whether their payoff ended the game. */
function streakFacts(state: GameState, key: string): Pick<GameFacts, 'bestStreak' | 'calledPayoff'> {
  if (!state.streak) return {};
  return {
    bestStreak: state.streak.best[key] ?? 0,
    ...(state.streak.calledBy === key ? { calledPayoff: true } : {}),
  };
}

/**
 * 2v1: true if this event counts for `seat`. An event with a seat counts for
 * that seat only. One with no seat counts unless the partner also drafted the
 * card, so two teammates never share each other's credit.
 */
export function eventIsSeats(state: GameState, event: GameEvent, seat: Seat | undefined): boolean {
  if (!seat) return true;
  if (event.seat) return event.seat === seat;
  return !state.activeModifiers.some(mod => mod.id === event.modifierId && mod.sourceSeat && mod.sourceSeat !== seat && mod.sourceColor === event.color);
}
