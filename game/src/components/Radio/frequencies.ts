import type { Battle } from '../Roost/types';

// A quiet signal after the fight. Read the final position only. No goal,
// score, time, deck, or battle random numbers are changed by a broadcast.
const leader = (b: Battle) => b.units.find((u) => u.id === b.leader && !u.enemy);
const goal = (b: Battle) => b.spec.goal;
const pawn = (b: Battle) =>
  b.units.some(
    (p) =>
      !p.enemy &&
      !p.temp &&
      p.kind === 'queen' &&
      b.spec.units.some((u) => u.id === p.id && u.kind === 'pawn'),
  );
const corner = (b: Battle) => [0, b.w - 1].includes(leader(b)?.at ?? -1);
const noneLost = (b: Battle) => !(b.deaths ?? []).some((d) => !d.enemy);
const tracks = [
  [
    'seconds',
    881,
    'No comment',
    'Win a hunt on turn one.',
    (b: Battle) => goal(b) === 'hunt' && b.turn === 1,
  ],
  [
    'sunday',
    893,
    'Sunday driver',
    'Escort the king into a far corner.',
    (b: Battle) => goal(b) === 'escort' && corner(b),
  ],
  [
    'short',
    901,
    'Small claims',
    'Take four rivals on a four-file table.',
    (b: Battle) => b.w === 4 && b.kills >= 4,
  ],
  ['storm', 912, 'Second forecast', 'Ride out two Mayhem events at one table.', (b: Battle) => b.mayhem >= 2],
  ['molt', 923, 'Crown fitting', 'Finish with a permanent pawn promoted.', pawn],
  [
    'smuggler',
    934,
    'Bread without butter',
    'Win a heist without a capture.',
    (b: Battle) => goal(b) === 'heist' && !b.kills,
  ],
  [
    'last',
    947,
    'Solo flight',
    'Win with only one friendly piece standing.',
    (b: Battle) => b.units.filter((p) => !p.enemy).length === 1,
  ],
  [
    'time',
    952,
    'Just in time',
    'Win on the last turn of a timed objective.',
    (b: Battle) => !['turf', 'survive'].includes(goal(b)) && b.turn === b.limit,
  ],
  ['echo', 968, 'Second billing', 'Win after the Hollow crown revives an ally.', (b: Battle) => !!b.revived],
  [
    'quads',
    975,
    'Table for four',
    'Take at least four in one action.',
    (b: Battle) => {
      const fallen = (b.deaths ?? []).filter((d) => d.enemy);
      return fallen.some((d) => fallen.filter((x) => x.seq === d.seq).length >= 4);
    },
  ],
  [
    'crown',
    984,
    'On thin ice',
    'Beat a boss with one point of leader health.',
    (b: Battle) => goal(b) === 'boss' && leader(b)?.hp === 1,
  ],
  [
    'watch',
    996,
    'Night watch',
    'Survive every wave without losing a bird.',
    (b: Battle) => goal(b) === 'survive' && noneLost(b),
  ],
  ['tax', 1003, 'The tax inspector', 'Collect five loaves at one table.', (b: Battle) => b.collected >= 5],
  [
    'fuse',
    1012,
    'Fowl play',
    'Take six or more in a frenzy.',
    (b: Battle) => goal(b) === 'frenzy' && b.kills >= 6,
  ],
  [
    'toll',
    1026,
    'No through road',
    'Hold the perch with no captures.',
    (b: Battle) => goal(b) === 'hold' && !b.kills,
  ],
  [
    'flag',
    1035,
    'City limits',
    'Finish with a friendly bird on each flag.',
    (b: Battle) =>
      goal(b) === 'turf' &&
      b.targets.length === 3 &&
      b.targets.every((i) => b.units.some((p) => !p.enemy && p.at === i)),
  ],
  [
    'vendetta',
    1044,
    'Private dinner',
    'Free an elite table with no friendly losses.',
    (b: Battle) => b.spec.elite && goal(b) !== 'boss' && noneLost(b),
  ],
  [
    'post',
    1056,
    'Last post',
    'Win a boss fight after ten or more captures.',
    (b: Battle) => goal(b) === 'boss' && b.kills >= 10,
  ],
  [
    'cover',
    1064,
    'Under cover',
    'Win with five or more friendly shields still up.',
    (b: Battle) => b.units.filter((u) => !u.enemy && u.shield).length >= 5,
  ],
  [
    'stand',
    1079,
    'Standing room',
    'Clear a board of enemies on turn one.',
    (b: Battle) => goal(b) === 'clear' && b.turn === 1,
  ],
] as const;
export const stations = tracks.map(([id, frequency, title, task, match]) => ({
  id,
  frequency,
  title,
  task,
  match,
}));
export type Station = (typeof stations)[number];
export type Key = Station['id'];
export function air(b: Battle) {
  if (b.phase !== 'won' || b.spec.rail) return [];
  return stations.filter((s) => s.match(b));
}
