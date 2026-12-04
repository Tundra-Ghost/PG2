import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  fromWire,
  toWire,
  type ChatMessage,
  type ClockState,
  type TimeControlId,
  type Color,
  type MatchKind,
  type OnlineDraft,
  type RatingChange,
  type WireGameState,
  isMatchRecord,
  type MatchRecord,
  type ReplayAction,
  type SkinChoice,
  normalizeSkins,
  type TeamDraft,
  type TeamSeat,
  ownedSkins,
} from '@pigeon-chess/game-core';
import type { Player, Room } from './rooms';
import { GUEST_OWNED } from './guestOwned';
import type { TeamRoom } from './teamRooms';

/**
 * Where rooms are kept between server restarts. The Fly machine sleeps when
 * idle, so without a store every open game is lost on the next wake.
 */
export interface RoomStore {
  loadAll(): Room[];
  save(room: Room): void;
  remove(roomId: string): void;
}

/** Keeps nothing. Used in tests and when no data directory is set. */
export class MemoryStore implements RoomStore {
  loadAll(): Room[] {
    return [];
  }
  save(): void {}
  remove(): void {}
}

/** A saved Quirk start choice in progress, well formed. A bad one is dropped with its file's other bad parts. */
function validChoosing(value: unknown): value is NonNullable<Room['choosing']> {
  const relics = (value as Room['choosing'])?.relics;
  if (!relics || typeof relics !== 'object') return false;
  return (['white', 'black'] as const).every(c => relics[c] === undefined || (Array.isArray(relics[c]) && relics[c]!.every(id => typeof id === 'string')));
}

interface SavedRoom {
  id: string;
  state: WireGameState;
  seats: Partial<Record<Color, { token: string; player?: Player; skins?: SkinChoice; upgraded?: boolean; mastery?: Record<string, number> }>>;
  /** A Quirk start choice still being made (rooms.ts Room.choosing). */
  choosing?: Room['choosing'];
  drawOffer: Color | null;
  updatedAt: number;
  /** Missing in saves from before chat. */
  chat?: ChatMessage[];
  /** Missing in saves from before online drafts. */
  draft?: OnlineDraft | null;
  /** Missing in saves from before ranked games: those games stay unrated. */
  kind?: MatchKind;
  ratingChange?: RatingChange | null;
  /** Missing in saves from before clocks: those games are untimed. */
  timeControl?: TimeControlId;
  clock?: ClockState | null;
  /** Set once a finished drafted game was saved for modifier stats. */
  statsRecorded?: boolean;
  /** Set once a finished game was counted for achievements. */
  achievementsRecorded?: boolean;
  /** Opened from a friend challenge. */
  challenge?: boolean;
  /** Missing in saves from before replays: those games get none. */
  log?: ReplayAction[];
  startedAt?: number;
  replayId?: string;
  thinkMs?: Room['thinkMs'];
  lastMoveAt?: number;
  resultRecorded?: boolean;
}

/** One JSON file per room. Writes go to a temp file first, then rename. */
export class FileStore implements RoomStore {
  constructor(private readonly dir: string) {
    mkdirSync(dir, { recursive: true });
  }

  loadAll(): Room[] {
    const rooms: Room[] = [];
    for (const name of readdirSync(this.dir)) {
      if (!name.endsWith('.json')) continue;
      try {
        const saved = JSON.parse(readFileSync(join(this.dir, name), 'utf8')) as SavedRoom;
        rooms.push({
          id: saved.id,
          state: fromWire(saved.state),
          // Nobody is connected right after a restart.
          seats: Object.fromEntries(
            Object.entries(saved.seats).map(([color, seat]) => [
              color,
              {
                token: seat!.token,
                connected: false,
                ...(seat!.player ? { player: seat!.player } : {}),
                ...(seat!.skins ? { skins: restoredSkins(seat!.skins, seat!.player) } : {}),
                ...(seat!.upgraded === true ? { upgraded: true } : {}),
                // Flair levels read when the draft ended stay the same after a restart.
                ...(seat!.mastery && typeof seat!.mastery === 'object' ? { mastery: seat!.mastery } : {}),
              },
            ]),
          ),
          drawOffer: saved.drawOffer,
          updatedAt: saved.updatedAt,
          chat: saved.chat ?? [],
          draft: saved.draft ?? null,
          kind: saved.kind ?? 'casual',
          ratingChange: saved.ratingChange ?? null,
          timeControl: saved.timeControl ?? 'untimed',
          clock: saved.clock ?? null,
          statsRecorded: saved.statsRecorded === true,
          achievementsRecorded: saved.achievementsRecorded === true,
          ...(saved.challenge ? { challenge: true } : {}),
          ...(Array.isArray(saved.log) ? { log: saved.log } : {}),
          ...(typeof saved.startedAt === 'number' ? { startedAt: saved.startedAt } : {}),
          ...(typeof saved.replayId === 'string' ? { replayId: saved.replayId } : {}),
          ...(saved.thinkMs && typeof saved.thinkMs === 'object' ? { thinkMs: saved.thinkMs } : {}),
          ...(typeof saved.lastMoveAt === 'number' ? { lastMoveAt: saved.lastMoveAt } : {}),
          ...(saved.resultRecorded === true ? { resultRecorded: true } : {}),
          ...(validChoosing(saved.choosing) ? { choosing: { relics: { white: [...(saved.choosing.relics.white ?? [])], black: [...(saved.choosing.relics.black ?? [])] } } } : {}),
        });
      } catch {
        // A damaged file loses one game, not the whole server.
      }
    }
    return rooms;
  }

  save(room: Room): void {
    const saved: SavedRoom = {
      id: room.id,
      state: toWire(room.state),
      seats: Object.fromEntries(
        Object.entries(room.seats).map(([color, seat]) => [
          color,
          {
            token: seat!.token,
            ...(seat!.player ? { player: seat!.player } : {}),
            ...(seat!.skins ? { skins: seat!.skins } : {}),
            ...(seat!.upgraded ? { upgraded: true } : {}),
            ...(seat!.mastery ? { mastery: seat!.mastery } : {}),
          },
        ]),
      ),
      drawOffer: room.drawOffer,
      updatedAt: room.updatedAt,
      chat: room.chat,
      draft: room.draft,
      kind: room.kind,
      ratingChange: room.ratingChange,
      timeControl: room.timeControl,
      clock: room.clock,
      statsRecorded: room.statsRecorded === true,
      achievementsRecorded: room.achievementsRecorded === true,
      ...(room.challenge ? { challenge: true } : {}),
      log: room.log,
      startedAt: room.startedAt,
      replayId: room.replayId,
      ...(room.thinkMs ? { thinkMs: room.thinkMs } : {}),
      ...(room.lastMoveAt !== undefined ? { lastMoveAt: room.lastMoveAt } : {}),
      ...(room.resultRecorded ? { resultRecorded: true } : {}),
      ...(room.choosing ? { choosing: room.choosing } : {}),
    };
    const file = this.file(room.id);
    writeFileSync(`${file}.tmp`, JSON.stringify(saved));
    renameSync(`${file}.tmp`, file);
  }

  remove(roomId: string): void {
    rmSync(this.file(roomId), { force: true });
  }

  private file(roomId: string): string {
    // Room ids come from our own alphabet, but never trust a path segment.
    return join(this.dir, `${roomId.replace(/[^A-Z0-9]/g, '')}.json`);
  }
}

/** Finished games kept in memory, the newest MEMORY_REPLAYS. Used in tests and when no data directory is set. */
export const MEMORY_REPLAYS = 500;
export class MemoryReplays {
  private records = new Map<string, MatchRecord>();
  save(record: MatchRecord): void {
    this.records.delete(record.id);
    this.records.set(record.id, record);
    for (const id of this.records.keys()) {
      if (this.records.size <= MEMORY_REPLAYS) break;
      this.records.delete(id);
    }
  }
  get(id: string): MatchRecord | null {
    return this.records.get(id) ?? null;
  }
}

/** How long a finished online game stays watchable. */
export const REPLAY_EXPIRY_MS = 180 * 24 * 60 * 60 * 1000;

/** One JSON file per finished game (#274), next to the rooms. Old ones are cleared out. */
export class FileReplays {
  constructor(
    private readonly dir: string,
    private readonly now: () => number = Date.now,
  ) {
    mkdirSync(dir, { recursive: true });
  }

  save(record: MatchRecord): void {
    const file = this.file(record.id);
    writeFileSync(`${file}.tmp`, JSON.stringify(record));
    renameSync(`${file}.tmp`, file);
  }

  get(id: string): MatchRecord | null {
    try {
      const record: unknown = JSON.parse(readFileSync(this.file(id), 'utf8'));
      return isMatchRecord(record) ? record : null;
    } catch {
      return null;
    }
  }

  /** Removes replays older than REPLAY_EXPIRY_MS. */
  prune(): void {
    const cutoff = this.now() - REPLAY_EXPIRY_MS;
    for (const name of readdirSync(this.dir)) {
      const file = join(this.dir, name);
      try {
        if (statSync(file).mtimeMs < cutoff) rmSync(file, { force: true });
      } catch {
        // Gone already.
      }
    }
  }

  private file(id: string): string {
    return join(this.dir, `${id.replace(/[^A-Za-z0-9_-]/g, '')}.json`);
  }
}

/** Where 2v1 rooms (#256) are kept between server restarts. */
export interface TeamRoomStore {
  loadAll(): TeamRoom[];
  save(room: TeamRoom): void;
  remove(roomId: string): void;
}

/** Keeps nothing. Used in tests and when no data directory is set. */
export class MemoryTeamStore implements TeamRoomStore {
  loadAll(): TeamRoom[] {
    return [];
  }
  save(): void {}
  remove(): void {}
}

interface SavedTeamRoom {
  id: string;
  state: WireGameState | null;
  seats: Partial<Record<TeamSeat, { token: string; player?: Player; skins?: SkinChoice }>>;
  draft: TeamDraft | null;
  chat: ChatMessage[];
  seed: number;
  updatedAt: number;
  achievementsRecorded?: boolean;
}

/** One JSON file per 2v1 room, in its own folder. Writes go to a temp file first, then rename. */
export class FileTeamStore implements TeamRoomStore {
  constructor(private readonly dir: string) {
    mkdirSync(dir, { recursive: true });
  }

  private file(roomId: string): string {
    return join(this.dir, `${roomId.replace(/[^A-Z0-9]/gi, '')}.json`);
  }

  loadAll(): TeamRoom[] {
    const rooms: TeamRoom[] = [];
    for (const name of readdirSync(this.dir)) {
      if (!name.endsWith('.json')) continue;
      try {
        const saved = JSON.parse(readFileSync(join(this.dir, name), 'utf8')) as SavedTeamRoom;
        if (typeof saved.id !== 'string' || !saved.seats) continue;
        rooms.push({
          id: saved.id,
          state: saved.state ? fromWire(saved.state) : null,
          // Nobody is connected right after a restart.
          seats: Object.fromEntries(
            Object.entries(saved.seats).map(([seat, holder]) => [
              seat,
              {
                token: holder!.token,
                connected: false,
                ...(holder!.player ? { player: holder!.player } : {}),
                ...(holder!.skins ? { skins: restoredSkins(holder!.skins, holder!.player) } : {}),
              },
            ]),
          ),
          draft: saved.draft ?? null,
          chat: saved.chat ?? [],
          seed: saved.seed,
          updatedAt: saved.updatedAt,
          ...(saved.achievementsRecorded ? { achievementsRecorded: true } : {}),
        });
      } catch {
        // A damaged file loses one game, not the whole server.
      }
    }
    return rooms;
  }

  save(room: TeamRoom): void {
    const saved: SavedTeamRoom = {
      id: room.id,
      state: room.state ? toWire(room.state) : null,
      seats: Object.fromEntries(
        Object.entries(room.seats).map(([seat, holder]) => [
          seat,
          { token: holder!.token, ...(holder!.player ? { player: holder!.player } : {}), ...(holder!.skins ? { skins: holder!.skins } : {}) },
        ]),
      ),
      draft: room.draft,
      chat: room.chat,
      seed: room.seed,
      updatedAt: room.updatedAt,
      ...(room.achievementsRecorded ? { achievementsRecorded: true } : {}),
    };
    const file = this.file(room.id);
    writeFileSync(`${file}.tmp`, JSON.stringify(saved));
    renameSync(`${file}.tmp`, file);
  }

  remove(roomId: string): void {
    rmSync(this.file(roomId), { force: true });
  }
}

/** A restored seat's skins. A guest's show starter items only, as when they were sent (guestOwned.ts). */
function restoredSkins(raw: unknown, player: unknown) {
  const skins = normalizeSkins(raw);
  return player ? skins : ownedSkins(skins, GUEST_OWNED);
}
