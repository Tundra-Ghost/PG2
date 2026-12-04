import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { createPlayerStats } from './playerStats';
import { backfillStats } from './statsBackfill';
import { FileReplays } from './store';

/**
 * Player stats upkeep (docs/stats/catalog.md).
 *   pnpm --filter @pigeon-chess/server stats backfill --dry-run   count what a backfill would add, write nothing
 *   pnpm --filter @pigeon-chess/server stats backfill             add old games to everyone's stats
 * On Fly: fly ssh console -C "pnpm --filter @pigeon-chess/server stats backfill --dry-run"
 * Safe to run again: each game is counted once. Run it when traffic is low: it shares the
 * server's small machine, and writes in short batches the live server waits on.
 */
const dbPath = process.env.DB_PATH;
const dataDir = process.env.DATA_DIR;
if (!dbPath) {
  console.error('Set DB_PATH to the accounts database (on Fly it is already set).');
  process.exit(1);
}
const [command, ...flags] = process.argv.slice(2);
if (command !== 'backfill') {
  console.error('Usage: stats backfill [--dry-run]');
  process.exit(1);
}
const dryRun = flags.includes('--dry-run');
const db = new DatabaseSync(dbPath);
// The live server writes to the same file: wait for it rather than fail.
db.exec('PRAGMA busy_timeout = 10000');
const replays = dataDir ? new FileReplays(join(dataDir, 'replays')) : { get: () => null };
if (!dataDir) console.warn('DATA_DIR is not set: no replays, so old games get results only.');
const stats = dryRun ? null : createPlayerStats(db);
const summary = backfillStats(db, replays, stats, { dryRun, log: line => console.log(line) });
for (const problem of summary.mismatches) console.log(`Mismatch: ${problem}`);
db.close();
