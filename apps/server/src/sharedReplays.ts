import { createHash } from 'node:crypto';
import { isMatchRecord, replayRecord, type MatchRecord, type ShareAck } from '@pigeon-chess/game-core';
import type { ReplayBook } from './rooms';
import { createRateLimiter } from './errors';

/** Shares one player may make in an hour. Each new game shared is one; sharing the same game again is free. */
export const SHARES_PER_HOUR = 20;
/** Shares the whole server takes in an hour, so a flood can't fill the replay folder. */
export const SHARES_PER_HOUR_TOTAL = 2000;
/** The biggest record taken, as JSON. A long game with a clock log is well under this. */
export const MAX_SHARED_BYTES = 256 * 1024;

export type ShareReplayAck = ShareAck;

/**
 * The id a shared game gets: from its content, so sharing the same game twice gives the
 * same link and stores it once. The record's own id and seat are left out: the id is
 * replaced, and the seat is cleared for watchers.
 */
export function sharedReplayIdFor(record: MatchRecord): string {
  const { id: _id, seat: _seat, ...rest } = record;
  const hash = createHash('sha256').update(JSON.stringify(rest)).digest('base64url');
  return `s${hash.slice(0, 15)}`;
}

/**
 * Keeps bot, local and Story games a player shares, so their link opens the replay for
 * anyone. Online games are kept by the server already and have their own id.
 */
export function createReplaySharing(replays: ReplayBook, now: () => number = Date.now) {
  const perPlayer = createRateLimiter(SHARES_PER_HOUR, 60 * 60 * 1000);
  const total = createRateLimiter(SHARES_PER_HOUR_TOTAL, 60 * 60 * 1000);
  return {
    share(raw: unknown, who: string): ShareAck {
      if (!isMatchRecord(raw)) return { ok: false, reason: 'That replay could not be read.' };
      if (raw.kind === 'online') return { ok: false, reason: 'Online games already have a link.' };
      let size: number;
      try {
        size = Buffer.byteLength(JSON.stringify(raw));
      } catch {
        return { ok: false, reason: 'That replay could not be read.' };
      }
      if (size > MAX_SHARED_BYTES) return { ok: false, reason: 'That replay is too long to share.' };
      const id = sharedReplayIdFor(raw);
      // Already shared: the same link, with no new file and no count against the limit.
      if (replays.get(id)) return { ok: true, id };
      const at = now();
      if (!perPlayer.allow(who, at) || !total.allow('all', at)) {
        return { ok: false, reason: 'Too many shares. Try again in an hour.' };
      }
      const record: MatchRecord = { ...raw, id, seat: null };
      // Only a game that plays back to its end is kept.
      try {
        if (!replayRecord(record)) return { ok: false, reason: 'That replay could not be played back.' };
      } catch {
        return { ok: false, reason: 'That replay could not be played back.' };
      }
      try {
        replays.save(record);
      } catch {
        return { ok: false, reason: 'The server could not keep the replay. Try again later.' };
      }
      return { ok: true, id };
    },
  };
}
