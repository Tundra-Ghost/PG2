import type { Color, GameState, ModifierID, PieceType, Square } from '../engine/types';
import type { OnlineDraft } from '../draft/online';
import type { TeamDraft } from '../draft/twoVsOne';
import type { WireGameState } from './wire';
import type { ClockView, TimeControlId } from '../clock/clock';
import type { MatchRecord } from '../replay/record';
import type { SkinChoice } from '../cosmetics/skins';

/**
 * Socket.IO contract between web and server (TDD §05).
 * The client only sends intents. The server validates with game-core and
 * broadcasts the resulting state. The client never applies its own move.
 */

export type SeatStatus = 'empty' | 'connected' | 'disconnected';

/**
 * Ranked games change both players' ELO on the server when they end.
 * Casual games never do. A friend challenge is always casual, and so is any
 * game with a guest in it.
 */
export type MatchKind = 'ranked' | 'casual';

/** Rating points each seat won or lost when a ranked game ended. */
export type RatingChange = Record<Color, number>;

/** How long a seat may hold up the draft or a start choice before the other may leave unrated. */
export const STALL_LEAVE_MS = 90_000;

/**
 * Card Mastery that a finished online or 2v1 game gave one seat's account (#990).
 * Sent only to that seat, and only its own drafted cards. Missing from older servers.
 */
export interface MasteryGainView {
  /** XP each drafted card gained this game. */
  gained: Record<string, number>;
  /** Each of those cards' total Mastery XP after the game. */
  xp: Record<string, number>;
}

/** A declined draw offer: who declined it, after which ply, and when (to place it among that ply's chat). */
export interface DrawDecline {
  id: string;
  by: Color;
  ply: number;
  at: number;
  /** Made before a Ctrl+Z: it stays in Moves and chat but is never shown as news again. */
  old?: true;
}

export interface RoomSnapshot {
  roomId: string;
  seats: Record<Color, SeatStatus>;
  state: WireGameState;
  /** The side with an open draw offer, if any. Any move clears it. */
  drawOffer: Color | null;
  /** Draw offers declined so far, oldest first. Missing from older servers. */
  drawDeclines?: DrawDecline[];
  /** Account usernames per seat. Null for an empty seat or a guest. */
  names: Record<Color, string | null>;
  /**
   * The modifier draft (TDD P1-03) while it runs, or once it has finished.
   * Null for a standard game. No moves are allowed until it is complete.
   */
  draft: OnlineDraft | null;
  /** Whether this game changes ELO. Missing from servers before ranked games. */
  kind?: MatchKind;
  /** Each signed-in seat's current server ELO. Null for an empty seat or a guest. */
  ratings?: Record<Color, number | null>;
  /** Set once a ranked game has ended and both ratings were updated. */
  ratingChange?: RatingChange | null;
  /** True when a ranked game ended but saving the new ratings failed. The server tries again on the next join. */
  ratingFailed?: boolean;
  /** The room's time control. Missing from servers before clocks. */
  timeControl?: TimeControlId;
  /** Both clocks as of `clock.serverNow`. Null for an untimed game. */
  clock?: ClockView | null;
  /** Set once the game is over and kept as a replay (#274). Fetch it with `replay:get`. */
  replayId?: string | null;
  /** Each seat's skin packs (#245), or null before that player sent them. Looks only. Missing from older servers. */
  skins?: Record<Color, SkinChoice | null>;
  /** Each seat's Mastery level per drafted card, for flair (cosmetic, shown in ranked too). Null for a guest. */
  mastery?: Record<Color, Record<string, number> | null>;
  /** Each account's Style per drafted card, by card id (looks only). Null for a guest. */
  styles?: Record<Color, Record<string, string> | null>;
  /** Each seat's Quirk per drafted card, by card id. Null where Quirks are off (ranked, a guest, Upgraded Cards not on for both). */
  quirks?: Record<Color, Record<string, string>> | null;
  /**
   * Quirks each seat still has to make a start choice for (Tailor's Choice), after the
   * draft and before the board is shown. No moves until both lists are empty. Missing: none.
   */
  choosing?: Record<Color, string[]>;
  /** Each seat's pigeon avatar parts (slot to item id). A guest's holds only starter parts; null before they send it. */
  avatars?: Record<Color, Partial<Record<string, string>> | null>;
  /** Each seat's Upgraded Cards setting. Trinkets come in a casual game only when both are on. */
  upgraded?: Record<Color, boolean>;
  /**
   * Before the first move: the seats the game waits on (a draft pick, a start choice) and how
   * long it has waited, as of this snapshot. After STALL_LEAVE_MS the other seat may leave
   * unrated (room:leave_unrated). Null or missing: nobody holds the game up.
   */
  stall?: { stalling: Color[]; waitedMs: number } | null;
  /** This seat's own Card Mastery from the finished game. Only in the copy sent to that seat. */
  masteryGain?: MasteryGainView | null;
}

export interface CreateRoomRequest {
  /** Both players draft modifiers before the first move. */
  draft?: boolean;
  /** Bullet, Blitz, Rapid or Untimed. Untimed when left out. */
  timeControl?: TimeControlId;
}

/** Ranked matchmaking: wait for another signed-in player who wants the same game. */
export interface MatchFindRequest {
  timeControl: TimeControlId;
  /** Draft modifiers first. Players are only paired with the same choice. */
  draft?: boolean;
}

export interface QuirkChoiceRequest {
  quirk: string;
  /** One of the option values (for Tailor's Choice, a square). */
  value: string;
}

export interface DraftPickRequest {
  modifierId: string;
}

export type RoomAck =
  | { ok: true; roomId: string; color: Color; token: string }
  | { ok: false; reason: string };

export type ShareAck = { ok: true; id: string } | { ok: false; reason: string };

export type ReplayAck = { ok: true; record: MatchRecord } | { ok: false; reason: string };

export type ActionAck = { ok: true } | { ok: false; reason: string };

/** 2v1 (#256): the two human seats. The bot's seat is played by the server. */
export type TeamSeat = 'A' | 'B';

export type TeamRoomAck =
  | { ok: true; roomId: string; seat: TeamSeat; token: string }
  | { ok: false; reason: string };

/** A 2v1 room as both friends see it. Always casual: never rated. */
export interface TeamRoomSnapshot {
  roomId: string;
  seats: Record<TeamSeat, SeatStatus>;
  /** Account usernames per seat. Null for an empty seat or a guest. */
  names: Record<TeamSeat, string | null>;
  /** The game, redacted for the friends' team. Null until both friends are seated and the draft is over. */
  state: WireGameState | null;
  /** The three-seat draft, or null for a game with no modifiers. */
  draft: TeamDraft | null;
  /** Each friend's skin packs (#245), or null before they sent them. Looks only. Missing from older servers. */
  skins?: Record<TeamSeat, SkinChoice | null>;
  /** This seat's own Card Mastery from the finished game. Only in the copy sent to that seat. */
  masteryGain?: MasteryGainView | null;
}

/** A 2v1 move: like MoveRequest, plus a revive on promotion. */
export interface TeamMoveRequest extends MoveRequest {
  /** Promote and revive the out partner, who gets the promoted piece. */
  revive?: boolean;
}

export interface JoinRequest {
  roomId: string;
  /** Seat token from an earlier join. Reclaims that seat after a reconnect.
   * A signed-in player reclaims their own seat without one. */
  token?: string;
}

export interface MoveRequest {
  from: Square;
  to: Square;
  promotion?: PieceType;
  /** An active ability (C cards) played instead of a normal move. */
  ability?: ModifierID;
  /** The piece an ability places, such as a Moneyball drop. */
  dropType?: PieceType;
  /** MOD-D019 Spoiler Alert: square (before this move) of your own piece you will move next. */
  spoiler?: string;
  /** The streak payoff (engine/streak.ts): from and to are your King's square. Checked by the server. */
  nuke?: boolean;
}

/**
 * TDD §05 game:draw_offer. With no `accept`, offers a draw (or accepts the
 * opponent's open offer). With `accept`, answers the opponent's offer.
 */
export interface DrawOfferRequest {
  accept?: boolean;
}

/** Longest chat message the server accepts. */
export const MAX_CHAT_CHARS = 200;

/** One line of match chat. The server sets everything but the text. */
export interface ChatMessage {
  id: string;
  color: Color;
  /** 2v1: the friend who sent it. */
  seat?: TeamSeat;
  /** Account username, or "White"/"Black" for a guest. */
  author: string;
  text: string;
  /** Moves played when it was sent, so the log can place it between moves. */
  ply: number;
  at: number;
}

/** A seat this browser holds: enough to rejoin a saved game. */
export interface SeatRef {
  roomId: string;
  token: string;
}

/** One saved game in the player's "Your games" list. */
export interface GameSummary {
  roomId: string;
  color: Color;
  turn: Color;
  status: GameState['status'];
  opponentJoined: boolean;
  /** The opponent's account username, or null for a guest or an empty seat. */
  opponentName: string | null;
  /** The opponent's pigeon avatar parts, as Friends shows it. Null for an empty seat; missing from older servers. */
  opponentAvatar?: Partial<Record<string, string>> | null;
  /** Recorded moves by either side (plies). */
  moveCount: number;
  /** Full moves as chess counts them, skipping Ctrl+Z and extra turns. Missing from older servers. */
  fullMoves?: number;
  updatedAt: number;
  /** The modifiers each side drafted. Missing from older servers. */
  modifiers?: { yours: string[]; theirs: string[] };
  /** The modifier draft is still running. Missing from older servers. */
  drafting?: boolean;
  /** Ranked or casual. Missing from older servers. */
  kind?: MatchKind;
  /** The time control. Missing from older servers. */
  timeControl?: TimeControlId;
  /** Set once the game is over and kept as a replay (#274). */
  replayId?: string | null;
}

/** A room code's kind: a 1v1 room, a 2v1 room, or none. */
export type RoomKind = 'duel' | 'team' | null;

export interface ClientToServerEvents {
  /** 2v1: open a room as Friend A. */
  'team:create': (req: { draft?: boolean }, ack: (res: TeamRoomAck) => void) => void;
  /** 2v1: join as Friend B, or reclaim a seat by token or account. */
  'team:join': (req: JoinRequest, ack: (res: TeamRoomAck) => void) => void;
  'team:move': (req: TeamMoveRequest, ack: (res: ActionAck) => void) => void;
  'team:resign': (ack: (res: ActionAck) => void) => void;
  /** Dev servers only (apps/server devTools.ts): end the game as a friends win or a bot win. */
  'team:dev_end': (req: { outcome: 'win' | 'lose' }, ack: (res: ActionAck) => void) => void;
  'team:draft_pick': (req: { modifierId: string }, ack: (res: ActionAck) => void) => void;
  'team:draft_finish': (ack: (res: ActionAck) => void) => void;
  /** Older clients send only the ack. */
  'room:create': (
    reqOrAck: CreateRoomRequest | ((res: RoomAck) => void),
    ack?: (res: RoomAck) => void,
  ) => void;
  'room:join': (req: JoinRequest, ack: (res: RoomAck) => void) => void;
  /** What kind of room a code opens, so one code box can join either. Null when no room has it. */
  'room:kind': (roomId: string, ack: (kind: RoomKind) => void) => void;
  /**
   * Summaries of the saved games these seats belong to. Unknown seats are skipped.
   * For a signed-in player this also lists every game their account holds a seat
   * in, and links these seats to the account.
   */
  'room:list': (seats: SeatRef[], ack: (games: GameSummary[]) => void) => void;
  /** A finished online game to watch again, by its replay id (#274). Anyone with the id may watch. */
  'replay:get': (replayId: string, ack: (res: ReplayAck) => void) => void;
  /** Keeps a bot, local or Story game so a link can open it for anyone. Answers with its replay id. */
  'replay:share': (record: MatchRecord, ack: (res: ShareAck) => void) => void;
  'game:move': (req: MoveRequest, ack: (res: ActionAck) => void) => void;
  'game:shoo_gerald': (ack: (res: ActionAck) => void) => void;
  /** MOD-D007 Recalculating… (rules version 2): the player picked a fake dot; the turn passes. */
  'game:fake_dot': (req: { from: Square; to: Square }, ack: (res: ActionAck) => void) => void;
  /** MOD-B015: the player selected (touched) a piece and must now move it. */
  'game:touch': (req: { square: Square }, ack: (res: ActionAck) => void) => void;
  /** MOD-C015: undo the last round, once per match. */
  'game:undo': (ack: (res: ActionAck) => void) => void;
  'game:resign': (ack: (res: ActionAck) => void) => void;
  'game:draw_offer': (req: DrawOfferRequest, ack: (res: ActionAck) => void) => void;
  'chat:send': (req: { text: string }, ack: (res: ActionAck) => void) => void;
  'draft:pick': (req: DraftPickRequest, ack: (res: ActionAck) => void) => void;
  /** Stop picking. The draft ends once both sides are done. */
  'draft:finish': (ack: (res: ActionAck) => void) => void;
  /** Let the server make this seat's remaining picks at random. */
  'draft:random': (ack: (res: ActionAck) => void) => void;
  /** The waiting seat leaves a draft or start choice the other seat has held up too long. Unrated. */
  'room:leave_unrated': (ack: (res: ActionAck) => void) => void;
  /** A Quirk's start choice (Tailor's Choice), after the draft and before the board is shown. Checked by the server. */
  'quirk:choose': (req: QuirkChoiceRequest, ack: (res: ActionAck) => void) => void;
  /** Join the ranked queue. The pairing arrives later as match:found. Signed-in players only. */
  'match:find': (req: MatchFindRequest, ack: (res: ActionAck) => void) => void;
  /** Leave the ranked queue. */
  'match:cancel': (ack?: (res: ActionAck) => void) => void;
  /** This seat's skin packs (#245), so the opponent sees them. Sent after joining and on change. */
  'room:skins': (skins: SkinChoice) => void;
  /** A guest's pigeon avatar parts (slot to item id). The server keeps starter parts only; accounts' come from the server. */
  'room:avatar': (parts: Partial<Record<string, string>>) => void;
  /** This seat's Upgraded Cards setting. Counts only during the draft of a casual game. */
  'room:upgraded': (on: boolean) => void;
  /** This friend's skin packs in a 2v1 room, so the partner sees them. Sent after joining and on change. */
  'team:skins': (skins: SkinChoice) => void;
}

export interface ServerToClientEvents {
  /** 2v1: the room, sent to both friends after every change. */
  'team:state': (snapshot: TeamRoomSnapshot) => void;
  'game:state': (snapshot: RoomSnapshot) => void;
  /** The room's chat so far, sent when you take or reclaim a seat. */
  'chat:history': (messages: ChatMessage[]) => void;
  'chat:message': (message: ChatMessage) => void;
  /** The ranked queue found an opponent: your seat in the new room. */
  'match:found': (res: RoomAck) => void;
  /** Your seat is gone: an admin ended the room or signed you out. The reason is for the player. */
  'room:closed': (reason: string) => void;
}
