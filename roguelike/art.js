// All the pixel art, drawn by code into small canvases. No image files.
(function (root) {
  'use strict';

  // One palette for the whole game, taken from a pigeon: slate feathers,
  // green and violet neck, pink feet, amber eye, and bread for money.
  const C = {
    ink: '#17162b', night: '#23223f', slate: '#3a3b5e', steel: '#5d6488', grey: '#8d97b3', pale: '#c3cbdb', white: '#f4f3ea',
    green: '#3fae8c', mint: '#7fe0b5', violet: '#8c5cc0', lilac: '#c49bea', pink: '#ee8a86', red: '#d8434f', wine: '#8c2743',
    amber: '#f6a62e', bread: '#e9bf73', crust: '#a8683a', bark: '#5f3a34', leaf: '#4f8f4a', moss: '#2e5b45', sky: '#7cc4e4', blue: '#3f74b8',
  };
  const KEY = { X: C.red, o: C.ink, n: C.night, s: C.slate, t: C.steel, g: C.grey, l: C.pale, w: C.white, G: C.green, m: C.mint, V: C.violet, L: C.lilac,
    p: C.pink, r: C.red, R: C.wine, a: C.amber, b: C.bread, c: C.crust, k: C.bark, e: C.leaf, E: C.moss, y: C.sky, B: C.blue };

  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }

  function sprite(rows, map) {
    if (typeof rows === 'string') rows = rows.split('/');
    const w = Math.max(...rows.map(r => r.length)), [c, x] = canvas(w, rows.length);
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const k = r[i]; if (k !== '.' && k !== ' ') { x.fillStyle = (map && map[k]) || KEY[k] || '#f0f'; x.fillRect(i, j, 1, 1); } } });
    return c;
  }
  // Put a 1 pixel ink line around a sprite.
  function outline(src, col) {
    const [c, x] = canvas(src.width + 2, src.height + 2), [t, u] = canvas(src.width, src.height);
    u.drawImage(src, 0, 0); u.globalCompositeOperation = 'source-in'; u.fillStyle = col || C.ink; u.fillRect(0, 0, t.width, t.height);
    for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) x.drawImage(t, dx, dy);
    x.drawImage(src, 1, 1);
    return c;
  }
  function tint(src, col, a) {
    const [c, x] = canvas(src.width, src.height);
    x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a == null ? 1 : a; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function flip(src) { const [c, x] = canvas(src.width, src.height); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0); return c; }

  // ------------------------------------------------------------ font (5x7)

  const FONT = '0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649562050 0008070300 001C224100 0041221C00 2A1C7F1C2A 08083E0808 0080703000 0808080808 0000606000 2010080402 3E5149453E 00427F4000 7249494946 2141494D33 1814127F10 2745454539 3C4A494931 4121110907 3649494936 464949291E 0000140000 0040340000 0008142241 1414141414 0041221408 0201590906 3E415D594E 7C1211127C 7F49494936 3E41414122 7F4141413E 7F49494941 7F09090901 3E41415173 7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F021C027F 7F0408107F 3E4141413E 7F09090906 3E4151215E 7F09192946 2649494932 03017F0103 3F4040403F 1F2040201F 3F4038403F 6314081463 0304780403 6159494D43 007F414141 0204081020 004141417F 0402010204 4040404040 0003070800 2054547840 7F28444438 3844444428 384444287F 3854545418 00087E0902 18A4A49C78 7F08040478 00447D4000 2040403D00 7F10284400 00417F4000 7C04780478 7C08040478 3844444438 FC18242418 18242418FC 7C08040408 4854545424 04043F4424 3C4040207C 1C2040201C 3C4030403C 4428102844 4C9090907C 4464544C44 0008364100 0000770000 0041360800 0201020402'.split(' ');
  const GLYPH = {};
  FONT.forEach((h, i) => {
    let cols = h.match(/../g).map(v => parseInt(v, 16));
    if (i) { while (cols.length > 1 && !cols[0]) cols.shift(); while (cols.length > 1 && !cols[cols.length - 1]) cols.pop(); } else cols = [0, 0, 0];
    GLYPH[String.fromCharCode(32 + i)] = cols;
  });
  const cache = new Map();
  function glyph(ch, col) {
    const k = ch + col; let g = cache.get(k);
    if (!g) {
      const cols = GLYPH[ch] || GLYPH['?']; const [c, x] = canvas(cols.length, 8);
      x.fillStyle = col;
      cols.forEach((v, i) => { for (let j = 0; j < 8; j++) if (v >> j & 1) x.fillRect(i, j, 1, 1); });
      cache.set(k, g = c);
    }
    return g;
  }
  function textW(s) { let w = 0; for (const ch of String(s)) w += (GLYPH[ch] || GLYPH['?']).length + 1; return Math.max(0, w - 1); }
  // align: 0 left, .5 centre, 1 right. scale is a whole number.
  function text(x, s, px, py, col, align, scale) {
    s = String(s); scale = scale || 1;
    px = Math.round(px - textW(s) * scale * (align || 0)); py = Math.round(py);
    for (const ch of s) { const g = glyph(ch, col || C.white); x.drawImage(g, px, py, g.width * scale, 8 * scale); px += (g.width + 1) * scale; }
    return px;
  }
  function wrap(s, w) {
    const out = [];
    for (const para of String(s).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const t = line ? line + ' ' + word : word;
        if (line && textW(t) > w) { out.push(line); line = word; } else line = t;
      }
      out.push(line);
    }
    return out;
  }

  // ------------------------------------------------------------ chess pieces

  // Pieces are turned on a lathe: a width for each row, shaded from the left.
  const SETS = [
    { hi: '#8f5a48', a: '#6b3d38', b: '#4a2832', c: '#331b2b', trim: C.amber },   // dark walnut
    { hi: '#e0705a', a: '#b83f48', b: '#872a45', c: '#5c1d3c', trim: C.amber },   // red club set
    { hi: '#a8dcbc', a: '#5fa68e', b: '#3c7470', c: '#29505a', trim: '#e8c06a' }, // old bronze
  ];
  const LATHE = {
    p: '4 6 6 4 8* 4 4 6 6 10* 10',
    b: '2* 4 6 6 6 4 8* 4 4 4 6 6 8 12* 12',
    r: '10 10 10 8* 6 6 6 6 6 8 12* 12',
    q: '10 10 8 6 8* 4 4 4 6 6 6 8 8 12* 12',
    k: '2t 6t 2t 6 8 10 8 6 8* 4 4 6 6 6 8 12* 12',
  };
  const KNIGHT = '....11..../...1122.../..112222../.11o22223./.112222223/1122222223/1oo1122223/.oo.112223/...1112223/..11122233/..1122233./.33333333./112222222333/112222222333';

  function lathe(def, s) {
    const rows = def.split(' ').map(r => ({ w: parseInt(r, 10), band: r.includes('*'), trim: r.includes('t') })), W = 12;
    const [c, x] = canvas(W, rows.length);
    rows.forEach((r, j) => {
      const x0 = (W - r.w) / 2;
      for (let i = 0; i < r.w; i++) {
        const u = (i + 0.5) / r.w;
        let col = u < 0.28 ? s.hi : u < 0.62 ? s.a : u < 0.85 ? s.b : s.c;
        if (r.band) col = u < 0.5 ? s.hi : s.a;
        if (r.trim) col = s.trim;
        x.fillStyle = col; x.fillRect(x0 + i, j, 1, 1);
      }
    });
    return [c, x];
  }
  function piece(t, act) {
    const s = SETS[act];
    if (t === 'm') return outline(sprite('.wwwwwww../wkkkkkkkw./wwwwwwwwwww/wlwwwwwl..w/wlwwwwwl..w/wlwrrwwlww./wlwrrwwl../wlwwwwwl../.lllllll..'));
    if (t === 'n') return outline(sprite(KNIGHT, { 1: s.hi, 2: s.a, 3: s.b, o: C.ink }));
    const [c, x] = lathe(LATHE[t], s);
    if (t === 'r') { x.clearRect(3, 0, 1, 2); x.clearRect(8, 0, 1, 2); }
    if (t === 'q') { for (const i of [2, 4, 7, 9]) x.clearRect(i, 0, 1, i === 4 || i === 7 ? 1 : 2); x.fillStyle = s.trim; for (const i of [1, 3, 5, 6, 8, 10]) x.fillRect(i, i === 3 || i === 8 ? 1 : 0, 1, 1); }
    if (t === 'b') { x.fillStyle = s.c; x.fillRect(7, 2, 1, 1); x.fillRect(6, 3, 1, 1); x.fillStyle = s.trim; x.fillRect(5, 0, 2, 1); }
    return outline(c);
  }
  // Quarter-turn frames for falling over, so the pixels stay square.
  function falls(src) {
    const S = 26, out = [];
    for (let f = 0; f < 5; f++) {
      const [c, x] = canvas(S * 2, S * 2), a = f / 4 * Math.PI / 2;
      const [t, u] = canvas(src.width, src.height); u.drawImage(src, 0, 0);
      const d = u.getImageData(0, 0, t.width, t.height).data;
      for (let j = 0; j < S * 2; j++) for (let i = 0; i < S * 2; i++) {
        const dx = i - S, dy = j - S, sx = Math.round(dx * Math.cos(a) + dy * Math.sin(a) + src.width / 2 - 0.5), sy = Math.round(-dx * Math.sin(a) + dy * Math.cos(a) + src.height - 1);
        if (sx < 0 || sy < 0 || sx >= t.width || sy >= t.height) continue;
        const k = (sy * t.width + sx) * 4; if (!d[k + 3]) continue;
        x.fillStyle = `rgb(${d[k]},${d[k + 1]},${d[k + 2]})`; x.fillRect(i, j, 1, 1);
      }
      out.push(c);
    }
    return out;
  }

  // ------------------------------------------------------------ pigeons

  // d dark, g body, l light wing, G/V shiny neck, y eye, r feet
  const BODY = [
    '............dddd....',
    '...........dddddd...',
    '...........ddyoddw..',
    '...........dddddbbb.',
    '...........GGGGd....',
    '..........GGVGGG....',
    '.........gGVVGGG....',
    '.....llllgGGVVVG....',
    '..lllllllggVVVgg....',
    '.llllllllgggggggg...',
    'llldlllldlgggggg....',
    'ddddldddllgggggg....',
    '.....dddgggggg......',
    '.......ggggg........',
  ];
  const LEGS = [['........r..r........', '........r..r........', '.......rr.rr........'], ['.......r....r.......', '......r.....r.......', '.....rr....rr.......']];
  const WING_UP = ['...ll.....', '..llll....', '.llllll...', '.lllllll..', 'dllllllll.', '.ddlllllll', '...ddlllll', '.....ddlll'];
  const COATS = {
    gary: { d: '#5d6488', g: '#8d97b3', l: '#c3cbdb', G: C.green, V: C.violet, y: C.amber, r: C.pink, b: '#4a4668', w: C.white },
    duchess: { d: '#cfc6d8', g: '#efe9ee', l: '#ffffff', G: '#f3c9d6', V: '#e3a4c4', y: C.red, r: C.pink, b: C.pink, w: C.white },
    tank: { d: '#4f5f7d', g: '#c08a96', l: '#7d90ad', G: '#7fd0a8', V: '#ffffff', y: '#ffe9a0', r: C.red, b: C.amber, w: C.white },
    speckles: { d: '#6b3f38', g: '#b9745a', l: '#f1e2cf', G: '#3fae8c', V: '#6b3f38', y: C.amber, r: C.pink, b: '#4a2832', w: C.white },
  };
  function pigeon(id) {
    const m = Object.assign({ o: C.ink }, COATS[id]);
    const make = (legs, head) => {
      const [c, x] = canvas(20, 18);
      const b = sprite(BODY, m);
      // the head bobs forward one pixel, the way pigeons walk
      x.drawImage(b, 0, 5, 20, 9, 0, 5, 20, 9);
      x.drawImage(b, 0, 0, 20, 5, head, 0, 20, 5);
      if (id === 'duchess') { x.fillStyle = m.l; for (let i = 0; i < 6; i++) x.fillRect(0, 2 + i, 3 + i, 1); x.fillStyle = m.d; x.fillRect(1, 3, 1, 5); x.fillRect(3, 5, 1, 4); }
      if (id === 'tank') { x.fillStyle = m.g; x.fillRect(9, 12, 7, 2); x.fillRect(15, 8, 2, 4); }
      if (id === 'speckles') { x.fillStyle = m.d; for (const [i, j] of [[3, 9], [6, 8], [8, 10], [5, 10], [11, 10], [13, 11]]) x.fillRect(i, j, 1, 1); }
      x.drawImage(sprite(LEGS[legs], m), 0, 14);
      return c;
    };
    const idle = outline(make(0, 0)), step = outline(make(1, 1)), bob = outline(make(0, 1));
    const fly = up => {
      const [c, x] = canvas(20, 22);
      const b = sprite(BODY, m); x.drawImage(b, 0, 6);
      const w = sprite(WING_UP, m);
      if (up) x.drawImage(w, 1, 5); else { x.save(); x.translate(0, 24); x.scale(1, -1); x.drawImage(w, 1, 1); x.restore(); }
      return outline(c);
    };
    // puffed up: the same bird, two pixels wider and taller
    const [p, px] = canvas(26, 22); px.drawImage(make(0, 0), 0, 0, 20, 18, 0, 0, 24, 20);
    const all = { idle, step, bob, up: fly(true), down: fly(false), puff: outline(p) };
    const out = {}; for (const k in all) out[k] = [all[k], flip(all[k])];
    return out;
  }

  // ------------------------------------------------------------ people

  const PEOPLE = {
    timmy: { skin: '#f0b98e', hair: '#a8683a', hat: 'cap', hatc: C.red, shirt: C.sky, small: 1 },
    nana: { skin: '#e9b79a', hair: '#d8d8e6', style: 'bun', glass: 1, shirt: C.violet },
    jo: { skin: '#9c5f43', hair: '#2b1d2e', style: 'long', hat: 'band', hatc: C.amber, shirt: C.leaf },
    dave: { skin: '#e8aa84', hair: '#3a2a35', style: 'flat', shirt: C.white, tie: C.red },
    quill: { skin: '#d79a78', hair: '#c9c4cf', style: 'bald', beard: 1, glass: 1, shirt: '#7a5a3c' },
    vinnie: { skin: '#d99a6c', hair: '#1f1a2c', style: 'slick', shades: 1, stache: 1, shirt: C.wine },
    morris: { skin: '#e3a588', hair: '#e2e0e6', hat: 'flat', hatc: '#5f5a4a', stache: 1, brow: 1, shirt: '#4c6b52' },
    rita: { skin: '#b87350', hair: '#c2354b', style: 'long', hat: 'visor', hatc: C.mint, shades: 1, shirt: C.amber },
    bronze: { skin: '#5fa68e', hair: '#3c7470', style: 'bald', beard: 1, brow: 1, shirt: '#3c7470', statue: 1 },
  };
  const shade = (hex, f) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f))).toString(16).padStart(2, '0')).join('');

  // mood: 0 calm, 1 cross, 2 shocked. blink closes the eyes.
  function person(id, mood, blink) {
    const p = PEOPLE[id], [c, x] = canvas(44, 40), R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
    const sk = p.skin, dk = shade(sk, 0.8), hr = p.hair, hd = shade(hr, 0.75), oy = p.small ? 5 : 0;
    // shoulders
    R(p.shirt, 6, 31 + oy, 32, 9); R(p.shirt, 9, 29 + oy, 26, 2); R(shade(p.shirt, 0.78), 6, 34 + oy, 5, 6); R(shade(p.shirt, 0.78), 33, 31 + oy, 5, 9);
    R(dk, 18, 26 + oy, 8, 5);
    if (p.tie) { R(p.tie, 20, 30, 4, 10); R(shade(p.tie, 0.75), 20, 33, 4, 1); }
    // hair behind
    if (p.style === 'long') { R(hd, 9, 10 + oy, 26, 22); R(hr, 9, 10 + oy, 3, 20); }
    if (p.style === 'bun') { R(hr, 16, 0, 12, 7); R(hd, 24, 2, 4, 5); }
    // head
    R(sk, 13, 6 + oy, 18, 21); R(sk, 11, 9 + oy, 22, 14); R(dk, 29, 9 + oy, 4, 14); R(dk, 15, 26 + oy, 14, 1);
    R(sk, 9, 14 + oy, 2, 5); R(dk, 33, 14 + oy, 2, 5);
    // hair in front
    if (['flat', 'long', 'bun'].includes(p.style) || p.small) { R(hr, 12, 5 + oy, 20, 5); R(hr, 11, 7 + oy, 3, 6); R(hd, 30, 7 + oy, 3, 6); }
    if (p.style === 'slick') { R(hr, 12, 4, 20, 5); R(hr, 10, 7, 3, 8); R(hr, 31, 7, 3, 8); R('#5a5478', 15, 5, 9, 1); }
    if (p.style === 'bald') { R(hr, 9, 11, 3, 7); R(hd, 32, 11, 3, 7); R(shade(sk, 1.15), 16, 8, 6, 2); }
    if (p.hat === 'flat') { R(hr, 10, 11, 3, 5); R(hd, 31, 11, 3, 5); R(p.hatc, 10, 4, 24, 6); R(p.hatc, 13, 2, 18, 3); R(shade(p.hatc, 0.7), 8, 9, 20, 2); }
    if (p.hat === 'cap') { R(p.hatc, 12, 3 + oy, 20, 6); R(p.hatc, 15, 1 + oy, 14, 3); R(shade(p.hatc, 0.75), 6, 8 + oy, 16, 2); R(C.white, 20, 4 + oy, 4, 3); }
    if (p.hat === 'band') { R(p.hatc, 11, 8, 22, 2); }
    if (p.hat === 'visor') { R(p.hatc, 11, 8, 22, 3); R(shade(p.hatc, 0.8), 7, 10, 20, 2); }
    // eyes, looking down at the board
    const ey = 15 + oy;
    if (p.shades) { R(C.ink, 13, ey - 1, 8, 5); R(C.ink, 23, ey - 1, 8, 5); R(C.ink, 11, ey - 1, 22, 1); R(C.steel, 14, ey, 2, 1); R(C.steel, 24, ey, 2, 1); }
    else for (const ex of [15, 25]) {
      if (blink) R(C.ink, ex, ey + 2, 4, 1);
      else { R(p.statue ? C.amber : C.white, ex, ey, 4, mood === 2 ? 5 : 4); R(p.statue ? C.white : C.ink, ex + 1, ey + (mood === 2 ? 1 : 2), 2, 2); }
      if (p.glass) { x.strokeStyle = C.ink; x.lineWidth = 1; x.strokeRect(ex - 1.5, ey - 1.5, 7, 7); R(C.ink, 20, ey + 1, 4, 1); }
    }
    const br = p.brow ? hr : p.style === 'bald' || p.small ? hd : hr;
    if (!p.hat || p.hat !== 'visor') {
      const u = mood === 2 ? -4 : -2;
      if (mood === 1) { R(br, 14, ey - 3, 3, 2); R(br, 17, ey - 2, 3, 2); R(br, 27, ey - 3, 3, 2); R(br, 24, ey - 2, 3, 2); }
      else { R(br, 14, ey + u, 6, p.brow ? 2 : 1); R(br, 24, ey + u, 6, p.brow ? 2 : 1); }
    }
    R(dk, 21, ey + 3, 3, 4);
    // mouth, then whatever grows around it
    const my = 23 + oy;
    if (p.beard) { R(hr, 12, my - 3, 20, 5); R(hr, 14, my + 2, 16, 5); R(hd, 17, my + 7, 10, 3); }
    if (mood === 2) { R(C.wine, 20, my, 5, 4); R(C.ink, 21, my + 1, 3, 2); }
    else if (mood === 1) { R(C.wine, 18, my, 9, 1); R(C.wine, 17, my + 1, 2, 1); R(C.wine, 26, my + 1, 2, 1); }
    else R(C.wine, 19, my, 7, 1);
    if (p.stache) { R(hr, 15, my - 3, 14, 2); R(hr, 14, my - 2, 4, 2); R(hr, 26, my - 2, 4, 2); }
    return outline(c);
  }

  // ------------------------------------------------------------ small things

  const ICONS = {
    feather: '......ww/....wwl./...wwll./..wwlg../.wwlg.../.wlg..../.gg...../g......./', crumb: '......../..bbb.../.bbbbcc./bbwbbbcc/bbbbbbbc/.cbbbcc./..cccc../........',
    poop: '...w..../...ww.../..wwww../..wwwwg./.wwwwww./wwwwwwwg/wwwwwwgg/.gggggg.', clock: '..llll../.lwwwwl./lwwowwwl/lwwowwwl/lwwooowl/lwwwwwwl/.lwwwwl./..llll..',
    strut: '....a.../...aa.../..aaaaa./.aaaaaa./aaaaaaa./.aaaaaa./..aa.a../...a....', crown: '......../a..aa..a/a..aa..a/aaaaaaaa/aaaaaaaa/arraarra/aaaaaaaa/........',
    skull: '..wwww../.wwwwww./.woowow./.woowow./.wwwwww./..wwww../..wowo../........', lock: '..llll../.l....l./.l....l./aaaaaaaa/aaaooaaa/aaaooaaa/aaaaaaaa/........',
    pause: '......../.ww..ww./.ww..ww./.ww..ww./.ww..ww./.ww..ww./.ww..ww./........', check: '......../......mm/.....mm./mm..mm../.mmmm.../..mm..../......../........',
  };
  const NODES = {
    fight: '....ww....../...wwww...../...wwww...../....ww....../...wwww...../....ww....../....ww....../...wwww...../..wwwwww..../..wwwwww....',
    elite: '..a..aa..a../..aa.aa.aa../..aaaaaaaa../..aaaaaaaa../...rraarr.../...aaaaaa.../....wwww..../...wwwwww.../...woowoow../...wwwwww...',
    boss: '.....aa...../...aaaaaa.../.....aa...../.a..aaaa..a./.aa.aaaa.aa./.aaaaaaaaaa./.arraaaarra./.aaaaaaaaaa./..aaaaaaaa../..cccccccc..',
    shop: '.rrwwrrwwrr./.rrwwrrwwrr./.rrwwrrwwrr./.r.w..r.w.r./.k........k./.kbbbbbbbbk./.kbbcbbcbbk./.kkkkkkkkkk./..o......o../.ooo....ooo.',
    nest: '............/....ww.ww.../...wwwwwww../...wlwwlww../.cbcbcbcbcb./cbcbcbcbcbcb/bcbcbcbcbcbc/.cbcbcbcbcb./..cbcbcbcb../............',
    event: '....yyyy..../...yyyyyy.../..yy....yy../..yy....yy../.......yyy../......yy..../.....yy...../............/.....yy...../.....yy.....',
  };
  const T = {
    cap: '...llll.../.lrrrrrrl./lrrwwwwrrl/lrwwrrwwrl/lrwwrrwwrl/lrwwwwwrrl/lrwwrrrrrl/.lrrrrrrl./..l.ll.l..',
    bag: '.c.c.c.c../.bbbbbbbb./.bbbbbbcb./.bbccbbcb./.bcbbcbcb./.bcbbcbcb./.bbccbbcb./.bbbbbbcb./.cccccccc.',
    bran: '...cccc.../..ckccck../.ccccckcc./.ckcccccc./.cccckccc./.wlwlwlwl./.wlwlwlwl./..wlwlwl../..wlwlwl..',
    band: '...rrrr.../.rr....rr./.r......r./r........r/r........r/r........r/.r......r./.rr....rr./...rrrr...',
    penny: '...cccc.../..cbbbbc../.cbaccabc./.cbcaabbc./.cbcabbbc./.cbcaabbc./.cbaccabc./..cbbbbc../...cccc...',
    gum: '........pp/.......ppp/......pppl/..pp.pppl./.pppppppp./ppwppppp../ppppppppp./.pppppppp./..pp.ppp..',
    shoe: '..yy....../.yyyy...../.yywy...../.yyyyw..../.yyywyy.../.yyyyyyyy./.yyyyyyyyy/wwwwwwwwww/.w.w.w.w..',
    straw: '......rrr./.....rr.w./.....ww.../....rr..../....ww..../...rr...../...ww...../..rr....../..ww......',
    down: 'l........l/.llllllll./.lwwwwwwl./.lwLwwLwl./.lwwwwwwl./.lwLwwLwl./.lwwwwwwl./.llllllll./l........l',
    mirror: '.......yy./.....yyyy./...yywyyy./..yywyyyy./.yywyyyy../.ywyyyyy../..yyyyy.../...yyy..../....y.....',
    tummy: '.eeeeeeee./.ewwwwwwe./.ewreerwe./.ewwwwwwe./..eeeeee../...eeee.../....ww..../...wwww.../..wwwwww..',
    sock: '..rrrr..../..wwww..../..rrrr..../..wwww..../..rrrr..../..rrrrrr../..wwwwwww./..rrrrrrr./...rrrrr..',
    ring: '....yy..../...ywyy.../....yy..../...aaaa.../..aa..aa../..a....a../..a....a../..aa..aa../...aaaa...',
    key: '..aaa...../.aa.aa..../.a...a..../.aa.aa..../..aaa...../...a....../...aaa..../...a....../...aaa....',
    sauce: '....ee..../....ee..../...rrrr.../..rrrrrr../..rwwwwr../..rwrrwr../..rwwwwr../..rrrrrr../..RRRRRR..',
    marble: '..yyyyyy../.yywwyyyy./yywwyyyVyy/yywyyyVVyy/yyyyyVVyyy/yyyyVVyyyy/yyyVVyyyBy/.yyVyyyBy./..yyyyyy..',
    whistle: '......aa../......a.../.llllll.../lllllllll./llooolllll/loooolll../llooolll../.llllll.../..llll....',
    boomer: '.bb......./.bcb....../..bcb...../...bcb..../...bcb..../..bcb...../.bcb....../.bb......./..........',
    coffee: '..w..w..../...w..w.../..w..w..../.wwwwwww../.wkkkkkwww/.wwwwwww.w/.wwwwwwwww/..wwwww.../.lllllll..',
    clock: '.aa....aa./.a.llll.a./..lwwwwl../.lwwowwwl./.lwwowwwl./.lwwooowl./.lwwwwwwl./..lwwwwl../..a.ll.a..',
    news: '.wwwwwwww./.wooooowl./.wwwwwwwl./.wggwoowl./.wwwwoowl./.wggwoowl./.wwwwwwwl./.wggggwwl./.wwwwwwwl.',
    ticket: '.........a/aaaaaaaaaa/aawwaaaoaa/.awwaaaoa./.awwaaaoa./.wwwwaaoa./aawwaaaoaa/awwwwaaoaa/aaaaaaaaaa',
    magnet: '..rrrrrr../.rrrrrrrr./.rrr..rrr./.rrr..rrr./.rrr..rrr./.rrr..rrr./.lll..lll./.www..www./..........',
    bell: '....ll..../..llllll../.lwwlllll./.lwllllll./llllllllll/llllllllll/.gggggggg./....gg..../...gggg...',
    brolly: '....a...../..rrwrr.../.rrwwwrrr./rrrwwwrrrr/rwrrwrrrwr/....c...../....c...../....c.c.../....cc....',
    skate: '..rrr...../..rwr...../..rrr...../..rwrr..../..rrrrrrr./..wwwwwww./.llllllll./.oo.oo.oo./.oo.oo.oo.',
    bone: '.ww....ww./.wl....lw./.ww....ww./..ww..ww../..ww..ww../...wwww.../....ww..../....ww..../....ll....',
    pin: '....ww..../...wwww.../...wwww.../....ww..../...rrrr.../...wwww.../..wwwwww../..wwwwww../...wwww...',
  };
  const SCENES = {
    cat: 'o.............../oo..oo........../ooooooo........./oaooaoo...ooooo./oooooooooooooooo/.oopoooooooooooo/..aarraaoooooooo/...oooooooooooo./oooooooooooooo..',
    fountain: '.......yy......./.....yywyyy...../....yy.wy.yy..../....y..ww..y..../.....llllll...../......tggt....../..y...tggt...y../gggggggggggggggg/gyywyyyyyywyyyyg/.gyyyyawyyyyayg./.tggggggggggggt.',
    cart: '..rrrrwwwwrrrr../.rrrrrwwwwrrrrr./rrrrrrwwwwrrrrrr/.......ll......./.......ll......./.ccccccccccccc../aaaaaaaaaaaaaaaa/arrrrrrrrrrrrrra/aarrarrarrarrraa/aaaaaaaaaaaaaaaa/...oo......oo.../..olgo....olgo..',
    book: '..wwwwww.wwwwww./.wwwwwwwwwwwwwww/.wtttwwwlwwtttww/.wwwwwwwlwwwwwww/.wowowwwlwwtttww/.wwowowwlwwwwwww/.wowowwwlwwtttww/.wwwwwwwlwwwwwww/BBBBBBBBBBBBBBBB/.BBBBBBBBBBBBBB.',
  };
  const BREAD = '...cccc.../..cbbbbc../.cbwbbbbc./.cbbbbwbc./.cbbbbbbc./..cbbbbc../...cccc...';
  const GOO = '....ww....../..wwwwww.w../.wwwwwwwww../wwwlwwwwwwww/.wwwwwllwww./..wwwwwwwlw./.w.wwwwwl.../......ww....';

  // ------------------------------------------------------------ places

  const PLACES = [
    { sky: ['#7cc4e4', '#a3d9e6', '#d3ecdc'], far: '#8fb9c4', mid: '#5f9a86', near: '#3f7a5a', ground: '#4f8f4a', ground2: '#467f45', win: '#d9f0ee',
      light: '#ecd3a2', dark: '#b97d52', rim: '#7b4a3a', rim2: '#a3664a', page: '#2e5b45' },
    { sky: ['#5b3f7d', '#c2577a', '#f7a866'], far: '#8f4a78', mid: '#5f3466', near: '#40264f', ground: '#54395c', ground2: '#4a3153', win: '#ffd98a',
      light: '#f0d9b8', dark: '#7f8a6a', rim: '#4b3350', rim2: '#6b4a62', page: '#40264f' },
    { sky: ['#12132e', '#1e2350', '#33407a'], far: '#262c5c', mid: '#1b1f45', near: '#141635', ground: '#262a52', ground2: '#212548', win: '#f6d77a',
      light: '#aab4d6', dark: '#4f5a92', rim: '#2b2f5e', rim2: '#434a86', page: '#171a3a' },
  ];
  function skyline(act, w, h, seed) {
    const P = PLACES[act], [c, x] = canvas(w, h);
    let s = seed || 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    // sky in bands with a dithered edge between them
    const bh = Math.ceil(h / 3);
    P.sky.forEach((col, i) => { x.fillStyle = col; x.fillRect(0, i * bh, w, bh + 1); if (i) for (let k = 0; k < w; k++) { if (k % 2) x.fillRect(k, i * bh - 1, 1, 1); if (k % 4 === 0) x.fillRect(k, i * bh - 3, 1, 1); } });
    if (act === 2) { for (let i = 0; i < w / 4; i++) { x.fillStyle = r() < 0.3 ? C.white : C.grey; x.fillRect(r() * w | 0, r() * h * 0.7 | 0, 1, 1); } }
    const mx = w * 0.78 | 0, my = h * (act === 1 ? 0.62 : h > w ? 0.44 : 0.26) | 0, mr = act === 1 ? 13 : 9;
    for (let j = -mr; j <= mr; j++) { const q = Math.sqrt(mr * mr - j * j) | 0; x.fillStyle = act === 0 ? '#fff3c4' : act === 1 ? '#ffd98a' : '#e8ecf8'; x.fillRect(mx - q, my + j, q * 2 + 1, 1); }
    if (act === 2) { x.fillStyle = '#c3cbdb'; x.fillRect(mx - 4, my - 3, 3, 2); x.fillRect(mx + 2, my + 2, 3, 3); x.fillRect(mx - 1, my + 5, 2, 1); }
    if (act === 0) { x.fillStyle = '#eef8f4'; for (const [a, b, l] of [[.12, .2, 26], [.45, .1, 34], [.62, .42, 22]]) { x.fillRect(w * a | 0, h * b | 0, l, 3); x.fillRect((w * a | 0) + 4, (h * b | 0) - 2, l - 12, 2); } }
    // two rows of buildings
    for (const [col, top, lit] of [[P.far, 0.42, 0], [P.mid, 0.6, 1]]) {
      let px = -(r() * 8 | 0);
      while (px < w) {
        const bw = 10 + r() * 16 | 0, bt = h * (top + r() * 0.24) | 0;
        x.fillStyle = col; x.fillRect(px, bt, bw, h - bt);
        const k = r(); if (k < 0.3) x.fillRect(px + (bw >> 1), bt - 6, 1, 6); else if (k < 0.55) { x.fillRect(px + 2, bt - 3, 5, 3); }
        if (lit) { x.fillStyle = P.win; for (let j = bt + 3; j < h - 4; j += 5) for (let i = px + 2; i < px + bw - 2; i += 4) if (r() < (act ? 0.45 : 0.25)) x.fillRect(i, j, 2, 2); }
        px += bw + (r() * 3 | 0);
      }
    }
    // trees along the bottom
    for (let px = -4; px < w; px += 7 + r() * 9) {
      const rr = 4 + r() * 5 | 0, ty = h - rr + 1;
      x.fillStyle = P.near; for (let j = -rr; j <= rr; j++) { const q = Math.sqrt(rr * rr - j * j) | 0; x.fillRect((px | 0) - q, ty + j, q * 2 + 1, 1); }
    }
    return c;
  }
  function boardArt(act, tw, th) {
    const P = PLACES[act], m = 5, [c, x] = canvas(tw * 8 + m * 2, th * 8 + m * 2 + 5);
    const w = c.width, h = c.height;
    x.fillStyle = C.ink; x.fillRect(0, 1, w, h - 2); x.fillRect(1, 0, w - 2, h);
    x.fillStyle = P.rim2; x.fillRect(1, 1, w - 2, h - 7); x.fillStyle = P.rim; x.fillRect(1, h - 6, w - 2, 5); x.fillRect(2, 2, w - 4, h - 9);
    x.fillStyle = C.ink; x.fillRect(m - 1, m - 1, tw * 8 + 2, th * 8 + 2);
    let s = 99 + act; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const col = (i + j) % 2 ? P.dark : P.light, X = m + i * tw, Y = m + j * th;
      x.fillStyle = col; x.fillRect(X, Y, tw, th);
      x.fillStyle = shade(col, 1.09); x.fillRect(X, Y, tw, 1); x.fillRect(X, Y, 1, th);
      x.fillStyle = shade(col, 0.9); x.fillRect(X, Y + th - 1, tw, 1); x.fillRect(X + tw - 1, Y, 1, th);
      for (let k = 0; k < 3; k++) x.fillRect(X + 3 + (r() * (tw - 9) | 0), Y + 3 + (r() * (th - 6) | 0), 2 + (r() * 4 | 0), 1);
    }
    return c;
  }

  root.Art = { C, KEY, canvas, sprite, outline, tint, flip, text, textW, wrap, piece, falls, pigeon, person, skyline, boardArt, shade, PLACES, SETS,
    icons: ICONS, nodes: NODES, trinkets: T, scenes: SCENES, BREAD, GOO };
})(self);
