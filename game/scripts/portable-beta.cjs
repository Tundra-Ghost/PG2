// The guest build can also be extracted and opened as a single HTML file.
// Emit this after Vite and the offline manifest so the web game never fetches
// a duplicate copy during installation. The Pages runner includes zip.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const { gzipSync } = require('node:zlib');
const assert = require('node:assert/strict');

const mime = {
  '.mp3': 'audio/mpeg',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.js': 'text/javascript',
};

function pack(root, html) {
  const entry = html.match(/src="\.\/assets\/(index-[\w-]+\.js)"/)?.[1];
  const styles = [];
  const modules = {};
  const files = {};
  const references = new Set();
  for (const folder of ['assets', 'sounds']) {
    const dir = path.join(root, folder);
    for (const name of fs.readdirSync(dir).sort()) {
      const ext = path.extname(name);
      const source = fs.readFileSync(path.join(dir, name));
      if (ext === '.css') {
        const css = source.toString().replace(/url\(\.\/([\w.-]+)\)/g, (_, key) => {
          references.add(key);
          return 'url(file:' + key + ')';
        });
        if (name.startsWith('index-')) styles.unshift(css);
        else styles.push(css);
      } else if (ext === '.js' && !name.startsWith('botWorker-')) {
        let code = source.toString();
        // Preload links are unnecessary. The modules below import one another
        // through an import map, including circular and lazy dependencies.
        code = code.replace(/^const __vite__mapDeps=[^\n]+\n/, 'const __vite__mapDeps=()=>[];\n');
        code = code.replace(/new URL\("(?:\.\/)?([\w.-]+)",import.meta.url\)\.href/g, (_, key) => {
          references.add(key);
          return 'globalThis.gameFiles[' + JSON.stringify(key) + ']';
        });
        modules['game/' + name] = code
          .replace(/"\.\/([\w.-]+\.js)"/g, '"game/$1"')
          .replace(/\x60\$\{[\w$]+\}\/sounds\/\$\{([\w$]+)\}\x60/g, ' globalThis.gameFiles[$1]')
          .replaceAll('window.history.pushState(', 'globalThis.gamePush(')
          .replaceAll('window.history.replaceState(', 'globalThis.gameReplace(')
          .replaceAll('window.location.pathname', "(window.location.hash.slice(1).split('?')[0]||'/')")
          .replace(/"serviceWorker"\s*in navigator/g, 'false');
      } else {
        assert(mime[ext] && !files[name], 'Unexpected asset ' + name);
        files[name] = [mime[ext], source.toString('base64')];
      }
    }
  }
  assert(modules['game/' + entry]?.includes('winter-preview/'), 'Expected a guest build');
  for (const name of references) assert(files[name], 'Missing ' + name);
  const code = Object.values(modules).join('\n');
  assert(code.includes(' globalThis.gameFiles[') && !code.includes('/sounds/$'), 'Music lookup changed');
  for (const [, dep] of code.matchAll(/"(game\/[\w.-]+\.js)"/g)) assert(modules[dep], 'Missing ' + dep);
  return gzipSync(JSON.stringify([entry, files, styles, modules]), { level: 6 }).toString('base64');
}

// Serialised into the HTML. No filesystem reads or HTTP server in the player.
async function launch(payload) {
  try {
    const data = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0));
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    const [entry, resources, styles, sources] = await new Response(stream).json();
    const files = (globalThis.gameFiles = {});
    for (const method of ['push', 'replace']) {
      globalThis[method === 'push' ? 'gamePush' : 'gameReplace'] = (state, title, url) => {
        try {
          history[method + 'State'](state, '', '#' + url);
        } catch {
          /* Restricted file viewer. */
        }
      };
    }
    for (const [name, [type, encoded]] of Object.entries(resources)) {
      const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
      files[name] = URL.createObjectURL(new Blob([bytes], { type }));
    }
    for (const css of styles) {
      const style = document.createElement('style');
      style.textContent = css.replace(/url\(file:([\w.-]+)\)/g, (_, key) => 'url(' + files[key] + ')');
      document.head.appendChild(style);
    }
    const imports = {};
    for (const [name, source] of Object.entries(sources))
      imports[name] = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    const map = document.createElement('script');
    map.type = 'importmap';
    map.textContent = JSON.stringify({ imports });
    document.head.appendChild(map);
    await import('game/' + entry);
  } catch (error) {
    console.error(error);
    document.getElementById('root').textContent =
      'Extract the ZIP, then open the HTML in the latest Chrome or Edge. You can also play at pigeonchess.app/beta/play/';
  }
}

module.exports = function portable(root, html) {
  const bundle = pack(root, html);
  const version = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
  const csp =
    "default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; img-src blob: data:; font-src blob: data:; media-src blob: data:; connect-src blob: data:; worker-src blob:";
  const page = html
    .replace(/\s*<link [^>]+>|\s*<script type="module"[^>]+><\/script>/g, '')
    .replace(/url\('\.\/assets\/[^)]+\)/g, 'none')
    .replace('<head>', '<head><meta http-equiv="Content-Security-Policy" content="' + csp + '">')
    .replace('</body>', () => '<script>(' + launch.toString() + ')("' + bundle + '");</script></body>');
  const guide = [
    'PIGEON CHESS  /  RULE THE ROOST',
    'Guest playtest ' + version.commit + '  •  ' + version.builtAt.slice(0, 10),
    '',
    'Extract Pigeon-Chess.zip, then open Pigeon-Chess.html in current Chrome or Edge.',
    'On Android, use Files > Downloads > Extract. A preview cannot run the game.',
    'If you cannot open the HTML, play in Chrome at https://pigeonchess.app/beta/play/story/',
    '',
    'Rule the Roost > Journal > Practice > Basics introduces health, blasts and trains.',
    'In a campaign, draft three cards. Tap Log > Try a strike to preview damage.',
    'Standard chess in Play keeps normal captures.',
    '',
    'No server or account is needed for this file. Keep its name and location the same.',
    'Storage is separate from the web game. Some file viewers forget saves on close.',
    'Use Settings > Export save before moving the HTML or clearing browser data.',
  ].join('\r\n');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pigeon-guest-'));
  try {
    fs.writeFileSync(path.join(dir, 'Pigeon-Chess.html'), page);
    fs.writeFileSync(path.join(dir, 'READ-ME.txt'), guide);
    const archive = path.resolve(root, 'Pigeon-Chess.zip');
    execFileSync('zip', ['-X', '-q', '-6', '-T', archive, 'Pigeon-Chess.html', 'READ-ME.txt'], { cwd: dir });
    console.log('Standalone playtest', version.commit, fs.statSync(archive).size, 'bytes');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};
