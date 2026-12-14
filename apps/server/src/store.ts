import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync, writeSync } from 'node:fs';
import { basename, join } from 'node:path';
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
  type MasteryGainView,
  type DrawDecline,
} from '@pigeon-chess/game-core';
import type { Player, Room } from './rooms';
import { restoredGain } from './masteryGains';
import { diskSpace, REPLAY_RESERVE_BYTES, type DiskSpace } from './disk';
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
  /** Moves a saved room that cannot be played aside, so it is kept but no longer loaded. */
  quarantine?(roomId: string, error: unknown): void;
  /** Saved rooms that failed to load, newest first. */
  quarantined?(): QuarantinedRoom[];
}

/** A saved room that failed to load. Its file is kept in the quarantine folder, never deleted. */
export interface QuarantinedRoom {
  roomId: string;
  /** Full path of the kept file on the server. */
  path: string;
  /** The rooms folder to move it back into once the cause is fixed. */
  restoreTo: string;
  /** Last time the game was saved (ms since epoch). */
  savedAt: number;
  error: string;
}

/**
 * Writes a whole file or nothing. The text goes to a temp file next to it (named with this
 * process id, so two servers sharing the folder during a deploy never clash), is flushed to the
 * disk (fsync), then renamed over the old file. A crash or restart mid-write leaves the old file
 * whole. On failure the temp file is removed and the original error is thrown.
 * The folder itself is not flushed: that would double the cost of every move, and the rename is
 * kept by the volume unless the whole machine loses power at that instant.
 */
export function writeFileAtomic(file: string, text: string): void {
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    const fd = openSync(tmp, 'w');
    let failed = true;
    try {
      const data = Buffer.from(text, 'utf8');
      let written = 0;
      while (written < data.length) written += writeSync(fd, data, written, data.length - written);
      fsyncSync(fd);
      failed = false;
    } finally {
      try {
        closeSync(fd);
      } catch (closeError) {
        // A close error matters only when the write itself went fine.
        if (!failed) throw closeError;
      }
    }
    renameSync(tmp, file);
  } catch (error) {
    try {
      rmSync(tmp, { force: true });
    } catch {
      // Keep the original error.
    }
    throw error;
  }
}

/** A temp file a cut-off write left, as `<id>.json.<pid>.tmp` (or `<id>.json.tmp` from older servers). */
const TEMP_FILE = /^(.+\.json)(?:\.\d+)?\.tmp$/;

/**
 * Before loading, settles temp files left by a crash. One that holds a whole save is the newest
 * state of its room, so it replaces the room's file. One with no room file is moved into place even
 * when damaged, so loading quarantines it rather than losing it. Any other is a cut-off write of a
 * room whose last whole save is already there, and is removed. Never throws: a temp file that
 * cannot be handled is logged and left alone.
 */
function settleTempFiles(dir: string, kind: string): void {
  for (const name of readdirSync(dir)) {
    const match = TEMP_FILE.exec(name);
    if (!match) continue;
    const tmp = join(dir, name);
    const file = join(dir, match[1]!);
    try {
      if (!statSync(tmp).isFile()) continue;
      let whole = false;
      try {
        const parsed = JSON.parse(readFileSync(tmp, 'utf8')) as { id?: unknown };
        whole = typeof parsed?.id === 'string';
      } catch {
        // Cut off mid-write.
      }
      if (whole || !existsSync(file)) {
        renameSync(tmp, file);
        console.warn(`[store] ${kind} save ${name} was cut off by a restart; ${whole ? 'it was whole and' : 'it'} now replaces ${match[1]}`);
      } else {
        rmSync(tmp, { force: true });
      }
    } catch (error) {
      console.error(`[store] could not settle the leftover ${kind} temp file ${name}: ${errorText(error)}`);
    }
  }
}

/** The folder, inside a store's folder, where rooms that fail to load are kept. */
export const QUARANTINE_DIR = 'quarantine';

const errorText = (error: unknown) => (error instanceof Error ? error.stack ?? error.message : String(error));

/**
 * Moves one room file into `dir/quarantine` and writes why next to it. Loud on purpose:
 * a game that vanishes quietly is the worst way to lose it (a lost friend game, Dec 2026).
 */
function quarantineFile(dir: string, name: string, error: unknown, kind: string): void {
  const from = join(dir, name);
  const qdir = join(dir, QUARANTINE_DIR);
  try {
    mkdirSync(qdir, { recursive: true });
    let to = join(qdir, name);
    if (existsSync(to)) to = join(qdir, `${name.replace(/\.json$/, '')}-${Date.now()}.json`);
    renameSync(from, to);
    console.error(`[store] ${kind} ${name} failed to load and was moved to ${to}. Restore: mv -n ${to} ${join(dir, name)} then restart. Cause: ${errorText(error)}`);
    try {
      writeFileSync(`${to}.error.txt`, `${new Date().toISOString()}\n${errorText(error)}\n`);
    } catch {
      // The file is kept; only the note is missing.
    }
  } catch (moveError) {
    // Could not move it: leave it where it is, still loud.
    console.error(`[store] ${kind} ${name} failed to load (${errorText(error)}) and could not be moved aside: ${errorText(moveError)}`);
  }
}

function listQuarantine(dir: string): QuarantinedRoom[] {
  const qdir = join(dir, QUARANTINE_DIR);
  let names: string[];
  try {
    names = readdirSync(qdir);
  } catch {
    return [];
  }
  const rooms: QuarantinedRoom[] = [];
  for (const name of names) {
    if (!name.endsWith('.json')) continue;
    const path = join(qdir, name);
    let error = '';
    try {
      error = readFileSync(`${path}.error.txt`, 'utf8').trim();
    } catch {
      // No note: moved in by hand.
    }
    let savedAt = 0;
    try {
      savedAt = statSync(path).mtimeMs;
    } catch {
      continue;
    }
    const roomId = name.replace(/\.json$/, '').replace(/-\d+$/, '');
    rooms.push({ roomId, path, restoreTo: join(dir, `${roomId}.json`), savedAt, error });
  }
  return rooms.sort((a, b) => b.savedAt - a.savedAt);
}

/** Throws unless a parsed save has the parts every room needs. */
function checkSaved(saved: unknown, kind: 'room' | 'team'): void {
  const s = saved as { id?: unknown; state?: { pieces?: unknown; tiles?: unknown } | null; seats?: unknown };
  if (!s || typeof s !== 'object') throw new Error('not an object');
  if (typeof s.id !== 'string' || !s.id) throw new Error('no room id');
  if (!s.seats || typeof s.seats !== 'object') throw new Error('no seats');
  if (kind === 'team' && s.state === null) return;
  if (!s.state || typeof s.state !== 'object') throw new Error('no game state');
  if (!Array.isArray(s.state.pieces)) throw new Error('state.pieces is not a list');
  if (!Array.isArray(s.state.tiles)) throw new Error('state.tiles is not a list');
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
  seats: Partial<Record<Color, { token: string; player?: Player; skins?: SkinChoice; upgraded?: boolean; mastery?: Record<string, number>; masteryGain?: MasteryGainView }>>;
  /** A Quirk start choice still being made (rooms.ts Room.choosing). */
  choosing?: Room['choosing'];
  drawOffer: Color | null;
  /** Missing in saves from before #1206. */
  drawDeclines?: DrawDecline[];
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
  clockLog?: Room['clockLog'];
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
    settleTempFiles(this.dir, 'room');
    for (const name of readdirSync(this.dir)) {
      if (!name.endsWith('.json')) continue;
      try {
        const saved = JSON.parse(readFileSync(join(this.dir, name), 'utf8')) as SavedRoom;
        checkSaved(saved, 'room');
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
                // The result card's Card Mastery (#990) still shows after a restart.
                ...(restoredGain(seat!.masteryGain) ? { masteryGain: restoredGain(seat!.masteryGain) } : {}),
              },
            ]),
          ),
          drawOffer: saved.drawOffer,
          ...(Array.isArray(saved.drawDeclines) ? { drawDeclines: saved.drawDeclines } : {}),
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
          ...(Array.isArray(saved.clockLog) ? { clockLog: saved.clockLog } : {}),
          ...(typeof saved.startedAt === 'number' ? { startedAt: saved.startedAt } : {}),
          ...(typeof saved.replayId === 'string' ? { replayId: saved.replayId } : {}),
          ...(saved.thinkMs && typeof saved.thinkMs === 'object' ? { thinkMs: saved.thinkMs } : {}),
          ...(typeof saved.lastMoveAt === 'number' ? { lastMoveAt: saved.lastMoveAt } : {}),
          ...(saved.resultRecorded === true ? { resultRecorded: true } : {}),
          ...(validChoosing(saved.choosing) ? { choosing: { relics: { white: [...(saved.choosing.relics.white ?? [])], black: [...(saved.choosing.relics.black ?? [])] } } } : {}),
        });
      } catch (error) {
        // A damaged file costs one game, not the whole server. It is kept aside, never deleted.
        quarantineFile(this.dir, name, error, 'room');
      }
    }
    console.log(`[store] loaded ${rooms.length} rooms from ${this.dir}`);
    return rooms;
  }

  quarantine(roomId: string, error: unknown): void {
    quarantineFile(this.dir, basename(this.file(roomId)), error, 'room');
  }

  quarantined(): QuarantinedRoom[] {
    return listQuarantine(this.dir);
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
            ...(seat!.masteryGain ? { masteryGain: seat!.masteryGain } : {}),
          },
        ]),
      ),
      drawOffer: room.drawOffer,
      ...(room.drawDeclines?.length ? { drawDeclines: room.drawDeclines } : {}),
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
      ...(room.clockLog ? { clockLog: room.clockLog } : {}),
      startedAt: room.startedAt,
      replayId: room.replayId,
      ...(room.thinkMs ? { thinkMs: room.thinkMs } : {}),
      ...(room.lastMoveAt !== undefined ? { lastMoveAt: room.lastMoveAt } : {}),
      ...(room.resultRecorded ? { resultRecorded: true } : {}),
      ...(room.choosing ? { choosing: room.choosing } : {}),
    };
    const file = this.file(room.id);
    try {
      writeFileAtomic(file, JSON.stringify(saved));
    } catch (error) {
      // A full disk must not break the move that was just played; the game goes on in memory.
      console.error(`[store] could not save room ${room.id}: ${errorText(error)}`);
    }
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
    /** Free space on the volume. Replays never eat into REPLAY_RESERVE_BYTES, which live game saves need. */
    private readonly space: () => DiskSpace = () => diskSpace(dir),
    private readonly reserveBytes: number = REPLAY_RESERVE_BYTES,
  ) {
    mkdirSync(dir, { recursive: true });
  }

  /**
   * Frees space for a replay by removing the oldest replays while the volume is below its
   * reserve. False when that is not enough: the replay is then skipped, never a room save.
   */
  private makeRoom(): boolean {
    let free: number;
    try {
      free = this.space().freeBytes;
    } catch {
      return true;
    }
    if (free >= this.reserveBytes) return true;
    const files = readdirSync(this.dir)
      .filter(name => name.endsWith('.json'))
      .map(name => {
        try {
          const st = statSync(join(this.dir, name));
          return { name, size: st.size, at: st.mtimeMs };
        } catch {
          return null;
        }
      })
      .filter((f): f is { name: string; size: number; at: number } => f !== null)
      .sort((a, b) => a.at - b.at);
    const replayBytes = files.reduce((sum, f) => sum + f.size, 0);
    if (free + replayBytes < this.reserveBytes) {
      // Something else filled the disk: removing every replay would not help, so keep them.
      console.warn('[disk] volume nearly full and not because of replays: replay skipped, none removed. See the admin Overview.');
      return false;
    }
    let removed = 0;
    for (const file of files) {
      if (free >= this.reserveBytes) break;
      rmSync(join(this.dir, file.name), { force: true });
      free += file.size;
      removed += 1;
    }
    if (removed > 0) console.warn(`[disk] volume nearly full: removed the ${removed} oldest replays to keep room for live games`);
    return free >= this.reserveBytes;
  }

  save(record: MatchRecord): void {
    if (!this.makeRoom()) throw new Error('disk nearly full: replay skipped to keep room for live games');
    const file = this.file(record.id);
    writeFileAtomic(file, JSON.stringify(record));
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
  /** Saved 2v1 rooms that failed to load, newest first. */
  quarantined?(): QuarantinedRoom[];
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
  seats: Partial<Record<TeamSeat, { token: string; player?: Player; skins?: SkinChoice; masteryGain?: MasteryGainView }>>;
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
    settleTempFiles(this.dir, '2v1 room');
    for (const name of readdirSync(this.dir)) {
      if (!name.endsWith('.json')) continue;
      try {
        const saved = JSON.parse(readFileSync(join(this.dir, name), 'utf8')) as SavedTeamRoom;
        checkSaved(saved, 'team');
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
                ...(restoredGain(holder!.masteryGain) ? { masteryGain: restoredGain(holder!.masteryGain) } : {}),
              },
            ]),
          ),
          draft: saved.draft ?? null,
          chat: saved.chat ?? [],
          seed: saved.seed,
          updatedAt: saved.updatedAt,
          ...(saved.achievementsRecorded ? { achievementsRecorded: true } : {}),
        });
      } catch (error) {
        quarantineFile(this.dir, name, error, '2v1 room');
      }
    }
    return rooms;
  }

  quarantined(): QuarantinedRoom[] {
    return listQuarantine(this.dir);
  }

  save(room: TeamRoom): void {
    const saved: SavedTeamRoom = {
      id: room.id,
      state: room.state ? toWire(room.state) : null,
      seats: Object.fromEntries(
        Object.entries(room.seats).map(([seat, holder]) => [
          seat,
          {
            token: holder!.token,
            ...(holder!.player ? { player: holder!.player } : {}),
            ...(holder!.skins ? { skins: holder!.skins } : {}),
            ...(holder!.masteryGain ? { masteryGain: holder!.masteryGain } : {}),
          },
        ]),
      ),
      draft: room.draft,
      chat: room.chat,
      seed: room.seed,
      updatedAt: room.updatedAt,
      ...(room.achievementsRecorded ? { achievementsRecorded: true } : {}),
    };
    const file = this.file(room.id);
    try {
      writeFileAtomic(file, JSON.stringify(saved));
    } catch (error) {
      console.error(`[store] could not save 2v1 room ${room.id}: ${errorText(error)}`);
    }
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
