import type { DraftLimits } from '../draft/rules';

/** The five Grandmaster Towers (docs/story/README.md). */
export type TowerId = 1 | 2 | 3 | 4 | 5;

export const TOWER_IDS: readonly TowerId[] = [1, 2, 3, 4, 5];

/** The numbers a run in one Tower starts from. */
export interface TowerSettings {
  id: TowerId;
  name: string;
  /** Floors including the boss floor. */
  floors: number;
  /** The loadout draft before each match (README section 4). */
  limits: Readonly<DraftLimits>;
  startComposure: number;
  startFeathers: number;
}

/**
 * Tower 1's row is an owner decision (8 points, up to 3 cards). Towers 2 to 5
 * follow their specs (tower-N.md section 2; owner approved 12 to 15 floors).
 */
export const TOWERS: Readonly<Record<TowerId, Readonly<TowerSettings>>> = {
  1: { id: 1, name: "The Beginner's Gauntlet", floors: 8, limits: { budget: 8, count: 3, perCategory: 2 }, startComposure: 3, startFeathers: 10 },
  2: { id: 2, name: 'The Clocktower', floors: 12, limits: { budget: 9, count: 4, perCategory: 2 }, startComposure: 3, startFeathers: 15 },
  3: { id: 3, name: 'The Fungal Board', floors: 13, limits: { budget: 10, count: 4, perCategory: 2 }, startComposure: 3, startFeathers: 15 },
  4: { id: 4, name: 'The Mirror Palace', floors: 14, limits: { budget: 11, count: 5, perCategory: 2 }, startComposure: 3, startFeathers: 20 },
  5: { id: 5, name: 'The Pigeon Sanctum', floors: 15, limits: { budget: 12, count: 5, perCategory: 2 }, startComposure: 3, startFeathers: 25 },
};

export function towerSettings(id: TowerId): Readonly<TowerSettings> {
  return TOWERS[id];
}
