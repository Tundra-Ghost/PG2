import { fresh, launch, type Run } from '../Roost/campaign';
import type { Kind } from '../Roost/types';

export const line = [
  {
    id: 'crossing',
    name: 'Platform zero',
    goal: 'hold',
    district: 8,
    seed: 114,
    call: 'Hold the gold perch through three replies. A bird on a red stop gets a shield. An empty stop wakes a pawn.',
    squad: ['king', 'pawn', 'pawn', 'knight', 'bishop'],
    level: 4,
  },
  {
    id: 'guard',
    name: 'The express',
    goal: 'escort',
    district: 1,
    seed: 236,
    call: 'Walk your king to the far side. Two trains cross every reply. Stay off the red ranks or take one damage.',
    squad: ['king', 'pawn', 'knight', 'rook', 'bishop'],
    level: 27,
  },
  {
    id: 'conductor',
    name: 'The last punch',
    goal: 'boss',
    district: 8,
    seed: 484,
    call: 'Defeat the conductor. Each red stop can shield a rescuer. At half strength, the conductor calls two ghost knights per reply.',
    squad: ['king', 'pawn', 'pawn', 'rook', 'knight', 'bishop'],
    level: 22,
  },
] as const;
export type StationIndex = 0 | 1 | 2;
export function departure(index: StationIndex, seed: number = line[index].seed): Run {
  const service = line[index];
  const run = fresh('sandbox', 0, 0, seed);
  const squad = service.squad.map((kind: Kind, i) => ({ id: 'p' + i, kind, xp: 0 }));
  return launch(
    { ...run, squad, hand: ['heal'], nextId: squad.length },
    {
      units: squad,
      seed,
      hero: 0,
      level: service.level,
      difficulty: 0,
      elite: false,
      size: index === 0 ? 6 : 8,
      goal: service.goal,
      district: service.district,
      rail: index === 0 ? 1 : index === 1 ? 2 : 3,
      bossVersion: 2,
      relics: [],
    },
  );
}
