import { effectOutput } from '../../effectsBus';
import { setMusic, setMusicTension, stopMusicLayers, type MusicTrackId } from '../../music';
import { Conductor, intensityStage } from './AdaptiveScore';
import { noiseHit, ring } from './textures';
import type { Shot } from './Screenplay';
import { getSoundOptions } from '../../sound';
import { audio } from '../../sfx';

const districts = [
  'park',
  'subway',
  'exchange',
  'neon',
  'cathedral',
  'roofs',
  'glasshouse',
  'ferry',
  'aviary',
  'belfry',
] as const;
const battleScore = new Conductor();
const cinematicScore = new Conductor();

function conduct(score: Conductor, track: MusicTrackId) {
  setMusicTension(false);
  setMusic(track, score);
}

export function roostMusic(
  district: number,
  boss: boolean,
  intensity: boolean | number,
  captain = 0,
  paused = false,
) {
  const stage = intensityStage(typeof intensity === 'boolean' ? (intensity ? 100 : 0) : intensity);
  const d = districts[district] ? district : 0;
  // Keep meter changes on the same beat grid. The dedicated breakbeat
  // recording is also the fallback where live instrumentation is unavailable.
  const recording =
    stage === 4 && (typeof intensity === 'boolean' || typeof window === 'undefined' || !window.AudioContext);
  const score = recording ? 'mayhem' : boss ? 'boss' : districts[d];
  battleScore.direct(
    { district: d, score, captain: captain >= 0 && captain < 8 ? captain : 0, boss, intensity: stage },
    paused,
  );
  conduct(battleScore, `roost-${score}`);
}

export function cinemaMusic(
  scene: string,
  district: number,
  hero: number,
  paused: boolean,
  beat: number,
  shot?: Shot,
) {
  const score = /^(end-|victory)/.test(scene) ? 'dawn' : /^(duel|secret)-/.test(scene) ? 'siege' : 'snow';
  cinematicScore.direct(
    {
      scene,
      district: districts[district] ? district : 0,
      score,
      captain: hero >= 0 && hero < 8 ? hero : 0,
      boss: false,
      intensity: 0,
      beat,
      shot,
    },
    paused,
  );
  conduct(cinematicScore, `roost-${score}`);
}
export function stopCinema() {
  stopMusicLayers(cinematicScore);
}

type Cue =
  | 'colours'
  | 'stamp'
  | 'lantern'
  | 'rewind'
  | 'combo'
  | 'boss'
  | 'chaos'
  | 'power'
  | 'evolve'
  | 'buy'
  | 'travel'
  | 'warning'
  | 'watch'
  | 'exposed'
  | 'opportunity'
  | 'expired';

/** A short motif for each action. Every node ends within 1.3 seconds. */
export function roostCue(id: Cue) {
  const { sfxVolume, sfxEnabled } = getSoundOptions();
  if (!sfxEnabled || sfxVolume <= 0 || (typeof document !== 'undefined' && document.hidden)) return;
  const ctx = audio();
  if (!ctx) return;
  const start = ctx.currentTime + 0.004;
  const out = effectOutput(ctx);
  const note = (
    delay: number,
    hz: number,
    length: number,
    gain: number,
    endHz = hz,
    wave: OscillatorType = 'sine',
    attack = 0.006,
  ) => {
    ring(ctx, out, start + delay, length, gain * sfxVolume, hz, endHz, wave, attack);
  };

  const accent = (length: number, level: number, from: number, to: number, attack = 0.002) =>
    noiseHit(ctx, out, start, length, sfxVolume * level, from, to, attack);
  const chimes = (notes: number[], gap: number, length: number) =>
    notes.forEach((hz, i) => {
      note(i * gap, hz, length, 0.145, hz, 'triangle');
      note(i * gap, hz * 2.72, length * 0.47, 0.036);
    });

  switch (id) {
    case 'colours':
      [293.66, 440, 587.33].forEach((hz, i) => {
        const beat = 0.058 + i * 0.092;
        note(beat, hz * 0.965, 0.32, 0.092, hz, 'triangle', 0.022);
        note(beat, hz * 2, 0.23, 0.035);
      });
      note(0.42, 739.98, 0.41, 0.075);
      break;
    case 'stamp':
      // The seal lands, then a soft rising sixth clears the capture sounds.
      accent(0.06, 0.068, 1050, 190);
      note(0.1, 523, 0.2, 0.07);
      note(0.18, 880, 0.37, 0.076);
      note(0.18, 1761, 0.17, 0.021);
      break;
    case 'lantern':
      accent(0.49, 0.061, 450, 2800, 0.21);
      note(0, 196, 1.4, 0.16, 196, 'triangle', 0.08);
      note(0.17, 294, 1.35, 0.126);
      chimes([392, 587, 784, 988], 0.155, 0.8);
      note(0.64, 1175, 1.5, 0.086);
      break;
    case 'rewind':
      accent(0.48, 0.125, 340, 4300, 0.34);
      [0, 0.16, 0.27, 0.34].forEach((t, i) => note(t, 1650 - i * 110, 0.052, 0.08, 420, 'triangle'));
      note(0.04, 146, 0.41, 0.19, 587, 'sine', 0.24);
      note(0.4, 587, 0.7, 0.16);
      note(0.43, 880, 0.77, 0.085);
      break;
    case 'combo':
      accent(0.23, 0.19, 2200, 140);
      note(0, 255, 0.21, 0.35, 56);
      chimes([587, 880, 1175], 0.045, 0.26);
      break;
    case 'boss':
      accent(0.97, 0.29, 540, 72);
      for (const at of [0, 0.24]) {
        note(at, 138, 0.71, 0.36, 37);
        note(at, 146.83, 0.83, 0.19, 139, 'triangle', 0.082);
        note(at, 220, 0.75, 0.13, 214, 'triangle', 0.11);
      }
      break;
    case 'chaos':
      accent(1.08, 0.26, 250, 5700, 0.39);
      note(0, 92, 0.52, 0.23, 1450, 'triangle', 0.18);
      note(0.1, 170, 0.46, 0.18, 2000, 'triangle', 0.18);
      note(0.34, 186, 0.8, 0.42, 32);
      chimes([1175, 880, 784, 587, 440, 294], 0.057, 0.31);
      break;
    case 'power':
      accent(0.47, 0.146, 1100, 4300, 0.16);
      note(0, 156, 0.37, 0.2, 880, 'triangle', 0.13);
      note(0.12, 311, 0.58, 0.24, 93);
      note(0.21, 1760, 0.43, 0.089);
      break;
    case 'evolve':
      accent(0.94, 0.122, 3100, 8200, 0.51);
      chimes([294, 440, 587, 740, 880, 1175], 0.076, 0.75);
      note(0.28, 146.83, 0.94, 0.21, 146.83, 'triangle', 0.09);
      break;
    case 'buy':
      accent(0.128, 0.078, 7400, 2400);
      chimes([1319, 1760], 0.074, 0.34);
      break;
    case 'travel':
      accent(0.52, 0.072, 700, 2150, 0.095);
      chimes([294, 349, 440, 659], 0.093, 0.56);
      break;
    // The forecast's two short whistles leave room for the next move.
    // The sharper call is reserved for allied pieces already in the lane.
    case 'watch':
      note(0, 587, 0.124, 0.102, 554, 'triangle');
      note(0.092, 494, 0.165, 0.088, 466, 'triangle');
      break;
    case 'exposed':
      note(0, 880, 0.123, 0.146, 831, 'triangle');
      note(0.089, 659, 0.184, 0.144, 587, 'triangle');
      accent(0.071, 0.08, 2400, 1560);
      break;
    case 'opportunity':
      note(0, 494, 0.124, 0.094);
      note(0.096, 740, 0.18, 0.086);
      break;
    case 'expired':
      accent(0.18, 0.15, 2130, 270);
      note(0, 659, 0.124, 0.2, 392, 'triangle');
      note(0.124, 330, 0.222, 0.21, 147, 'triangle');
      break;
    case 'warning':
      accent(0.23, 0.1, 2200, 700);
      note(0, 440, 0.2, 0.18, 370, 'triangle');
      note(0.135, 440, 0.22, 0.17, 370, 'triangle');
      break;
  }
}

type BattleEvents = ReadonlyArray<{ type: string; at: number }>;
const impacts = {
  boom: 'Explosion',
  block: 'Shield blocked a hit',
  strike: 'Hit',
  heal: 'Restored',
  spawn: 'Reinforcement',
  move: 'Moved',
};
type Impact = keyof typeof impacts;

/** One focal point even when a move affects the entire board. The spoken
 * recap follows exactly the same priority as the percussion. */
export function focusImpact(events: BattleEvents) {
  if (events.some((e) => e.type === 'mayhem')) return;
  for (const type of Object.keys(impacts) as Impact[]) {
    const hit = events.find((e) => e.type === type);
    if (hit) return { type, at: hit.at, label: impacts[type] };
  }
}

export function roostImpact(events: BattleEvents, captain: number, files: number, calm = false) {
  const hit = focusImpact(events);
  const { sfxVolume: volume, sfxEnabled } = getSoundOptions();
  if (!hit || !sfxEnabled || volume <= 0 || typeof document === 'undefined' || document.hidden) return;
  const ctx = audio();
  if (!ctx) return;
  // Small stereo spread tracks the board without losing events on a single
  // speaker. Reduced motion centres the whole image.
  let out: AudioNode = effectOutput(ctx);
  if (!calm && ctx.createStereoPanner && files > 1) {
    const pan = ctx.createStereoPanner();
    pan.pan.value = 0.37 * ((2 * (hit.at % files)) / (files - 1) - 1);
    pan.connect(out);
    out = pan;
  }
  const t = ctx.currentTime + 0.004;
  const level = volume * (events.some((e) => e.type === 'activation') ? 0.68 : 1);
  const root = [294, 440, 147, 196, 220, 392, 175, 330][captain] ?? 294;
  const hitNoise = (duration: number, amp: number, from: number, to: number, attack = 0.002) =>
    noiseHit(ctx, out, t, duration, amp * level, from, to, attack);
  const resonance = (delay: number, duration: number, gain: number, start: number, end = start) =>
    ring(ctx, out, t + delay, duration, gain * level, start, end);
  switch (hit.type) {
    case 'boom':
      hitNoise(0.66, 0.214, 960, 110);
      resonance(0, 0.53, 0.222, 118, 32);
      resonance(0.075, 0.382, 0.075, 76, 35);
      break;
    case 'block':
      hitNoise(0.162, 0.124, 4300, 1150);
      for (const ratio of [1, 2.72, 4.28])
        resonance(0.001, 0.45, 0.113 / ratio, root * ratio, root * ratio * 0.966);
      break;
    case 'strike':
      hitNoise(0.122, 0.145, 3500, 490);
      resonance(0, 0.172, 0.185, 183, 45);
      resonance(0.024, 0.214, 0.051, root * 1.49, root);
      break;
    case 'heal':
      resonance(0, 0.374, 0.075, root, root * 1.51);
      resonance(0.082, 0.419, 0.054, root * 2);
      break;
    case 'spawn':
      hitNoise(0.342, 0.087, 650, 2900, 0.068);
      resonance(0.092, 0.193, 0.084, root, root * 1.5);
      break;
    case 'move':
      hitNoise(0.121, 0.065, 680, 2330, 0.032);
      resonance(0.041, 0.084, 0.052, root * 0.75, root * 0.52);
      break;
  }
}
