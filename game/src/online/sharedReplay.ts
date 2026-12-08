import { io, type Socket } from 'socket.io-client';
import { isMatchRecord, type ClientToServerEvents, type MatchRecord, type ServerToClientEvents } from '@pigeon-chess/game-core';
import { SERVER_URL } from './serverUrl';

/** How long to wait for the server before giving up on a shared link. */
const TIMEOUT_MS = 10_000;

/**
 * Fetches a finished online game by the id in a shared link (#274). Opens a
 * short-lived connection, so it works without an account or a seat.
 */
export function fetchSharedReplay(replayId: string): Promise<MatchRecord> {
  return new Promise((resolve, reject) => {
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(SERVER_URL, { transports: ['websocket'] });
    const done = (fn: () => void) => {
      clearTimeout(timer);
      socket.disconnect();
      fn();
    };
    const timer = setTimeout(() => done(() => reject(new Error('The game server did not answer. Try again later.'))), TIMEOUT_MS);
    socket.on('connect', () => {
      socket.emit('replay:get', replayId, res => {
        if (res.ok && isMatchRecord(res.record)) done(() => resolve({ ...res.record, seat: null }));
        else done(() => reject(new Error(res.ok ? 'That replay could not be read.' : res.reason)));
      });
    });
  });
}

/** Shorter than a fetch: the player is waiting on a share button. */
const UPLOAD_TIMEOUT_MS = 6_000;

/**
 * Keeps a bot, local or Story game on the server so a link can open it for anyone.
 * Resolves with the replay id for the link. Same short-lived connection as above.
 */
export function uploadSharedReplay(record: MatchRecord): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(SERVER_URL, { transports: ['websocket'] });
    const done = (fn: () => void) => {
      clearTimeout(timer);
      socket.disconnect();
      fn();
    };
    const timer = setTimeout(() => done(() => reject(new Error('The game server did not answer. Try again later.'))), UPLOAD_TIMEOUT_MS);
    socket.on('connect', () => {
      socket.emit('replay:share', record, res => {
        if (res.ok) done(() => resolve(res.id));
        else done(() => reject(new Error(res.reason)));
      });
    });
  });
}
