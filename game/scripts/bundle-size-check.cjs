#!/usr/bin/env node
/**
 * Fails when the main script (the entry chunk index.html loads first) grows past the limit.
 * The menu waits for this file, so it sets how fast the app starts (docs/performance.md).
 * Run after a build: pnpm --filter @pigeon-chess/web build && node game/scripts/bundle-size-check.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const LIMIT_KB = Number(process.env.MAIN_SCRIPT_LIMIT_KB || 650);
const DIST = path.resolve(__dirname, '..', 'dist');
const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const entry = /<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"/.exec(html);
if (!entry) {
  console.error('Main script: no module script found in game/dist/index.html. Run the build first.');
  process.exit(1);
}
const code = fs.readFileSync(path.join(DIST, entry[1]));
const kb = code.length / 1024;
const gzipKb = zlib.gzipSync(code).length / 1024;
const line = `Main script ${entry[1]}: ${kb.toFixed(0)} KB (${gzipKb.toFixed(0)} KB gzip), limit ${LIMIT_KB} KB.`;
if (kb > LIMIT_KB) {
  console.error(`${line}\nToo big. Load the new code on demand (React.lazy or import()), or see docs/performance.md for how to find what grew.`);
  process.exit(1);
}
console.log(line);
