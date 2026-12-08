import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync, statSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { isMatchRecord, matchWinner, replayRecord, type MatchRecord, type ShareAck } from '@pigeon-chess/game-core';
import type { ReplayBook } from './rooms';
import { createRateLimiter } from './errors';
import { FileReplays } from './store';

/** New games one player (one address; an IPv6 /64) may share in an hour, and in a day. Sharing the same game again is free. */
export const SHARES_PER_HOUR = 10;
export const SHARES_PER_DAY = 40;
/** New shares the whole server takes in an hour. */
export const SHARES_PER_HOUR_TOTAL = 300;
/** The biggest record taken, as JSON. A long game with a clock log is well under this. */
export const MAX_SHARED_BYTES = 64 * 1024;
/** The most actions a shared game may have. Long Story games stay far below. */
export const MAX_SHARED_ACTIONS = 1500;
/** Names are cut to this, like display names. */
export const MAX_NAME = 32;
/**
 * Space shared games may use, in their own folder. Over it, the oldest shared games go.
 * Online replays live in another folder and never make room for these.
 */
export const SHARED_BUDGET_BYTES = 40 * 1024 * 1024;

export type ShareReplayAck = ShareAck;

/** The record fields a watcher needs. Anything else a client sends is dropped. */
const KEPT_FIELDS = [
  'v', 'kind', 'startedAt', 'finishedAt', 'players', 'prngSeed', 'modifiers', 'actions', 'status', 'winner',
  'timeControl', 'bot', 'skins', 'relics', 'boons', 'napkins', 'streak', 'rules', 'clocks',
] as const;

/**
 * What the server keeps of a shared game: the moves, the names shown in the game, the cards and
 * the result. No seat, and a Story game keeps its tower and floor but not the player's run id.
 */
export function publicRecord(record: MatchRecord): Omit<MatchRecord, 'id'> {
  const kept: Record<string, unknown> = { seat: null };
  for (const field of KEPT_FIELDS) if (record[field] !== undefined) kept[field] = record[field];
  kept.players = { white: String(record.players.white).slice(0, MAX_NAME), black: String(record.players.black).slice(0, MAX_NAME) };
  if (record.story) {
    const { tower, floor, boss, end } = record.story;
    kept.story = { runId: 'shared', tower, ...(floor !== undefined ? { floor } : {}), ...(boss !== undefined ? { boss } : {}), ...(end ? { end } : {}) };
  }
  return kept as Omit<MatchRecord, 'id'>;
}

/**
 * The id a shared game gets: from what is kept of it, so sharing the same game twice gives
 * the same link and stores it once.
 */
export function sharedReplayIdFor(record: MatchRecord): string {
  const hash = createHash('sha256').update(JSON.stringify(publicRecord(record))).digest('base64url');
  return `s${hash.slice(0, 15)}`;
}

/** The rate-limit key for an address: IPv6 by its /64, which one home or phone usually has whole. */
export function shareLimitKey(address: string): string {
  const ip = address.startsWith('::ffff:') ? address.slice(7) : address;
  if (!ip.includes(':')) return ip;
  // Expand to eight groups, so every way of writing the same /64 gives the same key.
  const [head, tail] = ip.includes('::') ? ip.split('::') : [ip, null];
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = tail === null ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return `${groups.slice(0, 4).map(g => (parseInt(g, 16) || 0).toString(16)).join(':')}::/64`;
}

/** True when the game plays back to the very end the record claims: no made-up results. */
function playsToItsResult(record: MatchRecord): boolean {
  try {
    const played = replayRecord(record);
    const final = played?.frames[played.frames.length - 1];
    return Boolean(final && final.status !== 'active' && final.status === record.status && matchWinner(final) === record.winner);
  } catch {
    return false;
  }
}

/**
 * Keeps bot, local and Story games a player shares, so their link opens the replay for
 * anyone. Online games are kept by the server already and have their own id.
 */
/** Where shared games are kept. `touch` marks one as just used, so it is removed last. */
export type SharedReplayBook = ReplayBook & { touch?(id: string): void };

export function createReplaySharing(replays: SharedReplayBook, now: () => number = Date.now) {
  const perHour = createRateLimiter(SHARES_PER_HOUR, 60 * 60 * 1000);
  const perDay = createRateLimiter(SHARES_PER_DAY, 24 * 60 * 60 * 1000);
  const total = createRateLimiter(SHARES_PER_HOUR_TOTAL, 60 * 60 * 1000);
  /** Records the server refused to play back: refused again at once, without using a share. */
  const refused = new Set<string>();
  return {
    get: (id: string) => replays.get(id),
    share(raw: unknown, address: string): ShareAck {
      if (!isMatchRecord(raw)) return { ok: false, reason: 'That replay could not be read.' };
      if (raw.kind === 'online') return { ok: false, reason: 'Online games already have a link.' };
      if (raw.actions.length > MAX_SHARED_ACTIONS) return { ok: false, reason: 'That replay is too long to share.' };
      const record = { ...publicRecord(raw), id: '' } as MatchRecord;
      let size: number;
      try {
        size = Buffer.byteLength(JSON.stringify(record));
      } catch {
        return { ok: false, reason: 'That replay could not be read.' };
      }
      if (size > MAX_SHARED_BYTES) return { ok: false, reason: 'That replay is too long to share.' };
      record.id = sharedReplayIdFor(raw);
      // Already shared: the same link, with no new file and no count against the limit. It stays kept longer.
      if (replays.get(record.id)) {
        replays.touch?.(record.id);
        return { ok: true, id: record.id };
      }
      if (refused.has(record.id)) return { ok: false, reason: 'That replay could not be played back.' };
      const at = now();
      const who = shareLimitKey(address);
      if (!perHour.allow(who, at) || !perDay.allow(who, at) || !total.allow('all', at)) {
        return { ok: false, reason: 'Too many shares. Try again later.' };
      }
      if (!playsToItsResult(record)) {
        if (refused.size >= 10_000) refused.clear();
        refused.add(record.id);
        return { ok: false, reason: 'That replay could not be played back.' };
      }
      try {
        replays.save(record);
      } catch {
        return { ok: false, reason: 'The server could not keep the replay. Try again later.' };
      }
      return { ok: true, id: record.id };
    },
  };
}

/**
 * Shared games on disk, in their own folder with their own space budget. Saving one over
 * the budget removes the oldest shared games, never an online replay.
 */
export class SharedReplayFiles implements ReplayBook {
  private readonly files: FileReplays;
  constructor(
    private readonly dir: string,
    private readonly budgetBytes: number = SHARED_BUDGET_BYTES,
  ) {
    mkdirSync(dir, { recursive: true });
    this.files = new FileReplays(dir);
  }

  save(record: MatchRecord): void {
    this.files.save(record);
    this.trim(`${record.id}.json`);
  }

  get(id: string): MatchRecord | null {
    return this.files.get(id);
  }

  /** Shared again: kept as if new, so the budget and the 180-day prune take it last. */
  touch(id: string): void {
    const file = join(this.dir, `${id.replace(/[^A-Za-z0-9_-]/g, '')}.json`);
    try {
      const at = new Date();
      utimesSync(file, at, at);
    } catch {
      // Gone already.
    }
  }

  prune(): void {
    this.files.prune();
  }

  /** Removes the oldest shared games until under budget. Never the one just saved (`keep`). */
  private trim(keep: string): void {
    const files = readdirSync(this.dir)
      .filter(name => name.endsWith('.json'))
      .map(name => {
        try {
          const st = statSync(join(this.dir, name));
          return { name, size: st.size, at: name === keep ? Infinity : st.mtimeMs };
        } catch {
          return null;
        }
      })
      .filter((f): f is { name: string; size: number; at: number } => f !== null)
      .sort((a, b) => a.at - b.at);
    let used = files.reduce((sum, f) => sum + f.size, 0);
    for (const file of files) {
      if (used <= this.budgetBytes || file.name === keep) break;
      rmSync(join(this.dir, file.name), { force: true });
      used -= file.size;
    }
  }
}
