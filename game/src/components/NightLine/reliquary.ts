import { exposures } from './exposures';
import type { Find } from './finds';

// The two lanterns tell different endings of one story. Either leaves
// the same impression, so there is no incentive to undo a choice.
export const stamps = {
  signal: 3,
  window: -4,
  nightline: 5,
  cabinet: 6,
  encore: -2,
  extra: 1,
  aerial: -7,
  east: 8,
  west: 8,
} as const;
export type Mark = keyof typeof stamps;
export type Exhibit = Mark | 'ticket' | 'fare' | 'silver' | 'ember' | 'gilt' | 'bell' | 'mural' | 'matinee' | 'mask' | 'aria';

export const labels: Record<Exhibit, [string, string]> = {
  aria: ['Choir pin', 'Six shards of coloured glass, strung on a broken bell spring. Pip found it on the sill after the last note. The clasp was still warm.'],
  mask: ['The ninth weight', 'An enamel mask, a lead lining and one restored ration slip. The guild keeps its book in the Journal.'],
  mural: ['Wet enamel', 'Found beneath the viaduct. Three signatures, two brushes. Visit the wall in More.'],
  matinee: ['The usher’s reel', 'Painted glass from the winter kitchens. The park projector still turns after closing time.'],
  bell: ['Bronze bell', 'The city kept the last note. Look up at Nightfall in the park.'],
  east: [
    'The amber lamp',
    'Pip keeps watch at the park table. On a clear night the light reaches Moss Street.',
  ],
  west: ['The blue lamp', 'A signal for the last bird out. Find it on the park table by the crown.'],
  ticket: ['Brass transfer', 'A one-way ticket that keeps coming back.'],
  window: ['Viktor’s window', 'A knight cut from the pieces left over when Viktor made the crown.'],
  aerial: ['Brass aerial', 'Seventeen roofs, all listening. Sometimes the city answers back.'],
  extra: ['Midnight edition', 'The courier has ink on both feet. Tomorrow’s news is still wet.'],
  cabinet: ['Clockwork feather', 'The pawnbroker waited years for a customer with pockets.'],
  nightline: [
    'Five paper birds',
    'The dealer’s ticket reads “At midnight the lens sees what the eye forgets.”',
  ],
  encore: ['Chalk dust', 'Five lessons and an encore. The coach knew the tune all along.'],
  fare: ['Four punches', 'Thirteen in brass. The ink never dries.'],
  signal: ['Switch key', 'Cast from the bells of three closed stations.'],
  silver: ['Silver negative', exposures[0].letter],
  ember: ['Ember negative', exposures[1].letter],
  gilt: ['Gilt negative', exposures[2].letter],
};
const items = Object.keys(labels) as Exhibit[];
export function collection(finds: ReadonlySet<Find>) {
  return items.filter((id) => finds.has(id));
}
export function isMark(key: Exhibit): key is Mark {
  return Object.prototype.hasOwnProperty.call(stamps, key);
}
export function tracings(finds: ReadonlySet<Find>) {
  const seen = new Set<number>();
  return collection(finds)
    .filter(isMark)
    .filter((id) => {
      if (seen.has(stamps[id])) return false;
      seen.add(stamps[id]);
      return true;
    });
}

// No list of all the prizes. Following a lead is optional. In particular
// nobody needs to resolve the story of the last train to keep investigating.
const leads: [Mark, string, string][] = [
  [
    'signal',
    'The switchman kept his tools under the park table.',
    'Look under the table at Nightfall. Recover the three negatives and mend the signal.',
  ],
  [
    'window',
    'A glazier built a window out of four small victories.',
    'Finish the four starter studies in Puzzles. Light Viktor’s window.',
  ],
  [
    'nightline',
    'Five seats. A dealer who accepts music instead of money.',
    'Visit Legacy in Rule the Roost. Look for a brass ticket and play the seats.',
  ],
  [
    'cabinet',
    'The pawnbroker once lent a pigeon its own reflection.',
    'Look for a little mirror in your profile overview. Follow the hallmarks.',
  ],
  [
    'aerial',
    'Three stations are enough to hear the city call back.',
    'Find three unusual wins in Rule the Roost. Tune the radio in your Journal.',
  ],
  [
    'encore',
    'The old coach thinks nobody notices the moon on his lapel.',
    'Visit Learn and tap the moon on Coach’s portrait in each tab. Bring the words to Puzzles.',
  ],
  [
    'extra',
    'The editor pays for a good story with tomorrow’s paper.',
    'Try a local Standard game and check your replays for a clipping.',
  ],
  [
    'east',
    'There’s a light for the last passenger.',
    'Open the Mail at Lost & Found. Follow the courier and pay the fare.',
  ],
];
export function lead(finds: ReadonlySet<Find>, id: Exhibit) {
  const start = Math.max(0, leads.findIndex(([key]) => key === id) + 1);
  return [...leads.slice(start), ...leads.slice(0, start)].find(
    ([mark]) => !finds.has(mark) && (mark !== 'east' || (!finds.has('west') && finds.has('signal'))),
  );
}
export const wrap = (n: number) => ((n - 1 + 12) % 12) + 1;
export function hours(marks: Mark[]) {
  let at = 12;
  return marks.map((mark) => (at = wrap(at + stamps[mark])));
}
