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

/**
 * RunRecord.mapRules for runs on the longer maps
 * (docs/design/story-longer-towers-and-upgrades.md section 1). A record
 * without it keeps today's floor counts, so runs in progress rebuild as played.
 */
export const LONG_MAP_RULES = 2;

/**
 * Where each Tower's longer map adds its open floors: `added` new floors right
 * after floor `after`. Floors above `after` move up by `added`.
 */
export const LONG_MAP_INSERT: Readonly<Record<TowerId, { after: number; added: number }>> = {
  1: { after: 4, added: 2 },
  2: { after: 7, added: 3 },
  3: { after: 8, added: 3 },
  4: { after: 8, added: 3 },
  5: { after: 8, added: 3 },
};

/** A Tower's floor count, boss included, on the short or the long map. */
export function towerFloors(id: TowerId, long = false): number {
  return TOWERS[id].floors + (long ? LONG_MAP_INSERT[id].added : 0);
}

/** Where a short-map floor sits on the long map. */
export function longFloor(id: TowerId, floor: number): number {
  const { after, added } = LONG_MAP_INSERT[id];
  return floor > after ? floor + added : floor;
}

/** The short-map floor a long-map floor stands for, or null for a floor the long map added. */
export function shortFloor(id: TowerId, floor: number): number | null {
  const { after, added } = LONG_MAP_INSERT[id];
  if (floor <= after) return floor;
  if (floor <= after + added) return null;
  return floor - added;
}

/** The floors the long map added, lowest first. */
export function addedFloors(id: TowerId): number[] {
  const { after, added } = LONG_MAP_INSERT[id];
  return Array.from({ length: added }, (_, i) => after + 1 + i);
}
