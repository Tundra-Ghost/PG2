// Run only on the playtest output copy. GitHub Pages has one global 404;
// provide a real index for every beta route so refresh never opens stable.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.argv[2]);
const file = (name) => path.join(root, name);
const read = (name) => fs.readFileSync(file(name), 'utf8');
const write = (name, body) => fs.writeFileSync(file(name), body);
const html = read('index.html');
const main = html.match(/src="\.\/(assets\/index-[\w-]+\.js)"/)?.[1];
if (!main || !read(main).includes('winter-preview/')) throw Error('Expected VITE_ROOST_BETA=1 build');
const shell = html
  .replace(
    '<head>',
    '<head>\n<meta name="robots" content="noindex,nofollow">\n<meta http-equiv="Content-Security-Policy" content="connect-src \'self\' blob: data:">',
  )
  .replace('<title>Pigeon Chess</title>', '<title>The Winter Crown · Pigeon Chess playtest</title>');
write('index.html', shell);
const routes = fs
  .readFileSync(path.join(__dirname, '../src/routes.ts'), 'utf8')
  .split('const PATHS:')[1]
  .split('};')[0];
const paths = Array.from(routes.matchAll(/:\s*'([a-z0-9-]+)'/g), (m) => m[1]);
if (!paths.includes('story')) throw Error('Missing campaign route');
for (const route of paths) {
  fs.mkdirSync(file(route), { recursive: true });
  write(route + '/index.html', shell);
}
write(
  'sw.js',
  read('sw.js')
    .replaceAll('pigeon-offline-v1', 'winter-beta-offline-v1')
    .replaceAll('pigeon-fonts-v1', 'winter-beta-fonts-v1'),
);
const manifest = JSON.parse(read('site.webmanifest'));
write(
  'site.webmanifest',
  JSON.stringify({ ...manifest, name: 'The Winter Crown · Playtest', short_name: 'Winter Crown', id: './' }),
);

// Archive the guest game only. This file is never part of the offline precache.
require('./portable-beta.cjs')(root, html);
