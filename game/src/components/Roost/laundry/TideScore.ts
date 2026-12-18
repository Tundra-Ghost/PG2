import { Ensemble, hz } from './TideInstruments';

export type Movement = 'workshop' | 'ferry' | 'chase' | 'dawn';

// A three-beat tune under the bandstand. Each line holds bass, the three
// voices on the offbeats, then one bar of melody. Zero ties a breath.
// The return turns through E-flat and the sharpened sixth, then resolves
// the same opening leap in D major when the steam clears.
const minor = [
  [38, 53, 57, 62, 69, 74, 77],
  [34, 53, 57, 62, 76, 74, 69],
  [43, 55, 58, 64, 70, 69, 67],
  [45, 55, 61, 64, 64, 0, 73],
  [41, 57, 62, 65, 74, 77, 81],
  [40, 55, 60, 64, 79, 0, 76],
  [34, 53, 57, 62, 77, 74, 69],
  [45, 55, 61, 64, 67, 64, 73],
  [43, 58, 62, 67, 74, 0, 70],
  [41, 57, 62, 65, 69, 0, 65],
  [39, 55, 58, 62, 67, 70, 74],
  [45, 55, 61, 64, 73, 69, 67],
  [38, 53, 57, 62, 65, 64, 62],
  [43, 53, 59, 62, 67, 69, 71],
  [34, 53, 57, 62, 74, 70, 69],
  [45, 55, 61, 64, 67, 64, 73],
];
const major = [
  [38, 54, 57, 62, 69, 74, 78],
  [35, 54, 57, 62, 76, 74, 69],
  [43, 55, 59, 62, 71, 69, 67],
  [45, 55, 61, 64, 64, 0, 73],
  [42, 57, 62, 66, 74, 78, 81],
  [40, 55, 59, 64, 79, 0, 76],
  [45, 55, 61, 64, 76, 73, 69],
  [38, 54, 57, 62, 74, 0, 0],
];

export function pulse(movement: Movement, index: number) {
  const bar = Math.floor(index / 3) % 16;
  switch (movement) {
    case 'chase':
      return 60 / (106 + Math.min(38, Math.floor(index / 3) * 2.4));
    case 'ferry':
      return 60 / (bar === 15 || bar === 7 ? 71 : 77);
    case 'workshop':
      return 60 / 94;
    case 'dawn':
      return 60 / (bar % 8 === 7 ? 68 : 81);
  }
}

// The score is scheduled one beat at a time against the audio clock. A
// missed frame can neither duplicate an accent nor change the harmony.
export function beat(s: Ensemble, scene: Movement, index: number, at: number) {
  const bar = Math.floor(index / 3),
    p = index % 3,
    d = pulse(scene, index);
  const chase = scene === 'chase',
    quiet = scene === 'workshop',
    dawn = scene === 'dawn';
  const score = dawn ? major : minor;
  const row = (bar + (chase ? 8 : 0)) % score.length;
  const [bass, a, b, c, ...line] = score[row];
  const repeat = Math.floor(bar / score.length) % 2 === 1;
  const pickup = bar % 4 === 3;
  const drift = [0, 0.013, -0.012][p] * d;
  const t = at + drift + 0.014;
  const late = t + d * (chase ? 0.51 : 0.563);
  const note = line[p];
  const flute = quiet ? bar % 4 === 0 || repeat : !chase || bar % 4 !== 2;
  const accent = bar % 4 === 0 ? 1.08 : pickup ? 0.91 : 1;
  const register = repeat && !dawn && row >= 8 ? -12 : 0;

  if (p === 0) {
    // A pitched wheel and its wooden sounding board. The octave carries
    // the pulse on a small phone where the lower string drops out.
    const f = hz(bass);
    s.tone(t, d * 1.83, 0.142 * accent, f * 1.02, f, 'triangle', 0.018);
    s.tone(t, d * 1.77, 0.102, f * 2.011, f * 2, 'sine', 0.026);
    s.tone(t, d * 0.89, 0.056, f * 3.01, f * 3, 'sine', 0.012);
    if (!dawn) s.air(t, 0.22, 0.071, 250, 810, 0.026);
    if ((quiet || scene === 'ferry') && bar % 4 === 2) s.air(t, d * 2.7, 0.046, 940, 3800, d * 0.66);
  } else {
    const release = d * (chase ? 0.36 : dawn ? 0.82 : quiet ? 0.39 : 0.61);
    const strength = quiet ? 0.048 : chase ? 0.074 : 0.061;
    if (!dawn || row !== 7) {
      s.pipe(t, p === 1 ? a : b, release, strength, true);
      s.pipe(t + 0.012, p === 1 ? b : c, release * 0.95, strength * 0.88, true);
    }
  }

  if (note && flute) {
    const ties = line[p + 1] === 0 ? (line[p + 2] === 0 ? 3 : 2) : 1;
    const length = (ties - (chase ? 0.35 : quiet ? 0.48 : 0.12)) * d;
    const volume = (quiet ? 0.081 : chase ? 0.11 : 0.119) * accent;
    s.pipe(t, note + register, length, volume);
    if (ties > 1 || p === 0) {
      s.air(t, 0.17, 0.019, 1400, 3100, 0.064);
      s.pipe(t + 0.155, note + register, length * 0.79, volume * 0.138);
    }
    if (dawn && repeat && p === 0) s.chime(t + 0.028, note + 12, 0.042, d * 1.76);
  }

  if (quiet) {
    // The wheel misses one tooth every fourth turn. The gap is answered
    // by a bead of condensation falling inside the copper housing.
    if (!pickup || p !== 2) s.ratchet(late, p === 0 ? 0.054 : 0.032, [381, 442, 363][p]);
    else s.bead(late, 0.058, hz(c + 12));
    if ((!flute && note) || (repeat && p === 2)) s.chime(t, note || c, 0.072, 0.48);
    if (p === 0 && bar % 2 === 0) s.chime(late, b, 0.041, d * 1.12);
  } else if (chase) {
    // Three wheel rotations against two strokes of the pump.
    if (!p || p === 1) {
      const hit = p === 0 ? t : late;
      s.tone(hit, 0.235, 0.11, 218, 74, 'triangle');
      s.air(hit, 0.15, 0.099, 2050, 250);
    }
    s.ratchet(late, p === 2 ? 0.093 : 0.062, [622, 575, 394][p]);
    const arp = repeat ? [c, a, b] : [a, c, b];
    s.tone(late, d * 0.49, 0.101, hz(arp[p]), hz(arp[p]), 'triangle');
    if (!flute && note) s.chime(t, note, 0.095, 0.29);
    if (bar % 4 === 3 && p === 2) s.air(t, d * 0.99, 0.079, 900, 4400, d * 0.74);
  } else {
    const answer = repeat ? [c, b, a] : [a, b, c];
    if (p === 2 || (repeat && p === 1) || pickup) {
      s.chime(late, answer[p] + (dawn ? 12 : 0), dawn ? 0.039 : 0.058, d * 1.14);
    }
    if (scene === 'ferry' && p === 1 && !pickup) s.ratchet(late, 0.025, 355);
    if (!dawn && p === 2 && pickup) s.bead(t, 0.041, hz(b + 12));
  }
}
