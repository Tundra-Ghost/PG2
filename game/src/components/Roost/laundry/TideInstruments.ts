import { noiseHit, ring } from '../textures';

export const hz = (key: number) => 440 * Math.pow(2, (key - 69) / 12);

// Two stops on the same little steam organ. The hollow odd-partial stop
// carries the melody. Short, brighter chords answer it from the other bank.
const pipes = new WeakMap<BaseAudioContext, [PeriodicWave, PeriodicWave]>();
function stop(ctx: BaseAudioContext, brass: boolean) {
  let voices = pipes.get(ctx);
  if (!voices) {
    const wave = (partials: number[]) =>
      ctx.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials));
    voices = [
      wave([0, 1, 0.13, 0.38, 0.055, 0.12, 0.018, 0.033]),
      wave([0, 1, 0.56, 0.32, 0.23, 0.125, 0.07, 0.025]),
    ];
    pipes.set(ctx, voices);
  }
  return voices[Number(brass)];
}

/** A finite set of scheduled sources behind one fader. A cue closes when
 * its last source drains. A phrase can be replaced between beats. */
export class Ensemble {
  private readonly bus: GainNode;
  private readonly parts = new Set<AudioScheduledSourceNode>();
  private stopping = false;
  private level: number;

  constructor(
    readonly ctx: AudioContext,
    out: AudioNode,
    level: number,
    private readonly drained?: () => void,
  ) {
    this.bus = ctx.createGain();
    this.level = level;
    this.bus.gain.value = level;
    this.bus.connect(out);
  }

  private release() {
    this.bus.disconnect();
    this.drained?.();
  }

  private track(part?: AudioScheduledSourceNode) {
    if (!part) return;
    this.parts.add(part);
    part.onended = () => {
      part.disconnect();
      this.parts.delete(part);
      if (!this.parts.size && (this.stopping || this.drained)) this.release();
    };
  }

  volume(level: number) {
    if (level === this.level) return;
    this.level = level;
    this.bus.gain.setTargetAtTime(level, this.ctx.currentTime, 0.024);
  }

  close(fade = 0.012) {
    if (this.stopping && (fade > 0 || !this.parts.size)) return;
    this.stopping = true;
    const now = this.ctx.currentTime;
    const cut = this.ctx.state !== 'running' || fade <= 0;
    if (!cut) {
      const g = this.bus.gain;
      const v = g.value;
      g.cancelScheduledValues(now);
      g.setValueAtTime(v, now);
      g.linearRampToValueAtTime(0, now + fade);
    }
    for (const part of this.parts) {
      part.stop(cut ? now : now + fade + 0.002);
      if (cut) part.onended = null;
    }
    if (cut) this.parts.clear();
    if (!this.parts.size) this.release();
  }

  tone(
    at: number,
    length: number,
    level: number,
    from: number,
    to = from,
    wave: OscillatorType = 'sine',
    attack = 0.005,
  ) {
    this.track(ring(this.ctx, this.bus, at, length, level, from, to, wave, attack));
  }

  air(at: number, length: number, level: number, from: number, to: number, attack = 0.004, q = 0.87) {
    this.track(noiseHit(this.ctx, this.bus, at, length, level, from, to, attack, q));
  }

  pipe(at: number, key: number, length: number, level: number, brass = false) {
    const o = this.ctx.createOscillator(),
      envelope = this.ctx.createGain(),
      f = hz(key);
    o.setPeriodicWave(stop(this.ctx, brass));
    const attack = Math.min(0.34 * length, brass ? 0.024 : 0.063);
    const off = at + length;
    // A slight scoop on the first breath and a gentle finger vibrato.
    o.frequency.setValueAtTime(f * (brass ? 0.992 : 0.979), at);
    o.frequency.linearRampToValueAtTime(f, at + attack);
    for (let i = 1; at + attack + i * 0.102 < off; i++)
      o.frequency.linearRampToValueAtTime(
        f * (1 + (i % 2 === 0 ? 0.0024 : -0.0024)),
        at + attack + i * 0.102,
      );
    const gain = envelope.gain;
    gain.setValueAtTime(0, at);
    gain.linearRampToValueAtTime(level, at + attack);
    gain.linearRampToValueAtTime(level * (brass ? 0.44 : 0.69), at + length * 0.76);
    gain.exponentialRampToValueAtTime(0.00001, off + 0.041);
    o.connect(envelope).connect(this.bus);
    o.start(at);
    o.stop(off + 0.05);
    this.track(o);
  }

  chime(at: number, key: number, level: number, length = 0.68) {
    const f = hz(key);
    this.tone(at, length, level, f * 1.003, f);
    this.tone(at + 0.003, length * 0.58, level * 0.39, f * 2.012, f * 2);
    this.tone(at, length * 0.23, level * 0.23, f * 2.714, f * 2.707);
  }

  ratchet(at: number, level: number, pitch: number) {
    this.air(at, 0.036, level, 2800, 730);
    this.tone(at, 0.062, level * 0.72, pitch, pitch * 0.85, 'triangle', 0.002);
    this.tone(at + 0.014, 0.04, level * 0.39, pitch * 1.6, pitch * 1.02);
  }

  bead(at: number, level: number, pitch: number) {
    this.tone(at, 0.046, level, pitch * 0.48, pitch);
    this.tone(at + 0.033, 0.14, level * 0.75, pitch * 0.93, pitch * 1.26);
  }
}
