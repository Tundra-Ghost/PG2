import { createHmac, randomBytes, randomInt, randomUUID } from 'node:crypto';
import {
  normalizeAvatar,
  fullMovesPlayed,
  shownAvatar,
  getShooBlocker,
  normalizeSkins,
  ownedSkins,
  setsInUse,
  sameSkins,
  type SkinChoice,
  touchPiece,
  ctrlZ,
  ctrlZBlocker,
  buildMove,
  chessEngine,
  isFreeAbility,
  createOnlineDraft,
  draftFinish,
  withRelics,
  withStreak,
  type StreakRules,
  draftPick,
  draftRandom,
  playRandomTurns,
  seededRandom,
  drawByAgreement,
  getWinner,
  isDraftComplete,
  resign,
  isPromotionMove,
  redactForViewer,
  canPassOnFakeDot,
  fakeMoveHintsFor,
  pickFakeHint,
  toWire,
  advanceClock,
  clockRemaining,
  clockFlagged,
  clockView,
  createClock,
  flagOnTime,
  msUntilFlag,
  resumeClock,
  startClock,
  stopClock,
  MAX_CHAT_CHARS,
  type ClockState,
  type TimeControlId,
  type ActionAck,
  type ChatMessage,
  type Color,
  type DrawDecline,
  type DrawOfferRequest,
  type GameSummary,
  type SeatRef,
  type GameState,
  type MatchKind,
  type RatingChange,
  type Move,
  type MoveRequest,
  STALL_LEAVE_MS,
  type OnlineDraft,
  type RoomAck,
  type RoomSnapshot,
  type SeatStatus,
  type Square,
  gameFacts,
  type GameFacts,
  REPLAY_VERSION,
  type MatchRecord,
  type ReplayAction,
  type ClockStamp,
  gameTimeMs,
  statLineFromState,
  type GameStatLine,
  quirkCard,
  gameRules,
  beforeQuirkChoice,
  quirkChoiceAllowed,
  quirkChoicesNeeded,
  withQuirkChoice,
  type MasteryGainView,
} from '@pigeon-chess/game-core';
import { DEV_ROOM_SCENARIOS, devRoomScenarioState, isDevRoomScenario, type DevRoomScenario } from './devRoomScenarios';
import type { ModifierStats } from './modStats';
import type { FinishedGame } from './conduct';
import type { FarmGuard } from './farmGuard';
import { MemoryStore, type QuarantinedRoom, type RoomStore } from './store';
import { GUEST_OWNED } from './guestOwned';

/** Unambiguous characters only, so a code read aloud or retyped still works. */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 5;

/** A signed-in player. Guests have none. */
export interface Player {
  id: string;
  username: string;
}


interface Seat {
  token: string;
  connected: boolean;
  /** The account holding this seat. They can reclaim it from any device. */
  player?: Player;
  /** The skin packs this player sent (#245). Looks only, never rules. */
  skins?: SkinChoice;
  /** This player has "Upgraded Cards" on: their Trinkets may come in a casual game if the opponent's is on too. */
  upgraded?: boolean;
  /** The pigeon avatar: an account's read once from its progression, a guest's as sent (starter parts only). Memory only. */
  avatar?: Partial<Record<string, string>> | null;
  /** A one-way hash of the device that last took this seat (farmGuard.ts deviceHash). Memory only, never saved. */
  deviceHash?: string;
  /** The Card Mastery the finished game gave this seat's account (#990). Sent to this seat only. */
  masteryGain?: MasteryGainView;
  /** The account's Mastery level per drafted card, read when the draft ends. Saved with the room. */
  mastery?: Record<string, number> | null;
  /** The account's Style per drafted card (looks only), read when the draft ends. Memory only. */
  styles?: Record<string, string> | null;
}

export interface Room {
  id: string;
  state: GameState;
  seats: Partial<Record<Color, Seat>>;
  /** The side with an open draw offer. Cleared by any move. */
  drawOffer: Color | null;
  /** Draw offers declined so far, oldest first (the last DRAW_DECLINES_KEPT). */
  drawDeclines?: DrawDecline[];
  /** Last time anything happened in the room (ms since epoch). */
  updatedAt: number;
  /** Most recent chat, oldest first. */
  chat: ChatMessage[];
  /** The modifier draft, or null for a standard game. */
  draft: OnlineDraft | null;
  /** What the room was opened as. A ranked room still plays casual if a guest sits in it. */
  kind: MatchKind;
  /** Set once the finished game was rated, so it is never rated twice. */
  ratingChange: RatingChange | null;
  /** Set once the finished drafted game was saved for modifier stats. */
  statsRecorded?: boolean;
  /** Set once the finished game was counted for both players' achievements. */
  achievementsRecorded?: boolean;
  /** Opened from a friend challenge. */
  challenge?: boolean;
  /** The last try at rating the finished game failed (memory only; the next touch tries again). */
  ratingFailed?: boolean;
  /** The time control the room was opened with. */
  timeControl: TimeControlId;
  /** The chess clock, or null for an untimed game. */
  clock: ClockState | null;
  /** Per seat: whether each event was in sight when it happened. Memory only. */
  eventShown?: Partial<Record<Color, Map<string, boolean>>>;
  /**
   * Every action since the first turn, for the match replay (#274). Missing
   * for rooms from before replays: those games get none.
   */
  log?: ReplayAction[];
  /** Each side's clock right after each logged action (timed games), for the replay. Missing on older rooms. */
  clockLog?: (ClockStamp | null)[];
  /** When the room was opened (ms since epoch). */
  startedAt?: number;
  /** Set once the finished game was saved as a replay. Unguessable, so it can be shared. */
  replayId?: string;
  /** Milliseconds each side took per move, for fair-play flags. The first move of the game is left out. */
  thinkMs?: Partial<Record<Color, number[]>>;
  /** When the last move was made (ms since epoch). */
  lastMoveAt?: number;
  /** Ratings both sides had before the game was rated. Memory only. */
  ratingBefore?: Record<Color, number>;
  /** Set once the finished game was saved for moderators. */
  resultRecorded?: boolean;
  /**
   * Set between the end of the draft and the first move while a seat still has to make
   * a Quirk's start choice (Tailor's Choice). `state` is then the start built without
   * the choices; the game is built again from the same seed once both seats are done.
   */
  choosing?: { relics: Partial<Record<Color, string[]>> };
  /**
   * When the game last moved on before the first move: the second seat sat down, a draft
   * pick, or a start choice. A seat waited on for STALL_LEAVE_MS lets the other leave unrated.
   * Memory only: after a restart the wait starts again, since downtime is nobody's fault.
   */
  pickAt?: number;
}

/** The stats key of an online game: the same for the live game and a backfill of its `game_result` row. */
export const onlineStatKey = (roomId: string, finishedAt: number) => `online:${roomId}:${finishedAt}`;

/** Where finished games with an account go for moderators (conduct.ts). */
export interface ResultBook {
  recordGame(game: FinishedGame): void;
}

/** Moves timed per side and game. Enough for any real game. */
const MAX_THINK_SAMPLES = 400;

/** Where finished online games are kept as replays (#274). */
export interface ReplayBook {
  save(record: MatchRecord): void;
  get(id: string): MatchRecord | null;
  /** Clears out replays past their keep time. */
  prune?(): void;
}

/** Chat kept per room. Older lines drop off. */
export const CHAT_HISTORY = 100;
/** Declined draw offers kept per room (#1206). */
export const DRAW_DECLINES_KEPT = 20;
/** Key for enemy piece id aliases. A new key after a restart only changes those ids. */
const ALIAS_KEY = randomBytes(32);

/** A uuid-shaped stand-in for an enemy piece id, stable for the room. */
export function aliasId(roomId: string, id: string): string {
  const hex = createHmac('sha256', ALIAS_KEY).update(`${roomId}:${id}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${'89ab'[parseInt(hex[16], 16) % 4]}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** Messages one seat may send per CHAT_WINDOW_MS. */
const CHAT_BURST = 5;
const CHAT_WINDOW_MS = 5000;

const DRAFT_RUNNING = 'Finish the modifier draft first.';

/** How long a seat may hold up the draft or a start choice before the other may leave unrated (shared with the client). */
export { STALL_LEAVE_MS };

/** True until the first move may be played: the draft runs, or a seat still makes a Quirk's start choice. */
function drafting(room: Room): boolean {
  return room.draft !== null && (!isDraftComplete(room.draft) || room.choosing !== undefined);
}

/** True while the seats still pick cards. */
function picking(room: Room): boolean {
  return room.draft !== null && !isDraftComplete(room.draft);
}

/**
 * The seats the game waits on before the first move: the side whose draft pick it is, or the
 * seats with a start choice (Tailor's Choice) left. Empty once the board is up.
 */
function stalling(room: Room): Color[] {
  if (!room.draft || !room.seats.black || room.state.status !== 'active') return [];
  if (picking(room)) return room.draft.turn ? [room.draft.turn] : [];
  if (!room.choosing) return [];
  const left = choicesNeeded(room);
  return (['white', 'black'] as const).filter(color => left[color].length > 0);
}

/** Quirks each seat still has to choose for, on the start built without the choices. */
function choicesNeeded(room: Room): Record<Color, string[]> {
  const left = (color: Color) => room.choosing ? quirkChoicesNeeded({ ...room.state, relics: room.choosing.relics }, color) : [];
  return { white: left('white'), black: left('black') };
}

/**
 * A start position with a seed nobody can guess. The engine seeds from the
 * clock, which a player could find by trying times near the game's start.
 */
function seededInitialState(): GameState {
  const seed = randomInt(1, 2 ** 31 - 1);
  return { ...chessEngine.getInitialState(), prngSeed: seed, prngState: seed };
}

/** Random draft picks: a fresh seed nobody can guess, run through the seeded generator. */
function draftRandomSource(): () => number {
  return seededRandom(randomInt(1, 2 ** 31 - 1));
}

/**
 * Same start as a local drafted match: each pick belongs to the side that drafted it.
 * Trinkets ride on the relics, put on before the cards start so their rules apply from move one.
 */
function startDraftedGame(draft: OnlineDraft, relics: Partial<Record<Color, string[]>> = {}, streak?: StreakRules, seed?: number): GameState {
  const start = seed === undefined ? seededInitialState() : { ...chessEngine.getInitialState(), prngSeed: seed, prngState: seed };
  const state = chessEngine.activateDraftModifiers(withStreak(withRelics(start, relics), streak), [
    ...draft.picks.white.map(id => ({ id, sourceColor: 'white' as const })),
    ...draft.picks.black.map(id => ({ id, sourceColor: 'black' as const })),
  ]);
  return chessEngine.beginTurn(state);
}

/** Who won a finished game. An abandoned game is lost by the side that stopped moving. */
function winnerOf(state: GameState): Color | 'draw' | null {
  if (state.status === 'abandoned') return state.turn === 'white' ? 'black' : 'white';
  return getWinner(state);
}

/** The capture streak (engine/streak.ts): on in casual rooms, off in Ranked (it spends a season in Casual first). */
function streakRulesFor(room: Room): StreakRules | undefined {
  return kindOf(room) === 'casual' ? 'on' : undefined;
}

/** Sets the streak rules on a game nobody has moved in yet, after the room's kind is known. */
function settleStreakRules(room: Room): void {
  if (room.draft || room.state.moveHistory.length > 0) return;
  const rules = streakRulesFor(room);
  if (room.state.streak?.rules === rules) return;
  const { streak: _old, ...rest } = room.state;
  room.state = withStreak(rest as GameState, rules);
}

/** Ranked only when the room was opened ranked and two different accounts hold the seats (or one, while waiting). */
export function kindOf(room: Room): MatchKind {
  if (room.kind === 'casual') return 'casual';
  const seated = [room.seats.white, room.seats.black].filter(seat => seat !== undefined);
  if (seated.some(seat => !seat.player)) return 'casual';
  if (seated.length === 2 && seated[0].player!.id === seated[1].player!.id) return 'casual';
  return 'ranked';
}

/** Server-side ELO, set by the server when accounts are on. */
export interface RatingBook {
  get(userId: string): number;
  record(whiteId: string, blackId: string, winner: Color | 'draw'): RatingChange;
}

/** A room nobody has touched for this long is deleted. */
export const ROOM_EXPIRY_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * A draft both players sat down to (no move played yet) that nobody has touched for this
 * long, with nobody connected, was left: it is deleted, so it stops showing as "Drafting" in
 * Ongoing games (#1021). An hour lets a phone sleep or a network drop mid-draft without
 * losing the game; the 90-second stall leave already frees the player who is kept waiting.
 * A room with one seat (a friend challenge waiting for the friend) is never touched.
 */
export const DRAFT_EXPIRY_MS = 60 * 60 * 1000;

/**
 * Live rooms, backed by a RoomStore so games survive a server restart or
 * sleep and can be finished over several days.
 * Every rule decision goes through game-core. Clients only send intents.
 */
export class RoomManager {
  private rooms = new Map<string, Room>();
  private chatTimes = new Map<string, number[]>();
  /** Skin changes per seat, limited like chat so one socket cannot force endless saves and broadcasts. */
  private skinTimes = new Map<string, number[]>();

  constructor(
    private readonly store: RoomStore = new MemoryStore(),
    private readonly now: () => number = Date.now,
  ) {
    for (const room of store.loadAll()) {
      // A room that loads but cannot be shown would break every Ongoing list it is in: keep it aside.
      const problem = this.probe(room);
      if (problem === null) this.rooms.set(room.id, room);
      else store.quarantine?.(room.id, problem);
    }
    // A new room never takes a kept-aside room's code, so restoring one cannot overwrite a live game.
    for (const kept of store.quarantined?.() ?? []) this.reservedIds.add(kept.roomId);
    this.expireOld();
    // Server downtime is nobody's fault: clocks pick up where they stopped.
    for (const room of this.rooms.values()) {
      if (!room.clock?.running) continue;
      room.clock = resumeClock(room.clock, this.now());
      this.store.save(room);
      this.armFlag(room);
    }
  }

  /** Codes of rooms kept aside in quarantine. */
  private readonly reservedIds = new Set<string>();

  /**
   * Shows a just-loaded room to both seats and to the games list once. The error if that throws, else null.
   * It runs before server.ts sets the mastery, styles, avatar and rating hooks, so it does not try those;
   * a room that breaks only there still loads (and summaries() lists each room on its own).
   */
  private probe(room: Room): unknown {
    this.rooms.set(room.id, room);
    try {
      this.snapshot(room.id, 'white');
      this.snapshot(room.id, 'black');
      this.summaryOf(room, 'white');
      return null;
    } catch (error) {
      return error;
    } finally {
      this.rooms.delete(room.id);
      // Nothing was really shown to anyone.
      delete room.eventShown;
    }
  }

  /** Saved rooms that failed to load and were kept aside, for the admin Moderation panel. */
  quarantined(): QuarantinedRoom[] {
    return this.store.quarantined?.() ?? [];
  }

  private flagTimers = new Map<string, ReturnType<typeof setTimeout>>();

  /** Called when a room changes on its own (a clock ran out). The server broadcasts it. */
  onTimeout: (roomId: string) => void = () => {};

  /** Stops every clock timer, e.g. when the server shuts down. */
  dispose(): void {
    for (const timer of this.flagTimers.values()) clearTimeout(timer);
    this.flagTimers.clear();
  }

  /**
   * Ends the game if the side to move has run out of time. True when it did.
   * Called before every action, so a move sent after the flag fell never counts.
   */
  private checkFlag(room: Room): boolean {
    if (!room.clock || room.state.status !== 'active') return false;
    const now = this.now();
    const flagged = clockFlagged(room.clock, now);
    if (!flagged) return false;
    room.state = flagOnTime(room.state, flagged);
    room.clock = stopClock(room.clock, now);
    room.drawOffer = null;
    this.logAction(room, { t: 'flag', color: flagged }, now);
    return true;
  }

  /** Why an action was refused because a clock fell, from the sender's side. */
  private flagReason(room: Room, color: Color): string {
    return room.state.timedOut === color ? 'Your time ran out.' : "Your opponent's time ran out.";
  }

  /**
   * A timed game starts White's clock once both players are in their seats
   * and the draft is over, so nobody can hold a timed room open by not moving.
   */
  private maybeStartClock(room: Room): boolean {
    const clock = room.clock;
    if (!clock || clock.started || room.state.status !== 'active' || drafting(room)) return false;
    if (!room.seats.white?.connected || !room.seats.black?.connected) return false;
    room.clock = startClock(clock, room.state.turn, this.now());
    return true;
  }

  /** Wakes up when the running side's time is due to run out. Disconnects do not stop it. */
  private armFlag(room: Room): void {
    const old = this.flagTimers.get(room.id);
    if (old) clearTimeout(old);
    this.flagTimers.delete(room.id);
    if (!room.clock || room.state.status !== 'active' || !this.rooms.has(room.id)) return;
    const wait = msUntilFlag(room.clock, this.now());
    if (wait === null) return;
    const timer = setTimeout(() => {
      this.flagTimers.delete(room.id);
      const live = this.rooms.get(room.id);
      if (!live) return;
      if (this.checkFlag(live)) {
        this.touch(live);
        this.onTimeout(live.id);
      } else {
        this.armFlag(live);
      }
    }, wait + 5);
    timer.unref?.();
    this.flagTimers.set(room.id, timer);
  }

  /** Accounts that may not take a seat back (banned). Set by the server. */
  isBlocked: (playerId: string) => boolean = () => false;

  /** Where ranked results go. Without it (no accounts) nothing is rated. */
  ratings: RatingBook | null = null;

  /** Where finished games are saved for moderators. Without it nothing is saved. */
  results: ResultBook | null = null;
  /** Accounts barred from ranked play: their rooms are always casual. */
  rankedBlocked: (playerId: string) => boolean = () => false;

  /** Where finished online games are kept to watch again. Without it none are kept. */
  replays: ReplayBook | null = null;

  /** Where finished drafted games go for modifier stats. Without it nothing is saved. */
  modifierStats: Pick<ModifierStats, 'record'> | null = null;

  /** Counts a finished game for one account's achievements. Without it (no accounts) nothing is counted. */
  achievements: { recordGame(userId: string, facts: GameFacts): unknown } | null = null;
  /** The Card Mastery this game just gave an account (masteryGains.ts), read once for its seat's result card (#990). */
  masteryGain: ((userId: string, gameId: string) => MasteryGainView | null) | null = null;
  /** Adds a finished game to an account's stats (playerStats.ts). */
  playerStats: { record(userId: string, line: GameStatLine): unknown } | null = null;
  /** An account's owned items, so skins it does not own fall back to classic (docs/progression.md 3.2). */
  ownedItems: ((userId: string) => Record<string, string>) | null = null;
  /** Anti-farming for Unstoppable (farmGuard.ts). Without it, ranked wins count as before. */
  farmGuard: FarmGuard | null = null;

  /** A socket took this seat: remember a hash of its device (memory only) for farmGuard. */
  setSeatDevice(roomId: string, color: Color, hash: string | undefined): void {
    const seat = this.rooms.get(roomId)?.seats[color];
    if (seat) seat.deviceHash = hash;
  }

  /** An account's Trinkets for its drafted cards (socketed, owned, slot open). */
  trinketsFor: ((userId: string, drafted: string[]) => string[]) | null = null;
  /**
   * Called when it becomes `color`'s turn in an active game (turn alerts, push.ts).
   * `ply` is the number of moves played, so a later check can tell the turn has not moved on.
   */
  onTurn: ((roomId: string, color: Color, ply: number) => void) | null = null;

  /** Whose turn it is in an active game, the account in that seat and whether it is connected. Null otherwise. */
  turnSeat(roomId: string): { color: Color; ply: number; playerId: string | null; connected: boolean } | null {
    const room = this.rooms.get(roomId);
    if (!room || room.state.status !== 'active' || drafting(room) || !room.seats.black) return null;
    const seat = room.seats[room.state.turn];
    if (!seat) return null;
    return { color: room.state.turn, ply: room.state.moveHistory.length, playerId: seat.player?.id ?? null, connected: seat.connected };
  }
  /** An account's Quirks for its drafted cards (picked, ready, Mastery 4), from the server's own save. */
  quirksFor: ((userId: string, drafted: string[]) => string[]) | null = null;

  /**
   * Trinkets and Quirks for a casual game where both players turned on Upgraded
   * Cards (owner decision 1, and modifier-upgrades.md question 11). Never in
   * ranked; never for a guest seat; the server reads each account's own sockets,
   * picks, Mastery and items, never the browser's. 2v1 rooms (teamRooms.ts) never
   * call this, so Quirks stay off there.
   */
  private agreedTrinkets(room: Room): Partial<Record<Color, string[]>> {
    const white = room.seats.white;
    const black = room.seats.black;
    if (!this.trinketsFor || !room.draft || kindOf(room) !== 'casual') return {};
    if (!white?.upgraded || !black?.upgraded || !white.player || !black.player) return {};
    const upgrades = (userId: string, drafted: string[]) => [...this.trinketsFor!(userId, drafted), ...(this.quirksFor?.(userId, drafted) ?? [])];
    return {
      white: upgrades(white.player.id, [...room.draft.picks.white]),
      black: upgrades(black.player.id, [...room.draft.picks.black]),
    };
  }

  /** A seat's Upgraded Cards setting. Only counts while the draft is on. True when it changed. */
  setUpgraded(roomId: string, color: Color, on: unknown): boolean {
    const room = this.rooms.get(roomId);
    const seat = room?.seats[color];
    if (!room || !seat || !picking(room)) return false;
    // Only an account can bring Trinkets, and only where the server can read them.
    const next = on === true && seat.player !== undefined && this.trinketsFor !== null;
    if ((seat.upgraded ?? false) === next) return false;
    seat.upgraded = next;
    this.store.save(room);
    return true;
  }

  /** An account's Mastery level per card, for flair in the modifier panel. */
  masteryFor: ((userId: string, cards: string[]) => Record<string, number>) | null = null;
  /** An account's pigeon avatar parts (only owned parts). */
  avatarFor: ((userId: string) => Partial<Record<string, string>>) | null = null;

  private seatAvatar(seat: Seat | undefined): Partial<Record<string, string>> | null {
    // A guest's avatar is whatever they sent (setGuestAvatar), or nothing yet.
    if (seat && !seat.player) return seat.avatar ?? null;
    if (!seat?.player || !this.avatarFor) return null;
    if (seat.avatar === undefined) seat.avatar = this.avatarFor(seat.player.id);
    return seat.avatar;
  }

  /** Read once the draft is over, so the levels stay the same for the whole game. */
  private seatMastery(room: Room, color: Color): Record<string, number> | null {
    const seat = room.seats[color];
    if (!seat?.player || !this.masteryFor || !room.draft || drafting(room)) return null;
    if (seat.mastery === undefined) seat.mastery = this.masteryFor(seat.player.id, [...room.draft.picks[color]]);
    return seat.mastery;
  }

  /** An account's Styles for its drafted cards (looks only; shown in every mode, ranked too). */
  stylesFor: ((userId: string, drafted: string[]) => Record<string, string>) | null = null;

  /**
   * Each seat's Quirk per drafted card, so both players can read them in the draft and
   * match (modifier-upgrades.md 6.2). After the draft, read from the match relics, which
   * are what the rules use; during it, only in a room where Quirks will come in.
   */
  private seatQuirks(room: Room): Record<Color, Record<string, string>> | null {
    if (!room.draft) return null;
    const byCard = (ids: readonly string[]) => Object.fromEntries(ids.flatMap(id => (quirkCard(id) ? [[quirkCard(id)!, id]] : [])));
    if (!picking(room)) {
      const relics = room.state.relics ?? {};
      return { white: byCard((relics.white ?? []).filter(id => id.startsWith('quirk:'))), black: byCard((relics.black ?? []).filter(id => id.startsWith('quirk:'))) };
    }
    const white = room.seats.white;
    const black = room.seats.black;
    if (!this.quirksFor || kindOf(room) !== 'casual' || !white?.upgraded || !black?.upgraded || !white.player || !black.player) return null;
    return {
      white: byCard(this.quirksFor(white.player.id, [...room.draft.picks.white])),
      black: byCard(this.quirksFor(black.player.id, [...room.draft.picks.black])),
    };
  }

  /** Read once the draft is over, like Mastery. Styles are looks only, so ranked shows them too. */
  private seatStyles(room: Room, color: Color): Record<string, string> | null {
    const seat = room.seats[color];
    if (!seat?.player || !this.stylesFor || !room.draft || drafting(room)) return null;
    if (seat.styles === undefined) seat.styles = this.stylesFor(seat.player.id, [...room.draft.picks[color]]);
    return seat.styles;
  }

  /** Highest Mastery level among an account's drafted cards (Purist). */
  draftMastery: ((userId: string, drafted: string[]) => number) | null = null;

  /** Open rooms for the admin's moderator tools, newest activity first. */
  adminList(): { id: string; white: string | null; black: string | null; whiteId: string | null; blackId: string | null; status: string; moves: number; updatedAt: number }[] {
    return [...this.rooms.values()]
      .map(room => ({
        id: room.id,
        white: room.seats.white ? (room.seats.white.player?.username ?? 'guest') : null,
        black: room.seats.black ? (room.seats.black.player?.username ?? 'guest') : null,
        whiteId: room.seats.white?.player?.id ?? null,
        blackId: room.seats.black?.player?.id ?? null,
        status: room.state.status,
        moves: room.state.moveHistory.length,
        updatedAt: room.updatedAt,
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  /** The accounts in a live room's seats (null for guests or empty seats), or null with no such room. */
  seatAccounts(roomId: string): Record<Color, string | null> | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    return { white: room.seats.white?.player?.id ?? null, black: room.seats.black?.player?.id ?? null };
  }

  /** Removes a room at once, e.g. a stuck game an admin ends. */
  endRoom(roomId: string): boolean {
    if (!this.rooms.has(roomId)) return false;
    const room = this.rooms.get(roomId)!;
    this.rooms.delete(roomId);
    this.store.remove(roomId);
    this.armFlag(room);
    return true;
  }

  /** Dev-only tools (devTools.ts). Off in production: devExpire is refused. */
  devTools = false;

  /**
   * Dev only: treats this room as idle past ROOM_EXPIRY_MS now, so a playtester can see an
   * abandoned game end (the side to move loses) without waiting 14 days. Refused unless dev
   * tools are on. Returns what happened.
   */
  devExpire(roomId: string): { ok: true; result: 'abandoned' } | { ok: false; reason: string } {
    if (!this.devTools) return { ok: false, reason: 'Not available.' };
    const room = this.rooms.get(roomId.trim().toUpperCase());
    if (!room) return { ok: false, reason: 'No room with that code.' };
    // Only a running game with moves on both sides: anything else would just be deleted (a typo must not lose a game).
    if (room.state.status !== 'active' || !room.seats.black || room.state.moveHistory.length < 2) {
      return { ok: false, reason: 'Only a started game (both sides have moved) that is still going.' };
    }
    room.updatedAt = this.now() - ROOM_EXPIRY_MS - 1;
    this.expireOld();
    return { ok: true, result: 'abandoned' };
  }

  /**
   * Dev only: puts a running room into a playtest position (devRoomScenarios.ts), so a rare card
   * state can be checked live by two players. Refused unless dev tools are on.
   */
  devScenario(roomId: string, scenario: unknown): { ok: true; scenario: DevRoomScenario } | { ok: false; reason: string } {
    if (!this.devTools) return { ok: false, reason: 'Not available.' };
    if (!isDevRoomScenario(scenario)) return { ok: false, reason: `Unknown scenario. Try: ${DEV_ROOM_SCENARIOS.join(', ')}.` };
    const room = this.rooms.get(roomId.trim().toUpperCase());
    if (!room) return { ok: false, reason: 'No room with that code.' };
    if (room.state.status !== 'active' || !room.seats.white || !room.seats.black) {
      return { ok: false, reason: 'Only a game with both players seated that is still going.' };
    }
    // Only a plain casual room: no clock to hand over, no draft whose picks the new board would
    // contradict (or rebuild over it), nothing rated.
    if (kindOf(room) !== 'casual' || room.clock || room.draft) {
      return { ok: false, reason: 'Only a casual, untimed room without a draft.' };
    }
    room.state = devRoomScenarioState(scenario);
    room.drawOffer = null;
    delete room.drawDeclines;
    // Events from the old board say nothing about this one.
    delete room.eventShown;
    // The old game's moves and timings are not this game's: no replay (it could not be played
    // back), no think times, and the result is not counted anywhere.
    delete room.log;
    delete room.clockLog;
    delete room.thinkMs;
    delete room.lastMoveAt;
    room.statsRecorded = true;
    room.achievementsRecorded = true;
    room.resultRecorded = true;
    this.touch(room);
    return { ok: true, scenario };
  }

  /**
   * Calls off a game nobody has played yet: no move, no draft pick. Used when a player
   * backs out the moment the ranked queue pairs them. The room is removed unrated.
   * Returns false once the game has started.
   */
  abortUnstarted(roomId: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room) return false;
    // A clock that already fell is a loss on time, not a game to call off.
    if (this.checkFlag(room)) {
      this.touch(room);
      this.onTimeout(room.id);
      return false;
    }
    if (room.state.status !== 'active' || room.state.moveHistory.length > 0) return false;
    if (room.draft && room.draft.picks.white.length + room.draft.picks.black.length > 0) return false;
    return this.endRoom(roomId);
  }

  /**
   * Who the game waits on before the first move, and for how long. Null when nobody holds it
   * up (no draft, the board is up, or the game is over).
   */
  stall(roomId: string): { stalling: Color[]; waitedMs: number } | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    const seats = stalling(room);
    if (seats.length === 0) return null;
    // After a restart (pickAt is memory only) the wait starts counting now.
    room.pickAt ??= this.now();
    return { stalling: seats, waitedMs: Math.max(0, this.now() - room.pickAt) };
  }

  /**
   * The waiting seat leaves a draft or start choice the other seat has held up for
   * STALL_LEAVE_MS. The room is removed unrated: no rating change, no result, no stats.
   */
  leaveUnrated(roomId: string, color: Color): ActionAck {
    const stall = this.stall(roomId);
    if (!stall) return { ok: false, reason: 'Nothing to wait for.' };
    if (stall.stalling.includes(color)) return { ok: false, reason: 'It is your pick.' };
    if (stall.waitedMs < STALL_LEAVE_MS) return { ok: false, reason: 'Wait a little longer.' };
    this.endRoom(roomId);
    return { ok: true };
  }

  /** True while this account sits in a timed game whose clock is running. */
  inLiveTimedGame(playerId: string): boolean {
    for (const room of this.rooms.values()) {
      if (room.state.status !== 'active' || !room.clock?.started) continue;
      if (room.seats.white?.player?.id === playerId || room.seats.black?.player?.id === playerId) return true;
    }
    return false;
  }

  /** A friend challenge room whose second seat is still empty and whose game has not ended (#408). */
  challengeWaiting(roomId: string): boolean {
    const room = this.rooms.get(roomId);
    return Boolean(room && !room.seats.black && room.state.status === 'active');
  }

  /** Every open room's id and whether both seats are taken and the game is over. */
  roomStates(): { id: string; full: boolean; over: boolean }[] {
    return [...this.rooms.values()].map(room => ({
      id: room.id,
      full: Boolean(room.seats.white && room.seats.black),
      over: room.state.status !== 'active',
    }));
  }

  /**
   * Deletes rooms idle longer than ROOM_EXPIRY_MS. A started game left that
   * long counts as abandoned: the side to move loses. Its replay is saved up to
   * the last move, and the room stays one more ROOM_EXPIRY_MS as a finished
   * game, so both players' game lists can hand them the replay (BUGS.md).
   */
  expireOld(): void {
    this.expireStaleDrafts();
    const cutoff = this.now() - ROOM_EXPIRY_MS;
    for (const room of this.rooms.values()) {
      if (room.updatedAt >= cutoff) continue;
      if (room.state.status === 'active' && room.seats.black && room.state.moveHistory.length >= 2) {
        room.state = { ...room.state, status: 'abandoned' };
        // The clock stops with the game, so a restart never resumes it.
        if (room.clock?.running) room.clock = stopClock(room.clock, this.now());
        this.settle(room);
        room.updatedAt = this.now();
        this.store.save(room);
        this.armFlag(room);
        // Tell anyone still connected that the game is over.
        this.onTimeout(room.id);
        continue;
      }
      this.rooms.delete(room.id);
      this.store.remove(room.id);
      this.armFlag(room);
    }
  }

  /** Deletes left drafts (DRAFT_EXPIRY_MS). Nothing was played, so nothing is rated or recorded. */
  expireStaleDrafts(): void {
    const cutoff = this.now() - DRAFT_EXPIRY_MS;
    for (const room of this.rooms.values()) {
      if (room.updatedAt >= cutoff || !drafting(room) || room.state.moveHistory.length > 0 || !room.seats.black) continue;
      if (room.seats.white?.connected || room.seats.black.connected) continue;
      this.rooms.delete(room.id);
      this.store.remove(room.id);
      this.armFlag(room);
      for (const color of ['white', 'black'] as const) {
        this.skinTimes.delete(`${room.id}:${color}`);
        this.skinTimes.delete(`avatar:${room.id}:${color}`);
      }
    }
  }

  /**
   * Saves a change. With `prev`, the game moved on from that state, so the
   * clock moves with it.
   */
  private touch(room: Room, prev?: GameState, action?: ReplayAction): void {
    const now = this.now();
    room.updatedAt = now;
    let flaggedInstead = false;
    if (room.clock && prev && prev !== room.state) {
      // The flag can fall between the check before the action and now: the flag wins.
      const flagged = prev.status === 'active' ? clockFlagged(room.clock, now) : null;
      if (flagged) {
        room.state = flagOnTime(prev, flagged);
        room.clock = stopClock(room.clock, now);
        room.drawOffer = null;
        this.logAction(room, { t: 'flag', color: flagged }, now);
        flaggedInstead = true;
      } else {
        room.clock = advanceClock(room.clock, prev, room.state, now);
      }
    }
    if (action && !flaggedInstead) this.logAction(room, action, now);
    if (action?.t === 'move' && prev && !flaggedInstead) {
      if (room.lastMoveAt !== undefined) {
        const times = ((room.thinkMs ??= {})[prev.turn] ??= []);
        if (times.length < MAX_THINK_SAMPLES) times.push(Math.max(0, now - room.lastMoveAt));
      }
      room.lastMoveAt = now;
    }
    this.settle(room);
    this.store.save(room);
    this.armFlag(room);
    if (prev && this.onTurn && room.state.status === 'active' && prev.turn !== room.state.turn) {
      this.onTurn(room.id, room.state.turn, room.state.moveHistory.length);
    }
  }

  /** Rates a ranked game once, and saves a drafted game's stats once, the moment it is over. */
  private settle(room: Room): void {
    this.recordStats(room);
    this.rate(room);
    this.saveReplay(room);
    this.recordResult(room);
    this.recordAchievements(room);
  }

  /** Saves a finished game with at least one account for the moderators, once. */
  private recordResult(room: Room): void {
    if (room.resultRecorded || !this.results || !room.seats.black) return;
    const winner = winnerOf(room.state);
    if (!winner) return;
    const whiteId = room.seats.white?.player?.id ?? null;
    const blackId = room.seats.black.player?.id ?? null;
    room.resultRecorded = true;
    if ((!whiteId && !blackId) || whiteId === blackId) return;
    const rated = room.ratingChange;
    const seat = (color: Color, id: string | null) => ({
      id,
      before: rated && id ? (room.ratingBefore?.[color] ?? (this.ratings ? this.ratings.get(id) - rated[color] : null)) : null,
      delta: rated && id ? rated[color] : null,
      thinkMs: [...(room.thinkMs?.[color] ?? [])],
    });
    const finishedAt = this.now();
    try {
      this.results.recordGame({
        roomId: room.id,
        finishedAt,
        kind: rated ? 'ranked' : 'casual',
        status: room.state.status,
        winner,
        plies: room.state.moveHistory.length,
        timeControl: room.timeControl,
        replayId: room.replayId ?? null,
        seats: { white: seat('white', whiteId), black: seat('black', blackId) },
      });
    } catch (error) {
      // Moderation records must never undo a move or stop the expiry sweep.
      console.error('game result save failed for room', room.id, error);
    }
    this.recordPlayerStats(room, finishedAt, rated ? 'ranked' : 'casual', { white: seat('white', whiteId), black: seat('black', blackId) });
  }

  /**
   * Adds the finished game to each account's stats (playerStats.ts). Keyed by
   * room and finish time, like its `game_result` row, so a backfill of that row
   * never counts it twice.
   */
  private recordPlayerStats(
    room: Room,
    finishedAt: number,
    kind: 'ranked' | 'casual',
    seats: Record<Color, { id: string | null; before: number | null; delta: number | null; thinkMs: number[] }>,
  ): void {
    if (!this.playerStats) return;
    for (const color of ['white', 'black'] as const) {
      const me = seats[color];
      if (!me.id) continue;
      const them = seats[color === 'white' ? 'black' : 'white'];
      try {
        const line = statLineFromState(room.state, color, {
          gameKey: onlineStatKey(room.id, finishedAt),
          kind,
          finishedAt,
          durationMs: gameTimeMs(me.thinkMs, them.thinkMs),
          timeControl: room.timeControl,
          clockLeftMs: room.clock ? room.clock.remaining[color] : null,
          thinkMs: me.thinkMs,
          drafted: room.draft ? [...room.draft.picks[color]] : [],
          usedRandom: room.draft?.random?.[color] === true,
          opponent: { id: them.id, guest: them.id === null, bot: null, eloBefore: them.before },
          eloBefore: me.before,
          eloDelta: me.delta,
          friendChallenge: room.challenge === true,
        });
        if (line) this.playerStats.record(me.id, line);
      } catch (error) {
        // Stats must never undo a move or stop the expiry sweep.
        console.error('player stats failed for room', room.id, error);
      }
    }
  }

  /** Judges a finished game for each account at the board (#275). Runs after rating, so ELO is current. */
  private recordAchievements(room: Room): void {
    if (room.achievementsRecorded || !this.achievements || !room.seats.black) return;
    if (!winnerOf(room.state)) return;
    room.achievementsRecorded = true;
    const whiteId = room.seats.white?.player?.id;
    // One account playing both seats is not a real result.
    if (whiteId && whiteId === room.seats.black.player?.id) return;
    for (const color of ['white', 'black'] as const) {
      const player = room.seats[color]?.player;
      if (!player) continue;
      const facts = gameFacts(room.state, color, {
        gameId: `room:${room.id}:${room.state.id}`,
        opponent: 'online',
        matchMode: 'online',
        ranked: kindOf(room) === 'ranked',
        friendChallenge: room.challenge === true,
        drafted: room.draft ? [...room.draft.picks[color]] : null,
        usedRandom: room.draft?.random?.[color] === true,
        ...(room.draft && this.draftMastery ? { draftMastery: this.draftMastery(player.id, [...room.draft.picks[color]]) } : {}),
        setsUsed: room.seats[color]?.skins ? setsInUse(room.seats[color]!.skins!).length : 1,
        pieceSets: room.seats[color]?.skins ? setsInUse(room.seats[color]!.skins!) : ['classic'],
        timeControl: room.timeControl,
        clock: room.clock,
      });
      if (!facts) continue;
      // Ranked: a win over a possible second account doesn't count for Unstoppable (farmGuard.ts).
      if (kindOf(room) === 'ranked' && this.farmGuard) {
        const other: Color = color === 'white' ? 'black' : 'white';
        facts.vetted = this.farmGuard.counts({
          userId: player.id,
          otherId: room.seats[other]?.player?.id ?? null,
          myDevice: room.seats[color]?.deviceHash,
          otherDevice: room.seats[other]?.deviceHash,
          win: facts.result === 'win',
          // settle() rates the game before judging it, so the opponent's count includes it.
          rated: room.ratingChange != null,
        });
      }
      try {
        this.achievements.recordGame(player.id, facts);
        const gain = this.masteryGain?.(player.id, facts.gameId);
        if (gain) room.seats[color]!.masteryGain = gain;
      } catch (error) {
        // Achievements must never undo a move or stop the expiry sweep.
        console.error('achievements failed for room', room.id, error);
      }
    }
  }

  /** Keeps a finished game that had a move as a replay, once. */
  private saveReplay(room: Room): void {
    if (room.replayId || !this.replays || !room.log || !room.seats.black) return;
    if (room.state.status === 'active' || room.log.length === 0) return;
    const record: MatchRecord = {
      v: REPLAY_VERSION,
      id: randomBytes(12).toString('base64url'),
      kind: 'online',
      startedAt: new Date(room.startedAt ?? room.updatedAt).toISOString(),
      finishedAt: new Date(this.now()).toISOString(),
      players: {
        white: room.seats.white?.player?.username ?? 'Guest',
        black: room.seats.black.player?.username ?? 'Guest',
      },
      seat: null,
      prngSeed: room.state.prngSeed,
      modifiers: { white: [...(room.draft?.picks.white ?? [])], black: [...(room.draft?.picks.black ?? [])] },
      ...(room.state.relics ? { relics: { white: [...(room.state.relics.white ?? [])], black: [...(room.state.relics.black ?? [])] } } : {}),
      actions: [...room.log],
      // Clock times per move, when the game had a clock and every action has its entry.
      ...(room.clockLog && room.clockLog.length === room.log.length && room.clockLog.some(c => c) ? { clocks: [...room.clockLog] } : {}),
      ...(room.state.streak ? { streak: room.state.streak.rules } : {}),
      // Card rules versions, so the replay plays the same after a card changes (docs/replays.md).
      ...(() => {
        const rules = gameRules(room.state, [...(room.draft?.picks.white ?? []), ...(room.draft?.picks.black ?? [])]);
        return rules ? { rules } : {};
      })(),
      status: room.state.status,
      winner: winnerOf(room.state),
      timeControl: room.timeControl,
      // A side that never sent packs is left out: the replay then shows the viewer's own, as the game did.
      skins: {
        ...(room.seats.white?.skins ? { white: room.seats.white.skins } : {}),
        ...(room.seats.black.skins ? { black: room.seats.black.skins } : {}),
      },
    };
    try {
      this.replays.save(record);
      room.replayId = record.id;
    } catch (error) {
      // A replay must never undo a move or stop the expiry sweep.
      console.error('replay save failed for room', room.id, error);
    }
  }

  /** Logs an action for the replay, with each side's clock right after it (timed games). */
  private logAction(room: Room, action: ReplayAction, now: number): void {
    if (!room.log) return;
    room.log.push(action);
    if (!room.clockLog) return;
    room.clockLog.push(room.clock && room.clock.started ? { white: Math.round(clockRemaining(room.clock, 'white', now)), black: Math.round(clockRemaining(room.clock, 'black', now)) } : null);
  }

  /** A finished online game by its replay id, or null. */
  replay(id: unknown): MatchRecord | null {
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{8,40}$/.test(id) || !this.replays) return null;
    try {
      return this.replays.get(id);
    } catch {
      return null;
    }
  }

  private recordStats(room: Room): void {
    if (room.statsRecorded || !this.modifierStats || !room.draft || !room.seats.black) return;
    if (!isDraftComplete(room.draft)) return;
    const winner = winnerOf(room.state);
    if (!winner) return;
    room.statsRecorded = true;
    // One account playing both seats is not a real result.
    const whiteId = room.seats.white?.player?.id;
    if (whiteId && whiteId === room.seats.black.player?.id) return;
    try {
      this.modifierStats.record({
        roomId: room.id,
        finishedAt: this.now(),
        kind: kindOf(room),
        winner,
        plies: room.state.moveHistory.length,
        picks: { white: [...room.draft.picks.white], black: [...room.draft.picks.black] },
        random: { white: room.draft.random?.white ?? false, black: room.draft.random?.black ?? false },
        accounts: { white: room.seats.white?.player?.id ?? null, black: room.seats.black.player?.id ?? null },
      });
    } catch (error) {
      // Stats must never undo a move or stop the expiry sweep.
      console.error('modifier stats failed for room', room.id, error);
    }
  }

  private rate(room: Room): void {
    if (room.ratingChange || !this.ratings || kindOf(room) !== 'ranked') return;
    const white = room.seats.white?.player;
    const black = room.seats.black?.player;
    const winner = winnerOf(room.state);
    if (!white || !black || !winner) return;
    // A ranked ban that lands mid-game still stops the game being rated.
    if (this.rankedBlocked(white.id) || this.rankedBlocked(black.id)) {
      room.kind = 'casual';
      return;
    }
    try {
      room.ratingBefore = { white: this.ratings.get(white.id), black: this.ratings.get(black.id) };
      room.ratingChange = this.ratings.record(white.id, black.id, winner);
      room.ratingFailed = false;
    } catch (error) {
      // Players see that it failed instead of waiting on the result forever.
      room.ratingFailed = true;
      // A rating failure must never undo a move or stop the expiry sweep.
      console.error('rating failed for room', room.id, error);
    }
  }

  create(player?: Player, opts: { draft?: boolean; casual?: boolean; challenge?: boolean; timeControl?: TimeControlId } = {}): RoomAck {
    const timeControl = opts.timeControl ?? 'untimed';
    const id = this.newRoomId();
    const token = randomUUID();
    const room: Room = {
      id,
      state: chessEngine.beginTurn(seededInitialState()),
      seats: { white: { token, connected: true, ...(player ? { player } : {}) } },
      drawOffer: null,
      updatedAt: this.now(),
      chat: [],
      draft: null,
      kind: opts.casual || (player && this.rankedBlocked(player.id)) ? 'casual' : 'ranked',
      ratingChange: null,
      timeControl,
      clock: createClock(timeControl),
      ...(opts.challenge ? { challenge: true } : {}),
      log: [],
      clockLog: [],
      startedAt: this.now(),
    };
    // A Ranked room's draft leaves out cards kept out of Ranked.
    if (opts.draft) room.draft = createOnlineDraft({ ranked: kindOf(room) === 'ranked' });
    settleStreakRules(room);
    this.rooms.set(id, room);
    this.store.save(room);
    return { ok: true, roomId: id, color: 'white', token };
  }

  /** True when another kind of room (2v1) holds this code, so one code box can join either. */
  codeTaken: (id: string) => boolean = () => false;

  /** True when a 1v1 room has this code. */
  has(rawRoomId: string): boolean {
    return this.rooms.has(rawRoomId.trim().toUpperCase());
  }

  /**
   * Reclaims a seat by its token or, for a signed-in player, by their account.
   * Otherwise takes the open black seat.
   */
  join(rawRoomId: string, token?: string, player?: Player): RoomAck {
    const room = this.rooms.get(rawRoomId.trim().toUpperCase());
    if (!room) return { ok: false, reason: 'No room with that code.' };

    for (const color of ['white', 'black'] as const) {
      const seat = room.seats[color];
      if (!seat) continue;
      const byToken = Boolean(token) && seat.token === token;
      const byAccount = player !== undefined && seat.player?.id === player.id;
      if (!byToken && !byAccount) continue;
      if (seat.player && this.isBlocked(seat.player.id)) return { ok: false, reason: 'That seat belongs to a suspended account.' };
      seat.connected = true;
      if (player && !seat.player) {
        seat.player = player;
        // A guest's pigeon gives way to the account's own, read from its progression.
        delete seat.avatar;
        this.store.save(room);
      }
      if (this.maybeStartClock(room)) this.touch(room);
      return { ok: true, roomId: room.id, color, token: seat.token };
    }

    if (room.seats.black) return { ok: false, reason: 'That room is full.' };
    const seatToken = randomUUID();
    room.seats.black = { token: seatToken, connected: true, ...(player ? { player } : {}) };
    // The draft (if any) starts now: the stall timer counts from here.
    room.pickAt = this.now();
    // Fixed now both players sit down: a guest who signs in later can't turn a casual game ranked.
    const blocked = [room.seats.white?.player, player].some(p => p && this.rankedBlocked(p.id));
    room.kind = blocked ? 'casual' : kindOf(room);
    // A room that turned casual (a guest or a ranked ban) drafts with casual rules.
    if (room.draft?.ranked && room.kind === 'casual') room.draft = { ...room.draft, ranked: false };
    settleStreakRules(room);
    this.maybeStartClock(room);
    this.touch(room);
    return { ok: true, roomId: room.id, color: 'black', token: seatToken };
  }

  move(roomId: string, color: Color, req: MoveRequest): ActionAck {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, reason: 'Room closed.' };
    if (!room.seats.black) return { ok: false, reason: 'Waiting for an opponent.' };
    if (drafting(room)) return { ok: false, reason: DRAFT_RUNNING };
    if (this.checkFlag(room)) {
      this.touch(room);
      return { ok: false, reason: this.flagReason(room, color) };
    }

    // The seat decides the colour, never the client payload.
    const state = room.state;
    if (req.nuke === true) {
      // The streak payoff: game-core checks the streak, check and move rules.
      const payoff: Move = { from: req.from, to: req.to, playerColor: color, nuke: true };
      const checked = chessEngine.validateMove(state, payoff);
      if (!checked.valid) return { ok: false, reason: checked.reason ?? 'Not now.' };
      room.state = chessEngine.applyMove(state, payoff);
      room.drawOffer = null;
      this.touch(room, state, { t: 'move', move: payoff });
      return { ok: true };
    }
    if (req.ability) {
      // Abilities follow their own target rules; validateMove checks them.
      const ability: Move = { from: req.from, to: req.to, playerColor: color, ability: req.ability };
      if (req.dropType) ability.dropType = req.dropType;
      if (typeof req.spoiler === 'string') ability.spoiler = req.spoiler as Square;
      const checked = chessEngine.validateMove(state, ability);
      if (!checked.valid) return { ok: false, reason: checked.reason ?? 'Illegal move.' };
      room.state = chessEngine.applyMove(state, ability);
      // A free ability (Flashlight) is not a move, so a draw offer stands.
      if (!isFreeAbility(state, ability)) room.drawOffer = null;
      this.touch(room, state, { t: 'move', move: ability });
      return { ok: true };
    }
    const move = { ...buildMove(state, req.from, req.to), playerColor: color };
    if (isPromotionMove(state, req.from, req.to)) {
      if (!req.promotion) return { ok: false, reason: 'Choose a promotion piece.' };
      move.promotion = req.promotion;
    }
    if (typeof req.spoiler === 'string') move.spoiler = req.spoiler as Square;

    const validation = chessEngine.validateMove(state, move);
    if (!validation.valid) return { ok: false, reason: validation.reason ?? 'Illegal move.' };

    room.state = chessEngine.applyMove(state, move);
    room.drawOffer = null;
    this.touch(room, state, { t: 'move', move });
    return { ok: true };
  }

  shooGerald(roomId: string, color: Color): ActionAck {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, reason: 'Room closed.' };
    if (drafting(room)) return { ok: false, reason: DRAFT_RUNNING };
    if (this.checkFlag(room)) {
      this.touch(room);
      return { ok: false, reason: this.flagReason(room, color) };
    }
    if (room.state.turn !== color) return { ok: false, reason: 'not your turn' };
    if (!chessEngine.canShooGerald(room.state)) {
      return { ok: false, reason: getShooBlocker(room.state) ?? 'Gerald cannot be shooed right now.' };
    }
    const prev = room.state;
    room.state = chessEngine.shooGerald(room.state);
    room.drawOffer = null;
    this.touch(room, prev, { t: 'shoo' });
    return { ok: true };
  }

  /**
   * MOD-D007 Recalculating… (rules version 2): the side to move picked a fake dot, and the turn
   * passes. The dot must be one this seat was shown: fake dots are worked out from the seat's own
   * view (fog, hidden pieces, no random seed), the same view its board drew them from.
   */
  pickFakeDot(roomId: string, color: Color, raw: unknown): ActionAck {
    const req = raw as { from?: unknown; to?: unknown } | null;
    const square = (v: unknown): v is Square => typeof v === 'string' && /^[a-h][1-8]$/.test(v);
    if (!req || !square(req.from) || !square(req.to)) return { ok: false, reason: 'Bad square.' };
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, reason: 'Room closed.' };
    if (drafting(room)) return { ok: false, reason: DRAFT_RUNNING };
    if (this.checkFlag(room)) {
      this.touch(room);
      return { ok: false, reason: this.flagReason(room, color) };
    }
    if (room.state.turn !== color) return { ok: false, reason: 'not your turn' };
    const { from, to } = req;
    const view = redactForViewer(room.state, color, { aliasId: id => aliasId(room.id, id) });
    if (!fakeMoveHintsFor(view, from).includes(to)) return { ok: false, reason: 'That is not a fake dot.' };
    // "Is it a real move" was asked in the seat's own view above, so a hidden piece on the
    // square does not change the answer. The pass itself is checked on the real board.
    if (!canPassOnFakeDot(room.state, from, to)) return { ok: false, reason: 'You can\'t pass now. Choose again.' };
    const prev = room.state;
    room.state = pickFakeHint(room.state, from, to);
    room.drawOffer = null;
    this.touch(room, prev, { t: 'recalc', from, to });
    return { ok: true };
  }

  /** MOD-C015: the side to move undoes the last round. The undo itself is checked by game-core. */
  undo(roomId: string, color: Color): ActionAck {
    const found = this.activeRoom(roomId);
    if (!found.ok) return found;
    const { room } = found;
    if (room.state.turn !== color) return { ok: false, reason: 'not your turn' };
    const blocker = ctrlZBlocker(room.state);
    if (blocker) return { ok: false, reason: blocker };
    const prev = room.state;
    room.state = ctrlZ(room.state);
    room.drawOffer = null;
    // A decline from the undone moves did not happen in this game any more, and one from the
    // position the board went back to is history, not news (#1206).
    const plies = room.state.moveHistory.length;
    if (room.drawDeclines?.length) {
      room.drawDeclines = room.drawDeclines.filter(decline => decline.ply <= plies).map(decline => ({ ...decline, old: true as const }));
    }
    this.touch(room, prev, { t: 'undo' });
    return { ok: true };
  }

  /** MOD-B015: records the piece the player touched. A touch that does not count changes nothing. */
  touchPiece(roomId: string, color: Color, square: Square): ActionAck & { changed?: boolean } {
    const found = this.activeRoom(roomId);
    if (!found.ok) return found;
    const { room } = found;
    if (room.state.turn !== color) return { ok: false, reason: 'not your turn' };
    const next = touchPiece(room.state, square);
    if (next === room.state) return { ok: true, changed: false };
    const prev = room.state;
    room.state = next;
    this.touch(room, prev, { t: 'touch', square });
    return { ok: true, changed: true };
  }

  resign(roomId: string, color: Color): ActionAck {
    const room = this.activeRoom(roomId);
    if (!room.ok) return room;
    const prev = room.room.state;
    room.room.state = resign(room.room.state, color);
    room.room.drawOffer = null;
    this.touch(room.room, prev, { t: 'resign', color });
    return { ok: true };
  }

  /** TDD §05 draw flow: offer, accept, or decline (see DrawOfferRequest). */
  drawOffer(roomId: string, color: Color, req: DrawOfferRequest): ActionAck {
    const found = this.activeRoom(roomId);
    if (!found.ok) return found;
    const room = found.room;
    const opponentOffered = room.drawOffer !== null && room.drawOffer !== color;

    if (req.accept === false) {
      if (!opponentOffered) return { ok: false, reason: 'There is no draw offer to decline.' };
      room.drawOffer = null;
      // Kept so the side that offered is told, in the status bar and Moves and chat (#1206).
      const decline = { id: randomUUID(), by: color, ply: room.state.moveHistory.length, at: this.now() };
      room.drawDeclines = [...(room.drawDeclines ?? []), decline].slice(-DRAW_DECLINES_KEPT);
      this.touch(room);
      return { ok: true };
    }
    if (req.accept === true && !opponentOffered) {
      return { ok: false, reason: 'There is no draw offer to accept.' };
    }
    if (opponentOffered) {
      const prev = room.state;
      room.state = drawByAgreement(room.state);
      room.drawOffer = null;
      this.touch(room, prev, { t: 'draw' });
      return { ok: true };
    }
    if (room.drawOffer === color) return { ok: false, reason: 'You already offered a draw.' };
    room.drawOffer = color;
    this.touch(room);
    return { ok: true };
  }

  private activeRoom(roomId: string): { ok: true; room: Room } | { ok: false; reason: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, reason: 'Room closed.' };
    if (!room.seats.black) return { ok: false, reason: 'Waiting for an opponent.' };
    if (drafting(room)) return { ok: false, reason: DRAFT_RUNNING };
    if (this.checkFlag(room)) this.touch(room);
    if (room.state.status !== 'active') return { ok: false, reason: 'The game is over.' };
    return { ok: true, room };
  }

  /** A seat drafts a modifier. The game starts once both drafts are done. */
  draftPick(roomId: string, color: Color, modifierId: unknown): ActionAck {
    return this.draftAction(roomId, draft => draftPick(draft, color, String(modifierId ?? '')));
  }

  draftFinish(roomId: string, color: Color): ActionAck {
    return this.draftAction(roomId, draft => draftFinish(draft, color));
  }

  /** A seat lets the server make the rest of its picks at random, within the draft rules. */
  draftRandom(roomId: string, color: Color): ActionAck {
    return this.draftAction(roomId, draft => draftRandom(draft, color, draftRandomSource()));
  }

  private draftAction(
    roomId: string,
    step: (draft: OnlineDraft) => { ok: true; draft: OnlineDraft } | { ok: false; error: string },
  ): ActionAck {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, reason: 'Room closed.' };
    if (!room.draft) return { ok: false, reason: 'This game has no draft.' };
    if (!picking(room)) return { ok: false, reason: 'The draft is over.' };
    if (!room.seats.black) return { ok: false, reason: 'Waiting for an opponent.' };
    // The room's kind decides the Ranked rules, also for drafts saved before the flag existed.
    const ranked = kindOf(room) === 'ranked';
    if ((room.draft.ranked === true) !== ranked) room.draft = { ...room.draft, ranked };
    const result = step(room.draft);
    if (!result.ok) return { ok: false, reason: result.error };
    // The next turn may belong to a side on Random: pick for it now.
    room.draft = playRandomTurns(result.draft, draftRandomSource());
    room.pickAt = this.now();
    if (isDraftComplete(room.draft)) {
      const relics = this.agreedTrinkets(room);
      room.state = startDraftedGame(room.draft, relics, streakRulesFor(room));
      // A Quirk's start choice (Tailor's Choice) comes before the board is shown.
      room.choosing = { relics: { white: [...(relics.white ?? [])], black: [...(relics.black ?? [])] } };
      const left = choicesNeeded(room);
      if (left.white.length === 0 && left.black.length === 0) {
        delete room.choosing;
        this.startPlay(room);
      }
    }
    this.maybeStartClock(room);
    this.touch(room);
    return { ok: true };
  }

  /** The draft and every start choice are done: fix the flair and start the replay log. */
  private startPlay(room: Room): void {
    // Flair levels are fixed as the game starts (saved with the room).
    this.seatMastery(room, 'white');
    this.seatMastery(room, 'black');
    this.seatStyles(room, 'white');
    this.seatStyles(room, 'black');
    // Both lists start together, so a room drafted before clock logs existed still gets them.
    if (room.log) {
      room.log = [];
      room.clockLog = [];
    }
    // The draft is over and the board is up: White's first move is a turn too.
    if (room.state.status === 'active') this.onTurn?.(room.id, room.state.turn, room.state.moveHistory.length);
  }

  /**
   * A seat makes a Quirk's start choice (Tailor's Choice: the piece to cloak), after the
   * draft and before the board is shown. The value must be one of the options on the
   * server's own start. Once no seat has a choice left, the game is built again from the
   * same seed with the choices on the relics.
   */
  quirkChoose(roomId: string, color: Color, rawQuirk: unknown, rawValue: unknown): ActionAck {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, reason: 'Room closed.' };
    if (!room.draft || !room.choosing || picking(room)) return { ok: false, reason: 'Nothing to choose now.' };
    const quirk = typeof rawQuirk === 'string' ? rawQuirk : '';
    if (!choicesNeeded(room)[color].includes(quirk)) return { ok: false, reason: 'Nothing to choose now.' };
    const open = { ...room.state, relics: room.choosing.relics };
    if (!quirkChoiceAllowed(open, color, quirk, rawValue)) return { ok: false, reason: 'That piece cannot be chosen.' };
    room.choosing.relics[color] = withQuirkChoice(room.choosing.relics[color] ?? [], quirk, rawValue);
    room.pickAt = this.now();
    const left = choicesNeeded(room);
    if (left.white.length === 0 && left.black.length === 0) {
      room.state = startDraftedGame(room.draft, room.choosing.relics, streakRulesFor(room), room.state.prngSeed);
      delete room.choosing;
      this.startPlay(room);
      this.maybeStartClock(room);
    }
    this.touch(room);
    return { ok: true };
  }

  /** Adds a chat line from a seated player. Saved with the room, but doesn't count as game activity. */
  chat(roomId: string, color: Color, rawText: unknown): { ok: true; message: ChatMessage } | { ok: false; reason: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, reason: 'Room closed.' };
    // Control characters could break the log layout; collapse runs of whitespace.
    const text = (typeof rawText === 'string' ? rawText : '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!text) return { ok: false, reason: 'Say something first.' };
    if (text.length > MAX_CHAT_CHARS) return { ok: false, reason: `Keep messages under ${MAX_CHAT_CHARS} characters.` };

    const key = `${roomId}:${color}`;
    const now = this.now();
    const recent = (this.chatTimes.get(key) ?? []).filter(at => now - at < CHAT_WINDOW_MS);
    if (recent.length >= CHAT_BURST) return { ok: false, reason: 'Slow down a little.' };
    recent.push(now);
    this.chatTimes.set(key, recent);

    const message: ChatMessage = {
      id: randomUUID(),
      color,
      author: room.seats[color]?.player?.username ?? (color === 'white' ? 'White' : 'Black'),
      text,
      ply: room.state.moveHistory.length,
      at: now,
    };
    room.chat = [...room.chat, message].slice(-CHAT_HISTORY);
    this.store.save(room);
    return { ok: true, message };
  }

  chatHistory(roomId: string): ChatMessage[] {
    return this.rooms.get(roomId)?.chat ?? [];
  }

  /**
   * A guest's pigeon, sent by their browser. The server can't see a guest's collection, so it keeps only
   * real avatar parts in their own slot that every player starts with, the same check as an account's
   * avatar with the starter items as the owned set. Accounts are read from their progression instead.
   */
  setGuestAvatar(roomId: string, color: Color, raw: unknown): boolean {
    const room = this.rooms.get(roomId);
    const seat = room?.seats[color];
    if (!room || !seat || seat.player) return false;
    const avatar = shownAvatar(normalizeAvatar({ parts: raw }, { trusted: false }), GUEST_OWNED);
    if (seat.avatar && JSON.stringify(seat.avatar) === JSON.stringify(avatar)) return false;
    const key = `avatar:${roomId}:${color}`;
    const now = this.now();
    const recent = (this.skinTimes.get(key) ?? []).filter(at => now - at < CHAT_WINDOW_MS);
    if (recent.length >= CHAT_BURST) return false;
    recent.push(now);
    this.skinTimes.set(key, recent);
    seat.avatar = avatar;
    return true;
  }

  /** A seat's skin packs (#245). True when they changed, so the room is sent out again. */
  setSkins(roomId: string, color: Color, raw: unknown): boolean {
    const room = this.rooms.get(roomId);
    const seat = room?.seats[color];
    if (!room || !seat) return false;
    const userId = seat.player?.id;
    // A guest's collection is unknown to the server: online they show starter items only.
    const owned = userId ? this.ownedItems?.(userId) : GUEST_OWNED;
    const skins = owned ? ownedSkins(normalizeSkins(raw), owned) : normalizeSkins(raw);
    if (seat.skins && sameSkins(seat.skins, skins)) return false;
    const key = `${roomId}:${color}`;
    const now = this.now();
    const recent = (this.skinTimes.get(key) ?? []).filter(at => now - at < CHAT_WINDOW_MS);
    if (recent.length >= CHAT_BURST) return false;
    recent.push(now);
    this.skinTimes.set(key, recent);
    seat.skins = skins;
    // A finished game's packs are already in its replay.
    if (room.state.status === 'active' || room.state.status === 'draft') this.store.save(room);
    return true;
  }

  setConnected(roomId: string, color: Color, connected: boolean): void {
    const seat = this.rooms.get(roomId)?.seats[color];
    if (seat) seat.connected = connected;
  }

  /**
   * Drops a room once nobody is left in it, but only if it can't be resumed:
   * a room that never got an opponent. Started games wait for their players
   * until they expire.
   */
  closeIfEmpty(roomId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;
    const anyone = Object.values(room.seats).some(seat => seat?.connected);
    // A friend challenge waits for the friend even if the challenger looks away first (#366).
    if (anyone || room.seats.black || room.challenge) return;
    this.rooms.delete(roomId);
    this.store.remove(roomId);
    for (const color of ['white', 'black'] as const) {
      this.skinTimes.delete(`${roomId}:${color}`);
      this.skinTimes.delete(`avatar:${roomId}:${color}`);
    }
  }

  /**
   * Summaries for the seats a browser remembers, plus, for a signed-in
   * player, every game their account sits in. Remembered seats nobody owns
   * yet are linked to that player. A wrong token reveals nothing.
   */
  summaries(seats: SeatRef[], player?: Player): GameSummary[] {
    // The hourly sweep is too slow for left drafts: clear them before listing.
    this.expireStaleDrafts();
    const found = new Map<string, { room: Room; color: Color }>();
    for (const ref of seats.slice(0, 50)) {
      const room = this.rooms.get(String(ref?.roomId ?? '').toUpperCase());
      if (!room) continue;
      const color = (['white', 'black'] as const).find(c => room.seats[c]?.token === ref.token);
      if (!color) continue;
      const seat = room.seats[color]!;
      if (player && !seat.player) {
        seat.player = player;
        // A guest's pigeon gives way to the account's own, read from its progression.
        delete seat.avatar;
        this.store.save(room);
      }
      found.set(room.id, { room, color });
    }
    if (player) {
      for (const room of this.rooms.values()) {
        const color = (['white', 'black'] as const).find(c => room.seats[c]?.player?.id === player.id);
        if (color && !found.has(room.id)) found.set(room.id, { room, color });
      }
    }
    const list: GameSummary[] = [];
    for (const { room, color } of found.values()) {
      // One broken room must not empty the whole list.
      try {
        list.push(this.summaryOf(room, color));
      } catch (error) {
        console.error(`[rooms] could not list room ${room.id}: ${error instanceof Error ? error.stack : String(error)}`);
      }
    }
    return list;
  }

  private summaryOf(room: Room, color: Color): GameSummary {
    return {
      roomId: room.id,
      color,
      turn: room.state.turn,
      status: room.state.status,
      opponentJoined: Boolean(room.seats.white && room.seats.black),
      opponentName: room.seats[color === 'white' ? 'black' : 'white']?.player?.username ?? null,
      opponentAvatar: this.seatAvatar(room.seats[color === 'white' ? 'black' : 'white']),
      moveCount: room.state.moveHistory.length,
      fullMoves: fullMovesPlayed(room.state),
      updatedAt: room.updatedAt,
      modifiers: {
        yours: [...(room.draft?.picks[color] ?? [])],
        theirs: [...(room.draft?.picks[color === 'white' ? 'black' : 'white'] ?? [])],
      },
      drafting: drafting(room),
      kind: kindOf(room),
      timeControl: room.timeControl,
      replayId: room.replayId ?? null,
    };
  }

  /**
   * The room as one seat may see it. With a `viewer`, the game state is
   * redacted for that seat (fog, hidden and disguised pieces). Without one,
   * the full state is returned: only for server code, never for a socket.
   */
  snapshot(roomId: string, viewer?: Color): RoomSnapshot | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    let state = room.state;
    const choosing = room.choosing ? choicesNeeded(room) : undefined;
    if (viewer) {
      room.eventShown ??= {};
      const eventShown = (room.eventShown[viewer] ??= new Map());
      // While a seat still chooses, the other seat gets the start without that seat's
      // choice effects, so a later rebuild never shows which piece changed.
      const other: Color = viewer === 'white' ? 'black' : 'white';
      const base = choosing ? beforeQuirkChoice(room.state, other) : room.state;
      state = redactForViewer(base, viewer, { aliasId: id => aliasId(room.id, id), eventShown });
    }
    const seatStatus = (seat?: Seat): SeatStatus =>
      !seat ? 'empty' : seat.connected ? 'connected' : 'disconnected';
    return {
      roomId: room.id,
      seats: { white: seatStatus(room.seats.white), black: seatStatus(room.seats.black) },
      state: toWire(state),
      drawOffer: room.drawOffer,
      drawDeclines: room.drawDeclines ?? [],
      names: {
        white: room.seats.white?.player?.username ?? null,
        black: room.seats.black?.player?.username ?? null,
      },
      draft: room.draft,
      kind: kindOf(room),
      ratings: {
        white: this.ratingFor(room.seats.white),
        black: this.ratingFor(room.seats.black),
      },
      ratingChange: room.ratingChange,
      ratingFailed: room.ratingFailed === true,
      timeControl: room.timeControl,
      clock: room.clock ? clockView(room.clock, this.now()) : null,
      replayId: room.replayId ?? null,
      skins: { white: room.seats.white?.skins ?? null, black: room.seats.black?.skins ?? null },
      upgraded: { white: room.seats.white?.upgraded === true, black: room.seats.black?.upgraded === true },
      mastery: { white: this.seatMastery(room, 'white'), black: this.seatMastery(room, 'black') },
      styles: { white: this.seatStyles(room, 'white'), black: this.seatStyles(room, 'black') },
      quirks: this.seatQuirks(room),
      ...(choosing ? { choosing } : {}),
      stall: this.stall(room.id),
      avatars: { white: this.seatAvatar(room.seats.white), black: this.seatAvatar(room.seats.black) },
      // Each seat's own Mastery only, never the other seat's (#990).
      ...(viewer && room.seats[viewer]?.masteryGain ? { masteryGain: room.seats[viewer]!.masteryGain } : {}),
    };
  }

  private ratingFor(seat?: Seat): number | null {
    return seat?.player && this.ratings ? this.ratings.get(seat.player.id) : null;
  }

  private newRoomId(): string {
    for (;;) {
      let id = '';
      for (let i = 0; i < CODE_LENGTH; i += 1) id += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
      if (!this.rooms.has(id) && !this.reservedIds.has(id) && !this.codeTaken(id)) return id;
    }
  }
}
