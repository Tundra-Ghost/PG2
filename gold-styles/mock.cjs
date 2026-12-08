// Mock: base Style vs its Mastery 5 gold variant, one page per card family, 360x740.
const { chromium } = require('playwright');
const L = '#e3eaf3', D = '#7d9cc2';            // Harbour board
const GOLD = '#f2c230', GOLD_EDGE = '#3b2604';  // gold accent always rides on a dark edge
const S = 52;                                    // square size in the mock

function board(cols, rows, draw) {
  let sq = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
    sq += `<rect x="${c*S}" y="${r*S}" width="${S}" height="${S}" fill="${(r+c)%2 ? D : L}"/>`;
  return `<svg width="${cols*S}" height="${rows*S}" viewBox="0 0 ${cols*S} ${rows*S}">${sq}${draw}</svg>`;
}
const piece = (c, r, g = '♞', col = '#2b1a0e') => `<text x="${c*S+S/2}" y="${r*S+S*0.74}" font-size="${S*0.72}" text-anchor="middle" fill="${col}" stroke="#f5ead7" stroke-width="0.6">${g}</text>`;
const goldRim = (c, r) => `<rect x="${c*S+3}" y="${r*S+3}" width="${S-6}" height="${S-6}" fill="none" stroke="${GOLD_EDGE}" stroke-width="4" rx="3"/><rect x="${c*S+3}" y="${r*S+3}" width="${S-6}" height="${S-6}" fill="none" stroke="${GOLD}" stroke-width="2" rx="3"/>`;
const star = (x, y, s = 7) => { const p = [0,1,2,3,4,5,6,7].map(i => { const a = Math.PI/4*i - Math.PI/2, rr = i%2 ? s*0.38 : s; return `${x+rr*Math.cos(a)},${y+rr*Math.sin(a)}`; }).join(' ');
  return `<polygon points="${p}" fill="${GOLD}" stroke="${GOLD_EDGE}" stroke-width="1.6" stroke-linejoin="round"/>`; };

const lava = (look, gold) => {
  const L2 = look === 'magma' ? { bed:'#2a0e04', a:.55, hot:'#ffdd78', mid:'#ff6b18', rim:'#ff8429' } : { bed:'#0a1446', a:.75, hot:'#dfe6ff', mid:'#3550f0', rim:'#c3cfff' };
  const id = look + (gold ? 'g' : '');
  const cell = (c, r) => `<rect x="${c*S}" y="${r*S}" width="${S}" height="${S}" fill="${L2.bed}" opacity="${L2.a}"/><rect x="${c*S+4}" y="${r*S+4}" width="${S-8}" height="${S-8}" fill="url(#g${id})"/>` +
    (gold ? goldRim(c, r) + star(c*S+S-8, r*S+8, 5) : `<rect x="${c*S+4}" y="${r*S+4}" width="${S-8}" height="${S-8}" fill="none" stroke="${L2.rim}" stroke-width="2"/>`) +
    (look === 'cold' && !gold ? `<rect x="${c*S+1}" y="${r*S+1}" width="${S-2}" height="${S-2}" fill="none" stroke="#f2f6ff" stroke-width="1" stroke-dasharray="3 3"/>` : '');
  const next = (c, r) => `<rect x="${c*S+6}" y="${r*S+6}" width="${S-12}" height="${S-12}" fill="${look==='magma'?'#ff7a1a':'#4a63f0'}" opacity=".25" stroke="${look==='magma'?'#e8660c':'#a9bbff'}" stroke-width="2" stroke-dasharray="4 3"/>`;
  return `<defs><radialGradient id="g${id}"><stop offset="0" stop-color="${L2.hot}"/><stop offset="1" stop-color="${L2.mid}"/></radialGradient></defs>` + cell(1,1) + cell(2,1) + next(1,2) + piece(0,2) + piece(3,0,'♟');
};
const mines = (look, gold) => {
  const flowers = look === 'flowers';
  const disc = (c, r, n) => { const x = c*S+S/2, y = r*S+S/2; let p = '';
    if (flowers) for (let i = 0; i < 6; i++) { const a = Math.PI/3*i; p += `<circle cx="${x+11*Math.cos(a)}" cy="${y+11*Math.sin(a)}" r="6.5" fill="${gold && i%2===0 ? GOLD : '#f9a8d4'}" stroke="${gold && i%2===0 ? GOLD_EDGE : 'none'}" stroke-width="1.2"/>`; }
    const ring = gold ? `<circle cx="${x}" cy="${y}" r="${flowers?10:13}" fill="none" stroke="${GOLD_EDGE}" stroke-width="4"/><circle cx="${x}" cy="${y}" r="${flowers?10:13}" fill="none" stroke="${GOLD}" stroke-width="2"/>` : '';
    return p + `<circle cx="${x}" cy="${y}" r="${flowers?9:12}" fill="${flowers?'#3a1230':'#0c1f3a'}"/>` + ring + `<text x="${x}" y="${y+5}" font: font-size="14" font-family="DM Mono, monospace" font-weight="700" text-anchor="middle" fill="${flowers?'#f9a8d4':'#cbd5e1'}">${n}</text>`; };
  return disc(0,0,1) + disc(2,1,2) + disc(1,2,3) + piece(3,2);
};
const yeet = (look, gold) => {
  const Y = look === 'windup' ? { t:'#93c5fd', e:'#1e3a8a' } : { t:'#fcd34d', e:'#78350f' };
  let s = '';
  if (look === 'windup') s += `<path d="M ${0.5*S} ${2.5*S} q 20 -40 50 -30 t 40 -40" fill="none" stroke="${Y.e}" stroke-width="6" stroke-linecap="round"/><path d="M ${0.5*S} ${2.5*S} q 20 -40 50 -30 t 40 -40" fill="none" stroke="${Y.t}" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 6"/>`;
  else for (let i = 0; i < 3; i++) s += `<line x1="${0.3*S}" y1="${2.2*S+i*9}" x2="${1.6*S}" y2="${1.1*S+i*9}" stroke="${Y.e}" stroke-width="5" stroke-linecap="round"/><line x1="${0.3*S}" y1="${2.2*S+i*9}" x2="${1.6*S}" y2="${1.1*S+i*9}" stroke="${Y.t}" stroke-width="2.5" stroke-linecap="round"/>`;
  s += piece(2,0) + `<rect x="${2*S+2}" y="2" width="${S-4}" height="${S-4}" fill="none" stroke="#c99a3e" stroke-width="2.5"/>`;
  if (gold) s += star(2*S+6, 8, 7) + star(3*S-8, S-10, 5) + star(2*S+S/2, S-4, 4);
  return s + piece(0,2,'♜','#2b1a0e');
};
const cloak = (look, gold) => {
  const C = look === 'shimmer' ? { m:'#c4b5fd', e:'#2e1065' } : { m:'#d1d5db', e:'#374151' };
  const mark = (c, r) => { const x = c*S, y = r*S; let s = piece(c, r, '♘', '#f7efe1');
    if (look === 'shimmer') [[6,10,6],[S-8,S/2,5],[8,S-8,4]].forEach(([dx,dy,z], i) => { s += gold && i === 0 ? star(x+dx,y+dy,z+1) : `<polygon points="${x+dx},${y+dy-z} ${x+dx+z*0.35},${y+dy} ${x+dx},${y+dy+z} ${x+dx-z*0.35},${y+dy}" fill="${C.m}" stroke="${C.e}" stroke-width="1"/>`; });
    else s += `<path d="M ${x+6} ${y+S-6} q 6 -10 0 -18 q -6 -8 4 -16" fill="none" stroke="${C.e}" stroke-width="5" stroke-linecap="round"/><path d="M ${x+6} ${y+S-6} q 6 -10 0 -18 q -6 -8 4 -16" fill="none" stroke="${C.m}" stroke-width="2.5" stroke-linecap="round"/>` + (gold ? star(x+S-9, y+9, 6) : '');
    s += `<rect x="${x+S-15}" y="${y+3}" width="12" height="12" rx="2" fill="${gold ? GOLD : '#f2e6c4'}" stroke="${gold ? GOLD_EDGE : '#8a6d2b'}" stroke-width="1.2"/><circle cx="${x+S-9}" cy="${y+9}" r="2.5" fill="none" stroke="${gold ? GOLD_EDGE : '#8a6d2b'}" stroke-width="1"/>`;
    return s; };
  return mark(1,1) + mark(2,2) + piece(0,0,'♙','#f7efe1');
};
const pigeons = (look, gold) => {
  const P = look === 'rock' ? { r:'#cbd5e1', e:'#1e293b', perch:'#64748b' } : { r:'#f9a8d4', e:'#500724', perch:'#9d4b73' };
  const bird = (c, r) => { const x = c*S+S/2, y = r*S; return `<ellipse cx="${x}" cy="${y+S-8}" rx="${S*0.38}" ry="5" fill="${gold ? GOLD : P.perch}" stroke="${gold ? GOLD_EDGE : 'none'}" stroke-width="1.6"/>` + `<text x="${x}" y="${y+S*0.72}" font-size="${S*0.56}" text-anchor="middle">🐦</text>`; };
  const ring = (c, r) => `<circle cx="${c*S+S/2}" cy="${r*S+S/2}" r="${S*0.34}" fill="none" stroke="${P.e}" stroke-width="5" stroke-dasharray="8 5"/><circle cx="${c*S+S/2}" cy="${r*S+S/2}" r="${S*0.34}" fill="none" stroke="${P.r}" stroke-width="2.5" stroke-dasharray="8 5"/>`;
  return bird(0,2) + bird(1,2) + ring(1,0) + ring(3,1) + (gold ? star(1*S+S/2, 0*S+S/2, 4) : `<circle cx="${1.5*S}" cy="${0.5*S}" r="3" fill="${P.r}" stroke="${P.e}"/>`);
};
const FAM = {
  lava: { title: 'The Floor Is Lava', a: ['Magma', 'magma'], b: ['Cold Lava', 'cold'], f: lava, note: 'Gold: the square rim turns gold on a dark edge, with one gold spark in the corner. The lava colours, glyph and "lava next" dashes stay the same.' },
  mines: { title: 'Minesweeper', a: ['Classic', 'classic'], b: ['Flower Field', 'flowers'], f: mines, note: 'Gold: a gold ring round the clue disc (Classic), or every other petal gold (Flower Field). Clue numbers and their colours stay the same.' },
  yeet: { title: 'YEET', a: ['Wind-up', 'windup'], b: ['Shoulder Barge', 'barge'], f: yeet, note: 'Gold: three gold sparks where the thrown piece lands. The trail keeps its colour and shape. Sparks are still with Reduce Motion.' },
  cloak: { title: 'Invisibility Cloak (your own pieces only)', a: ['Shimmer', 'shimmer'], b: ['Smoke', 'smoke'], f: cloak, note: 'Gold: one sparkle becomes a gold star, and the cloak tag turns gold. Still shown only to the cloak owner.' },
  pigeons: { title: 'Hatoful Gambit', a: ['Rock Dove', 'rock'], b: ['Wood Pigeon', 'wood'], f: pigeons, note: 'Gold: the perch turns gold on a dark edge, with a gold star in the hop ring. The ring keeps its grey or pink, so it never looks like the no-Style yellow ring.' },
};
const page = (k) => { const F = FAM[k]; const cell = (name, look, gold) => `<figure><div class="b">${board(3, 3, F.f(look, gold))}</div><figcaption>${name}${gold ? ' <b>gold</b>' : ''}</figcaption></figure>`;
  return `<!doctype html><meta charset="utf-8"><style>
  body{margin:0;width:360px;height:740px;background:#eef2f8;font-family:'DM Sans',system-ui,sans-serif;color:#0d233c;box-sizing:border-box;padding:16px}
  h1{font-family:'Playfair Display',Georgia,serif;font-size:20px;margin:0 0 2px} p.k{margin:0 0 10px;font:11px 'DM Mono',monospace;letter-spacing:.06em;text-transform:uppercase;color:#334e6e}
  .g{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  figure{margin:0;background:#1b3a5c;border-radius:6px;padding:6px;text-align:center} .b svg{display:block;width:100%;height:auto}
  figcaption{color:#e9f0f8;font-size:12px;margin-top:4px} figcaption b{color:${GOLD}}
  .n{margin-top:12px;font-size:13px;line-height:1.4} .s{font-size:11.5px;color:#334e6e;margin-top:8px;line-height:1.35}
  </style><h1>${F.title}</h1><p class="k">Mock: Style vs Mastery 5 gold</p>
  <div class="g">${cell(F.a[0], F.a[1], false)}${cell(F.a[0], F.a[1], true)}${cell(F.b[0], F.b[1], false)}${cell(F.b[0], F.b[1], true)}</div>
  <div class="n">${F.note}</div><div class="s">Gold ${GOLD} always sits on a dark edge ${GOLD_EDGE}, so it reads on light and dark squares and is a shape cue (rim, star, perch), not a colour-only cue.</div>`; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 });
  for (const k of Object.keys(FAM)) { await p.setContent(page(k)); await p.waitForTimeout(150); await p.screenshot({ path: `gold-${k}-360x740.png` }); }
  await b.close();
})();
