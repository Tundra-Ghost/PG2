import { deviceId } from './deviceId';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  fromWire,
  isMatchRecord,
  type ActionAck,
  type ChatMessage,
  type DrawDecline,
  type ClientToServerEvents,
  type ClockView,
  type TimeControlId,
  type Color,
  type GameSummary,
  type MatchRecord,
  type GameState,
  type MatchKind,
  type Move,
  type OnlineDraft,
  type RatingChange,
  type RoomAck,
  type RoomSnapshot,
  type SeatStatus,
  type Square,
  type ServerToClientEvents,
  type RoomKind,
  type MasteryGainView,
} from '@pigeon-chess/game-core';

import { readToken } from './account';
import { useSkinChoice } from '../skins/choice';
import type { SkinChoice } from '../gameCoreLite';
import { SERVER_URL } from './serverUrl';
import { LOBBY, sendLeaveCancel } from './leaveRoom';
import { forgetSeat, keepSeats, readSavedSeats, rememberSeat, SEAT_KEY } from './savedGames';
import { SeatGate } from './seatGate';
import { findReplay, markReplayFetched, needsReplay, saveReplay } from '../replays';

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const NO_DECLINES: DrawDecline[] = [];


interface StoredSeat {
  roomId: string;
  token: string;
}

function readSeat(): StoredSeat | null {
  try {
    const raw = sessionStorage.getItem(SEAT_KEY);
    return raw ? (JSON.parse(raw) as StoredSeat) : null;
  } catch {
    return null;
  }
}

function writeSeat(seat: StoredSeat | null): void {
  try {
    if (seat) sessionStorage.setItem(SEAT_KEY, JSON.stringify(seat));
    else sessionStorage.removeItem(SEAT_KEY);
  } catch {
    // Storage blocked: reconnect-by-token just won't survive a reload.
  }
}

export type Connection = 'connecting' | 'online' | 'offline';

export interface OnlineRoom {
  connection: Connection;
  /** Tries to reach the server again now (the Retry button); the socket also retries by itself. */
  reconnect(): void;
  /** The finished game on screen, once its replay is on this device (#274). */
  replay: MatchRecord | null;
  roomId: string | null;
  color: Color | null;
  seats: Record<Color, SeatStatus> | null;
  state: GameState | null;
  error: string | null;
  /** The side with an open draw offer, if any. */
  drawOffer: Color | null;
  /** Draw offers declined so far, oldest first (#1206). */
  drawDeclines: DrawDecline[];
  /** Account usernames per seat; null for guests. */
  names: Record<Color, string | null> | null;
  /** Each seat's skin packs (#245), or null before they arrive. */
  skins: Record<Color, SkinChoice | null> | null;
  /** Ranked games change ELO when they end; casual ones never do. Null before a game loads. */
  kind: MatchKind | null;
  /** Each seat's Upgraded Cards setting, or null from an older server. */
  upgraded: Record<Color, boolean> | null;
  /** Each seat's Mastery level per drafted card (flair), null for a guest. */
  mastery: Record<Color, Record<string, number> | null> | null;
  /** This seat's own Card Mastery from the finished game (#990). Null before it ends, for a guest, or from an older server. */
  masteryGain: MasteryGainView | null;
  /** Each account's Style per drafted card (looks only). */
  styles: Record<Color, Record<string, string> | null> | null;
  /** Each seat's Quirk per drafted card, where Quirks are on in this room. */
  quirks: Record<Color, Record<string, string>> | null;
  /** Each seat's pigeon avatar parts, null for a guest. */
  avatars: Record<Color, Partial<Record<string, string>> | null> | null;
  /** Each seat's server ELO; null for guests. */
  ratings: Record<Color, number | null> | null;
  /** Points each side won or lost, once a ranked game has been rated. */
  ratingChange: RatingChange | null;
  /** The server could not save the ratings for this finished ranked game. */
  ratingFailed: boolean;
  /** The room's time control. Untimed for older servers. */
  timeControl: TimeControlId;
  /** Both clocks as the server last sent them. Null for an untimed game. */
  clock: ClockView | null;
  /** Local Date.now() when `clock` arrived, so the running side can count down. */
  clockAt: number;
  /** Waiting in the ranked queue for this time control, or null. */
  searching: TimeControlId | null;
  findMatch: (timeControl: TimeControlId, withDraft: boolean) => void;
  cancelMatch: () => void;
  /** This match's chat, oldest first. */
  chat: ChatMessage[];
  sendChat: (text: string) => void;
  /** The modifier draft, while it runs and after. Null for a standard game. */
  draft: OnlineDraft | null;
  draftPick: (modifierId: string) => void;
  draftFinish: () => void;
  draftRandom: () => void;
  /** Quirks each seat still makes a start choice for (Tailor's Choice). Null when none. */
  choosing: Record<Color, string[]> | null;
  /** Sends a Quirk's start choice. */
  quirkChoose: (quirk: string, value: string) => void;
  /** Before the first move: who the game waits on and for how long, as of `clockAt`. Null when nobody. */
  stall: { stalling: Color[]; waitedMs: number } | null;
  /** Leaves a draft or start choice the opponent has held up too long. Unrated; back to the lobby. */
  leaveUnrated: () => void;
  /** Why the last room closed, for a notice at the top of the lobby. Null once dismissed. */
  closedNotice: string | null;
  dismissClosedNotice: () => void;
  createRoom: (withDraft: boolean, timeControl?: TimeControlId) => void;
  joinRoom: (code: string) => void;
  /** What a room code opens: 'duel' (1v1), 'team' (2v1) or null. Older servers, or no answer in 1.5 s: 'duel'. */
  roomKind: (code: string) => Promise<RoomKind>;
  sendMove: (move: Move) => void;
  shooGerald: () => void;
  /** MOD-D007 Recalculating… (rules version 2): a fake dot was picked; the turn passes. */
  pickFakeDot: (from: Square, to: Square) => void;
  /** MOD-B015: tell the server which piece was touched. */
  touchPiece: (square: Square) => void;
  /** MOD-C015: undo the last round. */
  undo: () => void;
  resign: () => void;
  /** Offers a draw, or accepts the opponent's open offer. */
  offerDraw: () => void;
  answerDraw: (accept: boolean) => void;
  /** Saved games this browser or account holds a seat in, newest first. */
  savedGames: GameSummary[];
  resumeGame: (roomId: string) => void;
  forgetGame: (roomId: string) => void;
  leave: () => void;
}

/**
 * One socket per online screen. The server is the only source of game
 * state: this hook never applies a move locally, it waits for game:state.
 * A signed-in player's socket carries their session, so their games follow
 * them across devices; `account` changing reconnects with the new session.
 */
export function useOnlineRoom(
  account: string | null = null,
  upgradedCards = false,
  pigeon: Partial<Record<string, string>> | null = null,
): OnlineRoom {
  const socketRef = useRef<GameSocket | null>(null);
  const seatRef = useRef<StoredSeat | null>(readSeat());
  /** The account this hook last connected as: a change (Settings over this screen) lets go of the old seat. */
  const accountRef = useRef(account);
  /** Seat actions wait here while this connection takes its seat back (#368). */
  const gateRef = useRef(new SeatGate());
  const [connection, setConnection] = useState<Connection>('connecting');
  const [roomId, setRoomId] = useState<string | null>(null);
  const [color, setColor] = useState<Color | null>(null);
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Why the last room closed (left unrated, called off, ended by a moderator). Shown until dismissed. */
  const [closedNotice, setClosedNotice] = useState<string | null>(null);
  const [savedGames, setSavedGames] = useState<GameSummary[]>([]);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [clockAt, setClockAt] = useState(0);
  const [searching, setSearching] = useState<TimeControlId | null>(null);

  /** Copies a finished game's replay to this device, once, seen from our seat (#274). */
  /** Bumps when a replay lands on this device, so `replay` is read again. */
  const [replaysFetched, setReplaysFetched] = useState(0);
  const fetchReplay = useCallback((replayId: string | null | undefined, seat: Color) => {
    if (!replayId || !needsReplay(replayId)) return;
    socketRef.current?.emit('replay:get', replayId, res => {
      if (!res.ok || !isMatchRecord(res.record)) return;
      // Only marked fetched once it is really kept (pruning or a full store may drop it).
      if (!saveReplay({ ...res.record, seat }).some(r => r.id === res.record.id)) return;
      markReplayFetched(replayId);
      setReplaysFetched(n => n + 1);
    });
  }, []);

  const refreshSavedGames = useCallback(() => {
    const seats = readSavedSeats();
    socketRef.current?.emit('room:list', seats, games => {
      // Drop seats for games the server deleted.
      keepSeats(games.map(game => game.roomId));
      setSavedGames([...games].sort((a, b) => b.updatedAt - a.updatedAt));
      // Games that ended while we were away.
      for (const game of games) fetchReplay(game.replayId, game.color);
    });
  }, [fetchReplay]);

  /** The seat came from the ranked queue in this tab. Leaving before the first move calls it off. */
  const queuedRef = useRef(false);

  /** The room is gone (closed by the server, or left unrated): back to the lobby with the reason. */
  const closeRoomRef = useRef((reason: string) => {
    gateRef.current.drop();
    seatRef.current = null;
    writeSeat(null);
    queuedRef.current = false;
    setRoomId(LOBBY.roomId);
    setColor(LOBBY.color);
    setSnapshot(LOBBY.snapshot);
    setClosedNotice(reason);
  });
  const onSeat = useCallback((res: RoomAck) => {
    queuedRef.current = false;
    if (!res.ok) {
      setError(res.reason);
      return;
    }
    gateRef.current.seat();
    setError(null);
    setClosedNotice(null);
    setRoomId(res.roomId);
    setColor(res.color);
    seatRef.current = { roomId: res.roomId, token: res.token };
    writeSeat(seatRef.current);
    rememberSeat(seatRef.current);
  }, []);

  const searchingRef = useRef(searching);
  searchingRef.current = searching;
  // Leaving the online screen without its Back button (browser or phone Back, #311) must call
  // off a search or a just-found ranked match too. Declared before the socket effect so its
  // cleanup runs first, while the socket is still open.
  useEffect(
    () => () => {
      sendLeaveCancel(socketRef.current, searchingRef.current !== null, queuedRef.current);
      queuedRef.current = false;
    },
    [],
  );

  useEffect(() => {
    // Signed in or out while this screen stayed open: the seat in memory is the last player's.
    // Sign-in and sign-out already cleared the stored one, so nobody rejoins it (#990).
    if (accountRef.current !== account) {
      accountRef.current = account;
      seatRef.current = readSeat();
      setRoomId(null);
      setColor(null);
      setSnapshot(null);
      setChat([]);
    }
    const socket: GameSocket = io(SERVER_URL, {
      transports: ['websocket'],
      // Read on every (re)connect, so a fresh sign-in is picked up.
      auth: callback => callback({ ...(readToken() ? { token: readToken() } : {}), ...(deviceId() ? { device: deviceId() } : {}) }),
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnection('online');
      refreshSavedGames();
      // Reclaim our seat after a dropped connection or a page reload.
      const seat = seatRef.current;
      if (seat) {
        socket.emit('room:join', { roomId: seat.roomId, token: seat.token }, res => {
          if (res.ok) onSeat(res);
          else {
            // Silent: the game is gone, and the lobby shows next.
            seatRef.current = null;
            writeSeat(null);
            gateRef.current.drop();
          }
        });
      }
    });
    socket.on('disconnect', reason => {
      setConnection('offline');
      // The server forgets this socket's seat: hold actions until room:join wins it back.
      gateRef.current.unseat();
      // The server forgets the queue when the socket drops.
      setSearching(null);
      // The server only drops a socket on purpose (an ended room, a sign-out): come back as a fresh connection.
      if (reason === 'io server disconnect') socket.connect();
    });
    socket.on('room:closed', reason => closeRoomRef.current(reason));
    socket.on('connect_error', () => setConnection('offline'));
    socket.on('game:state', next => {
      setSnapshot(next);
      setClockAt(Date.now());
    });
    socket.on('match:found', res => {
      setSearching(null);
      onSeat(res);
      queuedRef.current = res.ok;
    });
    socket.on('chat:history', messages => setChat(messages));
    socket.on('chat:message', message =>
      setChat(current => (current.some(m => m.id === message.id) ? current : [...current, message])),
    );

    return () => {
      socket.disconnect();
      socketRef.current = null;
      gateRef.current.unseat();
    };
  }, [onSeat, refreshSavedGames, account]);

  const actionAck = useCallback((res: ActionAck) => {
    setError(res.ok ? null : res.reason);
  }, []);
  /** Sends a seat action now, or once this connection has its seat back (#368). */
  const seated = useCallback((send: (socket: GameSocket) => void) => {
    gateRef.current.run(() => {
      const socket = socketRef.current;
      if (socket) send(socket);
    }, seatRef.current !== null);
  }, []);

  const state = useMemo(() => (snapshot ? fromWire(snapshot.state) : null), [snapshot]);

  // Skin packs (#245): the opponent sees this player's pieces and move effect.
  // Sent on taking a seat, after a reconnect, and whenever the player changes them.
  const skins = useSkinChoice();
  const seatedRoom = color ? snapshot?.roomId ?? null : null;
  useEffect(() => {
    if (seatedRoom && connection === 'online') seated(socket => socket.emit('room:skins', skins));
  }, [seatedRoom, connection, skins, seated]);

  // A guest's pigeon: the server can't read a guest's collection, so the browser sends it (starter parts are kept).
  // Accounts' pigeons come from the server.
  const pigeonKey = pigeon ? JSON.stringify(pigeon) : '';
  useEffect(() => {
    if (!account && pigeonKey && seatedRoom && connection === 'online') {
      seated(socket => socket.emit('room:avatar', JSON.parse(pigeonKey) as Partial<Record<string, string>>));
    }
  }, [account, pigeonKey, seatedRoom, connection, seated]);

  // Upgraded Cards (owner decision 1): Trinkets come into a casual game only when
  // both players have it on. Sent like skins; the server only counts it in the draft.
  const upgraded = upgradedCards;
  useEffect(() => {
    if (seatedRoom && connection === 'online') seated(socket => socket.emit('room:upgraded', upgraded));
  }, [seatedRoom, connection, upgraded, seated]);

  // The game on screen just ended: keep its replay.
  const replayId = snapshot?.replayId ?? null;
  useEffect(() => {
    if (color) fetchReplay(replayId, color);
  }, [replayId, color, fetchReplay]);
  // replaysFetched is in the list so a replay that just landed is read again.
  const replay = useMemo(() => (replayId ? findReplay(replayId) : null), [replayId, replaysFetched]);

  return {
    connection,
    reconnect() {
      const socket = socketRef.current;
      if (!socket || socket.connected) return;
      setConnection('connecting');
      socket.disconnect();
      socket.connect();
    },
    replay,
    roomId,
    color,
    seats: snapshot?.seats ?? null,
    state,
    error,
    drawOffer: snapshot?.drawOffer ?? null,
    drawDeclines: snapshot?.drawDeclines ?? NO_DECLINES,
    names: snapshot?.names ?? null,
    skins: snapshot?.skins ?? null,
    kind: snapshot?.kind ?? null,
    upgraded: snapshot?.upgraded ?? null,
    mastery: snapshot?.mastery ?? null,
    masteryGain: snapshot?.masteryGain ?? null,
    styles: snapshot?.styles ?? null,
    quirks: snapshot?.quirks ?? null,
    avatars: snapshot?.avatars ?? null,
    ratings: snapshot?.ratings ?? null,
    ratingChange: snapshot?.ratingChange ?? null,
    ratingFailed: snapshot?.ratingFailed === true,
    timeControl: snapshot?.timeControl ?? 'untimed',
    clock: snapshot?.clock ?? null,
    clockAt,
    searching,
    findMatch: (timeControl, withDraft) => {
      setSearching(timeControl);
      socketRef.current?.emit('match:find', { timeControl, draft: withDraft }, res => {
        if (!res.ok) {
          setSearching(null);
          setError(res.reason);
        }
      });
    },
    // Stays "searching" until the server answers. If the pairing already
    // happened, match:found has seated this player and cleared it.
    cancelMatch: () => {
      socketRef.current?.emit('match:cancel', res => {
        if (res.ok) setSearching(null);
      });
    },
    chat,
    sendChat: text => seated(socket => socket.emit('chat:send', { text }, actionAck)),
    draft: snapshot?.draft ?? null,
    draftPick: modifierId => seated(socket => socket.emit('draft:pick', { modifierId }, actionAck)),
    draftFinish: () => seated(socket => socket.emit('draft:finish', actionAck)),
    draftRandom: () => seated(socket => socket.emit('draft:random', actionAck)),
    choosing: snapshot?.choosing ?? null,
    stall: snapshot?.stall ?? null,
    closedNotice,
    dismissClosedNotice: () => setClosedNotice(null),
    leaveUnrated: () =>
      seated(socket =>
        socket.emit('room:leave_unrated', res => {
          if (res.ok) closeRoomRef.current('You left while waiting. The game was ended and not rated.');
          else setError(res.reason);
        }),
      ),
    quirkChoose: (quirk, value) => seated(socket => socket.emit('quirk:choose', { quirk, value }, actionAck)),
    createRoom: (withDraft, timeControl = 'untimed') =>
      socketRef.current?.emit('room:create', { draft: withDraft, timeControl }, onSeat),
    joinRoom: code => socketRef.current?.emit('room:join', { roomId: code }, onSeat),
    roomKind: code =>
      new Promise<RoomKind>(resolve => {
        const socket = socketRef.current;
        if (!socket) return resolve('duel');
        socket.timeout(1500).emit('room:kind', code.trim().toUpperCase(), (err: Error | null, kind: RoomKind) => resolve(err ? 'duel' : kind));
      }),
    sendMove: move =>
      seated(socket =>
        socket.emit(
          'game:move',
          { from: move.from, to: move.to, promotion: move.promotion, ability: move.ability, dropType: move.dropType, spoiler: move.spoiler, ...(move.nuke ? { nuke: true } : {}) },
          actionAck,
        ),
      ),
    shooGerald: () => seated(socket => socket.emit('game:shoo_gerald', actionAck)),
    pickFakeDot: (from, to) => seated(socket => socket.emit('game:fake_dot', { from, to }, actionAck)),
    touchPiece: square => seated(socket => socket.emit('game:touch', { square }, actionAck)),
    undo: () => seated(socket => socket.emit('game:undo', actionAck)),
    resign: () => seated(socket => socket.emit('game:resign', actionAck)),
    offerDraw: () => seated(socket => socket.emit('game:draw_offer', {}, actionAck)),
    answerDraw: accept => seated(socket => socket.emit('game:draw_offer', { accept }, actionAck)),
    savedGames,
    resumeGame: id => {
      // Without a seat on this device, a signed-in player rejoins by account.
      const seat = readSavedSeats().find(saved => saved.roomId === id);
      // A fresh ask: an old error must not stand for this one's answer.
      setError(null);
      socketRef.current?.emit('room:join', { roomId: id, token: seat?.token }, onSeat);
    },
    forgetGame: id => {
      forgetSeat(id);
      setSavedGames(games => games.filter(game => game.roomId !== id));
    },
    // Leaving only closes this view. The seat stays saved so the game can be resumed.
    leave: () => {
      sendLeaveCancel(socketRef.current, searching !== null, queuedRef.current);
      queuedRef.current = false;
      searchingRef.current = null;
      setSearching(null);
      seatRef.current = null;
      writeSeat(null);
      gateRef.current.drop();
      setChat([]);
    },
  };
}
