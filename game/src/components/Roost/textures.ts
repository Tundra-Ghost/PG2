// One deterministic noise reel. Read different offsets to avoid identical
// attacks in short snare rolls, then sculpt the resonances for each surface.
const reels = new WeakMap<AudioContext, AudioBuffer>();
export function noiseHit(
  ctx: AudioContext,
  out: AudioNode,
  at: number,
  length: number,
  gain: number,
  from: number,
  to: number,
  attack = 0.002,
  q = 0.7,
) {
  if (!ctx.createBuffer || !ctx.createBiquadFilter || !ctx.createBufferSource) return;
  let buffer = reels.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    let x = 1237;
    for (let i = 0; i < samples.length; i++) {
      x = (Math.imul(1664525, x) + 1013904223) >>> 0;
      samples[i] = x / 2147483648 - 1;
    }
    reels.set(ctx, buffer);
  }
  const noise = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    env = ctx.createGain();
  noise.buffer = buffer;
  noise.loop = true;
  filter.type = 'bandpass';
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(gain, at + attack);
  env.gain.exponentialRampToValueAtTime(0.00001, at + length);
  noise.connect(filter).connect(env).connect(out);
  noise.start(at, at % 1.8);
  noise.stop(at + length + 0.01);
  return noise;
}

export function ring(
  ctx: AudioContext,
  out: AudioNode,
  at: number,
  length: number,
  gain: number,
  hz: number,
  end = hz,
  wave: OscillatorType = 'sine',
  attack = 0.006,
) {
  const osc = ctx.createOscillator(),
    env = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(hz, at);
  osc.frequency.exponentialRampToValueAtTime(end, at + length);
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(gain, at + attack);
  env.gain.exponentialRampToValueAtTime(0.00001, at + length);
  osc.connect(env).connect(out);
  osc.start(at);
  osc.stop(at + length);
  return osc;
}
