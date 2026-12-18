import { captainLine } from './winter/direction';
import type { Sequence, Shot } from './Screenplay';
import { cast } from './CastData';
import { dialogue } from './CastVoice';

export type Prop =
  NonNullable<Shot['prop']> | 'rook' | 'pawn' | 'pear' | 'mirror' | 'sack' | 'tea' | 'broom' | 'glassRook';

// A few objects have narrative variants. Keep the broad cue for the score,
// and carry the specific model forward until a new object is introduced.
function variant(shot: Shot): Prop | undefined {
  const { prop, line } = shot;
  if (prop === 'chess' || prop === 'glass') {
    if (/glass rook/i.test(line)) return 'glassRook';
    if (/black rook/i.test(line)) return 'rook';
    if (/white pawn/i.test(line)) return 'pawn';
    if (/broom/i.test(line)) return 'broom';
    if (/mirror/i.test(line)) return 'mirror';
    if (/\btea\b|pours two cups/i.test(line)) return 'tea';
  }
  if (prop === 'crumb') {
    if (/\bpear\b/i.test(line)) return 'pear';
    if (/sack/i.test(line)) return 'sack';
  }
  return prop;
}
export type Cut = ReturnType<typeof blocking>[number];

/** Hold the stage axis across cuts. Inserts retain the previous speaker's
 * eyeline. A pair of characters keeps its marks even when the speaker changes. */
export function blocking(script: Sequence, hero: number) {
  const resolve = (id: number) => (id === -1 ? hero : id);
  const company = [
    ...new Set(script.beats.flatMap((shot) => [resolve(shot.speaker), resolve(shot.listener ?? -2)])),
  ].filter((id) => id >= 0);
  const lead = company.includes(hero) ? hero : company[0];
  // The captain and principal rival keep their marks. A third party watches
  // from the rear rail, including when a cut singles them out. Changing the
  // order to put each new speaker on the left reverses the scene's axis.
  const marks = lead === undefined ? [] : [lead, ...company.filter((id) => id !== lead)];
  // A character with a scripted entrance stays out of earlier establishing shots.
  const firstLine = new Map(
    company.map((id) => [id, script.beats.findIndex((s) => resolve(s.speaker) === id)]),
  );
  const offstage = new Set<number>();
  let prop: Prop | undefined;
  let previous = lead;
  let since = 0;
  return script.beats.map((base, index) => {
    const shot = captainLine(base, hero);
    const speaker = resolve(shot.speaker);
    const listener = resolve(shot.listener ?? -2);
    if (shot.prop) prop = variant(shot);
    const subject = speaker < 0 ? previous : speaker;
    const partner = listener >= 0 && listener !== subject ? listener : company.find((id) => id !== subject);
    offstage.delete(speaker);
    const present = marks.filter((id) => {
      if (shot.camera !== 'wide' && shot.camera !== 'orbit' && id !== subject && id !== partner) return false;
      const first = firstLine.get(id)!;
      return !offstage.has(id) && !(index < first && script.beats[first].action === 'land');
    });
    if (shot.action === 'leave') offstage.add(speaker);
    // A tight shot needs just the subject. Avoid slicing a listener's beak
    // into frame as the camera pans, especially on wide phone screens.
    const visible =
      shot.camera === 'prop' && prop
        ? present.filter((id) => id === speaker)
        : shot.camera === 'close' || shot.camera === 'reverse'
          ? present.filter((id) => id === subject)
          : present;
    // Preserve the prop for continuity, but put the projector out of shot
    // when we cut in on a face. A scripted handoff gets its own wider frame.
    const portrait = speaker >= 0 && (shot.camera === 'close' || shot.camera === 'reverse');
    const projection = shot.moment || (portrait && !shot.prop) ? undefined : prop;
    const notes = speaker < 0 ? [] : dialogue(cast(speaker), shot.line, shot.seconds, shot.action);
    const start = since;
    previous = subject;
    since += shot.seconds;
    return {
      index,
      shot,
      prop,
      projection,
      speaker,
      subject,
      marks,
      visible,
      notes,
      start,
      side: marks.length < 2 || marks[2] === subject ? 0 : subject === marks[0] ? -1 : 1,
    };
  });
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));
export function ease(n: number) {
  const t = clamp(n);
  return t * t * (3 - 2 * t);
}

/** Gesture channels in rig units, no frame-to-frame accumulation. Every pose
 * can be reconstructed directly when rewinding a line or resuming a save. */
export function gesture(action: Shot['action'], seconds: number, t: number, active: boolean, calm: boolean) {
  const f = clamp(t / seconds);
  let x = 0,
    y = 0,
    tilt = 0,
    pitch = 0,
    extend = 0,
    wing = 0,
    stride = 0;
  if (!calm) {
    const emphasis = Math.sin(Math.PI * clamp(t / Math.min(seconds, 1.18))) ** 2;
    const hold = ease(t / 0.6) * ease((seconds - t) / 0.64);
    if (!active) {
      const reaction = Math.sin(Math.PI * clamp((t - 0.33) / 1.12)) ** 2;
      const strong = action === 'strike' || action === 'recoil' || action === 'land';
      pitch = (strong ? 0.21 : -0.12) * reaction;
      x = (strong ? -39 : 9) * reaction;
      tilt = strong ? 0.066 * reaction : 0;
      wing = strong ? 0.49 * reaction : 0;
    } else
      switch (action) {
        case 'nod':
          pitch = -0.21 * emphasis;
          y = -15 * emphasis;
          break;
        case 'bow':
          tilt = -0.13 * hold;
          pitch = -0.22 * hold;
          y = -34 * hold;
          break;
        case 'point':
          wing = 0.9 * hold;
          extend = 29 * hold;
          pitch = -0.08 * hold;
          break;
        case 'laugh':
          pitch = hold * (0.21 + 0.1 * Math.sin(14 * t));
          y = 12 * hold * Math.sin(14 * t);
          wing = 0.52 * hold;
          break;
        case 'recoil':
          x = -54 * emphasis;
          pitch = 0.21 * emphasis;
          tilt = 0.13 * emphasis;
          wing = 0.91 * emphasis;
          break;
        case 'land': {
          const a = ease(t / 0.73);
          // Enter from the near rail, rise to the perch and settle. The
          // costume hem stays behind the chess table even on broad shots.
          y = -638 * (1 - a) + 17 * Math.sin(Math.PI * clamp((t - 0.56) / 0.36));
          x = -387 * (1 - ease(t / 0.88));
          pitch = 0.18 * (1 - a);
          wing = (1 - a) * (1 + 0.45 * Math.sin(20 * t));
          break;
        }
        case 'pace':
          x = 54 * Math.sin(f * Math.PI * 2);
          stride = hold * Math.sin(9 * t);
          y = 13 * Math.abs(stride);
          extend = 8 * stride;
          break;
        case 'leave': {
          const a = ease((t - seconds + 0.98) / 0.94);
          y = -650 * a + 16 * Math.sin(a * Math.PI);
          x = -689 * a;
          wing = a * (1 + 0.6 * Math.sin(19 * t));
          pitch = 0.31 * a;
          break;
        }
        case 'strike': {
          const hit = ease((t - 0.18) / 0.22) * (1 - ease((t - 0.43) / 0.64));
          x = 69 * hit;
          tilt = -0.16 * hit;
          pitch = -0.24 * hit;
          wing = 1.2 * hit;
          break;
        }
        case 'whisper':
          tilt = -0.09 * hold;
          pitch = -0.08 * hold;
          extend = 27 * hold;
          break;
        case 'rise':
          y = 43 * hold;
          pitch = 0.13 * hold;
          wing = 0.87 * hold;
          break;
        case 'offer':
          wing = 0.94 * hold;
          pitch = -0.18 * hold;
          extend = 21 * hold;
          break;
        case 'take':
          tilt = -0.09 * emphasis;
          wing = 0.63 * hold;
          pitch = -0.22 * emphasis;
          extend = 16 * emphasis;
          break;
        case 'speak':
          extend = 12 * emphasis;
          pitch = -0.06 * emphasis;
          break;
      }
  }
  return { x, y, tilt, pitch, extend, wing, stride };
}

// The gallery groups all readings under one title. A returning captain
// can still have an unheard reply in a previously unlocked scene.
export function readingKey(scene: string, script: Sequence, hero: number) {
  return script.beats.some((shot) => shot.replies?.[hero]) ? scene + '@' + hero : scene;
}
