// Bundles the server to plain JavaScript for production (Dockerfile).
// Running the TypeScript through tsx at start used about 165 MB of the 256 MB machine; the bundle uses about 100 MB.
// Source maps are written but not loaded (--enable-source-maps would add about 30 MB).
// Workspace code (game-core) is bundled in; installed packages stay external.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const external = Object.entries(pkg.dependencies ?? {})
  .filter(([, version]) => !String(version).startsWith('workspace:'))
  .flatMap(([name]) => [name, `${name}/*`]);

await build({
  entryPoints: ['src/main.ts', 'src/botWorker.ts'],
  // `node build.mjs <folder>` builds somewhere else (the bundle test).
  outdir: process.argv[2] ?? 'dist',
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  external,
  sourcemap: true,
  // Bundled CommonJS code may still call require.
  banner: { js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);" },
  logLevel: 'warning',
});
console.log(`server built to ${process.argv[2] ?? 'dist'}/`);
