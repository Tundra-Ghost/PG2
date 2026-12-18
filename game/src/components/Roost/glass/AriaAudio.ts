import { effectOutput, effectsHidden } from '../../../effectsBus';
import { audio } from '../../../sfx';
import { getSoundOptions } from '../../../sound';
import { noiseHit, ring } from '../textures';

// The Glass Aria · "Six Windows Home"
// Eight bars in 6/8. The panes are A4, C5, F5, E5, C♯5, D5. The first
// three reach up through F major. The last three turn back to D minor.
const panes = [69, 72, 77, 76, 73, 74];
const duration = 12;
const hz = (key: number) => 440 * 2 ** ((key - 69) / 12);
type Chord = [pedal: number, tenor: number, alto: number, soprano: number];
type Attack = [eighth: number, pane: number, organ?: Chord];

// Each new stop enters with the pane above it. The organ holds until the
// next chord. The returning flock halves the note values in bars five and
// six. All six panes come home in order over a final Picardy third.
// prettier-ignore
const score: Attack[] = [
  [ 0, 0, [38, 53, 57, 62]], [ 2, 1], [ 3, 2, [46, 53, 57, 62]],
  [ 6, 3, [43, 55, 58, 62]], [ 8, 4, [45, 55, 61, 64]], [ 9, 5, [38, 53, 57, 62]],

  [12, 0, [45, 53, 60, 65]], [13, 2], [15, 1, [46, 53, 58, 62]], [16, 5],
  [18, 3, [43, 55, 58, 62]], [20, 4, [45, 55, 61, 64]], [21, 0], [22, 5, [38, 53, 57, 62]],

  [24, 0, [38, 57, 62, 65]], [25, 1], [26, 2], [27, 3, [45, 52, 60, 64]], [28, 1], [29, 0],
  [30, 5, [46, 53, 57, 62]], [31, 2], [32, 3, [45, 55, 61, 64]], [33, 4], [34, 0], [35, 4],

  [36, 0, [41, 57, 60, 65]], [37, 1], [38, 2], [39, 3, [45, 55, 61, 64]], [40, 4],
  [41, 5, [38, 57, 62, 66]],
];

const line = score.map(([beat, pane, chord], i) => {
  const nextChord = chord && score.slice(i + 1).find((event) => event[2]);
  const hold = nextChord ? (nextChord[0] - beat) * 0.25 : 0.91;
  return { beat, pane, chord, hold, time: 0.08 + beat * 0.25 };
});

// A short stereo impulse response. Stagger the first stone reflections,
// then let the high frequencies die before the rest of the nave.
function nave(ctx: AudioContext) {
  const room = ctx.createBuffer(2, Math.floor(0.21 * ctx.sampleRate), ctx.sampleRate);
  let seed = 471;
  for (let side = 0; side < 2; side++) {
    const samples = room.getChannelData(side);
    let low = 0;
    for (let i = Math.floor((0.03 + side * 0.009) * ctx.sampleRate); i < samples.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const remaining = 1 - i / samples.length;
      low += (seed / 2147483648 - 1 - low) * 0.42 * remaining;
      samples[i] = low * remaining;
    }
  }
  return room;
}

// The pedal has strong 8' and 4' partials so its line survives on a
// phone that rolls off below 150 Hz. Reuse tables, never live voices.
function registers(ctx: AudioContext) {
  const stop = (...partials: number[]) =>
    ctx.createPeriodicWave?.(new Float32Array(partials.length + 1), new Float32Array([0, ...partials]));
  return {
    room: typeof ctx.createConvolver === 'function' ? nave(ctx) : undefined,
    pedal: stop(0.55, 1, 0.21, 0.48, 0.16, 0.15, 0.05, 0.085),
    principal: stop(1, 0.56, 0.19, 0.21, 0.09, 0.061),
    choir: stop(1, 0.19, 0.56, 0.28, 0.14, 0.057, 0.07),
  };
}
const banks = new WeakMap<AudioContext, ReturnType<typeof registers>>();

function loft(ctx: AudioContext, volume: number, seconds: number) {
  const bank = banks.get(ctx) ?? registers(ctx);
  banks.set(ctx, bank);
  const { pedal, principal, choir } = bank;
  const bus = effectOutput(ctx);
  const master = ctx.createGain();
  master.gain.value = volume;
  master.connect(bus);
  const hall = ctx.createGain();
  hall.gain.value = seconds === duration ? 0.82 : 1;
  const decay = ctx.createGain();
  hall.connect(decay).connect(master);
  if (bank.room && seconds === duration) {
    // A short convolver starts quickly on touch. Three diminishing
    // reflections extend the tail down the nave without a feedback loop.
    const room = ctx.createConvolver();
    room.buffer = bank.room;
    hall.connect(room);
    let field: AudioNode = room;
    for (const [time, level] of [
      [0.092, 0.72],
      [0.197, -0.47],
      [0.387, 0.26],
    ]) {
      const sum = ctx.createGain();
      const delay = ctx.createDelay();
      delay.delayTime.value = time;
      const echo = ctx.createGain();
      echo.gain.value = level;
      field.connect(sum);
      field.connect(delay).connect(echo).connect(sum);
      field = sum;
    }
    const wet = ctx.createGain();
    wet.gain.value = 0.27;
    field.connect(wet).connect(decay);
  }
  function place(pan: number) {
    if (!ctx.createStereoPanner) return hall;
    const voice = ctx.createStereoPanner();
    voice.pan.value = pan;
    voice.connect(hall);
    return voice;
  }
  const windows = panes.map((_, i) => place((i - 2.5) * 0.16));
  const sides = [place(-0.35), place(0.35)];

  const live = new Set<AudioScheduledSourceNode>();
  let closed = false;
  function add(node?: AudioScheduledSourceNode) {
    if (!node) return;
    live.add(node);
    node.onended = () => {
      node.disconnect();
      live.delete(node);
      if (closed && !live.size) master.disconnect();
    };
  }

  // Damp both the reflections and every stop by the end of the film.
  const start = ctx.currentTime;
  master.gain.setValueAtTime(volume, start);
  decay.gain.setValueAtTime(1, start + seconds - 0.41);
  decay.gain.linearRampToValueAtTime(0, start + seconds - 0.05);

  function tone(
    out: AudioNode,
    t: number,
    f: number,
    amp: number,
    hold: number,
    tail: number,
    rank?: PeriodicWave,
  ) {
    const voice = ctx.createOscillator();
    const env = ctx.createGain();
    const end = t + hold + tail;
    voice.frequency.value = f;
    if (rank) {
      voice.setPeriodicWave(rank);
      voice.detune.setValueAtTime(rank === choir ? -18 : -7, t);
      voice.detune.linearRampToValueAtTime(rank === choir ? 5 : 0, t + 0.068);
      if (rank === choir) {
        for (let i = 1; i * 0.09 < hold; i++)
          voice.detune.linearRampToValueAtTime(i % 2 ? 1 : 9, t + 0.068 + i * 0.09);
      }
    }
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(amp, t + (rank ? 0.064 : 0.005));
    env.gain.exponentialRampToValueAtTime(amp * (rank ? 0.83 : 0.39), t + hold);
    env.gain.exponentialRampToValueAtTime(0.00001, end);
    voice.connect(env).connect(out);
    voice.start(t);
    voice.stop(end);
    add(voice);
  }

  function chime(t: number, index: number, gain: number, long: boolean) {
    const out = windows[index];
    const f = hz(panes[index]);
    tone(out, t, f, gain, long ? 0.38 : 0.146, long ? 1.01 : 0.62);
    add(ring(ctx, out, t, 0.58, gain * 0.32, f * 2.014, f * 2));
    add(ring(ctx, out, t, 0.43, gain * 0.17, f * 2.732, f * 2.72));
    add(ring(ctx, out, t, 0.15, gain * 0.092, f * 4.13, f * 4.08));
  }
  function pane(index: number) {
    const t = start + 0.012;
    const f = hz(panes[index]);
    chime(t, index, 0.137, true);
    tone(hall, t + 0.026, f / 2, 0.079, 0.39, 0.83, choir);
    add(noiseHit(ctx, hall, t, 0.66, 0.061, 700, 4600, 0.115));
    // A single pane catches a near reflection and its octave. Save the
    // full room for the finale, so rapid taps never rebuild a convolver.
    add(ring(ctx, sides[1 - (index % 2)], t + 0.069, 0.82, 0.028, f * 0.997, f * 1.002, 'sine', 0.029));
    add(ring(ctx, sides[index % 2], t + 0.138, 0.69, 0.046, f * 2, f * 2.009, 'sine', 0.034));
  }

  function play({ beat, pane, chord, hold }: (typeof line)[number], t: number) {
    const final = beat === 41;
    const swell = final ? 1.21 : beat >= 36 ? 1.14 : beat >= 24 ? 1 : beat >= 12 ? 0.71 : 0.83;
    chime(t, pane, 0.119 * swell, final || beat === 9);
    if (chord) {
      const [bass, ...harmony] = chord;
      tone(hall, t, hz(bass), 0.166 * swell, hold * 0.96, 0.39, pedal);
      harmony.forEach((key, i) => {
        const stop = i === 1 ? choir : principal;
        tone(sides[i % 2], t + 0.014 * i, hz(key), 0.066 * swell, hold * 0.92, 0.37, stop);
      });
      if (beat >= 24) tone(hall, t + 0.02, hz(bass + 12), 0.065 * swell, hold, 0.39, principal);
      if (final) {
        tone(sides[1], t + 0.064, hz(69), 0.062, hold, 0.53, choir);
        tone(sides[0], t + 0.101, hz(74), 0.055, hold, 0.49, principal);
      }
    }
    // The flock gathers on alternating sides of the nave. Its last
    // wingbeat is the intake of breath before the full organ enters.
    if (beat === 9 || beat === 22 || beat === 30 || beat === 35) {
      for (let i = 0; i < 2; i++) {
        add(noiseHit(ctx, sides[i], t + 0.136 * i, 0.52, 0.077 * swell, 2480, 430, 0.072));
      }
    }
    if (beat >= 24) {
      tone(
        sides[beat % 2],
        t + 0.017,
        hz(panes[pane] - 12),
        0.069 * swell,
        final ? hold : 0.16,
        0.31,
        principal,
      );
    }
  }

  return {
    bus,
    pane,
    play,
    level(value: number) {
      if (volume === value) return;
      volume = value;
      master.gain.setTargetAtTime(value, ctx.currentTime, 0.014);
    },
    close() {
      closed = true;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(0, now, 0.003);
      for (const node of live) node.stop(now + 0.019);
      if (!live.size || ctx.state !== 'running') master.disconnect();
    },
  };
}

const silent = () => {};
function perform(seconds: number, index?: number) {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  if (!sfxEnabled || !sfxVolume || effectsHidden()) return;
  const ctx = audio();
  if (ctx?.state !== 'running') return;
  const sound = loft(ctx, sfxVolume, seconds);
  const attacks = new Map<number, number>();
  let next = 0;
  let retired = false;

  function cut() {
    if (retired) return;
    retired = true;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('pagehide', cut);
    ctx?.removeEventListener?.('statechange', interruption);
    sound.close();
  }
  function visibility() {
    if (effectsHidden()) cut();
  }
  function interruption() {
    if (ctx?.state !== 'running') cut();
  }
  // Anchor each short lookahead to the visual timeline. A busy phone's
  // audio clock can lose time, especially on a route change to Bluetooth.
  // Drop missed attacks instead of bunching them into the next frame.
  const origin = performance.now();
  const advance = () => {
    const { sfxEnabled, sfxVolume } = getSoundOptions();
    if (
      !sfxEnabled ||
      !sfxVolume ||
      effectsHidden() ||
      ctx.state !== 'running' ||
      effectOutput(ctx) !== sound.bus
    )
      return cut();
    sound.level(sfxVolume);
    if (index !== undefined) return;
    const now = (performance.now() - origin) / 1000;
    while (next < line.length && line[next].time < now + 0.19) {
      const event = line[next++];
      if (event.time < now - 0.022) continue;
      const at = ctx.currentTime + Math.max(0.002, event.time - now);
      attacks.set(event.beat, at);
      sound.play(event, at);
    }
  };
  const timer = setInterval(advance, 66);
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pagehide', cut);
  ctx.addEventListener?.('statechange', interruption);
  if (index !== undefined) sound.pane(index);
  else advance();
  return {
    cut,
    until: (beat: number) => (retired ? 0 : (attacks.get(beat) ?? 0) - ctx.currentTime),
  };
}

// A replay owns its own cleanup. Closing an old puzzle after the next
// one has mounted cannot silence a newly restored window.
let current = silent;
function begin(index?: number, onNote?: (pane: number) => void) {
  current();
  const seconds = index === undefined ? duration : 1.48;
  const playing = perform(seconds, index);
  if (!playing && !onNote) return silent;
  const timers: ReturnType<typeof setTimeout>[] = [];
  function finish() {
    if (current !== finish) return;
    current = silent;
    timers.forEach(clearTimeout);
    playing?.cut();
  }
  current = finish;
  // The light is part of the puzzle even when Web Audio is unavailable
  // or the player silences the effects bus during the performance.
  if (onNote) {
    for (const { beat, time, pane } of line) {
      const light = () => {
        // If the audio device stalled after scheduling, let the light
        // wait up to half an eighth note for the attack. Never wait on mute.
        const wait = playing?.until(beat) ?? 0;
        if (wait > 0.012) timers.push(setTimeout(() => onNote(pane), Math.min(125, wait * 1000)));
        else onNote(pane);
      };
      timers.push(setTimeout(light, Math.round(time * 1000)));
    }
  }
  timers.push(setTimeout(finish, seconds * 1000));
  return finish;
}

export function playPane(index: number) {
  if (!Number.isInteger(index) || !panes[index]) return silent;
  return begin(index);
}

export function playAria(onNote: (index: number) => void) {
  return begin(undefined, onNote);
}
