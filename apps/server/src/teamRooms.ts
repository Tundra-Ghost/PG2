import { randomInt, randomUUID } from 'node:crypto';
import {
  buildMove,
  chessEngine,
  createTeamDraft,
  gameFacts,
  getTwoVsOneBotMove,
  TWO_VS_ONE_BOT_TIME_MS,
  twoVsOneBotTimeMs,
  isPromotionMove,
  isTeamDraftComplete,
  MAX_CHAT_CHARS,
  normalizeSkins,
  ownedSkins,
  sameSkins,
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
  type SkinChoice,
  type GameFacts,
  type GameState,
  type Move,
  type TeamMoveRequest,
  type TeamDraft,
  type TeamRoomAck,
  type TeamRoomSnapshot,
  type TeamSeat,
  statLineFromState,
  type GameStatLine,
  type MasteryGainView,
} from '@pigeon-chess/game-core';
import { sharedBotThread, type BotSearch } from './botThread';
import { aliasId, type Player } from './rooms';
import { GUEST_OWNED } from './guestOwned';
import type { FarmGuard } from './farmGuard';
import { MemoryTeamStore, type QuarantinedRoom, type TeamRoomStore } from './store';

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
const CHAT_BURST = 5;
const CHAT_WINDOW_MS = 5000;

interface TeamSeatHolder {
  token: string;
  connected: boolean;
  player?: Player;
  /** The skin packs this friend sent (#245). Looks only, never rules. */
  skins?: SkinChoice;
  /** The Card Mastery the finished game gave this friend's account (#990). Sent to this seat only. */
  masteryGain?: MasteryGainView;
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
  /** Set once the finished game was counted for both friends' achievements and stats. */
  achievementsRecorded?: boolean;
  /** Whether each event was in sight for the team when it happened. Memory only. */
  eventShown?: Map<string, boolean>;
}

const SEATS: readonly TeamSeat[] = ['A', 'B'];

export class TeamRoomManager {
  private rooms = new Map<string, TeamRoom>();
  private chatTimes = new Map<string, number[]>();
  /** Skin changes per seat, limited like chat. */
  private skinTimes = new Map<string, number[]>();
  /** Rooms with a bot turn already scheduled. */
  private botPending = new Set<string>();
  /** Open sockets per seat, so one closed tab does not show a seat still playing as gone. */
  private sockets = new Map<string, number>();

  /** Anti-farming for Tag Team (farmGuard.ts). Without it, 2v1 wins count as before. */
  farmGuard: FarmGuard | null = null;

  /** Counts a finished game for one account's achievements. Without it (no accounts) nothing is counted. */
  achievements: { recordGame(userId: string, facts: GameFacts): unknown } | null = null;
  /** The Card Mastery this game just gave an account (masteryGains.ts), read once for its seat's result card (#990). */
  masteryGain: ((userId: string, gameId: string) => MasteryGainView | null) | null = null;
  /** Adds a finished game to an account's stats (playerStats.ts). */
  playerStats: { record(userId: string, line: GameStatLine): unknown } | null = null;
  /** An account's owned items, so skins it does not own fall back to classic (docs/progression.md 3.2). */
  ownedItems: ((userId: string) => Record<string, string>) | null = null;

  /** Called after the room changes on its own (a bot move). The server broadcasts it. */
  onChange: (roomId: string) => void = () => {};

  constructor(
    private readonly store: TeamRoomStore = new MemoryTeamStore(),
    private readonly now: () => number = Date.now,
  ) {
    for (const room of store.loadAll()) this.rooms.set(room.id, room);
    // A bot turn cut off by a restart is played now.
    for (const room of this.rooms.values()) this.playBotTurns(room);
  }

  /** Saved 2v1 rooms that failed to load and were kept aside, for the admin Moderation panel. */
  quarantined(): QuarantinedRoom[] {
    return this.store.quarantined?.() ?? [];
  }

  /** The bot's think time. The opening gets less (twoVsOneBotTimeMs), so early moves come quickly. */
  botTimeMs = TWO_VS_ONE_BOT_TIME_MS;

  /** Where the bot's search runs: a worker thread, so it never holds the event loop. */
  botSearch: BotSearch = sharedBotThread.search;

  /** Dev-only tools (devTools.ts). Off in production: devEnd is refused. */
  devTools = false;

  /** True when a 1v1 room holds this code, so one code box can join either. */
  codeTaken: (id: string) => boolean = () => false;

  private newRoomId(): string {
    for (;;) {
      let id = '';
      for (let i = 0; i < CODE_LENGTH; i++) id += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
      if (!this.rooms.has(id) && !this.codeTaken(id)) return id;
    }
  }

  /**
   * True while a 2v1 room still waits for a friend: no game yet and a seat is open.
   * With `userId`, only when that account holds the other seat (it may invite).
   */
  inviteOpen(roomId: string, userId?: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room || room.state) return false;
    const open = SEATS.filter(seat => !room.seats[seat]);
    if (open.length === 0) return false;
    return userId === undefined || SEATS.some(seat => room.seats[seat]?.player?.id === userId);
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
    this.store.save(room);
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

  /** Saves a change, and judges the game for achievements and stats once it is over. */
  private touch(room: TeamRoom): void {
    room.updatedAt = this.now();
    this.recordAchievements(room);
    this.store.save(room);
  }

  /** Judges a finished 2v1 game once for each signed-in friend (Dynamic Duo, Second Wind). */
  private recordAchievements(room: TeamRoom): void {
    const state = room.state;
    // Stats and achievements are separate hooks: either one is enough to judge the game.
    if (!state || state.status === 'active' || room.achievementsRecorded || (!this.achievements && !this.playerStats)) return;
    room.achievementsRecorded = true;
    const ids = SEATS.map(seat => room.seats[seat]?.player?.id).filter(Boolean);
    // One account in both seats is not a real result.
    if (ids.length === 2 && ids[0] === ids[1]) return;
    for (const seat of SEATS) {
      const player = room.seats[seat]?.player;
      if (!player) continue;
      const facts = gameFacts(state, 'white', {
        gameId: `team:${room.id}:${state.id}`,
        opponent: 'online',
        matchMode: 'online',
        friendChallenge: false,
        drafted: room.draft ? [...room.draft.picks[seat]] : null,
        seat,
      });
      if (!facts) continue;
      // Tag Team: a win with a possible second account as partner doesn't count (farmGuard.ts).
      // No device check: friends often play from one house.
      if (this.farmGuard && this.achievements) {
        const partner: TeamSeat = seat === 'A' ? 'B' : 'A';
        facts.vetted = this.farmGuard.counts({
          userId: player.id,
          otherId: room.seats[partner]?.player?.id ?? null,
          win: facts.result === 'win',
        });
      }
      try {
        this.achievements?.recordGame(player.id, facts);
        const gain = this.masteryGain?.(player.id, facts.gameId);
        if (gain) room.seats[seat]!.masteryGain = gain;
      } catch (error) {
        console.error('achievements failed for 2v1 room', room.id, error);
      }
      try {
        // The friends' shared side: both friends' moves count, like the team's result.
        const line = statLineFromState(state, 'white', {
          gameKey: `team:${room.id}:${state.id}`,
          kind: 'team',
          finishedAt: this.now(),
          drafted: room.draft ? [...room.draft.picks[seat]] : [],
          seat,
          opponent: { id: null, guest: false, bot: 'team', eloBefore: null },
        });
        if (line && this.playerStats) this.playerStats.record(player.id, line);
      } catch (error) {
        console.error('player stats failed for 2v1 room', room.id, error);
      }
    }
  }

  /**
   * Plays the bot's turns, one at a time. The search runs on a worker thread
   * (botThread.ts), so the friend's own move is sent first and other rooms
   * are served while the bot thinks. Each bot move is broadcast through
   * onChange.
   */
  private playBotTurns(room: TeamRoom): void {
    if (this.botPending.has(room.id) || room.state?.status !== 'active' || seatToMove(room.state) !== 'bot') return;
    this.botPending.add(room.id);
    const state = room.state;
    void this.botSearch(state, twoVsOneBotTimeMs(state, this.botTimeMs))
      .catch(() => null)
      .then(move => {
        this.botPending.delete(room.id);
        if (this.rooms.get(room.id) !== room) return;
        // The game changed while the bot thought (a resign): think again.
        if (room.state !== state) {
          this.playBotTurns(room);
          return;
        }
        const next = move ? chessEngine.applyMove(state, move) : chessEngine.passTurn(state);
        // A bot with no move that cannot pass would be mate, which the rules already end. Never spin.
        if (next === state) return;
        room.state = next;
        this.touch(room);
        this.onChange(room.id);
        this.playBotTurns(room);
      });
  }

  /** Stops all work: pending bot turns are dropped (shutdown, tests). Rooms stay saved. */
  dispose(): void {
    this.rooms.clear();
  }

  /** Resolves once the bot has played every turn it is due (tests). */
  async botIdle(roomId: string): Promise<void> {
    while (this.botPending.has(roomId)) await new Promise(resolve => setTimeout(resolve, 1));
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
    if (req.nuke === true) {
      // The streak payoff: friends only, checked by game-core.
      move = { from: req.from, to: req.to, playerColor: state.turn, nuke: true };
    } else if (req.ability) {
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

  /**
   * Dev only: ends the game as a friends win ('win': the bot is mated) or a bot win ('lose').
   * Lets a playtester check the result splash. Never counts for achievements or stats.
   */
  devEnd(roomId: string, outcome: unknown): ActionAck {
    if (!this.devTools) return { ok: false, reason: 'Not available.' };
    if (outcome !== 'win' && outcome !== 'lose') return { ok: false, reason: 'Say win or lose.' };
    const room = this.rooms.get(roomId);
    if (!room?.state) return { ok: false, reason: 'No game to end.' };
    if (room.state.status !== 'active') return { ok: false, reason: 'The game is over.' };
    // A win looks like a real one, the bot mated (bots never resign); a loss is both friends resigning.
    room.state = outcome === 'win' ? { ...room.state, status: 'checkmate', turn: 'black' } : resignSeat(resignSeat(room.state, 'A'), 'B');
    room.achievementsRecorded = true;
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
    if (!room.seats.B) return { ok: false, reason: 'Waiting for your friend.' };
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
    // Same rules as 1v1 chat: no control characters, a length cap and a burst limit.
    const text = (typeof rawText === 'string' ? rawText : '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!text) return { ok: false, reason: 'Say something first.' };
    if (text.length > MAX_CHAT_CHARS) return { ok: false, reason: `Keep messages under ${MAX_CHAT_CHARS} characters.` };
    const key = `${roomId}:${seat}`;
    const now = this.now();
    const recent = (this.chatTimes.get(key) ?? []).filter(at => now - at < CHAT_WINDOW_MS);
    if (recent.length >= CHAT_BURST) return { ok: false, reason: 'Slow down a little.' };
    recent.push(now);
    this.chatTimes.set(key, recent);
    const author = room.seats[seat]?.player?.username ?? (seat === 'A' ? 'Friend A' : 'Friend B');
    const message: ChatMessage = { id: randomUUID(), color: 'white', seat, author, text, ply: room.state?.moveHistory.length ?? 0, at: this.now() };
    room.chat = [...room.chat, message].slice(-TEAM_CHAT_HISTORY);
    this.touch(room);
    return { ok: true, message };
  }

  /** A socket took (true) or left (false) a seat. The seat shows connected while any socket holds it. */
  setConnected(roomId: string, seat: TeamSeat, connected: boolean): void {
    const key = `${roomId}:${seat}`;
    const count = Math.max(0, (this.sockets.get(key) ?? 0) + (connected ? 1 : -1));
    if (count) this.sockets.set(key, count);
    else this.sockets.delete(key);
    const holder = this.rooms.get(roomId)?.seats[seat];
    if (holder) holder.connected = count > 0;
  }

  /**
   * What a friend sees. Both friends get the same view: hidden information
   * is redacted per team (the friends play white), never per seat.
   */
  snapshot(roomId: string, viewer?: TeamSeat): TeamRoomSnapshot | null {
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
      state: room.state
        ? toWire(redactForViewer(room.state, 'white', { aliasId: id => aliasId(room.id, id), eventShown: (room.eventShown ??= new Map()) }))
        : null,
      draft: room.draft,
      skins: { A: room.seats.A?.skins ?? null, B: room.seats.B?.skins ?? null },
      // Each friend's own Mastery only, never the partner's (#990).
      ...(viewer && room.seats[viewer]?.masteryGain ? { masteryGain: room.seats[viewer]!.masteryGain } : {}),
    };
  }

  /** A friend's skin packs (#245). True when they changed, so the room is sent out again. */
  setSkins(roomId: string, seat: TeamSeat, raw: unknown): boolean {
    const room = this.rooms.get(roomId);
    const holder = room?.seats[seat];
    if (!room || !holder) return false;
    const userId = holder.player?.id;
    // A guest's collection is unknown to the server: online they show starter items only.
    const owned = userId ? this.ownedItems?.(userId) : GUEST_OWNED;
    const skins = owned ? ownedSkins(normalizeSkins(raw), owned) : normalizeSkins(raw);
    if (holder.skins && sameSkins(holder.skins, skins)) return false;
    const key = `${roomId}:${seat}`;
    const now = this.now();
    const recent = (this.skinTimes.get(key) ?? []).filter(at => now - at < CHAT_WINDOW_MS);
    if (recent.length >= CHAT_BURST) return false;
    recent.push(now);
    this.skinTimes.set(key, recent);
    holder.skins = skins;
    this.store.save(room);
    return true;
  }

  chatHistory(roomId: string): ChatMessage[] {
    return this.rooms.get(roomId)?.chat ?? [];
  }

  /**
   * Rooms idle longer than TEAM_ROOM_EXPIRY_MS. The friend who left the game
   * waiting on their move abandoned it, which counts as resigning (they go
   * out, or the team loses if the partner is out). Then the room is deleted.
   */
  expireOld(): void {
    const cutoff = this.now() - TEAM_ROOM_EXPIRY_MS;
    for (const room of this.rooms.values()) {
      if (room.updatedAt >= cutoff) continue;
      const mover = room.state?.status === 'active' ? seatToMove(room.state) : null;
      if (room.state && mover && mover !== 'bot') room.state = resignSeat(room.state, mover);
      this.recordAchievements(room);
      this.rooms.delete(room.id);
      for (const seat of SEATS) {
        this.chatTimes.delete(`${room.id}:${seat}`);
        this.skinTimes.delete(`${room.id}:${seat}`);
      }
      this.store.remove(room.id);
    }
  }
}
