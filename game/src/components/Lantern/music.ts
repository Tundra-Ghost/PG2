import { effectsHidden, effectOutput } from '../../effectsBus';
import { menuTrackFor, setMusic, stopMusic } from '../../music';
import { audio } from '../../sfx';
import { getSoundOptions } from '../../sound';
import { noiseHit, ring } from '../Roost/textures';

type Stage = 'lobby' | 'align' | 'play' | 'outro';
type Cue =
  | 'crank'
  | 'slide'
  | 'start'
  | 'tick'
  | 'lock'
  | 'miss'
  | 'hint'
  | 'undo'
  | 'clear'
  | 'beat'
  | 'finale'
  | 'thread';

// A chair for one more · waltz for clock, glass and strings.
// Cello, viola and the two pins of the clock, in MIDI notes.
const chords = {
  d: [38, 57, 62, 65],
  Bb: [46, 53, 62, 69],
  g: [43, 58, 62, 65],
  F: [41, 57, 60, 65],
  C: [48, 55, 64, 67],
  A: [45, 55, 61, 64],
  G: [43, 59, 62, 69],
  D: [38, 57, 62, 66],
};
type Chord = keyof typeof chords;
type Part = 'bow' | 'pluck' | 'glass' | 'flute';
type Plate = [Part, [Chord, Chord, Chord], number[], number[], number[]];

// Three hand-turned bars per witness. Zero lets a note ring. The first
// notes spell FEED B-A-C-H (German pitch names) in district order.
// prettier-ignore
const plates: Plate[] = [
  ['pluck', ['F','Bb','F'], [65,0,69,72,0,69], [70,69,65,0,62,0], [60,65,0,69,67,65]], // Nell
  ['flute', ['C','g','C'], [64,0,67,0,74,72], [70,0,69,67,0,62], [67,64,0,67,72,0]], // Mossy
  ['glass', ['A','d','Bb'], [76,73,0,69,0,73], [74,0,69,74,0,65], [70,0,74,70,69,0]], // Kit
  ['flute', ['d','F','g'], [74,0,69,72,74,0], [77,0,72,76,77,0], [79,0,74,77,79,0]], // Lux
  ['glass', ['Bb','g','d'], [70,0,0,65,0,0], [62,65,67,0,0,0], [62,69,74,77,76,74]], // Alba's six
  ['bow', ['d','A','D'], [57,0,57,0,62,0], [61,0,64,0,67,0], [66,64,62,0,0,0]], // Corvin
  ['glass', ['F','g','Bb'], [72,0,0,0,0,0], [70,0,74,0,0,0], [70,74,77,81,0,0]], // Fern
  ['flute', ['G','C','F'], [71,0,69,67,0,62], [64,0,67,72,0,74], [77,76,72,0,69,0]], // Pike
  ['glass', ['d','A','d'], [69,74,76,77,0,0], [76,0,73,0,0,0], [69,74,76,77,0,74]], // usher
  ['bow', ['d','g','D'], [57,0,62,0,65,0], [67,65,62,0,0,0], [69,74,76,78,0,74]], // Crown
];
const winter: Chord[] = ['d', 'Bb', 'F', 'C', 'g', 'Bb', 'g', 'A'];
const thaw: Chord[] = ['D', 'G', 'D', 'A', 'G', 'D', 'G', 'D'];
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

// Put sustained voices in a small wood-panelled room. Use the same
// deterministic, damped early reflections for every reel.
const rooms = new WeakMap<AudioContext, AudioBuffer>();
function chamber(ctx: AudioContext) {
  if (!ctx.createConvolver) return;
  let ir = rooms.get(ctx);
  if (!ir) {
    ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 0.34), ctx.sampleRate);
    let seed = 614;
    for (let side = 0; side < 2; side++) {
      const samples = ir.getChannelData(side);
      let last = 0;
      for (let i = Math.floor(ctx.sampleRate * 0.019); i < samples.length; i++) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        last = last * 0.67 + (seed / 2147483648 - 1) * 0.33;
        const remaining = 1 - i / samples.length;
        samples[i] = last * remaining * remaining;
      }
    }
    rooms.set(ctx, ir);
  }
  const room = ctx.createConvolver();
  room.buffer = ir;
  const send = ctx.createGain();
  send.gain.value = 0.26;
  room.connect(send).connect(ctx.destination);
  return room;
}

// Each reel owns its sources, including future attacks. Retiring one
// reel never touches a voice belonging to a different screen.
function reel(ctx: AudioContext, output: AudioNode, volume: number, room?: ConvolverNode) {
  const master = ctx.createGain();
  master.gain.value = volume;
  master.connect(output);
  const input = ctx.createGain();
  // Calibrated against the park bed at the game's 35/80 default mix.
  input.gain.value = output === ctx.destination ? 1.78 : 1.25;
  input.connect(master);
  if (room) master.connect(room);
  const live = new Set<AudioScheduledSourceNode>();
  let stopping = false;
  function add(node?: AudioScheduledSourceNode) {
    if (!node) return;
    live.add(node);
    node.onended = () => {
      node.disconnect();
      live.delete(node);
      if (stopping && !live.size) master.disconnect();
    };
  }

  function note(part: Part, at: number, midi: number, level: number, sustain = 0.35) {
    const f = hz(midi);
    function partial(
      ratio: number,
      gain: number,
      attack: number,
      hold: number,
      decay: number,
      wave: OscillatorType = 'sine',
    ) {
      const voice = ctx.createOscillator();
      const gate = ctx.createGain();
      voice.type = wave;
      voice.frequency.value = f * ratio;
      if (part === 'bow' || part === 'flute') {
        // Scoop gently onto the note, then a little finger vibrato.
        voice.detune.setValueAtTime(part === 'bow' ? -17 : 8, at);
        const rate = 2.37 + 0.06 * (midi % 6);
        for (let i = 1; i <= Math.ceil(12 * (attack + hold + 0.28)); i++) {
          voice.detune.linearRampToValueAtTime(5 * Math.sin(rate * i), at + i / 12);
        }
      }
      const peak = level * gain;
      const end = at + attack + hold + decay;
      gate.gain.setValueAtTime(0, at);
      gate.gain.linearRampToValueAtTime(peak, at + attack);
      gate.gain.linearRampToValueAtTime(peak * 0.79, at + attack + hold);
      gate.gain.exponentialRampToValueAtTime(0.00001, end);
      voice.connect(gate).connect(input);
      voice.start(at);
      voice.stop(end);
      add(voice);
    }
    switch (part) {
      case 'glass':
        partial(1, 1, 0.006, 0.047, 2.18);
        partial(2.008, 0.21, 0.003, 0.013, 0.92);
        partial(3.94, 0.11, 0.003, 0.012, 0.31);
        break;
      case 'pluck':
        partial(1, 1, 0.004, 0.024, 1.18, 'triangle');
        partial(2.004, 0.52, 0.003, 0.014, 0.68);
        add(noiseHit(ctx, input, at, 0.056, level * 0.46, 2600, 390));
        break;
      case 'flute':
        partial(1, 0.88, 0.054, sustain, 0.47);
        partial(2.002, 0.12, 0.068, sustain, 0.39);
        add(noiseHit(ctx, input, at, 0.31, level * 0.31, 2200, 900, 0.039));
        break;
      case 'bow':
        partial(1, 0.82, 0.104, sustain, 1.11, 'triangle');
        partial(2.005, 0.49, 0.16, sustain, 0.91, 'triangle');
        partial(2.996, 0.14, 0.12, sustain, 0.74);
        add(noiseHit(ctx, input, at, 0.38 + sustain, level * 0.14, 1800, 670, 0.067));
        break;
    }
  }
  return {
    ctx,
    input,
    output,
    add,
    note,
    level(value: number) {
      if (value === volume) return;
      volume = value;
      master.gain.setTargetAtTime(value, ctx.currentTime, 0.012);
    },
    stop() {
      stopping = true;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(0, now, 0.005);
      for (const node of live) node.stop(now + 0.03);
      if (!live.size || ctx.state !== 'running') master.disconnect();
    },
  };
}
type Reel = ReturnType<typeof reel>;

function measure(
  { note, add, ctx, input }: Reel,
  at: number,
  id: number,
  stage: Stage,
  beat: number,
  bar: number,
  threads: ReadonlySet<number>,
  pulse: number,
) {
  const [part, harmony, ...melodies] = plates[id];
  const scene = stage === 'play';
  const aligning = stage === 'align';
  const ending = stage === 'outro';
  const warm = id === 9 && (ending || (scene && beat === 2));
  const prog = warm ? thaw : winter;
  let chord = prog[bar % prog.length];
  let melody: number[] = [];
  let voice: Part = part;

  if (bar === 0 && !aligning) {
    const phrase = ending ? 2 : scene ? beat : 0;
    chord = harmony[phrase];
    melody = melodies[phrase];
    if (ending) voice = 'glass';
  } else if (bar % 8 === 5 || (bar > 0 && bar % 8 === 0)) {
    // The room answers in another register while the reader lingers.
    // On the second pass, let the harmony player take the lead.
    const phrase = warm ? 2 : bar % 16 === 13 ? 1 : 0;
    chord = harmony[phrase];
    voice = bar % 8 === 0 ? 'flute' : 'pluck';
    melody = melodies[phrase].map((n) => (n && voice === 'pluck' ? n - 12 : n));
  }

  if (ending && id === 9 && bar < 3) {
    // The eight witnesses sit down in order. On the third bar the
    // usher's broken-clock theme comes home with a Picardy third.
    // Fold the eight first notes into one octave above A4.
    const seats = plates.slice(0, 8).map((p) => 69 + ((p[2][0] - 69 + 12) % 12));
    chord = (['d', 'G', 'D'] as const)[bar];
    melody = bar === 2 ? melodies[2] : [...seats.slice(4 * bar, 4 * bar + 4), 0, 0];
    voice = bar === 2 ? 'glass' : 'flute';
  }
  const [bass, middle, first, second] = chords[chord];
  const bowed = scene || ending;
  const tick = pulse / 2;
  const legato = bowed && bar % 4 !== 3;
  note(legato ? 'bow' : 'pluck', at, bass, bowed ? 0.097 : 0.123, 1.82 * pulse);
  if (legato || threads.has(0) || bar % 4 === 2) note('bow', at + 0.053, middle, 0.047, 1.95 * pulse);
  // A deliberately late second beat. Each pane brings back its own
  // voice, even if solved out of order. Terrain bows, the witness
  // plucks, and the foreground catches the light on the last offbeat.
  if (bar % 8 !== 7) {
    note('pluck', at + pulse + 0.022, first, 0.052);
    if (!aligning || threads.has(1)) note('pluck', at + 2 * pulse, second, 0.044);
    if (threads.has(2) || (warm && bar % 2 === 0)) {
      note('glass', at + 2.5 * pulse, first + 12, 0.041);
    }
  }
  if (aligning || (bar % 4 === 3 && !warm)) {
    for (let i = 0; i < 3; i++) {
      const t = at + pulse * i;
      // The ratchet keeps duple time against the waltz.
      const tooth = (bar + i) % 2 ? 1650 : 1210;
      add(noiseHit(ctx, input, t, 0.051, 0.046, 3400, 760));
      add(ring(ctx, input, t + 0.011, 0.056, 0.026, tooth, tooth * 0.77, 'sine', 0.002));
      note('pluck', t + 0.01, i === 0 ? bass + 12 : middle, i === 0 ? 0.052 : 0.035);
    }
  }
  melody.forEach((pitch, i) => {
    if (!pitch) return;
    const time = at + i * tick + 0.013;
    const gain = (bar === 0 || ending ? 0.109 : 0.065) * [1, 0.8, 0.86, 0.94, 0.76, 0.88][i];
    const hold = melody[i + 1] ? tick * 0.53 : tick * 1.35;
    note(voice, time, pitch, gain, hold);
    if (scene && beat === 2 && i % 2 === 0)
      note(voice === 'glass' ? 'bow' : 'glass', time + 0.036, pitch - 12, gain * 0.42, hold);
  });
}

// Every cue is playable without the music. A high tooth, a lower
// wooden knock and the echo of the pallet form the escapement.
function foley({ ctx, input, add }: Reel, id: number, cue: Cue, n: number, strength: number) {
  const start = ctx.currentTime + 0.004;
  const tap = (at: number, f: number, length: number, gain: number, to = f) =>
    add(ring(ctx, input, start + at, length, gain * strength, f, to, 'sine', 0.002));
  const rub = (at: number, length: number, gain: number, from: number, to: number, attack = 0.002) =>
    add(noiseHit(ctx, input, start + at, length, gain * strength, from, to, attack));
  const tooth = (t: number, f: number, power = 1) => {
    rub(t, 0.036, 0.145 * power, 5100, 980);
    tap(t + 0.003, f, 0.052, 0.081 * power, f * 0.71);
    tap(t + 0.023, f * 0.26, 0.081, 0.087 * power, 107);
  };
  const glint = (at: number, f: number, power = 1) => {
    tap(at, f, 0.92, 0.054 * power);
    tap(at, f * 2.014, 0.41, 0.015 * power);
    tap(at, f * 3.51, 0.173, 0.008 * power);
  };
  const pin = hz([62, 69, 74][n]);
  switch (cue) {
    case 'crank':
      rub(0, 0.22, 0.125, 420, 2200, 0.044);
      tooth(0, 1190);
      tooth(0.074, 1470, 0.81);
      tooth(0.136, 1750, 0.62);
      return;
    case 'slide':
      rub(0, 0.26, 0.134, 3350, 520, 0.053);
      tooth(0, 780, 0.73);
      tooth(0.14, 840);
      glint(0.146, 1175, 0.32);
      return;
    case 'start':
      tooth(0, 640);
      rub(0.04, 0.63, 0.118, 210, 4120, 0.108);
      glint(0.16, 880);
      glint(0.24, 1175, 0.65);
      return;
    case 'tick':
      tooth(0, pin * 3.1, 0.68);
      return;
    case 'lock':
      tooth(0, 717);
      tap(0.025, 220, 0.145, 0.098, 64);
      glint(0.034, pin, 1.42);
      glint(0.098, pin * 2, 0.67);
      return;
    case 'miss':
      tap(0, 259, 0.21, 0.084, 141);
      tap(0.102, 178, 0.18, 0.065, 126);
      rub(0, 0.18, 0.074, 805, 330);
      return;
    case 'hint':
      glint(0, pin * 1.5);
      glint(0.117, pin * 2, 0.81);
      return;
    case 'undo':
      rub(0, 0.22, 0.119, 2480, 400, 0.041);
      tooth(0.032, 910, 0.56);
      tooth(0.093, 745, 0.82);
      tooth(0.165, 640, 0.74);
      return;
    case 'clear':
      tooth(0, 730);
      rub(0.015, 0.62, 0.132, 170, 2000, 0.126);
      [294, 440, 587, 880].forEach((f, i) => glint(0.082 + i * 0.062, f, 1 - i * 0.15));
      return;
    case 'thread':
      rub(0, 0.37, 0.067, 820, 4620, 0.067);
      glint(0.026, pin);
      glint(0.116, pin * 2, 0.75);
      glint(0.26, pin * 3, 0.42);
      return;
    case 'finale':
      tap(0, 147, 1.26, 0.09);
      rub(0, 1.19, 0.12, 122, 3800, 0.35);
      [220, 294, 440, 587, 880, 1175].forEach((f, i) => glint(0.14 * i, f, 1 - i * 0.11));
      return;
    case 'beat':
      tooth(0, 1000, 0.31);
  }
  // Sound inside the frame. Keep the attack clear of the shutter.
  const [, , ...lines] = plates[id];
  const f = hz(lines[n][0]);
  switch (id) {
    case 0: // bubbling pot
      tap(0.08, 331, 0.094, 0.049, 782);
      tap(0.22, 472, 0.128, 0.053, 990);
      break;
    case 1: // train wheels
      for (const t of [0.08, 0.19, 0.43, 0.54]) tooth(t, 612, 0.43);
      break;
    case 2: // two pans of the scales
      glint(0.09, 1174, 0.51);
      glint(0.21, 880, 0.49);
      break;
    case 3: // turns of a brush
      for (let i = 0; i <= n; i++) rub(0.08 + 0.23 * i, 0.18, 0.092, 1200, 3630, 0.042);
      break;
    case 4: // six quick notes. Match the melody when both buses play.
      if (n === 2) plates[4][4].forEach((pitch, i) => glint(0.023 + i * 0.3, hz(pitch) * 2, 0.42));
      else glint(0.08, f * 2, 0.68);
      break;
    case 5: // helmet, then soft wings
      if (!n) glint(0.09, 413, 0.86);
      else for (const t of [0.08, 0.29]) rub(t, 0.23, 0.115, 1370, 260, 0.058);
      break;
    case 6: // droplets on glass
      for (let i = 0; i <= n; i++) tap(0.09 + i * 0.171, f, 0.113, 0.044, f * 2.56);
      break;
    case 7: // river and paper
      rub(0.08, 1.2, 0.131, 223, 1190, 0.21);
      if (n === 2) for (const t of [0.31, 0.43, 0.67]) rub(t, 0.19, 0.083, 2650, 440, 0.033);
      break;
    case 8: // a stutter, then ignition
      if (n < 2) for (const t of [0.09, 0.21]) tooth(t, 1160, 0.58);
      else rub(0.09, 0.69, 0.142, 185, 3250, 0.114);
      break;
    case 9: // snow. The crown settles on the seat.
      rub(0.08, 1.24, 0.078, 1210, 230, 0.27);
      if (n === 2) {
        tap(0.321, 210, 0.14, 0.073, 73);
        glint(0.329, 587, 0.93);
        glint(0.353, 883, 0.58);
      }
  }
}

// The journal has already parked the campaign. Leave its transport alone.
// The park player is parked at its current position until the projector closes.
export function lanternSound(fromJournal = false) {
  let id = 8,
    beat = 0,
    bar = 0,
    next = 0;
  let stage: Stage | undefined;
  const threads = new Set<number>();
  let bed: Reel | undefined;
  let room: ConvolverNode | undefined;
  let fx: Reel | undefined;
  let frame: Reel | undefined;
  let ctx: AudioContext | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let closed = false,
    attempted = false,
    away = false,
    parked = false;
  const last = new Map<Cue, number>();
  let groupStart = -Infinity;
  let simultaneous = 0;

  function hush(leaveRoom = false) {
    bed?.stop();
    bed = undefined;
    next = 0;
    if (leaveRoom) {
      room?.disconnect();
      room = undefined;
    }
  }
  function cutFrame() {
    frame?.stop();
    frame = undefined;
  }
  function cutEffects() {
    cutFrame();
    fx?.stop();
    fx = undefined;
    last.clear();
    groupStart = -Infinity;
  }
  function silence() {
    hush(true);
    cutEffects();
  }
  function connect() {
    attempted = true;
    const available = audio();
    if (available !== ctx) {
      silence();
      ctx = available;
    }
    if (stage && !timer && ctx) timer = setInterval(run, 73);
  }
  function run() {
    if (closed || away || effectsHidden() || !stage) return;
    const { bgmEnabled, bgmVolume, sfxEnabled, sfxVolume } = getSoundOptions();
    if (!attempted && bgmEnabled && bgmVolume) connect();
    if (ctx?.state !== 'running') {
      silence();
      return;
    }
    if (sfxEnabled && sfxVolume) {
      fx?.level(sfxVolume);
      frame?.level(sfxVolume);
    } else if (fx || frame) cutEffects();
    if (!bgmEnabled || !bgmVolume) return hush(true);
    if (!parked && !fromJournal) {
      parked = true;
      stopMusic();
    }
    if (!bed) {
      // Initialising a convolver per plate can stall mobile swipes. Share
      // the room across changes so the last note can decay naturally.
      room ??= chamber(ctx);
      bed = reel(ctx, ctx.destination, bgmVolume, room);
    } else bed.level(bgmVolume);
    const now = ctx.currentTime;
    if (next > now + 0.17) return;
    // A slow frame rebases the clock. Never play catch-up bars.
    next = Math.max(next, now + 0.012);
    const pulse = stage === 'align' ? 0.49 : stage === 'play' ? 0.6 : 0.64;
    measure(bed, next, id, stage, beat, bar++, threads, pulse);
    // Let the action finish before the quiet accompaniment returns.
    next += stage === 'play' && bar === 1 ? 4 * pulse : 3 * pulse;
  }
  function hide() {
    away = true;
    clearInterval(timer);
    timer = undefined;
    silence();
  }
  function show() {
    if (effectsHidden() || closed) return;
    away = false;
    attempted = false;
    run();
    // A player can enter muted. Watch for a change without opening an
    // AudioContext or retrying blocked playback every frame.
    if (!timer && !attempted && 'AudioContext' in window) timer = setInterval(run, 73);
  }
  function visibility() {
    if (effectsHidden()) hide();
    else show();
  }
  function score(plate: number, scene: Stage) {
    if (closed || typeof window === 'undefined') return;
    if (!stage) {
      document.addEventListener('visibilitychange', visibility);
      window.addEventListener('pagehide', hide);
      window.addEventListener('pageshow', show);
    }
    if (id === plate && stage === scene) return;
    if (stage === 'play' || id !== plate) cutFrame();
    if (id !== plate || scene === 'align' || scene === 'lobby') threads.clear();
    id = plates[plate] ? plate : 8;
    stage = scene;
    bar = beat = 0;
    hush();
    if (!away) show();
  }
  function cue(kind: Cue, index = 0) {
    if (closed) return;
    const n = index === 1 || index === 2 ? index : 0;
    if (kind === 'lock' || kind === 'thread') threads.add(n);
    if (kind === 'undo') threads.delete(n);
    if (kind === 'beat' && beat !== n) {
      cutFrame();
      beat = n;
      bar = 0;
      hush();
    }
    if (away || effectsHidden()) return;
    const { bgmEnabled, bgmVolume, sfxEnabled, sfxVolume } = getSoundOptions();
    if ((!sfxEnabled || !sfxVolume) && (!bgmEnabled || !bgmVolume)) return;
    connect();
    if (!ctx) return;
    run();
    if (!sfxEnabled || !sfxVolume || ctx.state !== 'running') return;
    const dt = ctx.currentTime - (last.get(kind) ?? -Infinity);
    const gap = kind === 'tick' ? 0.042 : kind === 'clear' || kind === 'finale' ? 0.48 : 0.082;
    if (dt < gap && (kind !== 'beat' || frame)) return;
    last.set(kind, ctx.currentTime);
    // A last click can lock glass, light a thread and start the film
    // on the same frame. Share headroom among coincident attacks.
    if (ctx.currentTime - groupStart > 0.024) {
      groupStart = ctx.currentTime;
      simultaneous = 0;
    }
    const strength = 1 / Math.sqrt(++simultaneous);
    const out = effectOutput(ctx);
    // Skip a frame without clipping the player's crank or shutter.
    if (kind === 'beat') {
      cutFrame();
      frame = reel(ctx, out, sfxVolume);
      return foley(frame, id, kind, n, strength);
    }
    if (!fx || fx.output !== out || kind === 'slide') {
      fx?.stop();
      fx = reel(ctx, out, sfxVolume);
    }
    foley(fx, id, kind, n, strength);
  }
  function dispose() {
    if (closed) return;
    closed = true;
    hide();
    if (stage) {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', show);
    }
    if (parked) setMusic(menuTrackFor(new Date().getHours()));
  }
  return { score, cue, dispose };
}
