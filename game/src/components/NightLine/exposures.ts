import type { Subject } from '../ParkMenu/ParkLens';
import { discover } from './finds';

export const exposures = [
  {
    id: 'silver',
    subject: 0,
    sky: 1,
    tint: '#8edfff',
    title: 'Silver',
    clue: 'Between the two, when the lamps burn blue.',
    letter: 'I asked for two tickets. The clerk only gave me one.',
  },
  {
    id: 'ember',
    subject: -1,
    sky: 2,
    tint: '#ff9166',
    title: 'Ember',
    clue: 'The one who carries letters, under falling leaves.',
    letter: 'He said the little one could ride for free if I wrote a name on the back.',
  },
  {
    id: 'gilt',
    subject: 1,
    sky: 0,
    tint: '#ffd069',
    title: 'Gilt',
    clue: 'The one who wears a city, in the first light.',
    letter: 'I had only just found her. I didn’t know her name.',
  },
] as const;
export function exposure(subject: Subject, sky: number) {
  return exposures.find((item) => item.sky === sky && item.subject === subject);
}
export function develop(subject: Subject, sky: number) {
  const plate = exposure(subject, sky);
  if (!plate) return;
  if (plate.id === 'silver') discover('ticket');
  return discover(plate.id) ? plate : undefined;
}
