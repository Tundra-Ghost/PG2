import { readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * Global setup for the vector export: picks the output folder for every
 * worker, clears old card cases, and at the end adds the card cases the
 * tests wrote to manifest.json.
 */
export default function setup() {
  const out = process.env.PG2_VECTORS_OUT ?? resolve(__dirname, '../vectors');
  process.env.PG2_VECTORS_OUT = out;
  rmSync(join(out, 'card_cases'), { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  return () => {
    const path = join(out, 'manifest.json');
    let manifest: { counts: Record<string, number>; files: string[] };
    try {
      manifest = JSON.parse(readFileSync(path, 'utf8'));
    } catch {
      return;
    }
    let cases: string[] = [];
    try {
      cases = readdirSync(join(out, 'card_cases')).filter(f => f.endsWith('.json')).sort();
    } catch {
      // No test recorded a case.
    }
    manifest.counts.card_case = cases.length;
    manifest.files = [...manifest.files.filter(f => !f.startsWith('card_cases/')), ...cases.map(f => `card_cases/${f}`)];
    writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`);
  };
}
