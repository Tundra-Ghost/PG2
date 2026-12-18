import type { BelfryMoment } from '../BelfryCues';

export type Moment = WinterMoment | BelfryMoment;
export type WinterMoment =
  | 'circuit'
  | 'tea'
  | 'suspended'
  | 'bind'
  | 'collapse'
  | 'topple'
  | 'unlock'
  | 'windows'
  | 'berth'
  | 'depth'
  | 'listing'
  | 'waterline'
  | 'bridge'
  | 'rations'
  | 'garden'
  | 'signal'
  | 'windfall'
  | 'heartbeat'
  | 'shoots'
  | 'vent'
  | 'widow'
  | 'gates'
  | 'westDoor'
  | 'needle'
  | 'testimony'
  | 'memorial'
  | 'muster'
  | 'toll'
  | 'fitSeal'
  | 'offDuty'
  | 'script'
  | 'silver'
  | 'bill'
  | 'pharmacy'
  | 'shuffle'
  | 'doubleStep'
  | 'landing'
  | 'curtain'
  | 'bags'
  | 'ledger'
  | 'prices'
  | 'ticker'
  | 'forecast'
  | 'fissure'
  | 'zero'
  | 'capture'
  | 'contract'
  | 'sweep'
  | 'microphone'
  | 'ticket'
  | 'freight';

export interface Shot {
  moment?: Moment;
  speaker: number;
  line: string;
  replies?: Partial<Record<number, string>>;
  seconds: number;
  camera: 'wide' | 'close' | 'pair' | 'reverse' | 'prop' | 'orbit';
  action:
    | 'speak'
    | 'nod'
    | 'bow'
    | 'point'
    | 'laugh'
    | 'recoil'
    | 'land'
    | 'pace'
    | 'leave'
    | 'strike'
    | 'whisper'
    | 'rise'
    | 'offer'
    | 'take';
  prop?: 'crown' | 'key' | 'letter' | 'crumb' | 'bell' | 'glass' | 'feather' | 'clock' | 'lantern' | 'chess';
  listener?: number;
}

export interface Sequence {
  title: string;
  location: number;
  beats: Shot[];
}

// Match the rig IDs. Inserts are silent, with no off-screen pigeon lip-sync.
export const INSERT = -2,
  HERO = -1;
export const PIP = 0,
  DUCHESS = 1,
  MORTIMER = 2,
  RAT = 3,
  BISHOP = 4,
  MAGPIE = 5,
  ARCHITECT = 6,
  LUNATIC = 7;
export const GARDENER = 8,
  REGENT = 9,
  MASTER = 10,
  MAGICIAN = 11,
  INQUISITOR = 12,
  CROWN = 13;
export const WIDOW = 14,
  ADMIRAL = 15,
  MOSS = 16,
  HAND = 17;

type Cue = [
  speaker: number,
  camera: Shot['camera'],
  action: Shot['action'],
  line: string | { line: string; replies: NonNullable<Shot['replies']> },
  prop?: Shot['prop'],
  listener?: number,
  hold?: number,
  moment?: Moment,
];

function duration(line: string, wide: boolean) {
  const read = Math.max(line.length / 14, line.split(/\s+/).length / 2.8);
  return Math.max(2.4, Math.ceil((read + (wide ? 1.2 : 0.65)) * 10) / 10);
}

// An alternate reading occupies the same beat, including in an old save.
// Keep the shared shot intact for the next captain or a Journal replay.
export function captainLine(shot: Shot, hero: number): Shot {
  const line = shot.replies?.[hero];
  if (!line) return shot;
  return { ...shot, line, seconds: Math.max(shot.seconds, duration(line, shot.camera === 'wide')) };
}

// A miniature inherits its original time slot, prop cue and saved line
// number, including the extra hold when replacing a wide establishing shot.
export function insert(moment: Moment, line: string, prop: NonNullable<Shot['prop']>, wide = false): Cue {
  return [INSERT, 'prop', 'speak', line, prop, undefined, duration(line, wide), moment];
}

// The editor can hold a reaction longer. The default allows time for a camera
// move and for both long words and tiny, pointed lines to be read on a phone.
export function scene(title: string, location: number, cues: Cue[]): Sequence {
  const beats = cues.map(([speaker, camera, action, reading, prop, listener, hold, moment], index): Shot => {
    const line = typeof reading === 'string' ? reading : reading.line;
    const seconds = hold ?? duration(line, camera === 'wide');
    const shot: Shot = { speaker, line, seconds, camera, action };
    if (typeof reading !== 'string') shot.replies = reading.replies;
    if (moment) shot.moment = moment;
    if (prop) shot.prop = prop;
    if (speaker !== INSERT) {
      // Cut to the person who will answer. At the end of a conversation
      // the other performer holds the reaction through the last line.
      const partner = (cue: Cue) => cue[0] !== INSERT && cue[0] !== speaker;
      const target =
        listener ??
        (cues.slice(index + 1).find(partner) ?? cues.slice(0, index).reverse().find(partner))?.[0];
      if (target !== undefined) shot.listener = target;
    }
    return shot;
  });
  return { title, location, beats };
}
