import { randomInt, randomUUID } from 'node:crypto';
import {
  buildMove,
  chessEngine,
  createTeamDraft,
  getTwoVsOneBotMove,
  isPromotionMove,
  isTeamDraftComplete,
  MAX_CHAT_CHARS,
  playBotDraftTurns,
  redactForViewer,
  resignSeat,
  seatToMove,
  seededRandom,
  startTwoVsOneGame,
  teamDraftFinish,
  teamDraftPick,
  toWire,
  type ActionAck,
  type ChatMessage,
  type GameState,
  type Move,
  type TeamMoveRequest,
  type TeamDraft,
  type TeamRoomAck,
  type TeamRoomSnapshot,
  type TeamSeat,
} from '@pigeon-chess/game-core';
import type { Player } from './rooms';

/**
 * 2v1 rooms (#256, docs/modes/2v1.md, PR 6): two friends against the bot.
 * Seat A opens the room and shares the code; seat B joins. The game starts
 * once both are seated. The server plays every bot turn. Always casual:
 * nothing here touches ratings. Kept apart from the 1v1 RoomManager.
 */

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 5;
export const TEAM_CHAT_HISTORY = 100;
/** A 2v1 room nobody has touched for this long is deleted. */
export const TEAM_ROOM_EXPIRY_MS = 14 * 24 * 60 * 60 * 1000;
/** Bot turns played in a row before the server gives up (a safety net, never reached in play). */
const MAX_BOT_TURNS = 16;

interface TeamSeatHolder {
  token: string;
  connected: boolean;
  player?: Player;
}

export interface TeamRoom {
  id: string;
  /** The game. Set once both friends are seated (and the draft, if any, is over). */
  state: GameState | null;
  seats: Partial<Record<TeamSeat, TeamSeatHolder>>;
  draft: TeamDraft | null;
  chat: ChatMessage[];
  seed: number;
  updatedAt: number;
}

const SEATS: readonly TeamSeat[] = ['A', 'B'];

export class TeamRoomManager {
  private rooms = new Map<string, TeamRoom>();

  constructor(private readonly now: () => number = Date.now) {}

  /** Bot thinking time per turn. Lower in tests. */
  botTimeMs = 900;

  private newRoomId(): string {
    for (;;) {
      let id = '';
      for (let i = 0; i < CODE_LENGTH; i++) id += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
      if (!this.rooms.has(id)) return id;
    }
  }

  get(roomId: string): TeamRoom | undefined {
    return this.rooms.get(roomId);
  }

  create(player?: Player, opts: { draft?: boolean } = {}): TeamRoomAck {
    const id = this.newRoomId();
    const token = randomUUID();
    const room: TeamRoom = {
      id,
      state: null,
      seats: { A: { token, connected: true, ...(player ? { player } : {}) } },
      draft: opts.draft ? createTeamDraft() : null,
      chat: [],
      seed: randomInt(1, 2 ** 31 - 1),
      updatedAt: this.now(),
    };
    this.rooms.set(id, room);
    return { ok: true, roomId: id, seat: 'A', token };
  }

  /** Reclaims a seat by token or account, or takes seat B. */
  join(rawRoomId: string, token?: string, player?: Player): TeamRoomAck {
    const room = this.rooms.get(rawRoomId.trim().toUpperCase());
    if (!room) return { ok: false, reason: 'No 2v1 room with that code.' };
    for (const seat of SEATS) {
      const holder = room.seats[seat];
      if (!holder) continue;
      const byToken = Boolean(token) && holder.token === token;
      const byAccount = player !== undefined && holder.player?.id === player.id;
      if (!byToken && !byAccount) continue;
      holder.connected = true;
      if (player && !holder.player) holder.player = player;
      this.touch(room);
      return { ok: true, roomId: room.id, seat, token: holder.token };
    }
    if (room.seats.B) return { ok: false, reason: 'Both friend seats are taken.' };
    const newToken = randomUUID();
    room.seats.B = { token: newToken, connected: true, ...(player ? { player } : {}) };
    this.maybeStart(room);
    this.touch(room);
    return { ok: true, roomId: room.id, seat: 'B', token: newToken };
  }

  /** Starts the game once both friends are seated and the draft is over. */
  private maybeStart(room: TeamRoom): void {
    if (room.state || !room.seats.A || !room.seats.B) return;
    if (room.draft) {
      room.draft = playBotDraftTurns(room.draft, seededRandom(room.seed));
      if (!isTeamDraftComplete(room.draft)) return;
    }
    room.state = startTwoVsOneGame(room.draft ?? { picks: { A: [], B: [], bot: [] } }, room.seed);
    this.playBotTurns(room);
  }

  private touch(room: TeamRoom): void {
    room.updatedAt = this.now();
  }

  /** Plays the bot's turns until a friend is to move or the game ends. */
  private playBotTurns(room: TeamRoom): void {
    for (let i = 0; i < MAX_BOT_TURNS && room.state?.status === 'active' && seatToMove(room.state) === 'bot'; i++) {
      const move = getTwoVsOneBotMove(room.state, { timeBudgetMs: this.botTimeMs });
      room.state = move ? chessEngine.applyMove(room.state, move) : chessEngine.passTurn(room.state);
    }
  }

  move(roomId: string, seat: TeamSeat, req: TeamMoveRequest): ActionAck {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, reason: 'Room closed.' };
    const state = room.state;
    if (!state) return { ok: false, reason: room.seats.B ? 'Finish the modifier draft first.' : 'Waiting for your friend.' };
    if (state.status !== 'active') return { ok: false, reason: 'The game is over.' };
    // The seat decides who moves, never the client payload.
    if (seatToMove(state) !== seat) return { ok: false, reason: 'Not your turn.' };
    let move: Move;
    if (req.ability) {
      move = { from: req.from, to: req.to, playerColor: state.turn, ability: req.ability, ...(req.dropType ? { dropType: req.dropType } : {}) };
    } else {
      move = { ...buildMove(state, req.from, req.to), playerColor: state.turn };
      if (isPromotionMove(state, req.from, req.to)) {
        if (!req.promotion) return { ok: false, reason: 'Choose a promotion piece.' };
        move.promotion = req.promotion;
        if (req.revive) move.revive = true;
      }
    }
    const validation = chessEngine.validateMove(state, move);
    if (!validation.valid) return { ok: false, reason: validation.reason ?? 'Illegal move.' };
    room.state = chessEngine.applyMove(state, move);
    this.playBotTurns(room);
    this.touch(room);
    return { ok: true };
  }

  /** A friend gives up: they go out (the partner can revive them). The last friend resigning loses. */
  resign(roomId: string, seat: TeamSeat): ActionAck {
    const room = this.rooms.get(roomId);
    if (!room?.state) return { ok: false, reason: 'No game to resign.' };
    if (room.state.status !== 'active') return { ok: false, reason: 'The game is over.' };
    const next = resignSeat(room.state, seat);
    if (next === room.state) return { ok: false, reason: 'You are already out.' };
    room.state = next;
    this.playBotTurns(room);
    this.touch(room);
    return { ok: true };
  }

  draftPick(roomId: string, seat: TeamSeat, modifierId: unknown): ActionAck {
    const room = this.rooms.get(roomId);
    if (!room?.draft || room.state) return { ok: false, reason: 'No draft running.' };
    if (!room.seats.B) return { ok: false, reason: 'Waiting for your friend.' };
    const res = teamDraftPick(room.draft, seat, String(modifierId ?? ''));
    if (!res.ok) return { ok: false, reason: res.error };
    room.draft = res.draft;
    this.maybeStart(room);
    this.touch(room);
    return { ok: true };
  }

  draftFinish(roomId: string, seat: TeamSeat): ActionAck {
    const room = this.rooms.get(roomId);
    if (!room?.draft || room.state) return { ok: false, reason: 'No draft running.' };
    const res = teamDraftFinish(room.draft, seat);
    if (!res.ok) return { ok: false, reason: res.error };
    room.draft = res.draft;
    this.maybeStart(room);
    this.touch(room);
    return { ok: true };
  }

  chat(roomId: string, seat: TeamSeat, rawText: unknown): { ok: true; message: ChatMessage } | { ok: false; reason: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, reason: 'Room closed.' };
    const text = String(rawText ?? '').trim().slice(0, MAX_CHAT_CHARS);
    if (!text) return { ok: false, reason: 'Say something first.' };
    const author = room.seats[seat]?.player?.username ?? (seat === 'A' ? 'Friend A' : 'Friend B');
    const message: ChatMessage = { id: randomUUID(), color: 'white', seat, author, text, ply: room.state?.moveHistory.length ?? 0, at: this.now() };
    room.chat = [...room.chat, message].slice(-TEAM_CHAT_HISTORY);
    this.touch(room);
    return { ok: true, message };
  }

  setConnected(roomId: string, seat: TeamSeat, connected: boolean): void {
    const holder = this.rooms.get(roomId)?.seats[seat];
    if (holder) holder.connected = connected;
  }

  /**
   * What a friend sees. Both friends get the same view: hidden information
   * is redacted per team (the friends play white), never per seat.
   */
  snapshot(roomId: string): TeamRoomSnapshot | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    const status = (seat: TeamSeat) => {
      const holder = room.seats[seat];
      return holder ? (holder.connected ? 'connected' : 'disconnected') : 'empty';
    };
    return {
      roomId: room.id,
      seats: { A: status('A'), B: status('B') },
      names: { A: room.seats.A?.player?.username ?? null, B: room.seats.B?.player?.username ?? null },
      state: room.state ? toWire(redactForViewer(room.state, 'white')) : null,
      draft: room.draft,
    };
  }

  chatHistory(roomId: string): ChatMessage[] {
    return this.rooms.get(roomId)?.chat ?? [];
  }

  /** Deletes rooms idle longer than TEAM_ROOM_EXPIRY_MS. Casual, so an abandoned game has no result to record. */
  expireOld(): void {
    const cutoff = this.now() - TEAM_ROOM_EXPIRY_MS;
    for (const room of this.rooms.values()) if (room.updatedAt < cutoff) this.rooms.delete(room.id);
  }
}
