import { effectOutput, effectsHidden } from '../effectsBus';
import { audio } from '../sfx';
import { getSoundOptions } from '../sound';
import type { StreakCue } from './streakText';

/** Coo, brass whistle, clapper and wings. The five bell strokes follow
 * the visual transport. Each one can be cancelled independently of music. */
export function flourish(cue: StreakCue, step = 0) {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  if (!sfxEnabled || sfxVolume <= 0 || effectsHidden()) return;
  const ctx = audio();
  if (!ctx) return;
  return playFigure(ctx, effectOutput(ctx), cue, step, sfxVolume);
}

export function playFigure(
  ctx: BaseAudioContext,
  dest: AudioNode,
  cue: StreakCue,
  step: number,
  volume: number,
) {
  const bus = ctx.createGain(),
    t = ctx.currentTime + 0.006;
  bus.gain.value = volume;
  bus.connect(dest);
  const sources = new Set<AudioScheduledSourceNode>();
  function shape(at: number, length: number, strength: number, attack: number) {
    const out = ctx.createGain();
    const start = t + at;
    out.gain.setValueAtTime(0, start);
    out.gain.linearRampToValueAtTime(strength, start + attack);
    out.gain.exponentialRampToValueAtTime(0.00002, start + length);
    out.connect(bus);
    return out;
  }
  function start(node: AudioScheduledSourceNode, at: number, duration: number) {
    sources.add(node);
    node.onended = () => {
      sources.delete(node);
      if (!sources.size) bus.disconnect();
    };
    node.start(t + at);
    node.stop(t + at + duration + 0.01);
  }
  function tone(
    at: number,
    from: number,
    to: number,
    length: number,
    level: number,
    wave: OscillatorType = 'sine',
    attack = 0.007,
  ) {
    const o = ctx.createOscillator();
    o.type = wave;
    o.frequency.setValueAtTime(from, t + at);
    o.frequency.exponentialRampToValueAtTime(to, t + at + length * 0.58);
    o.connect(shape(at, length, level, attack));
    start(o, at, length);
  }
  let grain: AudioBuffer | undefined;
  function rustle(at: number, freq: number, duration: number, level: number) {
    if (!grain) {
      grain = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.39), ctx.sampleRate);
      const samples = grain.getChannelData(0);
      let seed = 10247;
      for (let i = 0; i < samples.length; i++) {
        seed = (seed * 16807) % 2147483647;
        samples[i] = seed / 1073741824 - 1;
      }
    }
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.86;
    filter.frequency.setValueAtTime(freq, t + at);
    filter.frequency.exponentialRampToValueAtTime(freq * 0.52, t + at + duration);
    src.buffer = grain;
    src.connect(filter);
    filter.connect(shape(at, duration, level, Math.min(0.025, duration * 0.2)));
    start(src, at, duration);
  }
  function coo(at: number, f: number) {
    tone(at, f * 0.81, f * 1.14, 0.18, 0.145, 'sine', 0.043);
    tone(at + 0.11, f * 1.14, f * 0.85, 0.43, 0.175, 'sine', 0.064);
    tone(at + 0.13, f * 2.23, f * 1.68, 0.37, 0.039, 'triangle', 0.06);
  }
  function clack(pitch: number) {
    tone(0, pitch, pitch * 0.76, 0.18, 0.23, 'triangle', 0.002);
    tone(0.01, pitch * 2.8, pitch * 2.77, 0.12, 0.088);
    rustle(0, 2200, 0.047, 0.13);
  }
  switch (cue) {
    case 'streak':
      clack(330);
      coo(0.064, 220 * 2 ** (Math.min(4, Math.floor(step / 5)) / 6));
      break;
    case 'warning':
      for (const [i, pitch] of [440, 349.23].entries()) {
        tone(i * 0.21, pitch * 0.96, pitch, 0.38, 0.105, 'triangle', 0.029);
        tone(i * 0.21, pitch * 2.06, pitch * 2, 0.34, 0.044, 'sine', 0.025);
      }
      break;
    case 'ready':
      rustle(0, 3000, 0.11, 0.25);
      clack(460);
      coo(0.09, 392);
      for (const [i, pitch] of [587.33, 783.99, 1174.66].entries())
        tone(0.32 + i * 0.065, pitch, pitch, 0.59, 0.064);
      break;
    case 'siren': {
      // A reed whistle with a bird answering it in the gaps.
      const whistle = ctx.createOscillator();
      whistle.type = 'triangle';
      const f = whistle.frequency;
      f.setValueAtTime(330, t);
      const v = ctx.createGain();
      v.gain.setValueAtTime(0, t);
      for (let i = 0; i < 5; i++) {
        const beat = t + i;
        f.exponentialRampToValueAtTime(493.88, beat + 0.21);
        f.exponentialRampToValueAtTime(504, beat + 0.33);
        f.exponentialRampToValueAtTime(330, beat + 0.73);
        v.gain.linearRampToValueAtTime(0.074, beat + 0.19);
        v.gain.linearRampToValueAtTime(0.033, beat + 0.65);
        v.gain.linearRampToValueAtTime(0, beat + 0.95);
        if (i % 2 === 0) coo(i + 0.42, 247);
      }
      whistle.connect(v);
      v.connect(bus);
      start(whistle, 0, 5);
      break;
    }
    case 'tick':
      clack(245 - 12 * step);
      tone(0.015, 110, 88, 0.27, 0.17);
      break;
    case 'boom':
      tone(0, 158, 48, 0.68, 0.28, 'sine', 0.025);
      tone(0.023, 255, 68, 0.51, 0.128, 'triangle', 0.012);
      rustle(0, 300, 0.38, 0.64);
      for (let i = 0; i < 9; i++) {
        rustle(0.06 + i * 0.089, 840 + (i % 3) * 480, 0.225, 0.235 - i * 0.016);
        tone(0.18 + i * 0.078, 1300 + (i % 4) * 255, 650, 0.09, 0.059 - i * 0.005, 'triangle');
      }
      break;
  }
  let cancelled = false;
  return () => {
    if (cancelled || !sources.size) return;
    cancelled = true;
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.004);
    for (const voice of sources) voice.stop(ctx.currentTime + 0.022);
  };
}
