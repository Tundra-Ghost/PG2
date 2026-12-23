// The game on screen: layout, input, animation and every screen.
// Drawn at low resolution, then scaled up by whole pixels.
(function () {
  'use strict';
  const E = self.Engine, A = self.Art, S = self.Sound, C = A.C;
  const cv = document.getElementById('game'), x = cv.getContext('2d'), live = document.getElementById('say');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const KEY = 'pigeon-chess-roguelike';
  const WORD = { n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen' };

  let VW = 200, VH = 320, SC = 2, tall = true, now = 0, last = 0;
  let zones = [], hot = null, down = null, focus = null, keys = false, mouse = null, pin = null, hoverInfo = null;
  let run = null, b = null, V = null, scr = 'title', D = {}, modal = null, wipe = 0;
  const meta = { level: 0, wins: 0, runs: 0, best: 0, taught: false, sound: true, music: true };

  // ---------------------------------------------------------------- saving

  let kept = null; // the saved run, until it is continued or replaced
  function save() {
    try {
      if (!run && kept) { localStorage.setItem(KEY, JSON.stringify(Object.assign({}, kept, { meta }))); return; }
      localStorage.setItem(KEY, JSON.stringify({ meta, run, b, node: V && V.node, scr, D })); } catch (e) { /* play on without saving */ }
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY)); if (!s) return;
      Object.assign(meta, s.meta);
      if (s.run && !s.run.over && s.run.v === 1) kept = s;
    } catch (e) { /* start fresh */ }
    S.opt.sound = meta.sound; S.opt.music = meta.music;
  }
  function resume() {
    const s = kept; run = s.run; D = s.D || {}; kept = null;
    S.music(run.act);
    if (s.scr === 'battle' && s.b && s.node) { b = s.b; openBattle(s.node); if (b.over) modal = 'over'; }
    else go(['reward', 'shop', 'nest', 'event'].includes(s.scr) ? s.scr : 'map', D);
  }

  // ---------------------------------------------------------------- loop

  const anims = [];
  const slow = () => calm.matches ? 0.4 : 1;
  function anim(ms, f) { return new Promise(done => anims.push({ t: 0, ms: Math.max(1, ms * slow()), f, done })); }
  const wait = ms => anim(ms);
  const ease = t => 1 - (1 - t) * (1 - t);

  function resize() {
    const d = devicePixelRatio || 1, w = innerWidth * d, h = innerHeight * d;
    tall = w / h < 1.15;
    const fit = Math.min(w / (tall ? 180 : 400), h / (tall ? 304 : 225));
    SC = Math.floor(fit); if (SC / d < 1.7) SC = Math.max(fit, 0.5);
    VW = Math.ceil(w / SC); VH = Math.ceil(h / SC);
    cv.width = VW; cv.height = VH; cv.style.width = VW * SC / d + 'px'; cv.style.height = VH * SC / d + 'px';
    x.imageSmoothingEnabled = false; bg.k = '';
  }
  function frame() {
    const t = performance.now(), dt = Math.max(0, Math.min(60, t - last)); last = t; now += dt;
    for (const a of anims.slice()) { a.t += dt; const p = Math.min(1, a.t / a.ms); if (a.f) a.f(p); if (p >= 1) { anims.splice(anims.indexOf(a), 1); a.done(); } }
    draw(dt);
  }
  function loop() { requestAnimationFrame(loop); frame(); }

  // ---------------------------------------------------------------- drawing helpers

  const memo = {};
  const get = (k, f) => memo[k] || (memo[k] = f());
  const icon = k => get('i' + k, () => A.sprite(A.icons[k]));
  const trinket = k => get('t' + k, () => A.outline(A.sprite(A.trinkets[k])));
  const nodeArt = k => get('n' + k, () => A.outline(A.sprite(A.nodes[k])));
  const pieceArt = (t, a) => get('p' + t + a, () => A.piece(t, a));
  const fallArt = (t, a) => get('f' + t + a, () => { const f = A.falls(pieceArt(t, a)); return [f, f.map(A.flip)]; });
  const bird = id => get('b' + id, () => A.pigeon(id));
  const face = (id, m, bl) => get('h' + id + m + bl, () => A.person(id, m, bl));
  const bread = () => get('bread', () => A.outline(A.sprite(A.BREAD)));
  const cross = () => get('cross', () => A.outline(A.sprite('XX....XX/XXX..XXX/.XXXXXX./..XXXX../..XXXX../.XXXXXX./XXX..XXX/XX....XX', { X: '#ff7a70' })));
  const goo = () => get('goo', () => A.sprite(A.GOO));

  const rect = (c, a, d, w, h) => { x.fillStyle = c; x.fillRect(Math.round(a), Math.round(d), Math.round(w), Math.round(h)); };
  const put = (s, a, d) => x.drawImage(s, Math.round(a), Math.round(d));
  const T = (s, a, d, c, al, sc) => A.text(x, s, a, d, c, al, sc);
  function para(s, a, d, w, c, max) { const l = A.wrap(s, w); l.slice(0, max || 99).forEach((t, i) => T(t, a, d + i * 9, c)); return d + Math.min(l.length, max || 99) * 9; }
  function box(a, d, w, h, fill, edge) {
    a = Math.round(a); d = Math.round(d); w = Math.round(w); h = Math.round(h);
    rect(C.ink, a + 1, d, w - 2, h); rect(C.ink, a, d + 1, w, h - 2);
    rect(edge || C.steel, a + 1, d + 1, w - 2, h - 2); rect(fill || C.night, a + 2, d + 2, w - 4, h - 4);
  }
  function zone(id, a, d, w, h, fn, o) {
    const z = Object.assign({ id, x: a, y: d, w, h, fn }, o); zones.push(z);
    const on = (mouse && !keys && inz(z, mouse)) || (keys && focus === id);
    if (on && z.info) hoverInfo = z.info;
    return { on, down: down === id };
  }
  const inz = (z, p) => p.x >= z.x && p.y >= z.y && p.x < z.x + z.w && p.y < z.y + z.h;
  function button(id, a, d, w, h, label, fn, o) {
    o = o || {}; a = Math.round(a); d = Math.round(d);
    const z = zone(id, a, d, w, h, o.off ? () => S.play('no') : fn, { label: o.say || label, info: o.info });
    const fill = o.off ? C.night : o.main ? C.amber : o.sel ? C.green : C.slate, k = z.down && !o.off ? 1 : 0;
    rect(C.ink, a + 1, d, w - 2, h); rect(C.ink, a, d + 1, w, h - 2);
    rect(A.shade(fill, 0.62), a + 1, d + 1, w - 2, h - 2);
    rect(fill, a + 1, d + 1 + k, w - 2, h - 4 - k); rect(A.shade(fill, z.on ? 1.45 : 1.2), a + 1, d + 1 + k, w - 2, 1);
    if (z.on) rect(A.shade(fill, 1.12), a + 1, d + 2 + k, w - 2, h - 6 - k);
    if (label) T(label, a + w / 2, d + (h - 3) / 2 - 3 + k, o.off ? C.steel : o.main ? C.ink : C.white, 0.5);
    return k;
  }
  const bg = { k: '' };
  function backdrop(act, sky) {
    const h = Math.round(sky || VH), k = act + '|' + VW + '|' + h;
    if (bg.k !== k) { bg.k = k; bg.c = A.skyline(act, VW, h, 11 + act * 5); }
    put(bg.c, 0, 0);
    if (h < VH) {
      const P = A.PLACES[act]; rect(P.ground, 0, h, VW, VH - h);
      for (let j = h; j < VH; j += 6) for (let i = (j / 6 % 2) * 9; i < VW; i += 18) rect(P.ground2, i, j, 9, 6);
    }
  }
  function shadowText(s, a, d, c, al, sc) { T(s, a + (sc || 1), d + (sc || 1), C.ink, al, sc); T(s, a, d, c, al, sc); }
  function say(s) { if (live.textContent !== s) live.textContent = s; }

  // ---------------------------------------------------------------- input

  function pos(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * VW, y: (e.clientY - r.top) / r.height * VH }; }
  const pickZone = p => { for (let i = zones.length - 1; i >= 0; i--) if (inz(zones[i], p)) return zones[i]; };
  cv.addEventListener('pointermove', e => { mouse = e.pointerType === 'mouse' ? pos(e) : null; keys = false; });
  cv.addEventListener('pointerleave', () => { mouse = null; });
  cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.focus(); S.start(); keys = false; const z = pickZone(pos(e)); down = z ? z.id : null; if (!z || !z.keep) pin = null; });
  addEventListener('pointerup', e => { const z = pickZone(pos(e)); if (z && z.id === down) fire(z); down = null; });
  addEventListener('pointercancel', () => { down = null; });
  function fire(z) { if (z.info) pin = z.info; if (z.fn) z.fn(); }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k];
    S.start();
    if (modal === 'over' && (k === 'Escape' || k === 'h')) return;
    if (dir) {
      e.preventDefault(); keys = true;
      const f = zones.find(z => z.id === focus);
      if (!f) { focus = (zones.find(z => z.first) || zones[0] || {}).id; return tell(); }
      const cx = f.x + f.w / 2, cy = f.y + f.h / 2; let best = null, top = 1e9;
      for (const z of zones) {
        if (z === f || z.id === 'all') continue;
        const dx = z.x + z.w / 2 - cx, dy = z.y + z.h / 2 - cy, along = dx * dir[0] + dy * dir[1], off = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]);
        if (along > 2 && along + off * 2.5 < top) { top = along + off * 2.5; best = z; }
      }
      if (best) { focus = best.id; tell(); }
    } else if (k === 'Enter' || k === ' ') {
      e.preventDefault(); const z = zones.find(q => q.id === focus) || zones.find(q => q.id === 'all' || q.first);
      keys = true; if (z && !e.repeat) fire(z);
    } else if (k === 'Tab' && zones.length) {
      e.preventDefault(); keys = true; const list = zones.filter(z => z.id !== 'all'), i = list.findIndex(z => z.id === focus);
      if (list.length) focus = list[(i + (e.shiftKey ? -1 : 1) + list.length) % list.length].id; tell();
    } else if (k === 'Escape') { if (modal && modal !== 'intro') modal = null; else if (V && scr === 'battle' && V.sel !== -1) select(-1); else if (scr !== 'title') modal = 'pause'; }
    else if (k === 'm') toggle('music'); else if (k === 'h' && scr !== 'title') { modal = 'help'; D.page = 0; }
    else if (scr === 'battle' && !modal && V && !V.busy) {
      if (k === 'p') select(V.sel === 'poop' ? -1 : 'poop'); else if (k === 's') strut();
      else if (/^[1-5]$/.test(k) && b.moves[k - 1]) select(V.sel === k - 1 ? -1 : k - 1);
    }
  });
  function tell() { const z = zones.find(q => q.id === focus); if (z) say([z.label, z.info].filter(Boolean).join('. ')); }
  function toggle(k) { meta[k] = !meta[k]; S.opt[k] = meta[k]; S.play('click'); save(); }

  function go(s, d) { scr = s; D = d || {}; pin = null; focus = null; modal = null; wipe = 1; if (s !== 'battle') { V = null; b = null; } save(); }

  // ---------------------------------------------------------------- battle

  function openBattle(node) {
    scr = 'battle'; wipe = 1; pin = null; modal = 'intro'; focus = null;
    V = { node, foe: E.FOES[node.foe], pcs: new Map(), pig: { x: b.pig.x, y: b.pig.y, z: 0, face: 0, pose: 'idle' }, goo: [], bread: [], falls: [], bits: [], pops: [],
      sel: -1, opts: [], armed: null, busy: false, shake: 0, mood: 0, moodT: 0, talk: null, look: null, flash: 0, start: b.start };
    S.music(run.act); sync(); refresh(); save();
  }
  function sync() {
    V.pcs = new Map(b.pieces.map(p => [p.id, { id: p.id, t: p.t, x: p.x, y: p.y, z: 0, stuck: p.stuck }]));
    V.pig.x = b.pig.x; V.pig.y = b.pig.y; V.pig.z = 0;
    V.goo = b.goo.map(g => g.slice()); V.bread = b.bread.map(g => g.slice()); V.sweep = b.sweep;
    V.hud = { hp: b.hp, crumbs: b.crumbs };
  }
  // Work out every option for the chosen move, and what each would do.
  function refresh() {
    V.armed = null;
    const l = V.sel === 'poop' ? E.poopMoves(b) : V.sel >= 0 ? E.stealMoves(b, V.sel) : E.walkMoves(b);
    V.opts = b.over ? [] : l.map(a => { const p = E.preview(b, a); return { a, x: a.x, y: a.y, danger: p.danger, win: p.win, hits: p.hits, crown: b.crowns > 1 && p.after.crowns < b.crowns }; });
    V.strut = b.over ? null : E.preview(b, { k: 'strut' });
    V.map = b.skip > 0 ? new Array(64).fill(0) : E.threatMap(b);
    V.stuckAll = V.sel === -1 && !V.opts.some(o => !o.danger) && V.strut && V.strut.danger;
  }
  function select(s) { if (V.busy) return; S.play('click'); V.sel = V.sel === s ? -1 : s; V.look = null; pin = null; refresh(); }

  function tapTile(i, j) {
    if (V.busy || b.over) return;
    const o = V.opts.find(q => q.x === i && q.y === j), p = E.at(b, i, j);
    if (o) return choose(o.a, o.danger, i + ',' + j);
    V.armed = null; V.look = p && p.t !== 'm' ? p.id : null;
    if (V.sel === 'poop' || !p) {
      // a square only a stolen move can reach: switch to that move
      for (let k = 0; k < b.moves.length; k++) if (k !== V.sel && E.stealMoves(b, k).some(a => a.x === i && a.y === j)) { select(k); return; }
      if (V.sel !== -1) select(-1);
    } else S.play('click');
  }
  function strut() { if (!V.busy && !b.over) choose({ k: 'strut' }, V.strut.danger, 'strut'); }
  function choose(a, danger, key) {
    if (danger && V.armed !== key) { V.armed = key; pin = null; S.play('warn'); say('Danger. You would lose a feather. Choose again to go anyway.'); return; }
    playTurn(a);
  }

  async function playTurn(a) {
    V.busy = true; V.look = null; V.armed = null; pin = null;
    const ev = E.act(b, a);
    if (!ev) { V.busy = false; return; }
    save();
    await show(ev);
    sync(); V.sel = -1; refresh(); V.busy = false;
    if (b.over) { await wait(b.over === 'win' ? 300 : 900); modal = 'over'; focus = null; if (b.over === 'lose') S.play('lose'); }
    else if (E.inDanger(b)) say('A piece is watching your square.');
  }

  const cx = i => V.bx + 5 + (i + 0.5) * V.tw, by = j => V.by + 5 + (j + 1) * V.th - 2;
  function mood(m, ms) { V.mood = m; V.moodT = now + ms; }
  function speak(s) { V.talk = { s, t: now + 2600 }; }
  function pop(s, i, j, c) { V.pops.push({ s, x: cx(i), y: by(j) - 16, t: 0, c: c || C.white }); }
  function burst(i, j, n, cols, up) {
    if (calm.matches) return;
    for (let k = 0; k < n; k++) V.bits.push({ x: cx(i), y: by(j) - 6, vx: (Math.random() - 0.5) * 2.4, vy: -Math.random() * (up || 1.8), g: up ? 0.05 : 0.09, l: 400 + Math.random() * 400, c: cols[k % cols.length], s: up && k % 2 ? 2 : 1 + (k % 3 === 0) });
  }
  const pickSay = l => l[Math.random() * l.length | 0];

  async function show(ev) {
    const P = V.pig; let hold = 0;
    const settle = async () => { if (hold) { const h = hold; hold = 0; await wait(h); } };
    for (let n = 0; n < ev.length; n++) {
      const e = ev[n];
      if (!['topple', 'crumbs', 'gain', 'combo'].includes(e.e)) await settle();
      const q = e.id && V.pcs.get(e.id);
      switch (e.e) {
        case 'move': {
          P.face = e.x < e.fx ? 1 : e.x > e.fx ? 0 : P.face;
          const fly = e.how !== 'walk', d = Math.hypot(e.x - e.fx, e.y - e.fy);
          S.play(fly ? 'flap' : 'step');
          await anim(fly ? 200 + d * 35 : 130 * Math.max(1, Math.round(d)), t => {
            P.x = e.fx + (e.x - e.fx) * t; P.y = e.fy + (e.y - e.fy) * t; P.z = fly ? Math.sin(t * Math.PI) * 22 : Math.abs(Math.sin(t * Math.PI * 2)) * 2;
            P.pose = fly ? (now / 60 | 0) % 2 ? 'up' : 'down' : (now / 60 | 0) % 2 ? 'step' : 'idle';
          });
          P.pose = 'idle'; P.z = 0; break;
        }
        case 'topple': {
          const from = q || { x: e.x, y: e.y }, dl = e.i * 75;
          V.falls.push({ t: -dl, type: e.t, x: from.x, y: from.y, dx: e.dx, dy: e.dy, go: () => {
            V.pcs.delete(e.id); S.play(e.t === 'k' ? 'king' : 'knock', e.i);
            burst(e.x, e.y, 5, [A.SETS[run.act].hi, A.SETS[run.act].a, C.pale]); V.shake = Math.max(V.shake, e.t === 'k' ? 6 : 2);
          } });
          hold = Math.max(hold, 240 + e.i * 75);
          if (e.t !== 'p' && e.t !== 'm') { mood(2, 1400); if (!b.over) speak(pickSay(V.foe.say)); }
          break;
        }
        case 'crumbs': V.hud.crumbs += e.n; pop('+' + e.n, e.x, e.y, C.bread); break;
        case 'gain': S.play('gain'); pop(WORD[e.t] + ' move!', b.pig.x, b.pig.y, C.mint); hold = Math.max(hold, 260); break;
        case 'combo': pop(e.n + ' in a row!', P.x, P.y - 0.8, C.amber); V.shake = 5; hold = Math.max(hold, 380); break;
        case 'rise': V.pcs.set(e.id, { id: e.id, t: 'k', x: e.x, y: e.y, z: 40, stuck: 0 }); speak('Not yet!');
          await anim(380, t => { V.pcs.get(e.id).z = 40 * (1 - ease(t)); }); S.play('knock', 0); V.shake = 3; break;
        case 'spawn': V.pcs.set(e.id, { id: e.id, t: e.t, x: e.x, y: e.y, z: 26, stuck: 0 }); await anim(160, t => { V.pcs.get(e.id).z = 26 * (1 - t); }); S.play('foe'); break;
        case 'late': speak('Send in another!'); break;
        case 'poop': S.play('poop'); P.face = e.x < e.fx ? 1 : e.x > e.fx ? 0 : P.face;
          V.shot = { x: e.fx, y: e.fy, z: 8 };
          await anim(260, t => { V.shot.x = e.fx + (e.x - e.fx) * t; V.shot.y = e.fy + (e.y - e.fy) * t; V.shot.z = 8 + Math.sin(t * Math.PI) * 16 - 8 * t; });
          V.shot = null; burst(e.x, e.y, 7, [C.white, C.pale]); break;
        case 'goo': V.goo.push([e.x, e.y]); break;
        case 'stuck': if (q) { q.stuck = e.n; pop('Stuck', q.x, q.y); mood(1, 1200); } V.goo = V.goo.filter(g => !q || g[0] !== q.x || g[1] !== q.y); break;
        case 'free': if (q) q.stuck = 0; break;
        case 'strut': S.play('coo'); P.pose = 'puff'; mood(1, 1200); pop('Power +' + e.n, P.x, P.y, C.amber);
          await anim(420, t => { P.z = Math.abs(Math.sin(t * Math.PI * 2)) * 3; P.face = t < 0.5 ? 0 : 1; }); P.pose = 'idle'; P.z = 0; break;
        case 'eat': V.bread = V.bread.filter(g => g[0] !== e.x || g[1] !== e.y); S.play('crumb'); pop('+1 poop', e.x, e.y, C.bread); await wait(120); break;
        case 'crush': V.bread = V.bread.filter(g => g[0] !== e.x || g[1] !== e.y); break;
        case 'bread': V.bread.push([e.x, e.y]); break;
        case 'again': pop('Go again!', P.x, P.y, C.mint); await wait(200); break;
        case 'foeturn': await wait(60); break;
        case 'skip': speak('Hm? Is it my turn?'); await wait(250); break;
        case 'attack': case 'foe': if (q) {
          S.play('foe'); q.stuck = 0; const far = Math.hypot(e.x - e.fx, e.y - e.fy);
          await anim(130 + far * 22, t => { const u = ease(t); q.x = e.fx + (e.x - e.fx) * u; q.y = e.fy + (e.y - e.fy) * u; q.z = Math.sin(t * Math.PI) * (q.t === 'n' ? 14 : 5); }); q.z = 0;
        } break;
        case 'hit': V.hud.hp--; V.flash = 1; V.shake = 7; S.play('hit'); mood(0, 1800); speak(V.foe.win);
          burst(e.x, e.y, 14, [C.pale, C.grey, C.white], 2.6); pop('-1 feather', e.x, e.y, C.pink); await wait(220); break;
        case 'block': S.play('gain'); pop('Blocked!', P.x, P.y, C.sky); await wait(200); break;
        case 'bone': pop('Wishbone snaps!', P.x, P.y, C.amber); V.hud.hp = 1; await wait(400); break;
        case 'heal': V.hud.hp++; pop('+1 feather', P.x, P.y, C.mint); break;
        case 'flee': S.play('flap'); P.face = e.x < e.fx ? 1 : 0;
          await anim(420, t => { P.x = e.fx + (e.x - e.fx) * t; P.y = e.fy + (e.y - e.fy) * t; P.z = Math.sin(t * Math.PI) * 30; P.pose = (now / 60 | 0) % 2 ? 'up' : 'down'; }); P.pose = 'idle'; P.z = 0; break;
        case 'promote': if (q) { q.t = 'q'; S.play('gain'); pop('Promoted!', q.x, q.y, C.pink); speak('A new queen!'); await wait(300); } break;
        case 'warn': V.sweep = { axis: e.axis, i: e.i }; S.play('warn'); speak('Mind the cane!'); mood(1, 1500); break;
        case 'sweep': V.cane = { axis: e.axis, i: e.i, t: 0 }; S.play('swing'); V.shake = 4; await anim(260, t => { V.cane.t = t; }); V.cane = null; V.sweep = null; break;
        case 'win': await settle(); S.play('win'); mood(2, 99999); speak(V.foe.lose);
          P.pose = 'puff'; await anim(1100, t => { P.z = Math.abs(Math.sin(t * Math.PI * 4)) * 5; P.face = Math.floor(t * 4) % 2; }); P.z = 0; break;
      }
    }
    await settle();
  }

  // ---------------------------------------------------------------- battle screen

  function layout() {
    const n = 2 + E.slots(b), L = {};
    if (tall) {
      L.tw = Math.min(28, Math.floor((VW - 10) / 8)); const need = 14 + 40 + 15 + 82;
      L.th = Math.max(18, Math.min(L.tw - 2, Math.floor((VH - need) / 8))); L.tw = Math.min(L.tw, L.th + 3);
      const bh = L.th * 8 + 15, spare = Math.max(0, VH - need - L.th * 8);
      L.bx = (VW - L.tw * 8 - 10) >> 1; L.by = 14 + 40 + (spare * 0.45 | 0); L.sky = L.by + 6;
      const y = L.by + bh + 2 + (spare * 0.2 | 0), even = Math.min(44, Math.floor((VW - 6) / n) - 2), w0 = Math.max(even, 32),
        w = Math.min(even, Math.floor((VW - 6 - 2 * (w0 + 2)) / (n - 2)) - 2), x0 = (VW - 2 * (w0 + 2) - (n - 2) * (w + 2) + 2) >> 1;
      L.btn = i => i < 2 ? [x0 + i * (w0 + 2), y, w0, 28] : [x0 + 2 * (w0 + 2) + (i - 2) * (w + 2), y, w, 28];
      L.info = [3, y + 30, VW - 6, 33]; L.tr = [4, y + 64, VW - 8]; L.foe = [L.bx + 4, L.by - 38];
      L.bub = [L.bx + 52, L.by - 37, VW - L.bx - 56]; L.side = null;
    } else {
      L.th = Math.max(20, Math.min(26, Math.floor((VH - 14 - 26) / 8))); L.tw = L.th + 2;
      L.bx = (VW - L.tw * 8 - 10) >> 1; L.by = 14 + ((VH - 14 - L.th * 8 - 15) >> 1) + 4; L.sky = VH * 0.45;
      const pw = Math.min(150, L.bx - 8), rx = L.bx + L.tw * 8 + 14, w3 = Math.floor((pw - 4) / 3), y = L.by + 2;
      L.btn = i => i < 2 ? [rx + i * ((pw + 2) / 2 | 0), y, (pw - 2) / 2 | 0, 28] : [rx + (i - 2) % 3 * (w3 + 2), y + 30 + ((i - 2) / 3 | 0) * 30, w3, 28];
      const r = Math.ceil(E.slots(b) / 3), iy = y + 32 + r * 30;
      L.info = [rx, iy, pw, 60]; L.tr = [rx, iy + 63, pw];
      L.foe = [(L.bx - 46) >> 1, L.by + 34]; L.bub = [4, L.by - 2, L.bx - 8]; L.side = [(L.bx - pw) >> 1, L.by + 76, pw];
    }
    return L;
  }

  const HATCH = () => get('hatch' + V.tw + V.th, () => { const [c, h] = A.canvas(V.tw, V.th); h.fillStyle = C.red; for (let j = 0; j < V.th; j++) for (let i = 0; i < V.tw; i++) if ((i + j) % 4 === 0) h.fillRect(i, j, 1, 1); h.fillRect(0, 0, V.tw, 1); h.fillRect(0, V.th - 1, V.tw, 1); h.fillRect(0, 0, 1, V.th); h.fillRect(V.tw - 1, 0, 1, V.th); return c; });
  function brackets(X, Y, w, h, c) {
    for (const [o, k] of [[1, C.ink], [0, c]]) for (const [a, d, sx, sy] of [[0, 0, 1, 1], [w - 1, 0, -1, 1], [0, h - 1, 1, -1], [w - 1, h - 1, -1, -1]]) {
      rect(k, X + a - (sx < 0 ? 4 : 0) + (sx < 0 ? 0 : 0), Y + d + o, 5, 1); rect(k, X + a + (o && sx > 0 ? 1 : 0) - (o && sx < 0 ? 1 : 0), Y + d - (sy < 0 ? 4 : 0), 1, 5);
    }
  }

  function drawBattle(dt) {
    const L = layout(); Object.assign(V, { bx: L.bx, by: L.by, tw: L.tw, th: L.th });
    const act = run.act, set = act, live = !V.busy && !b.over && !modal;
    backdrop(act, L.sky);
    // the opponent, behind the table
    if (now > V.moodT && V.mood !== 0) V.mood = 0;
    const head = face(V.node.foe, V.mood, (now % 3400) < 130), nod = calm.matches ? 0 : Math.round(Math.sin(now / 700));
    put(head, L.foe[0], L.foe[1] + nod);
    if (V.shake > 0) { V.shake = Math.max(0, V.shake - dt * 0.03); if (!calm.matches) { x.save(); x.translate(Math.round((Math.random() - 0.5) * V.shake), Math.round((Math.random() - 0.5) * V.shake)); } }
    const shook = V.shake > 0 && !calm.matches;
    put(get('board' + act + L.tw + L.th, () => A.boardArt(act, L.tw, L.th)), L.bx, L.by);
    const tx = i => L.bx + 5 + i * L.tw, ty = j => L.by + 5 + j * L.th;

    // zones first, so hovering is known before the markers are drawn
    let hov = null;
    if (!modal) for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const p = E.at(b, i, j), o = V.opts.find(q => q.x === i && q.y === j);
      const lab = 'abcdefgh'[i] + (8 - j) + (p ? ' ' + E.NAMES[p.t] : b.pig.x === i && b.pig.y === j ? ' You' : '') + (o ? o.danger ? ', danger' : o.win ? ', wins' : ', safe' : '');
      const z = zone('t' + i + j, tx(i), ty(j), L.tw, L.th, () => tapTile(i, j), { label: lab, first: b.pig.x === i && b.pig.y === j });
      if (z.on) hov = [i, j];
    }
    for (const g of V.goo) put(goo(), tx(g[0]) + (L.tw - 14 >> 1), ty(g[1]) + (L.th - 8 >> 1));
    if (live) for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if (V.map[j * 8 + i]) { x.globalAlpha = 0.68; put(HATCH(), tx(i), ty(j)); x.globalAlpha = 1; }
    if (V.sweep) { const s = V.sweep, on = calm.matches || (now / 220 | 0) % 2; x.globalAlpha = on ? 0.6 : 0.35; s.axis === 'row' ? rect(C.amber, tx(0), ty(s.i), L.tw * 8, L.th) : rect(C.amber, tx(s.i), ty(0), L.tw, L.th * 8); x.globalAlpha = 1; }
    for (const g of V.bread) put(bread(), cx(g[0]) - 6, by(g[1]) - 9 + (calm.matches ? 0 : Math.round(Math.sin(now / 300 + g[0]))));

    // where the chosen piece, or the one being looked at, can go
    const lookAt = hov && !V.opts.some(o => o.x === hov[0] && o.y === hov[1]) ? E.at(b, hov[0], hov[1]) : b.pieces.find(p => p.id === V.look);
    if (live && lookAt && lookAt.t !== 'm') for (const [i, j] of E.reach(b, lookAt, E.grid(b))) { x.globalAlpha = 0.55; rect(C.red, tx(i) + 2, ty(j) + 2, L.tw - 4, L.th - 4); x.globalAlpha = 1; }
    if (live) for (const o of V.opts) {
      const X = tx(o.x), Y = ty(o.y), c = o.win || o.crown ? C.amber : o.danger ? C.red : V.sel === 'poop' ? C.white : C.mint, full = E.at(b, o.x, o.y);
      if (full) continue;
      const mx = X + (L.tw >> 1), my = Y + (L.th >> 1);
      if (o.danger) put(cross(), mx - 5, my - 5);
      else { rect(C.ink, mx - 3, my - 2, 6, 5); rect(C.ink, mx - 2, my - 3, 4, 7); rect(c, mx - 2, my - 2, 4, 4); }
    }

    // pieces and the pigeon, back to front
    const things = [...V.pcs.values()].map(p => ({ y: p.y, f: () => drawPiece(p, set) }));
    things.push({ y: V.pig.y + 0.01, f: drawPig });
    things.sort((a, c) => a.y - c.y).forEach(t => t.f());
    for (const f of V.falls.slice()) {
      f.t += dt / slow(); if (f.t < 0) continue; if (f.go) { f.go(); f.go = null; }
      const t = f.t / 430; if (t >= 1) { V.falls.splice(V.falls.indexOf(f), 1); continue; }
      if (t > 0.72 && (now / 40 | 0) % 2) continue;
      const left = f.dx < 0 || (!f.dx && f.x % 2), fr = Math.min(4, t * 8 | 0), s = fallArt(f.type, set)[left ? 1 : 0][fr], u = ease(t);
      put(s, cx(f.x) - 26 + f.dx * u * 14, by(f.y) - 26 + f.dy * u * 10 - Math.sin(Math.min(1, t * 1.6) * Math.PI) * 7);
    }
    if (V.shot) { const X = cx(V.shot.x), Y = by(V.shot.y) - V.shot.z; rect(C.ink, X - 3, Y - 3, 6, 6); rect(C.white, X - 2, Y - 2, 4, 4); }
    if (V.cane) { const s = V.cane, t = s.t * 8; if (s.axis === 'row') { rect(C.ink, tx(0), ty(s.i) + L.th / 2 - 3, t * L.tw, 6); rect(C.crust, tx(0), ty(s.i) + L.th / 2 - 2, t * L.tw, 4); } else { rect(C.ink, tx(s.i) + L.tw / 2 - 3, ty(0), 6, t * L.th); rect(C.crust, tx(s.i) + L.tw / 2 - 2, ty(0), 4, t * L.th); } }

    // brackets around pieces you can hit; the whole line lights up when you point at one
    if (live) {
      const aim = V.opts.find(o => (hov && o.x === hov[0] && o.y === hov[1]) || V.armed === o.x + ',' + o.y);
      for (const o of V.opts) if (E.at(b, o.x, o.y)) {
        const c = o.win || o.crown ? C.amber : o.danger ? '#ff8a80' : V.sel === 'poop' ? C.white : C.mint;
        brackets(tx(o.x), ty(o.y), L.tw, L.th, c);
        if (o.danger) put(icon('skull'), tx(o.x) + L.tw - 8, ty(o.y) + L.th - 9);
        if (o.win) put(icon('crown'), tx(o.x) + L.tw - 8, ty(o.y) + L.th - 9);
      }
      if (aim) for (const id of aim.hits) { const p = b.pieces.find(q => q.id === id); if (p) brackets(tx(p.x), ty(p.y), L.tw, L.th, (now / 160 | 0) % 2 ? C.white : C.amber); }
      if (hov && keys) brackets(tx(hov[0]), ty(hov[1]), L.tw, L.th, C.white);
    }
    for (const p of V.bits.slice()) { p.l -= dt; if (p.l <= 0) { V.bits.splice(V.bits.indexOf(p), 1); continue; } p.x += p.vx * dt / 16; p.y += p.vy * dt / 16; p.vy += p.g * dt / 16; rect(p.c, p.x, p.y, p.s, p.s); }
    V.pops = V.pops.filter(p => (p.t += dt) < 1000);
    V.pops.forEach((p, i) => { const w = A.textW(p.s) / 2, X = Math.max(w + 3, Math.min(VW - w - 3, p.x)), Y = p.y - ease(p.t / 1000) * 12 - (V.pops.slice(0, i).filter(q => Math.abs(q.x - p.x) < 40 && Math.abs(q.y - p.y) < 9).length * 9); for (const [a, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) T(p.s, X + a, Y + d, C.ink, 0.5); T(p.s, X, Y, p.c, 0.5); });
    if (shook) x.restore();
    if (V.flash > 0) { V.flash -= dt / 260; x.globalAlpha = Math.max(0, V.flash) * 0.35; rect(C.red, 0, 0, VW, VH); x.globalAlpha = 1; }

    drawBubble(L); drawBar(V.hud.hp, b.maxHp, V.hud.crumbs); drawButtons(L); drawInfo(L); drawTrinkets(b.trinkets, ...L.tr);
    if (L.side) {
      const [sx, sy, sw] = L.side; let y = sy;
      box(sx, y, sw, VH - y - 6 > 92 ? 92 : VH - y - 6, C.night); y += 6;
      T(V.foe.name, sx + 6, y, C.white); y += 11;
      T('Moves a turn: ' + b.tempo, sx + 6, y, C.pale); y += 10;
      T('King crowns: ' + b.crowns, sx + 6, y, C.amber); y += 10;
      if (V.foe.rule) para(V.foe.rule, sx + 6, y + 1, sw - 11, C.pale, 5);
      else if (b.turn < E.LATE) para('Extra pawns from turn ' + E.LATE, sx + 6, y, sw - 11, C.pale);
      else para('Extra pawns are coming!', sx + 6, y, sw - 11, C.pink);
    }
  }

  function shadow(X, Y, w) { x.globalAlpha = 0.35; rect(C.ink, X - w / 2, Y - 1, w, 3); rect(C.ink, X - w / 2 + 1, Y - 2, w - 2, 5); x.globalAlpha = 1; }
  function drawPiece(p, set) {
    const s = pieceArt(p.t, set), X = cx(p.x), Y = by(p.y);
    shadow(X + 1, Y, 12); put(s, X - s.width / 2, Y - s.height + 1 - p.z);
    if (p.stuck > 0) { const w = 10; rect(C.white, X - w / 2, Y - s.height, w, 3); rect(C.white, X - 3, Y - s.height + 3, 2, 4); rect(C.white, X + 1, Y - s.height + 3, 2, 2); rect(C.pale, X + 3, Y - s.height + 2, 2, 1); }
    if (p.t === 'k' && b.crowns > 1) for (let i = 0; i < b.crowns; i++) { rect(C.ink, X - b.crowns * 2.5 + i * 5, Y - s.height - 5 - p.z, 6, 5); rect(C.amber, X - b.crowns * 2.5 + 1 + i * 5, Y - s.height - 4 - p.z, 4, 3); }
  }
  function drawPig() {
    const P = V.pig, a = bird(run.bird); let k = P.pose;
    if (k === 'idle' && !V.busy && !calm.matches) k = (now % 1900) < 160 || ((now % 1900) > 320 && (now % 1900) < 480) ? 'bob' : 'idle';
    if (b.strut && k === 'idle') k = 'puff';
    const s = a[k][P.face], X = cx(P.x), Y = by(P.y);
    shadow(X, Y, 14);
    x.fillStyle = C.mint; if (!V.busy) { x.globalAlpha = 0.5; rect(C.mint, X - 9, Y, 18, 2); x.globalAlpha = 1; }
    put(s, X - s.width / 2, Y - s.height + 2 - P.z);
  }
  function drawBubble(L) {
    if (!V.talk || now > V.talk.t || modal) return;
    const [bx, y, w] = L.bub, l = A.wrap(V.talk.s, w - 12).slice(0, 3), ww = Math.max(...l.map(A.textW)) + 10, hh = l.length * 9 + 7;
    const X = tall ? bx : bx + (w - ww) / 2;
    rect(C.ink, X, y + 1, ww, hh - 2); rect(C.ink, X + 1, y, ww - 2, hh); rect(C.white, X + 1, y + 1, ww - 2, hh - 2);
    if (tall) { rect(C.ink, X - 4, y + 9, 5, 5); rect(C.white, X - 3, y + 10, 5, 3); } else { rect(C.ink, X + ww / 2 - 3, y + hh - 1, 6, 4); rect(C.white, X + ww / 2 - 2, y + hh - 2, 4, 4); }
    l.forEach((t, i) => T(t, X + 5, y + 4 + i * 9, C.ink));
  }

  // top bar: feathers, crumbs, turn or place, menu
  function drawBar(hp, max, crumbs) {
    rect(C.ink, 0, 0, VW, 14); rect(C.night, 0, 0, VW, 13);
    let X = 3; const step = max > 6 ? 6 : 8;
    for (let i = 0; i < max; i++) { x.globalAlpha = i < hp ? 1 : 0.22; put(icon('feather'), X, 3); x.globalAlpha = 1; X += step; }
    X += 5; put(icon('crumb'), X, 3); X = T(crumbs, X + 10, 3, C.bread) + 7;
    if (scr === 'battle') { put(icon('clock'), X, 3); T(b.turn < E.LATE ? b.turn + '/' + E.LATE : b.turn, X + 10, 3, b.turn >= E.LATE ? C.pink : C.pale); if (tall) { const q = VW - 22; T('x' + b.tempo, q, 3, C.pale, 1); T('Moves', q - 14, 3, C.pale, 1); } }
    else T(E.ACTS[run.act].name, VW - 22, 3, C.pale, 1);
    zone('menu', VW - 22, 0, 22, 18, () => { modal = 'pause'; S.play('click'); }, { label: 'Menu' }); put(icon('pause'), VW - 13, 3);
  }

  const MOVE_TEXT = { n: 'Jump like a Knight.', b: 'Fly diagonally like a Bishop.', r: 'Fly straight like a Rook.', q: 'Fly any direction like a Queen.' };
  function drawButtons(L) {
    if (modal) return;
    const off = V.busy || !!b.over, sd = V.strut && V.strut.danger && !off;
    let [X, Y, w, h] = L.btn(0), k = button('strut', X, Y, w, h, '', strut, { off, say: 'Strut' + (sd ? ', danger' : ''), info: V.armed === 'strut' ? null : 'Strut: stay here and puff up. Your next knock topples ' + (E.count(b, 'sock') ? 2 : 1) + ' more.' });
    put(icon('strut'), X + w / 2 - 4, Y + 4 + k); T('Strut', X + w / 2, Y + 14 + k, off ? C.steel : C.white, 0.5);
    if (sd) put(icon('skull'), X + w - 10, Y + 2);
    [X, Y, w, h] = L.btn(1); k = button('poop', X, Y, w, h, '', () => select('poop'), { off: off || !b.poop, sel: V.sel === 'poop', say: 'Poop, ' + b.poop + ' left', info: 'Poop: free to use. A piece you hit is stuck for ' + (2 + E.count(b, 'gum')) + ' turns. On a square, it blocks the way.' });
    x.globalAlpha = b.poop ? 1 : 0.4; put(icon('poop'), X + w / 2 - 9, Y + 4 + k); x.globalAlpha = 1; T(b.poop, X + w / 2 + 3, Y + 5 + k, C.white); T('Poop', X + w / 2, Y + 14 + k, off || !b.poop ? C.steel : C.white, 0.5);
    for (let i = 0; i < E.slots(b); i++) {
      const t = b.moves[i]; [X, Y, w, h] = L.btn(2 + i);
      k = button('slot' + i, X, Y, w, h, '', () => select(i), { off: off || !t, sel: V.sel === i, say: t ? 'Stolen ' + WORD[t] + ' move' : 'Empty slot', info: t ? MOVE_TEXT[t] + ' Used once.' : 'Topple a Knight, Bishop, Rook or Queen to steal its move.' });
      if (t) { const s = pieceArt(t, run.act); put(s, X + w / 2 - s.width / 2, Y + 23 - s.height + k); } else T('-', X + w / 2, Y + 9, C.steel, 0.5);
    }
  }

  const TIPS = [
    'You are the pigeon. Tap a dot to walk. Knock down the king to win.',
    'Red squares are watched. End your turn there and you lose a feather.',
    'Walk into a piece to knock it over. It takes the one behind it down too.',
    'Topple a big piece and you steal its move. Tap it below to use it.',
    'Poop is free. It glues a piece in place, so it cannot hit you.',
    'Strut when you are safe. Your next knock will be stronger.',
  ];
  function drawInfo(L) {
    const [X, Y, w, h] = L.info; let s = '', c = C.white, edge = C.steel;
    if (V.armed) { s = 'Danger! You will lose a feather. Tap again to go anyway.'; c = '#ffb3ab'; edge = C.red; }
    else if (pin || hoverInfo) s = pin || hoverInfo;
    else if (V.look && b.pieces.some(p => p.id === V.look)) { const p = b.pieces.find(q => q.id === V.look); s = E.NAMES[p.t] + (p.stuck ? ': stuck for ' + p.stuck + ' turn' + (p.stuck > 1 ? 's' : '') + '. It cannot hit you.' : p.t === 'p' ? ': walks down, hits diagonally. Becomes a Queen at the bottom.' : p.t === 'k' ? ': hits any square next to it. Knock it down to win.' : ': red squares show what it can hit.'); }
    else if (V.busy) s = '';
    else if (b.sweep) { s = 'The cane is coming! Get out of the yellow line.'; c = C.amber; }
    else if (V.sel === 'poop') s = 'Pick a piece to glue, or a square to block.';
    else if (V.sel >= 0) s = (MOVE_TEXT[b.moves[V.sel]] || '') + ' Pick a square, or tap the button again to cancel.';
    else if (V.stuckAll) { s = 'Every square is watched! Try poop or a stolen move.'; c = C.amber; }
    else if (!meta.taught) s = TIPS[Math.min(b.turn - 1, TIPS.length - 1)];
    else if (E.inDanger(b)) { s = 'You are being watched. Move, or glue the piece.'; c = '#ffb3ab'; }
    else s = 'Knock power ' + (b.power + E.count(b, 'cap') + b.strut) + '. ' + (b.crowns > 1 ? 'The king has ' + b.crowns + ' crowns.' : 'Knock down the king!');
    box(X, Y, w, h, C.night, edge); para(s, X + 5, Y + 4, w - 9, c, Math.floor((h - 6) / 9));
  }
  function drawTrinkets(list, X, Y, w) {
    const ids = [...new Set(list)]; if (!ids.length) return;
    // wrap onto as many rows as fit, then squeeze
    const rows = Math.max(1, Math.floor((VH - Y) / 13)), fit = Math.floor(w / 14), per = Math.max(fit, Math.ceil(ids.length / rows)), sp = per > fit ? (w - 13) / (per - 1) : 14;
    ids.forEach((id, i) => {
      const row = Math.floor(i / per), a = X + i % per * sp, d = Y + row * 13, n = list.filter(t => t === id).length, t = E.TRINKETS[id];
      zone('tr' + id, a, d, Math.min(14, sp), 14, null, { label: t.name, info: t.name + (n > 1 ? ' x' + n : '') + ': ' + t.text, keep: true });
      put(trinket(id), a, d); if (n > 1) { rect(C.ink, a + 7, d + 5, 6, 8); T(n, a + 8, d + 5, C.white); }
    });
  }

  // ---------------------------------------------------------------- windows

  function dim() { x.globalAlpha = 0.62; rect(C.ink, 0, 0, VW, VH); x.globalAlpha = 1; zones = []; hoverInfo = null; }
  function win(w, h, title) {
    w = Math.min(w, VW - 8); h = Math.min(h, VH - 4); const X = (VW - w) >> 1, Y = (VH - h) >> 1;
    box(X, Y, w, h, C.night, C.grey); if (title) { rect(C.slate, X + 2, Y + 2, w - 4, 15); T(title, VW / 2, Y + 6, C.white, 0.5); }
    return [X, Y, w, h];
  }

  function drawIntro() {
    const f = V.foe, n = V.node; dim();
    const lines = A.wrap(f.rule || '', 148), h = 98 + (f.rule ? lines.length * 9 + 6 : 0), [X, Y, w] = win(168, h);
    put(face(n.foe, 1, 0), X + 8, Y + 10);
    T(n.t === 'boss' ? 'Boss' : n.t === 'elite' ? 'Tough table' : 'Board ' + (run.boards + 1), X + 60, Y + 12, n.t === 'fight' ? C.pale : C.amber);
    para(f.name, X + 60, Y + 23, w - 66, C.white); T('"' + f.say[0] + '"', X + w / 2, Y + 57, C.pale, 0.5);
    if (f.rule) para(f.rule, X + 10, Y + 71, 148, C.amber);
    button('all', X + w / 2 - 35, Y + h - 28, 70, 22, 'Play', () => { modal = null; S.play('coo'); speak(f.say[0]); }, { main: 1 });
    zones[zones.length - 1].first = true;
  }
  function drawOver() {
    if (b.over === 'win') {
      const [X, Y, w, h] = (dim(), win(164, 100, 'Checkmate, sort of'));
      const s = bird(run.bird).puff[(now / 400 | 0) % 2]; put(s, X + w / 2 - 14, Y + 22);
      T('You toppled ' + (b.toppled - V.start) + ' pieces', X + w / 2, Y + 49, C.white, 0.5); T('in ' + b.turn + ' turn' + (b.turn > 1 ? 's' : '') + '.', X + w / 2, Y + 58, C.white, 0.5);
      button('ok', X + w / 2 - 35, Y + h - 28, 70, 22, 'Strut off', afterWin, { main: 1 });
    } else {
      const [X, Y, w, h] = (dim(), win(164, 100, 'Shooed away')); put(face(V.node.foe, 0, 0), X + 8, Y + 24);
      para('"' + V.foe.win + '"', X + 60, Y + 32, w - 68, C.white);
      button('ok', X + w / 2 - 35, Y + h - 28, 70, 22, 'Fly home', () => { E.finishBattle(run, b, V.node); finish(); }, { main: 1 });
    }
  }
  function afterWin() {
    const node = V.node; meta.taught = true; E.finishBattle(run, b, node);
    if (run.over) return finish();
    go('reward', { offers: E.offer(run, 3, node.t === 'fight' ? 0 : 2), boss: node.t === 'boss' });
  }
  function finish() {
    const lv = run.level; meta.runs++; meta.best = Math.max(meta.best, run.boards);
    if (run.over === 'win') { meta.wins++; meta.level = Math.min(5, Math.max(meta.level, lv + 1)); }
    S.play(run.over === 'win' ? 'win' : 'coo'); go('end', { more: run.over === 'win' && lv < 5 });
  }

  function drawPause() {
    dim(); const [X, Y, w] = win(140, 158, 'Paused'), bw = w - 20;
    const rows = [['Keep playing', () => { modal = null; }, 1], ['How to play', () => { modal = 'help'; D.page = 0; }], ['Sound: ' + (meta.sound ? 'on' : 'off'), () => toggle('sound')], ['Music: ' + (meta.music ? 'on' : 'off'), () => toggle('music')],
      scr === 'title' || scr === 'birds' || scr === 'end' ? null : [D.sure ? 'Tap again to end run' : 'Give up this run', () => { if (!D.sure) { D.sure = true; return; } D.sure = false; run.over = 'lose'; if (b) { run.toppled = b.toppled; run.crumbs = b.crumbs; } finish(); }]].filter(Boolean);
    rows.forEach((r, i) => button('pm' + i, X + 10, Y + 24 + i * 26, bw, 22, r[0], () => { S.play('click'); r[1](); }, { main: r[2], off: i === 4 && V && (V.busy || b.over) }));
  }

  // Help pages are small scenes on a strip of board.
  const HELP = [
    ['Knock down the king', 'You are one pigeon against a whole chess set. Walk 1 square in any direction. Topple the king and the board is yours.', [['pig', 0], ['mark', 1], ['k', 3]]],
    ['Pieces fall in a line', 'Walk into a piece to knock it over. It falls away from you and takes the next piece with it. Knock power 2 means 2 pieces.', [['pig', 0], ['hit', 1, 'p'], ['hit', 2, 'n'], ['r', 3]]],
    ['Steal their moves', 'Topple a Knight, Bishop, Rook or Queen and you can fly like it, once. You can knock things over when you land, too.', [['pig', 0], ['n', 1], ['b', 2], ['q', 3]]],
    ['Watch the red squares', 'Red squares are watched. If you end your turn on one, you lose a feather and get shooed away. No red, no risk. A skull means a move would end in danger.', [['pig', 0], ['red', 1], ['red', 2], ['r', 3]]],
    ['Poop on the board', 'Pooping is free. It glues a piece so it cannot move or hit you. On an empty square it blocks long moves. Eat bread for more.', [['pig', 0], ['bread', 1], ['goo', 2], ['stuck', 3, 'r']]],
    ['Strut like you won', 'Strutting uses your turn but adds 1 knock power, up to 2, until your next knock. From turn ' + E.LATE + ' extra pawns arrive, so do not strut all day.', [['puff', 0], ['hit', 1, 'p'], ['hit', 2, 'p'], ['hit', 3, 'k']]],
  ];
  function drawHelp() {
    dim(); const p = Math.min(D.page || 0, HELP.length - 1), [title, body, scene] = HELP[p], [X, Y, w, h] = win(176, 176, title), P = A.PLACES[run ? run.act : 0], a = run ? run.act : 0;
    const t = 30, sx = X + (w - t * 4) / 2, sy = Y + 24; rect(C.ink, sx - 1, sy - 1, t * 4 + 2, 28);
    scene.forEach(([k, i, q]) => {
      rect(i % 2 ? P.dark : P.light, sx + i * t, sy, t, 26); const mx = sx + i * t + t / 2, my = sy + 22;
      const pc = (type) => { const s = pieceArt(type, a); shadow(mx + 1, my, 12); put(s, mx - s.width / 2, my - s.height + 1); };
      if (k === 'pig' || k === 'puff') { const s = bird(run ? run.bird : 'gary')[k === 'pig' ? 'idle' : 'puff'][0]; shadow(mx, my, 14); put(s, mx - s.width / 2, my - s.height + 2); }
      else if (k === 'mark') rect(C.ink, mx - 3, sy + 10, 6, 6), rect(C.mint, mx - 2, sy + 11, 4, 4);
      else if (k === 'red') { x.globalAlpha = 0.55; rect(C.red, sx + i * t + 1, sy + 1, t - 2, 24); x.globalAlpha = 1; }
      else if (k === 'bread') put(bread(), mx - 6, sy + 9); else if (k === 'goo') put(goo(), mx - 7, sy + 10);
      else if (k === 'hit') { pc(q); brackets(sx + i * t + 1, sy + 1, t - 2, 23, C.amber); }
      else if (k === 'stuck') { pc(q); rect(C.white, mx - 5, my - 14, 10, 4); rect(C.white, mx - 3, my - 10, 2, 4); }
      else pc(k);
    });
    para(body, X + 9, sy + 34, w - 17, C.white);
    const y = Y + h - 27; T((p + 1) + ' of ' + HELP.length, X + w / 2, y + 7, C.pale, 0.5);
    button('hb', X + 8, y, 50, 21, p ? 'Back' : 'Close', () => { S.play('click'); p ? D.page = p - 1 : modal = null; });
    button('hn', X + w - 58, y, 50, 21, p < HELP.length - 1 ? 'Next' : 'Done', () => { S.play('click'); p < HELP.length - 1 ? D.page = p + 1 : modal = null; }, { main: 1 });
  }

  // ---------------------------------------------------------------- title

  function logo() {
    return get('logo', () => {
      const [c, g] = A.canvas(150, 74);
      const word = (s, y, sc, cols) => {
        const w = A.textW(s) * sc, X = (150 - w) >> 1, [t, u] = A.canvas(150, 40);
        A.text(u, s, X, 3, '#ffffff', 0, sc);
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [0, 2], [1, 2], [-1, 2], [0, 3], [1, 3], [0, 4], [1, 4], [-1, 3], [-1, 4]]) g.drawImage(A.tint(t, C.ink), dx, y + dy);
        u.globalCompositeOperation = 'source-in'; cols.forEach((k, i) => { u.globalCompositeOperation = 'source-atop'; u.fillStyle = k; u.fillRect(0, 3 + i * 7 * sc / cols.length, 150, 7 * sc / cols.length + 1); });
        g.drawImage(t, 0, y);
      };
      word('PIGEON', 0, 4, [C.mint, C.green, '#4c86b0', C.violet]);
      word('CHESS', 35, 4, [C.white, C.white, C.pale, C.grey]);
      return c;
    });
  }
  function wires(y0) {
    for (let k = 0; k < 2; k++) for (let i = 0; i < VW; i++) rect(C.ink, i, y0 + k * 9 + Math.sin(i / VW * Math.PI) * 7, 1, 1);
  }
  function drawTitle() {
    const g = VH * 0.74 | 0; backdrop(0, g + 6);
    const ly = tall ? Math.max(26, VH * 0.13) : 27, w0 = ly - 9;
    wires(w0);
    [[0.1, 'gary', 0], [0.2, 'speckles', 0], [0.84, 'tank', 1], [0.93, 'duchess', 1]].forEach(([f, id, fl], i) => { const s = bird(id)[(now / 300 + i * 3 | 0) % 7 === 0 && !calm.matches ? 'bob' : 'idle'][fl], X = VW * f; put(s, X - 10, w0 + Math.sin(f * Math.PI) * 7 - s.height + 1); });
    put(logo(), (VW - 150) / 2, ly + 8);
    // the show: a pigeon walks up to the king, knocks it over, and struts
    const t = calm.matches ? 5200 : now % 8000, z = 2, ground = g + 2, kx = VW * 0.68, px = t < 2600 ? -40 + (kx - 8) * (t / 2600) : t < 5600 ? kx - 48 : kx - 48 + (t - 5600) / 2400 * (VW - kx + 100);
    const P = A.PLACES[0]; for (let i = -1; i < VW / 24; i++) { rect(i % 2 ? P.dark : P.light, i * 24, g, 24, 10); } rect(C.ink, 0, g - 1, VW, 1); rect(P.rim, 0, g + 10, VW, 7); rect(C.ink, 0, g + 10, VW, 1); rect(C.night, 0, g + 17, VW, VH);
    const big = (s, X, Y) => x.drawImage(s, Math.round(X), Math.round(Y), s.width * z, s.height * z);
    if (t < 2600 || t > 7600) { const s = pieceArt('k', 0); big(s, kx - 14, ground - s.height * z + 6); }
    else { const f = Math.min(4, (t - 2600) / 70 | 0), s = fallArt('k', 0)[0][f]; big(s, kx - 52 + Math.min(22, (t - 2600) / 14), ground - 52 + 1); }
    const walk = t < 2600 || t > 5600, B = bird('gary'), s = walk ? B[(now / 130 | 0) % 2 ? 'step' : 'idle'][0] : t < 3000 ? B.idle[0] : B.puff[(now / 420 | 0) % 2]; big(s, px, ground - s.height * z + 8);
    const by = VH - Math.min(50, (VH - g - 17)) + 4, saved = kept, n = saved ? 3 : 2, bw = Math.min(88, (VW - 12) / n - 3), x0 = (VW - n * (bw + 3) + 3) / 2, yy = Math.max(g + 21, by);
    let i = 0;
    if (saved) button('cont', x0 + (bw + 3) * i++, yy, bw, 24, 'Continue', () => { S.play('coo'); resume(); }, { main: 1 });
    button('new', x0 + (bw + 3) * i++, yy, bw, 24, 'New run', () => { S.play('coo'); go('birds', { pick: 'gary', level: meta.level }); }, { main: !saved });
    button('how', x0 + (bw + 3) * i, yy, bw, 24, tall && saved ? 'Help' : 'How to play', () => { S.play('click'); modal = 'help'; D.page = 0; });
    if (VH - yy > 36) T('Knock it over. Poop on it. Strut.', VW / 2, yy + 28, C.pale, 0.5);
  }

  // ---------------------------------------------------------------- pigeon choice

  function drawBirds() {
    backdrop(0); x.globalAlpha = 0.45; rect(C.ink, 0, 0, VW, VH); x.globalAlpha = 1;
    const w = Math.min(VW - 8, 260), X = (VW - w) >> 1, ids = Object.keys(E.BIRDS), cw = (w - 6) / 4; let y = Math.max(6, (VH - 232) / 2);
    if (!tall) y = Math.max(4, (VH - 222) / 2);
    shadowText('Pick your pigeon', VW / 2, y, C.white, 0.5); y += 14;
    ids.forEach((id, i) => {
      const a = X + i * (cw + 2), on = D.pick === id, z = zone('bird' + id, a, y, cw, 40, () => { S.play('coo'); D.pick = id; }, { label: E.BIRDS[id].name });
      box(a, y, cw, 40, on ? C.slate : C.night, on ? C.amber : z.on ? C.white : C.steel);
      const s = bird(id)[on ? 'puff' : 'idle'][0]; put(s, a + cw / 2 - s.width / 2, y + 33 - s.height);
    });
    y += 44; const B = E.BIRDS[D.pick];
    box(X, y, w, 96, C.night); T(B.name, X + 8, y + 6, C.amber); T(B.kind, X + w - 8, y + 6, C.pale, 1);
    para(B.text, X + 8, y + 18, w - 15, C.white);
    [['feather', 'Feathers', B.hp], ['strut', 'Knock power', B.power], ['poop', 'Poops', B.poop], ['crown', 'Stolen moves', B.slots]].forEach(([k, n, v], i) => { const yy = y + 50 + i * 11; put(icon(k), X + 8, yy); T(n, X + 20, yy, C.pale); for (let j = 0; j < v; j++) rect(C.mint, X + w - 14 - j * 8, yy + 1, 6, 5); });
    y += 100;
    if (meta.level > 0) {
      button('l-', X, y, 24, 22, '-', () => { S.play('click'); D.level = Math.max(0, D.level - 1); }, { off: !D.level });
      button('l+', X + w - 24, y, 24, 22, '+', () => { S.play('click'); D.level = Math.min(meta.level, D.level + 1); }, { off: D.level >= meta.level });
      box(X + 26, y, w - 52, 22, C.night); T('Pecking order ' + D.level, VW / 2, y + 7, D.level ? C.pink : C.white, 0.5); y += 26;
    }
    button('bk', X, y, 50, 24, 'Back', () => { S.play('click'); go('title'); });
    button('go', X + 54, y, w - 54, 24, 'Fly to the park', () => {
      S.play('flap'); const bird = D.pick, level = D.level; kept = null; run = E.newRun(bird, (Math.random() * 2 ** 31) | 0, level); S.music(0); go('map');
    }, { main: 1 });
  }

  // ---------------------------------------------------------------- map

  const NODE_TEXT = { nest: ['A quiet nest', 'Sleep to heal, or dig for a trinket.'], shop: ['The bread cart', 'Spend your crumbs on trinkets.'], event: ['Something shiny', 'Who knows? Only one way to find out.'] };
  function drawMap() {
    const act = run.act; backdrop(act); drawBar(run.hp, run.maxHp, run.crumbs);
    const ph = 84, py = VH - ph - 22, top = 24, mh = Math.min(170, py - top - 14), my = top + ((py - top - mh) >> 1), mw = Math.min(VW - 30, 380), mx = (VW - mw) >> 1;
    shadowText(E.ACTS[act].time, VW / 2, Math.max(18, my - 14), C.white, 0.5);
    const at = (d, i) => { const n = run.map[d].length; return [mx + mw * d / 5, my + 14 + (mh - 20) * (n === 1 ? 0.5 : n === 2 ? 0.22 + i * 0.56 : i / 2)]; };
    const open = E.choices(run);
    // poles, then the wires between stops
    for (let d = 0; d < 6; d++) { const X = mx + mw * d / 5; rect(C.ink, X - 2, my, 4, VH - my); rect(C.bark, X - 1, my, 2, VH - my); rect(C.ink, X - 7, my + 1, 14, 3); }
    run.map.forEach((l, d) => l.forEach((n, i) => (n.to || []).forEach(j => {
      const [a, e] = at(d, i), [c, f] = at(d + 1, j), hot = d === run.depth - 1 && run.at === i, been = run.path[d] === i && run.path[d + 1] === j;
      for (let k = 0; k <= c - a; k++) { const t = k / (c - a), Y = e + (f - e) * t + Math.sin(t * Math.PI) * 6; rect(C.ink, a + k, Y, 1, hot || been ? 3 : 2); if (hot || been) rect(hot ? C.amber : C.grey, a + k, Y + 1, 1, 1); }
    })));
    run.map.forEach((l, d) => l.forEach((n, i) => {
      const [X, Y] = at(d, i), can = d === run.depth && open.includes(i), done = d < run.depth, sel = D.sel === i && can;
      if (can) {
        const z = zone('n' + i, X - 13, Y - 13, 26, 26, () => { if (D.sel === i) enterNode(i); else { S.play('click'); D.sel = i; } }, { label: n.foe ? E.FOES[n.foe].name : NODE_TEXT[n.t][0], first: i === open[0] });
        const p = calm.matches ? 0 : (now / 350 | 0) % 2; box(X - 11 - p, Y - 11 - p, 22 + p * 2, 22 + p * 2, sel ? C.amber : z.on ? C.steel : C.slate, sel ? C.white : C.amber);
      } else { box(X - 10, Y - 10, 20, 20, done ? C.ink : C.night, done ? C.slate : C.steel); }
      x.globalAlpha = done ? 0.35 : 1; put(nodeArt(n.t), X - 7, Y - 6); x.globalAlpha = 1;
    }));
    const B = bird(run.bird).idle[0];
    if (run.depth === 0) put(B, 0, my - 4); else { const [X, Y] = at(run.depth - 1, run.at); put(B, X - 10, Y - 26); }
    // what waits at the chosen stop
    const pw = Math.min(VW - 6, 300), px = (VW - pw) >> 1; if (D.sel == null || !open.includes(D.sel)) D.sel = open.length === 1 ? open[0] : null;
    box(px, py, pw, ph, C.night);
    if (pin) para(pin, px + 8, py + 8, pw - 16, C.white, 6);
    else if (D.sel == null) { T('Where to?', px + 8, py + 8, C.amber); para('Pick a glowing stop. Boards give you a trinket. Tough tables give better ones.', px + 8, py + 21, pw - 16, C.white); }
    else {
      const n = run.map[run.depth][D.sel];
      if (n.foe) {
        put(face(n.foe, 0, 0), px + 5, py + 6); T(E.FOES[n.foe].name, px + 56, py + 8, C.white);
        T(n.t === 'boss' ? 'Boss' : n.t === 'elite' ? 'Tough table, better loot' : n.twist === 'mugs' ? 'Coffee on the board' : n.twist === 'picnic' ? 'Bread everywhere' : 'A quiet game', px + 56, py + 19, n.t === 'fight' ? C.pale : C.amber);
        const k = run.depth + '|' + D.sel + run.act; if (!D.army || D.army.k !== k) { const t = E.makeBattle(run, n); D.army = { k, l: ['q', 'r', 'b', 'n', 'p'].map(c => [c, t.pieces.filter(p => p.t === c).length]).filter(c => c[1]), c: t.crowns }; }
        let X = px + 56; for (const [c, q] of D.army.l) { const s = pieceArt(c, act); put(s, X, py + 48 - s.height); T(q, X + 15, py + 40, C.white); X += pw > 200 ? 28 : 23; }
      } else { T(NODE_TEXT[n.t][0], px + 8, py + 8, C.white); para(NODE_TEXT[n.t][1], px + 8, py + 21, pw - 16, C.pale); }
      button('enter', px + pw - 80, py + ph - 29, 74, 24, 'Fly there', () => enterNode(D.sel), { main: 1 });
    }
    drawTrinkets(run.trinkets, px, py + ph + 4, pw);
  }
  function enterNode(i) {
    S.play('flap'); const node = E.enter(run, i);
    if (node.foe) { b = E.makeBattle(run, node); D = {}; openBattle(node); }
    else if (node.t === 'shop') go('shop', { shop: E.makeShop(run) });
    else if (node.t === 'nest') go('nest', {});
    else go('event', { id: node.id });
  }
  function moveOn() { E.leave(run); go('map'); }

  // ---------------------------------------------------------------- rewards, shop, nest, events

  const RARE = ['', 'Common', 'Uncommon', 'Rare'], RCOL = [C.pale, C.pale, C.sky, C.amber];
  function card(id, X, Y, w, h, fn, o) {
    o = o || {}; const t = E.TRINKETS[id], z = zone('c' + id + (o.k == null ? '' : o.k), X, Y, w, h, o.off ? () => S.play('no') : fn, { label: t.name, info: null, first: o.first });
    box(X, Y, w, h, z.on && !o.off ? C.slate : C.night, o.off ? C.slate : z.on ? C.white : RCOL[t.r]);
    x.globalAlpha = o.off ? 0.4 : 1; x.drawImage(trinket(id), Math.round(X + 6), Math.round(Y + 6), 24, 22); T(t.name, X + 36, Y + 6, C.white); T(RARE[t.r], X + 36, Y + 17, RCOL[t.r]);
    para(t.text, X + 6, Y + 31, w - 11, C.pale, Math.floor((h - 32) / 9)); x.globalAlpha = 1;
    if (o.cost != null) { if (o.sold) T('Sold', X + w - 6, Y + 6, C.steel, 1); else { const c = run.crumbs >= o.cost ? C.bread : C.pink; T(o.cost, X + w - 6, Y + 6, c, 1); put(icon('crumb'), X + w - 17 - A.textW(o.cost), Y + 6); } }
  }
  function scene(title) {
    backdrop(run.act); x.globalAlpha = 0.5; rect(C.ink, 0, 0, VW, VH); x.globalAlpha = 1; drawBar(run.hp, run.maxHp, run.crumbs); shadowText(title, VW / 2, 20, C.white, 0.5);
  }
  // three cards: stacked on a phone, side by side on a wide screen
  function cards(list, y, f) {
    const n = list.length, w = tall ? Math.min(VW - 8, 230) : Math.min(150, (VW - 16) / 3), h = tall ? 62 : 84, x0 = tall ? (VW - w) / 2 : (VW - n * (w + 4) + 4) / 2;
    list.forEach((it, i) => f(it, tall ? x0 : x0 + i * (w + 4), tall ? y + i * (h + 3) : y, w, h, i));
    return y + (tall ? n * (h + 3) : h + 3);
  }
  const mid = h => Math.max(32, (VH - h) / 2 - 6);
  function drawReward() {
    scene(D.boss ? 'The boss drops something good' : 'Something shiny!');
    let y = cards(D.offers, mid(tall ? 230 : 130), (id, X, Y, w, h, i) => card(id, X, Y, w, h, () => { S.play('buy'); E.addTrinket(run, id); after(); }, { first: !i }));
    button('skip', VW / 2 - 55, y + 4, 110, 22, 'Skip: +5 crumbs', () => { S.play('crumb'); run.crumbs += 5; after(); });
    drawTrinkets(run.trinkets, 6, VH - 17, VW - 12); infoBar();
  }
  function after() { if (D.boss) { E.nextAct(run); S.music(run.act); go('map'); } else moveOn(); }
  function infoBar() { const s = pin || hoverInfo; if (!s) return; const l = A.wrap(s, VW - 20), h = l.length * 9 + 8; box(4, VH - 20 - h, VW - 8, h, C.night, C.grey); para(s, 10, VH - 16 - h, VW - 20, C.white); }
  function drawShop() {
    scene('The bread cart'); const s = D.shop;
    let y = cards(s.items, mid(tall ? 262 : 160), (it, X, Y, w, h, i) => card(it.id, X, Y, w, h, () => { S.play('buy'); run.crumbs -= it.cost; it.sold = true; E.addTrinket(run, it.id); save(); }, { cost: it.cost, sold: it.sold, off: it.sold || run.crumbs < it.cost || !E.canTake(run, it.id), k: i, first: !i })) + 2;
    const w = Math.min(VW - 8, 230), X = (VW - w) / 2;
    button('heal', X, y, w, 22, s.heal.sold ? 'Seeds: sold' : 'Seeds: heal 1 feather for ' + s.heal.cost, () => { S.play('buy'); run.crumbs -= s.heal.cost; s.heal.sold = true; run.hp++; save(); }, { off: s.heal.sold || run.crumbs < s.heal.cost || run.hp >= run.maxHp });
    button('leave', X, y + 25, w, 22, 'Fly on', () => { S.play('flap'); moveOn(); }, { main: 1 });
    drawTrinkets(run.trinkets, 6, VH - 17, VW - 12); infoBar();
  }
  function story(title, text, art, opts, result) {
    scene(title); const w = Math.min(VW - 8, 230), X = (VW - w) >> 1; let y = Math.max(34, VH / 2 - 105);
    const l = A.wrap(text, w - 16).length; box(X, y, w, 50 + l * 9, C.night);
    art(X + w / 2, y + 39); para(text, X + 8, y + 44, w - 15, C.white); y += 54 + l * 9;
    if (result) { box(X, y, w, 12 + result.length * 9, C.night, C.mint); result.forEach((r, i) => T(r, X + w / 2, y + 6 + i * 9, C.mint, 0.5)); y += 16 + result.length * 9; button('on', X, y, w, 24, 'Fly on', () => { S.play('flap'); moveOn(); }, { main: 1 }); }
    else opts.forEach((o, i) => { button('o' + i, X, y, w, 32, '', o.fn, { off: o.off, say: o.label + '. ' + o.note }); T(o.label, X + w / 2, y + 6, o.off ? C.steel : C.white, 0.5); T(o.note, X + w / 2, y + 17, o.off ? C.steel : C.bread, 0.5); y += 35; });
    drawTrinkets(run.trinkets, 6, VH - 17, VW - 12); infoBar();
  }
  const big = (s, X, Y, z) => x.drawImage(s, Math.round(X - s.width * z / 2), Math.round(Y - s.height * z), s.width * z, s.height * z);
  function drawNest() {
    story('A quiet nest', 'High up, out of the wind. Nobody here plays chess.', (X, Y) => { big(nodeArt('nest'), X, Y, 2); }, [
      { label: 'Sleep', note: 'Heal 2 feathers', off: run.hp >= run.maxHp, fn: () => { S.play('coo'); const n = Math.min(2, run.maxHp - run.hp); run.hp += n; D.res = ['Healed ' + n + ' feather' + (n > 1 ? 's' : '')]; save(); } },
      { label: 'Dig around', note: 'Find a common trinket', fn: () => { S.play('buy'); const r = E.applyFx(run, { fx: { trinket: 1 } }); D.res = r.got.length ? r.got.map(id => 'Found: ' + E.TRINKETS[id].name) : ['Nothing but twigs']; save(); } }], D.res);
  }
  function drawEvent() {
    const ev = E.EVENTS.find(e => e.id === D.id);
    story(ev.title, ev.text, (X, Y) => { const pic = D.id === 'steve' ? bird('tank').puff[1] : D.id === 'lady' ? face('nana', 0, 0) : get('ev' + D.id, () => A.outline(A.sprite(A.scenes[D.id]))); if (D.id === 'lady') put(pic, X + 4, Y - 32); else big(pic, X + 26, Y, D.id === 'steve' ? 1.5 : 2); big(bird(run.bird).idle[0], X - 26, Y, 1.5); },
      ev.opts.map(o => ({ label: o.label, note: o.note, off: !E.optOpen(run, o), fn: () => { const h = run.hp, c = run.crumbs, r = E.applyFx(run, o); S.play(r.got.length ? 'buy' : 'crumb'); const out = [];
        if (run.crumbs !== c) out.push((run.crumbs > c ? '+' : '') + (run.crumbs - c) + ' crumbs'); if (run.hp !== h) out.push((run.hp > h ? '+' : '') + (run.hp - h) + ' feather');
        r.lost.forEach(id => out.push('Lost: ' + E.TRINKETS[id].name)); r.got.forEach(id => out.push('Gained: ' + E.TRINKETS[id].name)); D.res = out.length ? out : ['Nothing happened']; save(); } })), D.res);
  }

  // ---------------------------------------------------------------- end of a run

  function drawEnd() {
    const won = run.over === 'win'; backdrop(won ? 0 : run.act); x.globalAlpha = won ? 0.25 : 0.55; rect(C.ink, 0, 0, VW, VH); x.globalAlpha = 1;
    const w = Math.min(VW - 8, 230), X = (VW - w) >> 1; let y = Math.max(8, (VH - 216) / 2);
    shadowText(won ? 'You win!' : 'Shooed!', VW / 2, y, won ? C.amber : C.white, 0.5, 2); y += 20;
    para(won ? 'Every board in town is yours. You strut home.' : 'You flew off in a huff. The pieces go back up.', X + 4, y, w - 6, C.white); y += 22;
    box(X, y, w, 92, C.night); const s = bird(run.bird)[won ? 'puff' : 'idle'][won ? (now / 400 | 0) % 2 : 0]; big(s, X + 30, y + 50, 2);
    [['Boards won', run.boards], ['Pieces toppled', run.toppled], ['Turns', run.turns], ['Crumbs left', run.crumbs], ['Best run', meta.best + ' boards']].forEach(([k, v], i) => { T(k, X + 64, y + 8 + i * 12, C.pale); T(v, X + w - 8, y + 8 + i * 12, C.white, 1); });
    T(E.ACTS[run.act].name + ', order ' + run.level, X + w / 2, y + 77, C.grey, 0.5); y += 96;
    if (D.more) { box(X, y, w, 20, C.night, C.amber); T('Pecking order ' + meta.level + ' unlocked!', VW / 2, y + 6, C.amber, 0.5); y += 24; }
    button('again', X, y, w, 24, 'Go again', () => { S.play('coo'); go('birds', { pick: run.bird, level: Math.min(meta.level, run.level + (D.more ? 1 : 0)) }); }, { main: 1 });
    button('home', X, y + 27, w, 22, 'Title', () => { S.play('click'); run = null; go('title'); });
    if (VH - y > 72) drawTrinkets(run ? run.trinkets : [], X, y + 53, w); infoBar();
  }

  // ---------------------------------------------------------------- frame

  const SCREENS = { title: drawTitle, birds: drawBirds, map: drawMap, reward: drawReward, shop: drawShop, nest: drawNest, event: drawEvent, end: drawEnd };
  function draw(dt) {
    zones = []; hoverInfo = null;
    if (scr === 'battle') drawBattle(dt); else SCREENS[scr]();
    if (modal === 'pause') drawPause(); else if (modal === 'help') drawHelp(); else if (modal === 'intro') drawIntro(); else if (modal === 'over') drawOver();
    if (keys) { const f = zones.find(z => z.id === focus); if (f && !/^t\d\d/.test(f.id)) { x.strokeStyle = C.white; x.lineWidth = 1; x.strokeRect(Math.round(f.x) - 0.5, Math.round(f.y) - 0.5, Math.round(f.w) + 1, Math.round(f.h) + 1); } }
    if (modal !== 'pause') D.sure = false;
    if (wipe > 0) { // tiles flip away like a chessboard
      wipe = calm.matches ? 0 : wipe - dt / 320; const n = 10, w = Math.ceil(VW / n), m = Math.ceil(VH / w);
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = Math.max(0, Math.min(1, wipe * 2 - (i + j) / (n + m))); if (p > 0) { const q = w * p; rect((i + j) % 2 ? C.ink : C.night, i * w + (w - q) / 2, j * w + (w - q) / 2, q + 0.5, q + 0.5); } }
    }
  }

  load(); resize(); addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { last = performance.now(); });
  // for tests: read the state without touching it
  self.PigeonChess = { get state() { return { scr, modal, run, b, V, zones, VW, VH, SC, busy: V && V.busy, D }; }, frame };
  last = performance.now(); loop();
})();
