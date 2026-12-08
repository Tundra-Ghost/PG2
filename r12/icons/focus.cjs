const { chromium } = require('playwright');
const fs = require('fs');
const cards = Object.fromEntries(JSON.parse(fs.readFileSync('cards.json', 'utf8')).map(c => [c.id, c]));
const CAT = { A: '#e8a23a', B: '#c0392b', C: '#3a9de8', D: '#7c3ae8', E: '#3ae87c' };
const rows = [
  ['MOD-D001', 'MOD-C001', 'Two heavy hatched discs: blobs at 22px, 0.79 alike'],
  ['MOD-C001', 'MOD-D001', 'A crossed-out bird in a disc reads as "forbidden"'],
  ['MOD-A005', 'MOD-A003', 'Densest Board icon (32%): hatched square is a smudge at 22px'],
  ['MOD-A019', 'MOD-E021', 'Ring round a pawn: also Respawn and This Is Necessary (0.73)'],
  ['MOD-B003', 'MOD-C015', 'One bare curved arrow (9% ink): faint, and close to Ctrl+Z'],
  ['MOD-B005', 'MOD-B013', 'A plain page: generic, 0.79 alike Death And Taxes, near Poker Face'],
  ['MOD-D011', 'MOD-D018', 'Scattered marks (10% ink): reads as noise, not footprints'],
  ['MOD-E004', 'MOD-E010', 'Tall single piece: 0.74 alike Holy Knight'],
];
const ic = (c, sz, bg, col) => `<span style="display:inline-block;padding:6px;border-radius:4px;background:${bg};color:${col}"><span style="display:block;width:${sz}px;height:${sz}px">${c.svg.replace('<svg', '<svg width="100%" height="100%"')}</span></span>`;
const set = c => `${ic(c, 34, `color-mix(in srgb,${CAT[c.cat]} 12%,#f6efe2)`, `color-mix(in srgb,${CAT[c.cat]} 45%,#0b1726)`)} ${ic(c, 22, '#10243b', CAT[c.cat])} ${ic(c, 28, '#f4f7fb', '#1f4d87')}`;
const html = `<!doctype html><meta charset=utf-8><style>body{margin:0;padding:12px;width:336px;background:#e9eef5;font-family:system-ui,sans-serif;color:#0d233c}
h1{font-size:15px;margin:0 0 8px} .r{background:#fff;border:2px solid #d03b2f;border-radius:6px;padding:6px;margin-bottom:8px}
.n{font-size:11px;font-weight:700} .w{font-size:10.5px;color:#334e6e;margin:2px 0 4px} .vs{font-size:10px;color:#56708c;margin:4px 0 2px} .s{display:flex;gap:4px;align-items:center}</style>
<h1>Flagged icons, at phone size</h1>${rows.map(([a, b, why]) => `<div class="r"><div class="n">${cards[a].name}</div><div class="w">${why}</div><div class="s">${set(cards[a])}</div><div class="vs">next to ${cards[b].name}</div><div class="s">${set(cards[b])}</div></div>`).join('')}`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 });
  await p.setContent(html); await p.waitForTimeout(200);
  await p.screenshot({ path: 'flagged-360.png', fullPage: true });
  await b.close();
})();
