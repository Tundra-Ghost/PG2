import { defineConfig, type Plugin } from 'vite';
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

export default defineConfig({
  plugins: [react(), versionFile],
  base: './', // Relative, so the build works at any address (pigeonchess.app/play, github.io)
  define: { __BUILD_INFO__: JSON.stringify(BUILD) },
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
          if (/node_modules\/(socket\.io-client|socket\.io-parser|engine\.io-client|engine\.io-parser|@socket\.io)\//.test(id)) return 'socket';
          return undefined;
        },
      },
    },
  },
});
