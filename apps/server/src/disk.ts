import { readdirSync, statfsSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Above this share of the volume used, the admin panel and the log warn. */
export const DISK_WARN_PCT = 80;
/**
 * Free space replays always leave for live game saves. When a new replay would cut into it,
 * the oldest replays are removed first; a replay is skipped before a room save ever fails.
 */
export const REPLAY_RESERVE_BYTES = 100 * 1024 * 1024;

export interface DiskSpace {
  totalBytes: number;
  /** Free space this server can write to (not counting blocks reserved for root). */
  freeBytes: number;
  /** Bytes in use, as `df` counts them. Left out: total minus free. */
  usedBytes?: number;
}

export interface DiskReport extends DiskSpace {
  usedBytes: number;
  usedPct: number;
  /** True at or above warnPct. */
  warn: boolean;
  warnPct: number;
  /** Bytes per part of the save data. `other` is the rest of the volume's used space. */
  parts: { rooms: number; quarantine: number; replays: number; team: number; database: number; other: number };
}

export interface DiskPaths {
  rooms: string;
  replays: string;
  team: string;
  /** The SQLite file. Its -wal and -shm files count too. */
  database?: string;
}

/** Free and total space of the volume holding `path`. */
export function diskSpace(path: string): DiskSpace {
  const s = statfsSync(path);
  return { totalBytes: s.blocks * s.bsize, freeBytes: s.bavail * s.bsize, usedBytes: (s.blocks - s.bfree) * s.bsize };
}

/** Bytes in a folder's files, and in its folders when `deep`. A missing folder is 0. */
export function folderBytes(dir: string, deep = false, skip: ReadonlySet<string> = new Set()): number {
  let total = 0;
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return 0;
  }
  for (const name of names) {
    if (skip.has(name)) continue;
    try {
      const st = statSync(join(dir, name));
      if (st.isFile()) total += st.size;
      else if (deep && st.isDirectory()) total += folderBytes(join(dir, name), true);
    } catch {
      // Gone already.
    }
  }
  return total;
}

function fileBytes(file: string): number {
  try {
    return statSync(file).size;
  } catch {
    return 0;
  }
}

/** How full the data volume is, and what fills it. Folder sizes are cached for a minute. */
export class DiskWatch {
  private parts: { at: number; value: Omit<DiskReport['parts'], 'other'> } | null = null;

  constructor(
    private readonly paths: DiskPaths,
    private readonly space: (path: string) => DiskSpace = diskSpace,
    private readonly now: () => number = Date.now,
  ) {}

  /** How full the volume is, from one statfs call: cheap enough for the health check. Never throws. */
  usage(): { usedPct: number; warn: boolean } | null {
    try {
      const { usedPct } = this.volume();
      return { usedPct, warn: usedPct >= DISK_WARN_PCT };
    } catch {
      return null;
    }
  }

  private volume() {
    const space = this.space(this.paths.rooms);
    const usedBytes = Math.max(0, space.usedBytes ?? space.totalBytes - space.freeBytes);
    // As `df` shows it: used out of what this server can use.
    const usable = usedBytes + space.freeBytes;
    const usedPct = usable > 0 ? Math.round((usedBytes / usable) * 1000) / 10 : 0;
    return { totalBytes: space.totalBytes, freeBytes: space.freeBytes, usedBytes, usedPct };
  }

  /** The full report, with the size of each part. Walks the folders at most once a minute. */
  report(): DiskReport {
    const { totalBytes, freeBytes, usedBytes, usedPct } = this.volume();
    if (!this.parts || this.now() - this.parts.at > 60_000) {
      const db = this.paths.database;
      this.parts = {
        at: this.now(),
        value: {
          // The rooms folder holds the replays and 2v1 folders: those are counted on their own.
          rooms: folderBytes(this.paths.rooms, false),
          quarantine: folderBytes(join(this.paths.rooms, 'quarantine'), false),
          replays: folderBytes(this.paths.replays),
          team: folderBytes(this.paths.team, true),
          database: db ? fileBytes(db) + fileBytes(`${db}-wal`) + fileBytes(`${db}-shm`) : 0,
        },
      };
    }
    const p = this.parts.value;
    const other = Math.max(0, usedBytes - p.rooms - p.quarantine - p.replays - p.team - p.database);
    return { totalBytes, freeBytes, usedBytes, usedPct, warn: usedPct >= DISK_WARN_PCT, warnPct: DISK_WARN_PCT, parts: { ...p, other } };
  }

  /** Logs a warning when the volume is past DISK_WARN_PCT. Returns the report. */
  check(): DiskReport | null {
    try {
      const report = this.report();
      if (report.warn) {
        const mb = (n: number) => `${Math.round(n / 1024 / 1024)} MB`;
        console.warn(
          `[disk] data volume ${report.usedPct}% full (${mb(report.freeBytes)} free of ${mb(report.totalBytes)}): ` +
            `rooms ${mb(report.parts.rooms)}, replays ${mb(report.parts.replays)}, 2v1 ${mb(report.parts.team)}, ` +
            `database ${mb(report.parts.database)}. Grow it: fly volumes extend <volume id> -s 3 -a pigeon-chess-server`,
        );
      }
      return report;
    } catch (error) {
      console.error('[disk] could not read the data volume', error);
      return null;
    }
  }
}
