import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { VECTOR_SINK } from '../src/vectors/record';

/** Setup file for the vector export: saves each recordVector case to card_cases/<name>.json. */
const out = process.env.PG2_VECTORS_OUT as string;
(globalThis as Record<string, unknown>)[VECTOR_SINK] = (vector: { name: string }) => {
  const dir = join(out, 'card_cases');
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${vector.name.replace(/[^a-zA-Z0-9_-]+/g, '_')}.json`);
  // The setup clears card_cases/ first, so an existing file means two tests share a name.
  if (existsSync(path)) throw new Error(`recordVector: the name "${vector.name}" is used twice`);
  writeFileSync(path, `${JSON.stringify(vector)}\n`);
};
