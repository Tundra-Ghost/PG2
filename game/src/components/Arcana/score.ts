import { effectOutput, effectsHidden } from '../../effectsBus';
import { audio } from '../../sfx';
import { getSoundOptions } from '../../sound';
import { noiseHit, ring } from '../Roost/textures';

export type ArcanaCue =
  | 'enter'
  | 'reveal'
  | 'foil'
  | 'fan'
  | 'mark'
  | 'unpick'
  | 'deal'
  | 'slide'
  | 'take'
  | 'lose'
  | 'tie'
  | 'hint'
  | 'cheat'
  | 'win'
  | 'fall'
  | 'crown'
  | 'close';

// Spare Change · a pocket waltz for The Ninth Suit
//
// The band plays three bars in three. The dealer counts two hands of four,
// then tries to slip in a ninth card. Each family owns one note of the head.
// The counterfeit's D♭ wants to resolve a semitone down into the next hand.
const hand = [72, 67, 75, 74, 68, 65, 70, 71, 73];
const scenes = [
  { bpm: 106, start: 0 }, // Album
  { bpm: 139, start: 0 }, // First deal
  { bpm: 158, start: 4 }, // Challenge
  { bpm: 176, start: 8 }, // The Ninth
  { bpm: 112, start: 0 }, // Daybreak
];
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

// Bass, two guide tones and a colour. A lower-case name is a minor chord.
const changes = {
  c: [36, 55, 63, 69],
  f: [41, 56, 62, 67],
  G: [43, 53, 59, 68],
  Ab: [44, 55, 60, 63],
  Bb: [46, 56, 62, 67],
  Eb: [39, 55, 62, 70],
  Db: [37, 53, 59, 68],
  d: [38, 53, 60, 68],
  C: [36, 55, 64, 69],
  F: [41, 57, 60, 64],
  g: [43, 53, 58, 62],
  D: [38, 54, 60, 69],
};
type Chord = keyof typeof changes;
type Line = [[Chord, Chord, Chord], number[]];
// Negative notes come in on the swung "and". Zero leaves space for
// a breath. The short bridge steals the head backwards from the dealer.
// prettier-ignore
const book: Line[] = [
  [['c',  'f',  'G' ], hand],
  [['c',  'Ab', 'G' ], [72, 0,-67,  75, 0,-72,  71, 68, 67]],
  [['f',  'Bb', 'Eb'], [65,68, 72, -77,75, 74,  70,  0,-67]],
  [['d',  'G',  'G' ], [68, 0,-65,  62, 0, 59,   0,-67, 71]],

  [['c',  'f',  'G' ], hand],
  [['c',  'Eb', 'Ab'], [72, 0, 67, -70,74, 75,  79,  0, 75]],
  [['f',  'd',  'G' ], [77, 0,-72,  68,65,-62,  59, 65, 68]],
  [['c',  'f',  'G' ], [67,63, 60,   0, 0,  0,   0,-62, 65]],

  [['Db', 'G',  'f' ], [...hand].reverse()],
  [['f',  'Bb', 'Eb'], [68, 0,-72,  77, 0, 74,  70,  0, 67]],
  [['g',  'D',  'g' ], [62, 0,-67,  66, 0, 69,  74,  0, 70]],
  [['Ab', 'd',  'G' ], [72,75, 79,  80,77, 74,  71,  0,  0]],

  [['c',  'f',  'G' ], hand],
  [['Ab', 'Bb', 'Eb'], [72, 0,-75,  77,74, 70,  67,  0, 63]],
  [['d',  'G',  'Db'], [65,68, 74,  71,68, 65,  61, 65, 68]],
  [['c',  'c',  'G' ], [67,63, 60,   0, 0,  0, -59, 62, 67]],
];
// Picardy third. The last hand belongs to the player.
// prettier-ignore
const dawn: Line[] = [
  [['C','F','G'], [72,67, 76,  74,69,65,  67,71, 72]],
  [['C','F','C'], [76, 0,-72,  69, 0,65,  64, 0, 60]],
  [['F','f','C'], [65,69, 72,  74,68,65,  64, 0,-67]],
  [['D','G','C'], [69,66, 62,  59,62,67,  72, 0,  0]],
];

type Part = 'bass' | 'felt' | 'reed' | 'coin';

// Music and table sounds each own their future attacks and reflections.
// Stopping one must never cut the other, or another screen's voices.
function channel(ctx: AudioContext, output: AudioNode, level: number) {
  const master = ctx.createGain();
  master.gain.value = level;
  master.connect(output);
  const live = new Set<AudioScheduledSourceNode>();
  let retiring = false;
  function track(voice?: AudioScheduledSourceNode) {
    if (!voice) return;
    live.add(voice);
    voice.onended = () => {
      voice.disconnect();
      live.delete(voice);
      if (retiring && !live.size) master.disconnect();
    };
  }
  // Early reflections from the two sides of a narrow upstairs club.
  const input = ctx.createGain();
  input.connect(master);
  if (ctx.createDelay && ctx.createStereoPanner) {
    for (const side of [-1, 1]) {
      const echo = ctx.createDelay(0.12);
      const wall = ctx.createStereoPanner();
      const wet = ctx.createGain();
      echo.delayTime.value = side < 0 ? 0.037 : 0.079;
      wall.pan.value = side * 0.76;
      wet.gain.value = side < 0 ? 0.19 : 0.13;
      input.connect(echo).connect(wall).connect(wet).connect(master);
    }
  }

  function rub(t: number, duration: number, amp: number, from: number, to: number, attack = 0.002) {
    track(noiseHit(ctx, input, t, duration, amp, from, to, attack));
  }
  function tap(t: number, duration: number, amp: number, from: number, to = from, attack = 0.002) {
    track(ring(ctx, input, t, duration, amp, from, to, 'sine', attack));
  }
  function note(part: Part, t: number, key: number, amp: number, hold = 0.1) {
    const f = hz(key);
    // Keep the initial bite separate from the length of the player's breath.
    function partial(
      ratio: number,
      power: number,
      attack: number,
      body: number,
      tail: number,
      wave: OscillatorType = 'sine',
    ) {
      const voice = ctx.createOscillator();
      voice.type = wave;
      voice.frequency.value = f * ratio;
      if (part === 'reed') {
        voice.detune.setValueAtTime(-32, t);
        voice.detune.linearRampToValueAtTime(2, t + 0.043);
        for (let j = 1; j < 11 * body; j++)
          voice.detune.linearRampToValueAtTime(j % 2 ? -6 : 6, t + 0.05 + j * 0.09);
      }
      const gate = ctx.createGain();
      const peak = amp * power;
      const end = t + attack + body + tail;
      gate.gain.setValueAtTime(0, t);
      gate.gain.linearRampToValueAtTime(peak, t + attack);
      gate.gain.exponentialRampToValueAtTime(peak * (part === 'reed' ? 0.88 : 0.45), t + attack + body);
      gate.gain.exponentialRampToValueAtTime(0.00001, end);
      voice.connect(gate).connect(input);
      voice.start(t);
      voice.stop(end);
      track(voice);
    }
    switch (part) {
      case 'bass':
        partial(1, 1, 0.009, hold, 0.43, 'triangle');
        partial(2.007, 0.62, 0.006, hold * 0.52, 0.32);
        rub(t, 0.135, amp * 0.39, 1820, 195);
        break;
      case 'reed':
        partial(1, 0.87, 0.031, hold, 0.19);
        partial(3, 0.22, 0.019, hold * 0.92, 0.12);
        partial(5.006, 0.06, 0.024, hold * 0.53, 0.09);
        rub(t, 0.23, amp * 0.37, 3100, 740, 0.022);
        break;
      case 'felt':
        partial(1, 0.94, 0.006, hold, 0.52);
        partial(2.006, 0.32, 0.003, hold * 0.47, 0.25, 'triangle');
        tap(t, 0.117, amp * 0.23, f * 3.056, f * 3);
        break;
      case 'coin':
        partial(1, 1, 0.004, hold, 1.17);
        tap(t, 0.66, amp * 0.26, f * 2.72, f * 2.71);
        tap(t, 0.17, amp * 0.13, f * 4.31);
        break;
    }
  }
  return {
    ctx,
    output,
    note,
    rub,
    tap,
    volume(next: number) {
      if (next === level) return;
      level = next;
      master.gain.setTargetAtTime(next, ctx.currentTime, 0.016);
    },
    stop() {
      retiring = true;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(0, now, 0.004);
      for (const voice of live) voice.stop(now + 0.024);
      if (!live.size || ctx.state !== 'running') master.disconnect();
    },
  };
}
type Channel = ReturnType<typeof channel>;

function waltz({ note, rub, tap }: Channel, time: number, stage: number, bar: number, pulse: number) {
  const playing = stage > 0 && stage < 4;
  const dealer = stage === 3;
  const lines = stage === 4 ? dawn : book;
  const phrase = scenes[stage].start + Math.floor(bar / 3);
  const section = Math.floor(phrase / 4);
  const [harmony, tune] = lines[phrase % lines.length];
  const measure = bar % 3;
  const [root, low, high, top] = changes[harmony[measure]];
  const beat = (i: number) => time + i * pulse;
  const late = 0.62;
  const lineEnd = measure === 2;
  // Trade solos at the bridge. Leave the album quiet enough to hear each face.
  const lead: Part = section % 2 ? 'felt' : playing ? 'reed' : 'coin';
  note('bass', time, root, playing ? 0.205 : 0.164, pulse * (playing ? 0.63 : 1.29));
  // A slightly late right hand, then an anticipatory third beat. The
  // comp drops out under the dealer's extra card.
  note('felt', beat(1.045), high, 0.072, pulse * 0.31);
  note('felt', beat(1.07), low, 0.064);
  if (!lineEnd) {
    note('felt', beat(1.97), top, 0.051);
    if (playing) note('felt', beat(1.995), high, 0.053);
  }
  if (playing) {
    rub(beat(0.01), pulse * 1.28, 0.057, 670, 4900, pulse * 0.56);
    rub(beat(1.02), 0.19, 0.052, 6100, 1700);
    if (stage >= 2 && !lineEnd) {
      note('bass', beat(2), root + (measure ? -5 : 7), 0.122, pulse * 0.32);
      rub(beat(2 + late), 0.12, 0.056, 4400, 870);
    }
    if (dealer) {
      tap(beat(0), 0.39, 0.107, 134, 55);
      rub(beat(1 + late), 0.11, 0.061, 2400, 370);
      if (bar === 0) note('coin', time, hand[8] + 12, 0.079);
    }
  }
  for (let i = 0; i < 3; i++) {
    const slot = measure * 3 + i;
    const pitch = Math.abs(tune[slot]);
    if (!pitch) continue;
    const off = tune[slot] < 0;
    const accent = slot === 0 || slot === 4 || slot === 8;
    const gain = (playing ? 0.117 : 0.089) * (accent ? 1 : off ? 0.71 : 0.82);
    const hold = pulse * (off ? 0.19 : tune[slot + 1] === 0 ? 1.31 : accent ? 0.58 : 0.39);
    const t = beat(i + (off ? late : 0.032));
    // The dealer palms beat nine early, with the same metallic sound
    // heard when turning over the masked card.
    if (slot === 8 && pitch === hand[8]) {
      note('coin', t - (dealer ? pulse * 0.32 : 0), pitch, gain, 0.115);
      if (dealer) note('coin', t, pitch + 12, gain * 0.62);
      continue;
    }
    if (dealer && slot === 4 && !off && tune[3] >= 0) {
      for (const [j, turn] of [2, 0, -1].entries())
        note('felt', t - (3 - j) * pulse * 0.14, pitch + turn, 0.063 + j * 0.009, 0.031);
    }
    note(lead, t, pitch, gain, hold);
    if (stage >= 2 && playing && !off && (slot === 2 || slot === 6) && tune[slot + 1] > 0) {
      const approach = tune[slot + 1] + (pitch > tune[slot + 1] ? 1 : -1);
      note('felt', beat(i + late), approach, 0.082, 0.041);
    }
  }
}

// A family gesture is short enough to audition the whole deck with a thumb.
function face({ note, tap, rub }: Channel, t: number, index: number, scale: number) {
  const key = hand[index];
  const f = hz(key);
  const v = 0.128 * scale;
  note(index === 8 ? 'coin' : 'felt', t, key, v, 0.14);
  switch (index) {
    case 0: // A sputtering fuse, then the cork
      for (const i of [0, 1, 2]) rub(t + i * 0.048, 0.082, v * 0.88, 5200, 1600);
      tap(t + 0.129, 0.37, v * 1.21, 350, 71);
      break;
    case 1: // A shovelful of earth falls back up
      rub(t, 0.48, v * 0.73, 270, 2100, 0.22);
      tap(t, 0.72, v, f * 0.25, f, 0.25);
      break;
    case 2: // Knife drawn against a whetstone
      rub(t, 0.32, v * 0.81, 1580, 7400, 0.072);
      tap(t + 0.072, 0.43, v * 0.41, f * 3.15, f * 1.97);
      break;
    case 3: // Wings in canon
      for (const i of [0, 1, 2, 3]) {
        rub(t + i * 0.069, 0.15, v, 1160 + 330 * i, 320, 0.036);
        tap(t + i * 0.069, 0.17, v * 0.51, f * (i % 2 ? 0.68 : 0.5), f * 0.41);
      }
      break;
    case 4: // A drawbolt and the iron behind it
      tap(t, 0.19, v, 457, 214);
      note('bass', t + 0.11, key - 24, v * 1.24);
      tap(t + 0.116, 0.48, v * 0.4, f * 2.13);
      break;
    case 5: // Arc, crackle, distant thunder
      tap(t, 0.11, v * 0.44, 1640, 240);
      rub(t + 0.039, 0.27, v, 5100, 430);
      rub(t + 0.119, 1.09, v * 1.56, 350, 93, 0.084);
      break;
    case 6: // Escapement
      for (const i of [0, 1]) {
        tap(t + i * 0.168, 0.072, v * 0.72, i ? 1090 : 1480, 790);
        rub(t + i * 0.168, 0.059, v * 0.65, 4900, 820);
      }
      break;
    case 7: // Dropped change bounces with diminishing intervals
      for (const [i, dt] of [0, 0.114, 0.192, 0.245].entries())
        note('coin', t + dt, key + 12 - i, (v * 0.52) / (1 + i), 0.026);
      break;
    case 8: // A twin just out of tune under the mask
      tap(t, 0.98, v * 0.57, f * 0.963, f * 1.009, 0.092);
      note('reed', t + 0.128, key - 12, v * 0.73, 0.203);
      break;
  }
}

function table(ch: Channel, id: ArcanaCue, index: number, scale: number) {
  const { ctx, rub, tap, note } = ch;
  const t = ctx.currentTime + 0.006;
  const key = hand[index];
  const v = 0.117 * scale;
  function card(dt: number, gain = 1, pitch = key) {
    const p = v * gain;
    rub(t + dt, 0.143, p * 1.2, 3700, 510, 0.019);
    tap(t + dt + 0.025, 0.124, p, hz(pitch) * 0.77, 132);
  }
  function run(keys: number[], step: number, part: Part = 'coin') {
    keys.forEach((n, i) => {
      const end = i === keys.length - 1;
      note(part, t + i * step, n, v * (end ? 1 : 0.67), end ? 0.19 : 0.05);
    });
  }
  switch (id) {
    case 'enter':
      rub(t, 0.69, v, 350, 4000, 0.24);
      run(
        hand.slice(0, 4).map((n) => n - 12),
        0.092,
        'felt',
      );
      return;
    case 'reveal':
      card(0);
      face(ch, t + 0.045, index, scale);
      return;
    case 'foil':
      rub(t, 0.58, v, 1200, 7200, 0.148);
      run([key, key + 7, key + 12], 0.065);
      return;
    case 'fan':
    case 'deal':
      for (let i = 0; i < 5; i++) {
        const spread = id === 'fan';
        card(spread ? 0.026 * i : 0.087 * i, spread ? 0.65 : 0.93, hand[(index + i) % hand.length]);
      }
      return;
    case 'mark':
      card(0, 0.77);
      note('felt', t + 0.022, key, v, 0.073);
      return;
    case 'unpick':
      card(0, 0.84);
      tap(t, 0.183, v * 0.92, hz(key), hz(key - 12));
      return;
    case 'slide':
      rub(t, 0.26, v * 1.2, 610, 3600, 0.089);
      card(0.102);
      return;
    case 'take':
      card(0, 1.25);
      run([67, 72, 79], 0.07);
      return;
    case 'lose':
      card(0, 1.25);
      run([63, 59, 55], 0.071, 'felt');
      return;
    case 'tie':
      card(0);
      card(0.109);
      run([67, 67], 0.109, 'felt');
      return;
    case 'hint':
      run([67, 74], 0.147, 'reed');
      return;
    case 'cheat':
      // The tell is the last two honest cards followed by the false ninth.
      run(hand.slice(6), 0.069, 'felt');
      rub(t + 0.047, 0.31, v, 440, 5200, 0.079);
      face(ch, t + 0.185, 8, scale);
      return;
    case 'win':
      note('bass', t, 36, v * 1.26);
      run([60, 63, 67, 72, 79], 0.082);
      return;
    case 'fall':
      run([73, 71, 68, 65, 59], 0.119, 'reed');
      rub(t + 0.313, 0.84, v, 1200, 210);
      note('bass', t + 0.47, 43, v * 1.41, 0.38);
      return;
    case 'crown': {
      const step = 0.119;
      const last = t + 8 * step;
      run(dawn[0][1], step, 'felt');
      rub(t + 0.47, 1.13, v, 360, 5600, 0.48);
      note('bass', last, 36, v * 1.32, 0.4);
      note('coin', last, 84, v * 0.87, 0.32);
      return;
    }
    case 'close':
      card(0);
      tap(t + 0.059, 0.16, v * 1.23, 323, 114);
      rub(t + 0.069, 0.084, v, 4510, 1310);
  }
}

// Leave room around a verdict. Only audible table sounds duck this score.
const verdicts: Partial<Record<ArcanaCue, number>> = {
  cheat: 0.6,
  win: 0.75,
  fall: 0.96,
  crown: 1.47,
  close: 0.48,
};
export function arcanaScore() {
  let scene: number | undefined;
  let ctx: AudioContext | null = null;
  let music: Channel | undefined;
  let fx: Channel | undefined;
  let bar = 0,
    next = 0;
  let away = false,
    closed = false,
    attached = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  const last = new Map<ArcanaCue, number>();
  let duckUntil = 0;
  function hush() {
    music?.stop();
    music = undefined;
    next = 0;
  }
  function clearTable() {
    fx?.stop();
    fx = undefined;
    last.clear();
    duckUntil = 0;
  }
  function musicLevel(volume: number, now: number) {
    // Match the Lantern room at the default 35/80 mix. Bring the band
    // back in over the last quarter second of a verdict.
    const duck = Math.max(0, Math.min(1, (duckUntil - now) * 4));
    return volume * 0.68 * (1 - 0.58 * duck);
  }
  function tick(gesture = false) {
    if (closed || away || effectsHidden()) return;
    const { bgmEnabled, bgmVolume, sfxEnabled, sfxVolume } = getSoundOptions();
    const score = bgmEnabled && bgmVolume > 0 && scene !== undefined;
    const effects = sfxEnabled && sfxVolume > 0;
    if ((score || (gesture && effects)) && (!ctx || (gesture && ctx.state !== 'running'))) {
      const active = audio();
      if (ctx !== active) {
        hush();
        clearTable();
        ctx = active;
      }
      if (!ctx) {
        // A tap can retry later. Avoid polling for a blocked context.
        clearInterval(timer);
        timer = undefined;
        return;
      }
    }
    if (!timer && (ctx || 'AudioContext' in window)) timer = setInterval(tick, 73);
    if (ctx?.state !== 'running') {
      hush();
      clearTable();
      return;
    }
    if (effects) fx?.volume(sfxVolume);
    else clearTable();
    if (!score || scene === undefined) return hush();
    const level = musicLevel(bgmVolume, ctx.currentTime);
    music ??= channel(ctx, ctx.destination, level);
    music.volume(level);
    if (next > ctx.currentTime + 0.163) return;
    next = Math.max(next, ctx.currentTime + 0.018);
    const pulse = 60 / scenes[scene].bpm;
    waltz(music, next, scene, bar++, pulse);
    next += pulse * 3;
  }
  function hide() {
    away = true;
    clearInterval(timer);
    timer = undefined;
    hush();
    clearTable();
  }
  function show() {
    if (closed || effectsHidden()) return;
    away = false;
    tick();
  }
  function visibility() {
    if (effectsHidden()) hide();
    else show();
  }
  function attach() {
    if (closed || typeof window === 'undefined' || typeof document === 'undefined') return false;
    if (!attached) {
      attached = true;
      document.addEventListener('visibilitychange', visibility);
      window.addEventListener('pagehide', hide);
      window.addEventListener('pageshow', show);
    }
    return true;
  }
  function stage(index: number) {
    if (!attach()) return;
    const requested = Number.isInteger(index) && scenes[index] ? index : 0;
    if (scene === requested) return;
    hush();
    bar = 0;
    scene = requested;
    tick();
  }
  function cue(id: ArcanaCue, index = 0) {
    if (!attach() || away || effectsHidden()) return;
    tick(true);
    const { sfxEnabled, sfxVolume, bgmVolume } = getSoundOptions();
    if (!sfxEnabled || !sfxVolume || ctx?.state !== 'running') return;
    const output = effectOutput(ctx);
    if (fx?.output !== output) clearTable();
    fx ??= channel(ctx, output, sfxVolume);
    const now = ctx.currentTime;
    const duration = verdicts[id];
    const gap = duration ? 0.49 : 0.064;
    if (now - (last.get(id) ?? -Infinity) < gap) return;
    if (duration) {
      duckUntil = Math.max(duckUntil, now + duration);
      music?.volume(musicLevel(bgmVolume, now));
    }
    // Several actions can land together when the dealer turns a hand.
    let density = 1;
    for (const t of last.values()) density += Math.max(0, 1 - (now - t) / 0.26);
    last.set(id, now);
    table(fx, id, Number.isInteger(index) && hand[index] ? index : 0, 1 / Math.sqrt(density));
  }
  function stop() {
    if (closed) return;
    closed = true;
    hide();
    if (!attached) return;
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('pagehide', hide);
    window.removeEventListener('pageshow', show);
  }
  return { cue, stage, stop };
}
