import { Ensemble, hz } from './TideInstruments';

export const stitches = [
  'ticket',
  'wash',
  'dial',
  'roll',
  'snag',
  'unfold',
  'splash',
  'split',
  'shelter',
  'sweep',
  'wake',
  'sink',
  'gate',
  'home',
  'turn',
] as const;
export type Stitch = (typeof stitches)[number];

export function strike(s: Ensemble, cue: Stitch, step: number, t: number) {
  const position = Number.isFinite(step) ? ((Math.trunc(step) % 4) + 4) % 4 : 0;
  const key = [69, 74, 77, 76][position];
  const wet = (at: number, level: number, from: number, to: number) =>
    s.air(t + at, 0.22, level, from, to, 0.025);
  const crease = (at: number, level: number) => {
    s.air(t + at, 0.091, level, 1380, 4840, 0.021);
    s.air(t + at + 0.043, 0.083, level * 0.77, 5530, 1010, 0.003);
  };
  switch (cue) {
    case 'ticket':
      crease(0, 0.23);
      s.ratchet(t + 0.099, 0.21, 434);
      s.chime(t + 0.122, 74, 0.11, 0.42);
      break;
    case 'wash':
      wet(0, 0.25, 270, 1800);
      wet(0.127, 0.19, 1100, 370);
      s.bead(t + 0.088, 0.13, hz(69));
      s.bead(t + 0.16, 0.1, hz(74));
      crease(0.205, 0.17);
      s.chime(t + 0.26, 77, 0.139, 0.53);
      break;
    case 'dial':
      s.ratchet(t, 0.192, 440 + position * 39);
      s.chime(t + 0.013, key, 0.101, 0.24);
      break;
    case 'roll':
      // Four teeth come under tension. The final one springs back.
      for (let i = 0; i < 4; i++) s.ratchet(t + [0, 0.117, 0.207, 0.268][i], 0.163 - i * 0.012, 255 + 27 * i);
      s.tone(t, 0.362, 0.095, 133, 176, 'triangle', 0.047);
      s.air(t, 0.38, 0.154, 390, 2300, 0.103);
      s.tone(t + 0.29, 0.104, 0.091, 613, 402);
      break;
    case 'snag':
      s.ratchet(t, 0.193, 227);
      s.tone(t, 0.21, 0.144, 299, 223, 'triangle');
      s.tone(t + 0.094, 0.249, 0.125, 186, 123, 'triangle');
      s.air(t + 0.091, 0.151, 0.17, 1570, 231);
      break;
    case 'unfold':
      crease(0, 0.204);
      crease(0.122, 0.149);
      s.air(t + 0.065, 0.49, 0.101, 1900, 3600, 0.177);
      s.pipe(t + 0.062, 69, 0.203, 0.136);
      s.pipe(t + 0.235, 74, 0.336, 0.139);
      s.chime(t + 0.428, 77, 0.108, 0.646);
      break;
    case 'splash':
      wet(0, 0.241, 440, 1820);
      s.tone(t, 0.173, 0.163, 316, 129, 'triangle');
      s.bead(t + 0.032, 0.151, hz(key));
      s.bead(t + 0.064, 0.087, hz(key + 7));
      break;
    case 'split':
      s.ratchet(t, 0.249, 379);
      s.air(t, 0.239, 0.206, 2730, 537);
      // One struck pitch forks outward into two dissonant wisps.
      s.tone(t + 0.012, 0.391, 0.153, 396, 134, 'triangle');
      s.tone(t + 0.012, 0.485, 0.124, 396, 823);
      s.bead(t + 0.182, 0.078, 691);
      break;
    case 'shelter':
      s.bead(t, 0.138, 553);
      s.pipe(t + 0.026, 66, 0.159, 0.119);
      s.pipe(t + 0.144, 69, 0.25, 0.107);
      s.chime(t + 0.233, 74, 0.126, 0.517);
      break;
    case 'sweep':
      s.air(t, 0.58, 0.3, 233, 2070, 0.185);
      s.air(t + 0.166, 0.562, 0.219, 3580, 180, 0.04);
      s.tone(t + 0.062, 0.53, 0.123, 127, 91, 'triangle', 0.076);
      for (let i = 0; i < 5; i++) s.bead(t + 0.218 + 0.047 * i, 0.103 - i * 0.012, 824 - i * 99);
      break;
    case 'wake':
      // Undo the fork, just a little out of tune.
      s.tone(t, 0.551, 0.12, 137, 391, 'sine', 0.321);
      s.tone(t, 0.492, 0.094, 780, 397, 'triangle', 0.35);
      s.ratchet(t + 0.342, 0.151, 438);
      s.air(t, 0.461, 0.123, 280, 3010, 0.332);
      break;
    case 'sink':
      s.tone(t, 0.719, 0.177, 289, 76, 'triangle', 0.025);
      s.pipe(t + 0.04, 65, 0.186, 0.104);
      s.pipe(t + 0.207, 61, 0.274, 0.107);
      s.pipe(t + 0.441, 50, 0.516, 0.151, true);
      wet(0.041, 0.21, 1470, 470);
      s.bead(t + 0.43, 0.091, 491);
      break;
    case 'gate':
      s.ratchet(t, 0.193, 721);
      s.ratchet(t + 0.108, 0.127, 358);
      s.chime(t + 0.045, 69, 0.129, 0.53);
      s.chime(t + 0.191, 74, 0.14, 0.614);
      s.pipe(t + 0.194, 62, 0.394, 0.102, true);
      break;
    case 'home':
      s.chime(t, 62, 0.116, 0.82);
      for (const [i, pitch] of [69, 74, 78, 76, 74].entries()) {
        const offset = [0, 0.168, 0.339, 0.545, 0.652][i];
        s.pipe(t + offset, pitch, [0.167, 0.176, 0.191, 0.12, 0.518][i], 0.148);
      }
      s.pipe(t + 0.654, 66, 0.461, 0.121, true);
      s.chime(t + 0.65, 81, 0.068, 0.736);
      break;
    case 'turn':
      crease(0, 0.127);
      s.tone(t, 0.1, 0.1, 489, 413, 'triangle');
      break;
  }
}
