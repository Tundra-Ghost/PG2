import { deviceId } from './deviceId';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  fromWire,
  type ChatMessage,
  type ClientToServerEvents,
  type GameState,
  type Move,
  type SeatStatus,
  type ServerToClientEvents,
  type SkinChoice,
  type TeamDraft,
  type TeamRoomAck,
  type TeamSeat,
  type MasteryGainView,
} from '@pigeon-chess/game-core';
import { readToken } from './account';
import { SERVER_URL } from './serverUrl';
import { useSkinChoice } from '../skins/choice';
import type { Connection } from './useOnlineRoom';
import { forgetSharedTeamSeat, forgetTeamSeat, readTeamSeat, writeTeamSeat as writeSeat, type StoredTeamSeat } from './teamSeatStore';

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface TeamRoom {
  connection: Connection;
  /** Try the game server again now (the Retry button when offline). */
  reconnect(): void;
  roomId: string | null;
  seat: TeamSeat | null;
  seats: Record<TeamSeat, SeatStatus> | null;
  names: Record<TeamSeat, string | null> | null;
  state: GameState | null;
  draft: TeamDraft | null;
  /** Each friend's skin packs (#245), or null before they arrive. */
  skins: Record<TeamSeat, SkinChoice | null> | null;
  /** This friend's own Card Mastery from the finished game (#990). Null before it ends, for a guest, or from an older server. */
  masteryGain: MasteryGainView | null;
  chat: ChatMessage[];
  error: string | null;
  /** True while the seat this tab holds is being taken back after connecting. */
  resuming: boolean;
  /** Goes up with every refusal, so the same reason twice still shows twice. */
  errorCount: number;
  createRoom: (withDraft: boolean) => void;
  joinRoom: (code: string) => void;
  sendMove: (move: Move) => void;
  resign: () => void;
  sendChat: (text: string) => void;
  draftPick: (modifierId: string) => void;
  draftFinish: () => void;
  /** Dev only (online/dev2v1.ts): end the game as a friends win or a bot win. Dev servers only. */
  devEnd: (outcome: 'win' | 'lose') => void;
  leave: () => void;
}

/**
 * A 2v1 room (#256): you and a friend against the server's bot.
 * `linkRoom`: the room this tab opens from outside (a link, an invite). A seat another tab of
 * this browser holds is taken back only for that room, or when there is no link (#815).
 */
export function useTeamRoom(linkRoom: string | null = null): TeamRoom {
  const socketRef = useRef<GameSocket | null>(null);
  const [savedSeat] = useState(() => readTeamSeat(linkRoom));
  const seatRef = useRef<StoredTeamSeat | null>(savedSeat && { roomId: savedSeat.roomId, token: savedSeat.token });
  /** The seat came from another tab's copy: if its room is gone, say nothing. */
  const sharedRef = useRef(savedSeat?.shared === true);
  /** Seated from another tab's copy, and the room's first state has not come yet. */
  const sharedLandingRef = useRef(false);

  /** Back to the lobby: this tab lets go of its seat, and forgets it if it is still saved. */
  const dropSeat = useCallback(() => {
    if (seatRef.current) forgetTeamSeat(seatRef.current.roomId);
    seatRef.current = null;
    setRoomId(null);
    setSeat(null);
    setState(null);
    setDraft(null);
    setSkins(null);
    setMasteryGain(null);
    setChat([]);
  }, []);
  const [connection, setConnection] = useState<Connection>('connecting');
  const [roomId, setRoomId] = useState<string | null>(null);
  const [seat, setSeat] = useState<TeamSeat | null>(null);
  const [seats, setSeats] = useState<Record<TeamSeat, SeatStatus> | null>(null);
  const [names, setNames] = useState<Record<TeamSeat, string | null> | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [draft, setDraft] = useState<TeamDraft | null>(null);
  const [skins, setSkins] = useState<Record<TeamSeat, SkinChoice | null> | null>(null);
  const [masteryGain, setMasteryGain] = useState<MasteryGainView | null>(null);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [resuming, setResuming] = useState(false);
  const [error, setErrorText] = useState<string | null>(null);
  const [errorCount, setErrorCount] = useState(0);
  const setError = useCallback((reason: string | null) => {
    setErrorText(reason);
    if (reason) setErrorCount(count => count + 1);
  }, []);

  const onSeat = useCallback((res: TeamRoomAck) => {
    if (!res.ok) {
      setError(res.reason);
      return;
    }
    setError(null);
    setRoomId(res.roomId);
    setSeat(res.seat);
    seatRef.current = { roomId: res.roomId, token: res.token };
    writeSeat(seatRef.current);
  }, [setError]);

  useEffect(() => {
    const socket: GameSocket = io(SERVER_URL, {
      transports: ['websocket'],
      auth: callback => callback({ ...(readToken() ? { token: readToken() } : {}), ...(deviceId() ? { device: deviceId() } : {}) }),
    });
    socketRef.current = socket;
    socket.on('connect', () => {
      setConnection('online');
      const saved = seatRef.current;
      if (saved) {
        setResuming(true);
        socket.emit('team:join', { roomId: saved.roomId, token: saved.token }, res => {
          setResuming(false);
          const shared = sharedRef.current;
          sharedRef.current = false;
          if (res.ok) {
            sharedLandingRef.current = shared;
            onSeat(res);
          } else {
            // The room is gone (expired or closed): back to the lobby.
            seatRef.current = null;
            forgetTeamSeat(saved.roomId);
            setRoomId(null);
            setSeat(null);
            setState(null);
            setDraft(null);
            setSkins(null);
            setMasteryGain(null);
            // An old game kept from another tab is quietly dropped; this tab's own is explained.
            if (!shared) setError(res.reason);
          }
        });
      }
    });
    socket.on('disconnect', () => setConnection('offline'));
    socket.on('connect_error', () => setConnection('offline'));
    socket.on('team:state', snapshot => {
      const landing = sharedLandingRef.current;
      sharedLandingRef.current = false;
      const room = seatRef.current?.roomId;
      if (room && snapshot.roomId === room && snapshot.state && snapshot.state.status !== 'active') {
        // A game kept from another tab that has since ended: show the lobby, not an old board.
        if (landing) {
          dropSeat();
          return;
        }
        // The game ended: new tabs no longer bring it back. This tab keeps it until Leave.
        forgetSharedTeamSeat(room);
      }
      setSeats(snapshot.seats);
      setNames(snapshot.names);
      setDraft(snapshot.draft);
      setSkins(snapshot.skins ?? null);
      setMasteryGain(snapshot.masteryGain ?? null);
      setState(snapshot.state ? fromWire(snapshot.state) : null);
    });
    socket.on('chat:history', messages => setChat(messages));
    socket.on('chat:message', message => setChat(current => [...current, message].slice(-100)));
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [onSeat, dropSeat]);

  // Skin packs (#245): the partner sees this friend's pieces and move effect.
  // Sent on taking a seat, after a reconnect, and whenever they change. A short
  // wait sends only the last of quick changes, so the server's rate limit
  // never drops the one that sticks.
  const ownSkins = useSkinChoice();
  const seatedRoom = seat ? roomId : null;
  useEffect(() => {
    if (!seatedRoom || connection !== 'online') return;
    const timer = setTimeout(() => socketRef.current?.emit('team:skins', ownSkins), 1200);
    return () => clearTimeout(timer);
  }, [seatedRoom, connection, ownSkins]);

  const ackError = useCallback((res: { ok: boolean; reason?: string }) => setError(res.ok ? null : res.reason ?? 'Something went wrong.'), [setError]);

  return {
    connection,
    reconnect() {
      const socket = socketRef.current;
      if (!socket || socket.connected) return;
      setConnection('connecting');
      socket.disconnect();
      socket.connect();
    },
    roomId,
    seat,
    seats,
    names,
    state,
    draft,
    skins,
    masteryGain,
    chat,
    error,
    resuming,
    errorCount,
    createRoom: withDraft => socketRef.current?.emit('team:create', { draft: withDraft }, onSeat),
    joinRoom: code => {
      const roomId = code.trim().toUpperCase();
      // A seat this tab already holds in that room is reclaimed with its token.
      const token = seatRef.current?.roomId === roomId ? seatRef.current.token : undefined;
      socketRef.current?.emit('team:join', { roomId, ...(token ? { token } : {}) }, onSeat);
    },
    sendMove: move =>
      socketRef.current?.emit(
        'team:move',
        {
          from: move.from,
          to: move.to,
          ...(move.promotion ? { promotion: move.promotion } : {}),
          ...(move.revive ? { revive: true } : {}),
          ...(move.ability ? { ability: move.ability } : {}),
          ...(move.dropType ? { dropType: move.dropType } : {}),
          ...(move.nuke ? { nuke: true } : {}),
        },
        ackError,
      ),
    resign: () => socketRef.current?.emit('team:resign', ackError),
    sendChat: text => socketRef.current?.emit('chat:send', { text }, ackError),
    draftPick: modifierId => socketRef.current?.emit('team:draft_pick', { modifierId }, ackError),
    draftFinish: () => socketRef.current?.emit('team:draft_finish', ackError),
    devEnd: outcome => socketRef.current?.emit('team:dev_end', { outcome }, ackError),
    leave: dropSeat,
  };
}
