// Run with Node, Inkscape and ImageMagick after changing roost.svg.
// Android may crop anything outside the central 80% circle on maskable icons.
const { readFileSync } = require('node:fs');
const { execFileSync } = require('node:child_process');
const { resolve } = require('node:path');
const art = readFileSync(resolve(__dirname, 'roost.svg'), 'utf8');
const folder = resolve(__dirname, '../../public');
function render(width, name, maskable = false) {
  const input = maskable ? art.replace('id="emblem"', 'transform="translate(46.08,46.08) scale(.82)"') : art;
  execFileSync(
    'inkscape',
    ['--pipe', '--export-type=png', '--export-width=' + width, '--export-filename=' + name],
    { input, cwd: folder },
  );
  if (width >= 128)
    execFileSync('convert', [name, '-strip', '+dither', '-colors', '256', 'PNG8:' + name], { cwd: folder });
}
render(512, 'icons/icon-512.png');
render(512, 'icons/icon-512-maskable.png', true);
render(192, 'icons/icon-192.png');
render(180, 'apple-touch-icon.png');
for (const width of [16, 32]) render(width, 'icons/favicon-' + width + '.png');
execFileSync('convert', ['icons/icon-192.png', '-define', 'icon:auto-resize=48,32,16', 'favicon.ico'], {
  cwd: folder,
});
