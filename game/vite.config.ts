import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { buildInfo } from '../scripts/build-info.mjs';

const BUILD = buildInfo();

/** Writes version.json next to index.html, so an open tab can tell a newer build was deployed. */
const versionFile: Plugin = {
  name: 'pigeon-version-json',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(BUILD) });
  },
};

/** Files the service worker leaves to the network: the page itself, the update check, music (fetched when played). */
const NOT_PRECACHED = /^(sw\.js|version\.json|index\.html|404\.html)$|\.map$|^sounds\/bgm-/;
/** The build files, relative to the output folder, for the service worker to keep (public/sw.js). */
export function precacheList(outDir: string): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else files.push(path.relative(outDir, full).split(path.sep).join('/'));
    }
  };
  walk(outDir);
  return files.filter(file => !NOT_PRECACHED.test(file)).sort();
}

/** Fills public/sw.js's file list once the build is written, so it can work offline. */
let outputDirectory = path.resolve(__dirname, 'dist');
const offlineList: Plugin = {
  name: 'pigeon-offline-list',
  apply: 'build',
  configResolved(config) {
    outputDirectory = path.resolve(config.root, config.build.outDir);
  },
  closeBundle() {
    const outDir = outputDirectory;
    const swPath = path.join(outDir, 'sw.js');
    if (!fs.existsSync(swPath)) return;
    const list = precacheList(outDir);
    const sizes = list.map(file => fs.statSync(path.join(outDir, file)).size);
    const build = `${BUILD.version}-${BUILD.commit}-${createHash('sha256').update(list.join('\n')).digest('hex').slice(0, 12)}`;
    const sw = fs.readFileSync(swPath, 'utf8');
    const filled = sw
      .replace('const PRECACHE = []; /* __PRECACHE__ */', `const PRECACHE = ${JSON.stringify(list)};`)
      .replace('const SIZES = []; /* __SIZES__ */', `const SIZES = ${JSON.stringify(sizes)};`)
      .replace("const BUILD = 'dev'; /* __BUILD__ */", `const BUILD = ${JSON.stringify(build)};`);
    if (
      !list.length ||
      !filled.includes(`const SIZES = ${JSON.stringify(sizes)};`) ||
      !filled.includes(`const PRECACHE = ${JSON.stringify(list)};`) ||
      !filled.includes(`const BUILD = ${JSON.stringify(build)};`)
    ) throw new Error('sw.js: missing list, sizes or build placeholder');
    fs.writeFileSync(swPath, filled);
  },
};

export default defineConfig({
  plugins: [react(), versionFile, offlineList],
  base: './', // Relative, so the build works at any address (pigeonchess.app/play, github.io)
  define: { __BUILD_INFO__: JSON.stringify(BUILD) },
  // Dev server: prepare both board renderers up front. Discovering Phaser after a draft or
  // three.js on entering the park would otherwise reload the page during the transition.
  optimizeDeps: { include: ['three', 'phaser'] },
  build: {
    // Portraits and sounds load as their own files, not as base64 in the main script:
    // they are about 230 KB the menu would otherwise parse before its first paint.
    assetsInlineLimit: (file: string) => (/\/assets\/(characters|sfx)\//.test(file) ? false : undefined),
    rollupOptions: {
      output: {
        // Libraries change rarely, so they get their own files and stay cached across deploys (#243).
        manualChunks(id) {
          // The server renderer is only for the online pigeon portrait: it rides in that lazy chunk.
          if (/node_modules\/react-dom\/(cjs\/react-dom-server|server)/.test(id)) return undefined;
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
          // three.js: only the 3D board (beta) loads it.
          if (/node_modules\/three\//.test(id)) return 'three';
          if (/node_modules\/(socket\.io-client|socket\.io-parser|engine\.io-client|engine\.io-parser|@socket\.io)\//.test(id)) return 'socket';
          return undefined;
        },
      },
    },
  },
});
