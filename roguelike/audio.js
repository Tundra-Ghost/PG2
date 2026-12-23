// Sound effects and a small tune, made with oscillators. No sound files.
(function (root) {
  'use strict';
  let ac = null, out = null, mus = null, timer = null, act = 0, step = 0, next = 0;
  const opt = { sound: true, music: true };

  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const A = root.AudioContext || root.webkitAudioContext; if (!A) return;
    try {
      ac = new A(); out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination);
      mus = ac.createGain(); mus.gain.value = 0.22; mus.connect(ac.destination);
    } catch (e) { ac = null; }
  }
  function tone(f, t, len, o) {
    o = o || {}; const n = ac.createOscillator(), g = ac.createGain();
    n.type = o.type || 'square'; n.frequency.setValueAtTime(f, t); if (o.to) n.frequency.exponentialRampToValueAtTime(o.to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v || 0.2, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    n.connect(g); g.connect(o.bus || out); n.start(t); n.stop(t + len + 0.02);
  }
  let nb = null;
  function noise(t, len, freq, v, bus) {
    if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = nb; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    s.connect(f); f.connect(g); g.connect(bus || out); s.start(t); s.stop(t + len);
  }
  const FX = {
    click: t => tone(520, t, 0.05, { v: 0.12 }),
    step: t => { noise(t, 0.04, 1800, 0.25); noise(t + 0.08, 0.04, 1500, 0.2); },
    flap: t => { for (let i = 0; i < 4; i++) noise(t + i * 0.06, 0.05, 700 + i * 150, 0.4); },
    // each piece in a line rings a little higher
    knock: (t, i) => { const f = 260 * Math.pow(1.122, i || 0); noise(t, 0.07, 1200, 0.7); tone(f, t, 0.12, { type: 'triangle', v: 0.45, to: f * 0.6 }); },
    king: t => { noise(t, 0.3, 300, 0.9); [392, 330, 262, 196].forEach((f, i) => tone(f, t + i * 0.09, 0.2, { v: 0.2 })); },
    poop: t => { tone(700, t, 0.16, { type: 'sine', v: 0.3, to: 180 }); noise(t + 0.15, 0.1, 500, 0.7); },
    coo: t => { for (const [a, f, g, l] of [[0, 300, 380, 0.16], [0.18, 360, 420, 0.24], [0.45, 330, 260, 0.2]]) tone(f, t + a, l, { type: 'triangle', v: 0.35, to: g }); },
    foe: t => tone(180, t, 0.06, { type: 'triangle', v: 0.3 }),
    hit: t => { noise(t, 0.25, 400, 0.9); tone(330, t, 0.3, { type: 'sawtooth', v: 0.25, to: 70 }); },
    gain: t => [523, 659, 784].forEach((f, i) => tone(f, t + i * 0.05, 0.1, { v: 0.12 })),
    crumb: t => { tone(988, t, 0.05, { v: 0.08 }); tone(1319, t + 0.05, 0.1, { v: 0.08 }); },
    warn: t => { tone(440, t, 0.1, { v: 0.15 }); tone(440, t + 0.15, 0.1, { v: 0.15 }); },
    swing: t => { noise(t, 0.3, 900, 0.8); tone(120, t, 0.25, { type: 'sawtooth', v: 0.2, to: 60 }); },
    win: t => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, t + i * 0.1, 0.18, { v: 0.16 })),
    lose: t => [392, 370, 349, 262].forEach((f, i) => tone(f, t + i * 0.2, 0.3, { type: 'triangle', v: 0.3 })),
    buy: t => { tone(784, t, 0.07, { v: 0.14 }); tone(1175, t + 0.08, 0.16, { v: 0.14 }); },
    no: t => tone(150, t, 0.12, { v: 0.14 }),
  };
  function play(n, i) { if (!opt.sound || !ac || !FX[n]) return; try { FX[n](ac.currentTime + 0.005, i); } catch (e) { /* sound is optional */ } }

  // A strutting bass and a lazy lead. Each act has its own key, speed and tune.
  const TUNES = [
    { bpm: 104, root: 196, bass: [0, , 7, , 5, , 7, , 0, , 7, , 3, , 5, 7], lead: [12, , , 15, , 17, , , 19, , 17, 15, , , , , 12, , , 15, , 12, 10, , 7, , , , , , , ,] },
    { bpm: 116, root: 165, bass: [0, , 0, 7, , 3, , 5, 0, , 0, 10, , 7, , 5], lead: [12, , 15, , 14, , 12, , , 10, , 12, , , , , 7, , 10, , 12, , , 15, , 14, , 10, , , , ,] },
    { bpm: 92, root: 147, bass: [0, , , 7, , , 8, , 0, , , 7, , , 3, ,], lead: [, , 12, , , 14, , 15, , , , 14, , 12, , , , , 8, , , 7, , 12, , , , , , , , ,] },
  ];
  const hz = (r, s) => r * Math.pow(2, s / 12);
  function tick() {
    if (!ac || !opt.music || document.hidden) { if (ac) next = ac.currentTime + 0.1; return; }
    const T = TUNES[act], d = 60 / T.bpm / 2;
    if (next < ac.currentTime) next = ac.currentTime + 0.05;
    while (next < ac.currentTime + 0.3) {
      const b = T.bass[step % 16], l = T.lead[step % 32], t = next + (step % 2 ? d * 0.18 : 0);
      if (b !== undefined) tone(hz(T.root / 2, b), t, d * 1.1, { type: 'triangle', v: 0.6, bus: mus });
      if (l !== undefined && step % 128 >= 32) tone(hz(T.root, l), t, d * 1.6, { v: 0.16, bus: mus });
      if (step % 4 === 2) noise(t, 0.04, 6000, 0.18, mus);
      if (step % 8 === 0) noise(t, 0.05, 150, 0.6, mus);
      next += d; step++;
    }
  }
  function music(a) { if (a !== act) { act = a; step = 0; } if (!timer) timer = setInterval(tick, 100); }
  root.Sound = { start, play, music, opt };
})(self);
