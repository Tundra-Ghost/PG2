const { chromium } = require('playwright');
const fs = require('fs');
const cards = JSON.parse(fs.readFileSync('cards.json', 'utf8'));
const CAT = { A: '#e8a23a', B: '#c0392b', C: '#3a9de8', D: '#7c3ae8', E: '#3ae87c' };
const CATNAME = { A: 'Board', B: 'Cursed', C: 'Ability', D: 'Fog', E: 'Army' };
const flag = new Set((process.env.FLAG || '').split(',').filter(Boolean));
const cell = c => `<div class="cell ${flag.has(c.id) ? 'flag' : ''}" style="--cat:${CAT[c.cat]}">
  <div class="name">${c.name.replace(/&/g, '&amp;')}</div><div class="id">${c.id} · ${CATNAME[c.cat]}</div>
  <div class="row">
    <span class="draft"><span class="i" style="width:34px;height:34px">${c.svg}</span></span>
    <span class="drawer"><span class="i" style="width:22px;height:22px">${c.svg}</span></span>
    <span class="chip"><span class="i" style="width:28px;height:28px">${c.svg}</span></span>
  </div></div>`;
const html = list => `<!doctype html><meta charset=utf-8><style>
body{margin:0;padding:12px;background:#e9eef5;font-family:system-ui,sans-serif;color:#0d233c}
h1{font-size:16px;margin:0 0 4px} p{margin:0 0 10px;font-size:12px}
.grid{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}
.cell{background:#fff;border:1px solid #cdd8e6;border-radius:6px;padding:6px}
.cell.flag{outline:3px solid #d03b2f}
.name{font-size:11px;font-weight:700;line-height:1.2;height:2.4em;overflow:hidden} .id{font-size:9px;color:#56708c;margin-bottom:4px}
.row{display:flex;gap:6px;align-items:center}
.i{display:inline-block} .i svg{width:100%;height:100%;display:block}
.draft{background:color-mix(in srgb,var(--cat) 12%,#f6efe2);color:color-mix(in srgb,var(--cat) 45%,#0b1726);padding:6px;border-radius:4px}
.drawer{background:#10243b;color:var(--cat);padding:6px;border-radius:4px;outline:1px solid color-mix(in srgb,var(--cat) 40%,transparent)}
.chip{background:#f4f7fb;color:#1f4d87;padding:5px;border-radius:4px}
</style><h1>Card icons at phone size</h1><p>Each card: draft grid (34px, category ink on card), Modifiers drawer (22px, category colour on navy), opponent cards (28px, blue on light). Real CSS size, shot at 2x. Red outline = flagged.</p><div class="grid">${list.map(cell).join('')}</div>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 });
  const per = 36;
  for (let i = 0; i < cards.length; i += per) {
    await p.setContent(html(cards.slice(i, i + per)));
    await p.waitForTimeout(200);
    await p.screenshot({ path: `sheet-${i / per + 1}.png`, fullPage: true });
  }
  // Analysis at 22px: ink coverage and pairwise likeness.
  await p.setContent('<canvas id=c width=22 height=22></canvas>');
  const res = await p.evaluate(async cards => {
    const c = document.getElementById('c').getContext('2d', { willReadFrequently: true });
    const vec = {};
    for (const card of cards) {
      const svg = card.svg.replace(/currentColor/g, '#000').replace('<svg', '<svg width="22" height="22"');
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      await img.decode();
      c.clearRect(0, 0, 22, 22); c.drawImage(img, 0, 0, 22, 22);
      const d = c.getImageData(0, 0, 22, 22).data; const v = [];
      for (let i = 3; i < d.length; i += 4) v.push(d[i] / 255);
      vec[card.id] = v;
    }
    const ink = Object.fromEntries(Object.entries(vec).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]));
    const ids = Object.keys(vec); const pairs = [];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = vec[ids[i]], b = vec[ids[j]]; let dot = 0, na = 0, nb = 0;
      for (let k = 0; k < a.length; k++) { dot += a[k] * b[k]; na += a[k] * a[k]; nb += b[k] * b[k]; }
      pairs.push([ids[i], ids[j], dot / Math.sqrt(na * nb)]);
    }
    pairs.sort((x, y) => y[2] - x[2]);
    return { ink, pairs: pairs.slice(0, 15) };
  }, cards);
  const name = Object.fromEntries(cards.map(c => [c.id, c.name]));
  console.log('Most alike at 22px (cosine):');
  for (const [a, b2, s] of res.pairs) console.log(`  ${s.toFixed(3)}  ${a} ${name[a]}  ~  ${b2} ${name[b2]}`);
  const ink = Object.entries(res.ink).sort((x, y) => x[1] - y[1]);
  console.log('Least ink (faint):', ink.slice(0, 8).map(([k, v]) => `${k} ${name[k]} ${(v * 100).toFixed(0)}%`).join('; '));
  console.log('Most ink (dense):', ink.slice(-8).map(([k, v]) => `${k} ${name[k]} ${(v * 100).toFixed(0)}%`).join('; '));
  // Detail count: elements per icon.
  const det = cards.map(c => [c.id, (c.svg.match(/<(path|circle|rect|line|polyline|polygon|ellipse)\b/g) || []).length]).sort((x, y) => y[1] - x[1]);
  console.log('Most elements:', det.slice(0, 10).map(([k, v]) => `${k} ${name[k]} ${v}`).join('; '));
  await b.close();
})();
