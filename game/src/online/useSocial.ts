import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  DirectMessage,
  FriendList,
  SocialAck,
  SocialClientEvents,
  SocialServerEvents,
  TimeControlId,
} from '@pigeon-chess/game-core';
import { readToken } from './account';
import { SERVER_URL } from './serverUrl';

type SocialSocket = Socket<SocialServerEvents, SocialClientEvents>;

const EMPTY: FriendList = { friends: [], incoming: [], outgoing: [] };

/** Failed connection tries in a row before Friends shows "couldn't load" (a waking server fails the first). */
export const FAILURES_BEFORE_ERROR = 3;

/** A challenge was accepted or declined: it and its unread message stop showing. */
export function answered(list: FriendList, username: string): FriendList {
  return {
    ...list,
    friends: list.friends.map(friend => (friend.username === username ? { ...friend, unread: 0, challenge: null } : friend)),
  };
}

export interface SocialControls {
  connected: boolean;
  /** The server could not be reached; the socket keeps trying in the background. */
  failed: boolean;
  /** The friend list has come from the server at least once since signing in. */
  listLoaded: boolean;
  /** Tries to reach the server again now (the Retry button). */
  reconnect(): void;
  list: FriendList;
  /** Unread direct messages across all friends. */
  unread: number;
  request(username: string): Promise<SocialAck>;
  respond(username: string, accept: boolean): Promise<SocialAck>;
  remove(username: string): Promise<SocialAck>;
  /** The friend whose conversation is open, and its messages. */
  open: string | null;
  messages: DirectMessage[];
  openConversation(username: string | null): void;
  send(text: string): Promise<SocialAck>;
  /** Friends' challenges still waiting for you to join (#408). */
  challenges: { from: string; roomId: string; team?: boolean }[];
  /** Turns a friend's challenge down, so it stops showing. */
  decline(username: string, roomId: string): void;
  /** Clears a challenge being accepted from the banner and the list (the room fills as you join). */
  accept(username: string): void;
  /** Opens a room and invites the friend. Resolves to the room code. */
  challenge(username: string, timeControl?: TimeControlId, draft?: boolean): Promise<{ ok: true; roomId: string } | { ok: false; reason: string }>;
  /** Invites a friend to the 2v1 room you sit in. They join from the message with one tap. */
  teamInvite(username: string, roomId: string): Promise<SocialAck>;
}

/**
 * Friends, presence and direct messages over the /social namespace.
 * Connected for as long as a player is signed in, so friends see them online.
 */
export function useSocial(account: string | null): SocialControls {
  const socketRef = useRef<SocialSocket | null>(null);
  const openRef = useRef<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [failed, setFailed] = useState(false);
  const [listLoaded, setListLoaded] = useState(false);
  const [list, setList] = useState<FriendList>(EMPTY);
  const [open, setOpen] = useState<string | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);

  const refresh = useCallback(() => {
    socketRef.current?.emit('friends:list', next => {
      setList(next);
      setListLoaded(true);
    });
  }, []);

  useEffect(() => {
    setList(EMPTY);
    setListLoaded(false);
    setFailed(false);
    setOpen(null);
    openRef.current = null;
    setMessages([]);
    if (!account) return;

    const socket: SocialSocket = io(`${SERVER_URL}/social`, {
      transports: ['websocket'],
      auth: callback => callback({ token: readToken() }),
    });
    socketRef.current = socket;
    // A cold server refuses the first tries while it wakes (Fly answers 503), so only
    // several failures in a row count as "can't connect"; until then the skeleton shows.
    let failures = 0;
    socket.on('connect', () => {
      failures = 0;
      setConnected(true);
      setFailed(false);
      refresh();
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => {
      setConnected(false);
      failures += 1;
      if (failures >= FAILURES_BEFORE_ERROR) setFailed(true);
    });
    socket.on('friends:changed', refresh);
    socket.on('friend:status', ({ username, status }) =>
      setList(current => ({
        ...current,
        friends: current.friends.map(friend => (friend.username === username ? { ...friend, status } : friend)),
      })),
    );
    socket.on('dm:message', message => {
      const other = message.from === account ? message.to : message.from;
      if (other === openRef.current) {
        setMessages(current => [...current, message]);
        if (message.from !== account) socket.emit('dm:read', { username: other });
      } else if (message.from !== account) {
        // A challenge: fetch the list again, which carries it to the banner and the list (#408).
        if (message.roomId) refresh();
        setList(current => ({
          ...current,
          friends: current.friends.map(friend =>
            friend.username === other ? { ...friend, unread: friend.unread + 1 } : friend,
          ),
        }));
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [account, refresh]);

  const ask = useCallback(
    <T>(send: (socket: SocialSocket, done: (res: T) => void) => void, offline: T) =>
      new Promise<T>(resolve => {
        const socket = socketRef.current;
        if (!socket?.connected) return resolve(offline);
        send(socket, resolve);
      }),
    [],
  );
  const offline: { ok: false; reason: string } = { ok: false, reason: 'Not connected to the game server.' };

  return {
    connected,
    failed,
    listLoaded,
    reconnect() {
      const socket = socketRef.current;
      if (!socket || socket.connected) return;
      setFailed(false);
      socket.disconnect();
      socket.connect();
    },
    list,
    unread: list.friends.reduce((sum, friend) => sum + friend.unread, 0),
    challenges: list.friends.flatMap(friend => (friend.challenge ? [{ from: friend.username, roomId: friend.challenge, ...(friend.challengeTeam ? { team: true } : {}) }] : [])),
    decline(username, roomId) {
      socketRef.current?.emit('friends:decline', { roomId });
      socketRef.current?.emit('dm:read', { username });
      setList(current => answered(current, username));
    },
    accept(username) {
      socketRef.current?.emit('dm:read', { username });
      setList(current => answered(current, username));
    },
    request: username => ask<SocialAck>(
      (socket, done) => socket.emit('friends:request', { username: username.trim() }, done),
      offline,
    ),
    respond: (username, accept) => ask<SocialAck>((socket, done) => socket.emit('friends:respond', { username, accept }, done), offline),
    remove: username => ask<SocialAck>((socket, done) => socket.emit('friends:remove', { username }, done), offline),
    open,
    messages,
    openConversation(username) {
      openRef.current = username;
      setOpen(username);
      setMessages([]);
      if (!username) return;
      socketRef.current?.emit('dm:history', { username }, history => {
        if (openRef.current === username) setMessages(history);
      });
      setList(current => ({
        ...current,
        friends: current.friends.map(friend => (friend.username === username ? { ...friend, unread: 0 } : friend)),
      }));
    },
    send: text => {
      const to = openRef.current;
      if (!to) return Promise.resolve({ ok: false, reason: 'Pick a friend first.' });
      return ask<SocialAck>((socket, done) => socket.emit('dm:send', { username: to, text }, done), offline);
    },
    teamInvite: (username, roomId) => ask<SocialAck>((socket, done) => socket.emit('friends:team_invite', { username, roomId }, done), offline),
    challenge: (username, timeControl = 'untimed', draft = true) => ask<{ ok: true; roomId: string } | { ok: false; reason: string }>((socket, done) => socket.emit('friends:challenge', { username, timeControl, draft }, done), offline),
  };
}
