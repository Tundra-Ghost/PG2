import type { MusicLayers } from '../../music';
import { audio } from '../../sfx';
import { getSoundOptions } from '../../sound';
import { ring, noiseHit } from './textures';
import { slateTine } from './SlateAudio';
import type { Shot } from './Screenplay';

// This conductor reads the playhead of the shipped MP3. Values correspond
// to score-roost.py. The middle eight reverses the order of the two phrases.
export const charts = {
  park: [110, 38, 4, '16541524'],
  subway: [166, 42, 4, '11646125'],
  exchange: [138, 45, 3, '14632515'],
  neon: [126, 36, 4, '61376415'],
  cathedral: [87, 40, 3, '16471545'],
  roofs: [154, 43, 4, '16374165'],
  glasshouse: [116, 41, 4, '16374125'],
  ferry: [105, 38, 3, '17456145'],
  aviary: [132, 43, 4, '64137425'],
  belfry: [176, 35, 3, '11566425'],
  boss: [146, 38, 4, '16154165'],
  mayhem: [182, 38, 4, '16451675'],
  snow: [84, 38, 4, '16431545'],
  siege: [108, 36, 4, '11561145'],
  dawn: [92, 43, 4, '36473145'],
} as const;
type Score = keyof typeof charts;

type Instrument = 'pipes' | 'celeste' | 'plucked' | 'brass' | 'flute' | 'marimba';
type Theme = readonly [Instrument, number[], number[]];
// Diatonic offsets from the sounding chord, with onsets in twelfths of a bar.
// Each call can span the whole bar, including in triple metre.
export const captains: readonly Theme[] = [
  ['flute', [0, 2, 4, 7, 6], [0, 2, 3, 6, 9]], // Pip, wingbeat
  ['celeste', [4, 7, 9, 8, 7], [0, 3, 4, 5, 8]], // Duchess, curtsey
  ['pipes', [0, -3, -2, 0], [0, 4, 7, 10]], // Mortimer, a burial
  ['marimba', [0, 0, -3, 1, 0, -3], [0, 1, 3, 6, 7, 10]], // Rat King, scamper
  ['pipes', [0, 4, 7, 11], [0, 3, 6, 9]], // Bishop, open fifths
  ['plucked', [7, 9, 7, 4, 6, 7], [0, 1, 2, 5, 8, 9]], // Magpie, quick theft
  ['brass', [-3, 0, 4, 0, 2], [0, 3, 6, 8, 10]], // Architect, buttress
  ['celeste', [4, -1, 7, 2, 6, 0], [0, 2, 5, 6, 8, 11]], // Lunatic, loaded dice
];
export const rivals: readonly Theme[] = [
  ['marimba', [0, 0, -1, -3], [0, 2, 6, 9]],
  ['plucked', [-3, 0, 1, -3, 0], [0, 1, 2, 6, 7]],
  ['celeste', [4, 7, 5, 4, 1], [0, 2, 4, 6, 10]],
  ['flute', [7, 3, 5, 1, 4, 0], [0, 1, 3, 4, 6, 7]],
  ['pipes', [7, 4, 0, -3], [0, 4, 8, 10]],
  ['brass', [0, 0, -3, 0, 1, -3], [0, 2, 3, 6, 8, 9]],
  ['celeste', [2, 4, 9, 4, 2, 0], [0, 2, 3, 4, 6, 8]],
  ['brass', [-3, 0, 4, 1], [0, 5, 6, 10]],
  ['flute', [4, 5, 4, 2, -1], [0, 2, 3, 6, 9]],
  ['marimba', [0, 4, 0, 3, -1, 2], [0, 2, 4, 6, 8, 10]],
];

export function intensityStage(meter: number) {
  return meter >= 100 ? 4 : meter >= 75 ? 3 : meter >= 50 ? 2 : meter >= 25 ? 1 : 0;
}

export function pitchAt(score: Score, bar: number, degree: number) {
  const [, key, , roots] = charts[score];
  const index = bar >= 16 && bar < 24 ? (bar + 4) % 8 : bar % 8;
  const root = Number(roots[index]);
  const offset = (root > 4 ? root - 7 : root) - 1 + degree;
  const i = ((offset % 7) + 7) % 7;
  const midi = key + 12 * Math.floor(offset / 7) + [0, 2, 3, 5, 7, 8, 10][i] + Number(root === 5 && i === 6);
  return 440 * 2 ** ((midi - 69) / 12);
}

// A short amount of lookahead absorbs UI animation jitter. Schedule only
// ticks within this iteration of the loop, rebasing on seek, stall or wrap.
export function ticks(now: number, next: number, step: number, duration: number) {
  const first = Math.ceil((now - 0.022) / step);
  const begin = next < first || next * step > now + 0.175 + step ? first : next;
  const end = Math.min(Math.floor((now + 0.145) / step) + 1, Math.round(duration / step));
  return [Math.max(0, begin), end] as const;
}

function instrument(ctx: AudioContext, bus: AudioNode, at: number, kind: Instrument, hz: number, gain: number) {
  const strike = (
    length: number,
    level: number,
    start: number,
    end = start,
    wave: OscillatorType = 'sine',
    attack = 0.006,
  ) => ring(ctx, bus, at, length, gain * level, hz * start, hz * end, wave, attack);
  switch (kind) {
    case 'pipes':
      strike(0.79, 0.7, 0.5, 0.501, 'triangle', 0.095);
      strike(0.93, 0.52, 1, 1, 'sine', 0.075);
      strike(0.74, 0.29, 1.5, 1.501, 'sine', 0.074);
      break;
    case 'celeste':
      strike(0.9, 0.88, 2);
      strike(0.48, 0.23, 5.41);
      strike(0.55, 0.3, 4.009);
      break;
    case 'plucked':
      strike(0.23, 0.97, 1.009, 1, 'triangle');
      strike(0.16, 0.38, 2);
      break;
    case 'brass':
      strike(0.65, 0.95, 0.497, 0.5, 'triangle', 0.048);
      strike(0.56, 0.73, 1, 1.002, 'triangle', 0.06);
      strike(0.46, 0.29, 1.49, 1.5, 'triangle', 0.087);
      break;
    case 'flute':
      strike(0.51, 0.88, 1.992, 2, 'sine', 0.042);
      strike(0.37, 0.21, 4.004, 4, 'sine', 0.057);
      break;
    case 'marimba':
      strike(0.31, 1, 1.007, 1);
      strike(0.085, 0.23, 4.16);
      break;
  }
}

// The environmental field sits on a separate SFX bus. More distant than
// the battle impacts, and heard in the gaps between phrases.
function ambience(ctx: AudioContext, out: AudioNode, at: number, district: number, hz: number, variation: number) {
  const wind = (delay: number, time: number, gain: number, lo: number, hi: number, attack: number, q = 0.9) =>
    noiseHit(ctx, out, at + delay, time, gain, lo, hi, attack, q);
  const call = (delay: number, length: number, gain: number, freq: number, end = freq, attack = 0.05) =>
    ring(ctx, out, at + delay, length, gain, freq, end, 'sine', attack);
  switch (district) {
    case 0: // rustling leaves, distant waking birds
      wind(0, 2.1, 0.063, 1900, 4800, 0.48);
      call(0.25, 0.185, 0.011, 1710 + variation * 95, 2510);
      call(0.46, 0.24, 0.008, 2120, 1380);
      break;
    case 1: // rails, train brakes
      wind(0, 2.4, 0.16, 85, 340, 0.87);
      for (const t of [0.05, 0.16, 0.63, 0.74]) wind(t, 0.23, 0.06, 1200, 330, 0.005);
      call(0.34, 1.7, 0.009, 1440, 1320, 0.56);
      break;
    case 2: // counter, coins and till
      for (const t of [0, 0.22, 0.36, 0.44]) {
        call(t, 0.31, 0.017, hz * 8, hz * 7.94, 0.002);
        wind(t, 0.06, 0.052, 3900, 800, 0.002);
      }
      break;
    case 3: // transformer hum and rain
      wind(0, 2.45, 0.064, 4700, 3500, 0.98, 0.4);
      call(0.13, 1.43, 0.032, 120, 119, 0.11);
      for (const t of [0, 0.21, 0.25, 0.81]) wind(t, 0.098, 0.047, 7300, 1460, 0.009);
      break;
    case 4: // distant bell, beating between its partials
      for (const ratio of [1, 1.01, 2, 2.704, 4.13]) call(0, 2.8, 0.031 / ratio, hz * ratio);
      break;
    case 5: // high wind between roofs
      wind(0, 2.29, 0.17, 370, 935, 0.86, 1.9);
      wind(0.55, 1.4, 0.1, 1700, 320, 0.39, 3.4);
      break;
    case 6: // drops on glass
      for (const [i, t] of [0, 0.16, 0.61, 0.71, 1.06].entries()) {
        const f = hz * ((i % 3) + 3);
        call(t, 0.152, 0.026, f, f * 2, 0.005);
        call(t, 0.31, 0.012, f * 2, f * 2, 0.004);
      }
      break;
    case 7: // waves under a fog horn
      wind(0, 2.68, 0.104, 210, 1050, 0.74, 0.51);
      for (const ratio of [1, 1.5, 2]) call(0.1, 2.1, 0.052 / ratio, hz * ratio * 0.5, hz * ratio * 0.495, 0.49);
      break;
    case 8: // wings knocking against a cage
      for (const t of [0, 0.145, 0.264, 0.378, 0.47]) wind(t, 0.218, 0.12, 500, 2100, 0.027);
      call(0.56, 0.62, 0.022, 1760, 1620, 0.003);
      break;
    case 9: // clock escapement
      for (const t of [0, 0.5, 1, 1.5]) {
        wind(t, 0.067, 0.089, 2400, 900, 0.002, 1.7);
        call(t, 0.08, 0.022, t % 1 ? 1360 : 1120, 900, 0.003);
      }
  }
}

export type Direction = {
  district: number;
  captain: number;
  score: Score;
  intensity: number;
  boss: boolean;
  shot?: Shot;
  scene?: string;
  beat?: number;
};

const gestures: Record<Shot['action'], number[]> = {
  speak: [],
  nod: [2, 0],
  bow: [4, 2, 0],
  point: [4],
  laugh: [7, 4, 7],
  recoil: [0, -3],
  land: [-7, 0],
  pace: [0, -3, 0],
  leave: [4, 2, -3],
  strike: [0, -7],
  whisper: [],
  rise: [0, 4, 7],
  offer: [0, 2, 4],
  take: [4, 0],
};
const properties: Record<NonNullable<Shot['prop']>, Instrument> = {
  bell: 'celeste',
  glass: 'celeste',
  key: 'celeste',
  letter: 'plucked',
  feather: 'flute',
  crumb: 'marimba',
  crown: 'brass',
  clock: 'marimba',
  lantern: 'pipes',
  chess: 'plucked',
};

/** Speak in each actor’s instrumental register. Inserts and gestures add
 * punctuation while close dialogue leaves room for CastVoice. */
export function punctuation(shot: Shot | undefined, captain: number, beat: number) {
  const id = shot?.speaker ?? -1;
  const [voice, notes] = id >= 8 ? rivals[id - 8] : captains[id < 0 ? captain : id];
  const strong = shot?.action === 'strike' || shot?.action === 'recoil' || shot?.action === 'land';
  const tone = strong ? 'brass' : shot?.prop ? properties[shot.prop] : voice;
  let contour = shot ? gestures[shot.action] : [];
  if (!contour.length && (shot?.camera === 'wide' || shot?.camera === 'prop' || beat === 0))
    contour = notes.slice(0, 3);
  return { tone, contour, strong };
}

// "One More for Safety" · the clapper's D–F–A–D counts the crew in on
// Snow's chords, grouped 3+3+2. Each captain answers in the back half of
// the bar. Pairs are sixteenth and scale step above the sounding chord.
// prettier-ignore
const asides: [number, number][][] = [
  [[10, 0], [11, 2], [14, 7]], // Pip overshoots
  [[11, 7], [13, 8], [14, 4]], // Duchess dips
  [[10, 0], [14, -3]], // Mortimer's belated second burial
  [[9, 0], [10, 0], [12, -3], [15, 0]], // Rat King sneaks back
  [[10, 4], [12, 7], [14, 4]], // Bishop's echo
  [[10, 7], [11, 9], [12, 7], [13, 4]], // Magpie exits early
  [[9, -3], [12, 0], [15, 4]], // Architect lists
  [[10, 4], [12, -1], [13, 7], [15, 0]], // Lunatic rolls again
];

function outtake(
  ctx: AudioContext,
  music: AudioNode,
  at: number,
  cue: Direction,
  bar: number,
  tick: number,
  accent: boolean,
) {
  const { shot, captain } = cue;
  if (shot?.action === 'whisper') return;
  const close = shot?.camera === 'close' || shot?.camera === 'reverse';
  const pitch = (degree: number) => pitchAt('snow', bar, 14 + degree);
  const [voice] = captains[captain];
  // On the return the film runs backwards for a bar. Keep the ratchet
  // off the actors' close-ups. The fourth bar waits for a missing downbeat.
  const pin = [0, 3, 6, 8].indexOf(tick);
  if (pin >= 0 && bar % 4 !== 3 && (!close || pin % 2 === 0)) {
    const step = [0, 2, 4, 7][bar % 2 ? 3 - pin : pin];
    const late = pin === 1 ? 0.026 : 0;
    slateTine(ctx, music, at + late, pitch(step), close ? 0.032 : 0.084, pin === 3 && bar % 4 === 0);
  }
  if (close) return;
  if (accent) {
    // Answer physical comedy with a tiny instrumental double take.
    if (shot?.action === 'laugh') {
      instrument(ctx, music, at, voice, pitch(4), 0.076);
      instrument(ctx, music, at + 0.122, voice, pitch(7), 0.057);
    } else if (shot?.action === 'recoil' || shot?.action === 'strike' || shot?.action === 'land') {
      instrument(ctx, music, at, 'plucked', pitch(0), 0.093);
      instrument(ctx, music, at + 0.131, 'marimba', pitch(-7), 0.11);
    } else if (!cue.beat) {
      // A parked recording can open anywhere. Sign the first frame.
      instrument(ctx, music, at, voice, pitch(asides[captain][0][1]), 0.054);
    }
  }
  if (bar % 2 === 0) {
    for (const [slot, degree] of asides[captain]) {
      if (slot === tick) instrument(ctx, music, at, voice, pitch(degree), 0.076);
    }
  } else if (tick === 11 || tick === 14) {
    instrument(ctx, music, at, 'plucked', pitch(tick === 11 ? -3 : -7), 0.079);
  }
}

// Two owners prevent a late cinema teardown from silencing the next battle.
export class Conductor implements MusicLayers {
  paused = false;
  private mix = 1;
  get bed() {
    // Leave headroom for simultaneous captures and sigils when both sliders
    // approach maximum. Solo music and normal listening levels stay unchanged.
    const { bgmVolume, sfxVolume, sfxEnabled } = getSoundOptions();
    const overlap = sfxEnabled ? Math.max(0, (Math.min(bgmVolume, sfxVolume) - 0.6) / 0.4) : 0;
    return this.mix * (1 - 0.24 * overlap);
  }
  private ctx?: AudioContext;
  private music?: GainNode;
  private foley?: GainNode;
  private timer?: ReturnType<typeof setInterval>;
  private transport?: HTMLAudioElement;
  private next = 0;
  private accent = false;
  private reel = false;
  private cue?: Direction;
  private previousTime = -1;
  private stopped() {
    clearInterval(this.timer);
    this.timer = undefined;
    this.music?.disconnect();
    this.foley?.disconnect();
    this.music = undefined;
    this.foley = undefined;
    this.transport = undefined;
    this.previousTime = -1;
    this.next = 0;
  }
  direct(cue: Direction, paused: boolean) {
    const before = this.cue;
    const reel = cue.score === 'snow' && /^outtake-[0-7]$/.test(cue.scene ?? '');
    // A gag can share the same parked recording as the next campaign
    // scene. Retire its scheduled notes even if the media element persists.
    if (reel !== this.reel || (reel && (paused || before?.scene !== cue.scene))) this.stopped();
    this.reel = reel;
    this.accent ||=
      !before ||
      before.scene !== cue.scene ||
      before.beat !== cue.beat ||
      before.district !== cue.district ||
      before.boss !== cue.boss ||
      before.captain !== cue.captain ||
      before.intensity < cue.intensity;
    this.cue = cue;
    this.paused = paused;
    if (cue.scene) {
      this.mix =
        cue.shot?.action === 'whisper'
          ? 0.21
          : cue.shot?.camera === 'wide'
            ? 0.44
            : cue.shot?.camera === 'close'
              ? 0.3
              : 0.365;
      if (reel) this.mix *= 0.75;
    } else this.mix = 1 - 0.017 * cue.intensity;
  }
  update(el: HTMLAudioElement | null, level: number) {
    if (!el || !level || this.paused) {
      this.stopped();
      return;
    }
    if (this.transport !== el) {
      this.stopped();
      try {
        const ctx = audio();
        if (!ctx || !ctx.createBuffer || !ctx.createBiquadFilter) return;
        this.ctx = ctx;
        this.transport = el;
        this.music = ctx.createGain();
        this.music.gain.value = 0;
        this.music.connect(ctx.destination);
        this.timer = setInterval(() => this.schedule(), 48);
      } catch {
        // Only the MP3 plays on browsers without a working Web Audio graph.
        this.stopped();
        return;
      }
    }
    if (this.ctx && this.music) {
      const ctx = this.ctx;
      const { sfxEnabled, sfxVolume } = getSoundOptions();
      if (this.reel || !sfxEnabled || !sfxVolume) {
        this.foley?.disconnect();
        this.foley = undefined;
      } else {
        if (!this.foley) {
          this.foley = ctx.createGain();
          this.foley.connect(ctx.destination);
        }
        this.foley.gain.value = sfxVolume;
      }
      // Bring the little steel teeth out in front of Snow's sustained strings.
      let volume = this.cue?.scene ? 0.85 : 1.2;
      if (this.reel) volume = this.cue?.shot?.action === 'whisper' ? 0 : 1.75;
      this.music.gain.setTargetAtTime(level * volume, ctx.currentTime, 0.021);
    }
  }
  unlock() {
    // A music-only player must be able to unlock the context too. Retry on
    // a gesture, never once per fade tick.
    if (this.ctx?.state === 'suspended' && this.transport) void this.ctx.resume().catch(() => {});
  }
  private schedule() {
    const { ctx, transport: el, music, foley, cue } = this;
    if (
      !ctx ||
      !el ||
      !music ||
      !cue ||
      el.paused ||
      el.readyState < 2 ||
      ctx.state !== 'running' ||
      document.hidden
    )
      return;
    const now = el.currentTime;
    if (now === this.previousTime) return;
    this.previousTime = now;
    const [bpm, , beats] = charts[cue.score];
    const step = 15 / bpm;
    const width = beats * 4;
    const [begin, end] = ticks(now, this.next, step, el.duration || Infinity);
    this.next = end;
    for (let i = begin; i < end; i++) {
      const at = ctx.currentTime + Math.max(0.002, i * step - now);
      const tick = i % width;
      const bar = Math.floor(i / width);
      if (this.reel) {
        outtake(ctx, music, at, cue, bar, tick, this.accent);
        this.accent = false;
        continue;
      }
      const pitch = (degree: number) => pitchAt(cue.score, bar, degree);
      const role = cue.boss ? rivals[cue.district] : captains[cue.captain];
      const articulation = (theme: Theme, volume: number) => {
        const [tone, notes, times] = theme;
        for (const [j, note] of notes.entries()) {
          if (Math.round((times[j] * width) / 12) === tick)
            instrument(ctx, music, at, tone, pitch(14 + note), volume);
        }
      };
      if (tick === 0 && bar % 4 === 1 && foley) ambience(ctx, foley, at, cue.district, pitch(7), bar % 3);
      if (this.accent) {
        this.accent = false;
        if (cue.scene) {
          const { tone, contour, strong } = punctuation(cue.shot, cue.captain, cue.beat ?? 0);
          contour.forEach((interval, j) =>
            instrument(ctx, music, at + j * step, tone, pitch(14 + interval), strong ? 0.103 : 0.051),
          );
          if (strong && foley) {
            noiseHit(ctx, foley, at, 0.415, 0.14, 1600, 165);
            ring(ctx, foley, at, 0.355, 0.157, 134, 36);
          }
          if (cue.beat === 0 && foley) ambience(ctx, foley, at, cue.district, pitch(7), bar % 3);
        } else {
          const [tone, notes] = role;
          for (let j = 0; j < 3; j++) instrument(ctx, music, at + j * step, tone, pitch(14 + notes[j]), 0.08);
          if (cue.intensity > 0) noiseHit(ctx, music, at, 0.6, 0.11, 5500, 480);
        }
      }
      if (cue.scene) {
        if (bar % 4 === 0) articulation(captains[cue.captain], 0.041);
        if (bar % 4 === 2 && cue.score !== 'dawn') articulation(rivals[cue.district], 0.046);
        continue;
      }
      if (bar % 8 === 2 || bar % 8 === 6)
        articulation(bar % 8 === 6 && cue.boss ? captains[cue.captain] : role, 0.092);
      // Extra layers stay on the recording's own transport. A new chaos
      // threshold changes instrumentation without starting the bar over.
      const stage = cue.intensity;
      if (stage >= 1 && tick % 4 === 2) noiseHit(ctx, music, at, 0.118, 0.135, 8100, 3800);
      if (stage >= 2 && (tick === 0 || tick === width - 2 || tick === 5)) {
        ring(ctx, music, at, 0.32, 0.18, 147, 42);
        noiseHit(ctx, music, at, 0.071, 0.078, 2300, 370);
      }
      if (stage >= 3 && tick % 2 === 1) {
        const degree = [0, 4, 2, 4, 7, 4, 2, 4][tick >> 1];
        instrument(ctx, music, at, 'plucked', pitch(7 + degree), 0.093);
      }
      if (stage >= 4) {
        // The park theme turns into a double-time chase. Keep the written
        // descent of the Mayhem recording, reharmonised for this district.
        const run = [4, 2, 1, 0, 1, 2];
        const chase = [0, 3, 6, 8, 12, 14].findIndex((t) => Math.round((t * width) / 16) === tick);
        if (chase >= 0 && bar % 2 === 0) instrument(ctx, music, at, 'marimba', pitch(14 + run[chase]), 0.117);
        if (tick % 4 === 3 || tick >= width - 3) noiseHit(ctx, music, at, 0.172, 0.149, 2600, 920);
        if ([0, 3, 6, 10].includes(tick))
          instrument(ctx, music, at, 'brass', pitch(7 + (tick === 10 ? 4 : 0)), 0.12);
      }
    }
  }
}
