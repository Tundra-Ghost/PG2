import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { it } from 'vitest';
import '../src/modifiers/index';
import { exportVectors } from '../src/vectors/export';

/**
 * Conformance vector export for the Godot port (docs/godot/06-testing-ci-and-migration.md 6.2).
 * Run with `pnpm --filter @pigeon-chess/game-core vectors`. Settings come from
 * the environment: PG2_VECTORS_OUT (default packages/game-core/vectors),
 * VECTORS_PLAIN_GAMES, VECTORS_GAMES_PER_CARD, VECTORS_MAX_PLIES,
 * VECTORS_CARDS (comma-separated ids), VECTORS_COMMIT, VECTORS_GZIP=1 (write
 * game files as .json.gz; the full set is about 180 MB as plain JSON).
 * The same run replays the test suite; its recordVector calls fill card_cases/
 * and scripts/vectors-setup.ts adds them to manifest.json at the end.
 */
export const VECTORS_OUT = process.env.PG2_VECTORS_OUT ?? resolve(__dirname, '../vectors');

function gitCommit(): string {
  try {
    return execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

it('exports the conformance vectors', () => {
  const env = process.env;
  const num = (name: string) => (env[name] ? Number(env[name]) : undefined);
  const out = VECTORS_OUT;
  // Clear the last export, but keep card_cases/: the tests write it in this same run.
  for (const entry of safeList(out)) if (entry !== 'card_cases') rmSync(join(out, entry), { recursive: true, force: true });
  const manifest = exportVectors({
    commit: env.VECTORS_COMMIT ?? gitCommit(),
    plainGames: num('VECTORS_PLAIN_GAMES'),
    gamesPerCard: num('VECTORS_GAMES_PER_CARD'),
    maxPlies: num('VECTORS_MAX_PLIES'),
    cards: env.VECTORS_CARDS ? env.VECTORS_CARDS.split(',') : undefined,
  }, (file, data) => {
    const gzip = env.VECTORS_GZIP === '1' && file.startsWith('game/');
    const path = join(out, gzip ? `${file}.gz` : file);
    mkdirSync(dirname(path), { recursive: true });
    const text = `${JSON.stringify(data)}\n`;
    writeFileSync(path, gzip ? gzipSync(text) : text);
  });
  if (env.VECTORS_GZIP === '1') manifest.files = manifest.files.map(f => (f.startsWith('game/') ? `${f}.gz` : f));
  writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  process.stdout.write(`vectors: ${JSON.stringify(manifest.counts)}\n`);
});

function safeList(dir: string): string[] {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
}
