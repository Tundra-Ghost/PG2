import { useSyncExternalStore } from 'react';
import { localStamps } from '../stampBook';
import { combos, combinations, modifiers, type Combo } from '../Roost/winterRules';
import type { Battle } from '../Roost/types';

export const families = [...new Set(combinations.map(({ pair }) => modifiers[pair[0]][4]))];
export const facets = families.map((family) =>
  combinations.filter((c) => modifiers[c.pair[0]][4] === family),
);
export const guild = (id: Combo) => facets.findIndex((group) => group.some((c) => c.id === id));

export type Stamp = Combo | 'pardon' | 'expose';
export const labels: Stamp[] = [...combinations.map((c) => c.id), 'pardon', 'expose'];
export const prefix = 'pigeon-chess:arcana:1:';
export const album = localStamps('guild cards', prefix, labels);
export const useAlbum = () => useSyncExternalStore(album.subscribe, album.read, album.read);
export const earned = (stamps: ReadonlySet<Stamp>) => combinations.filter((c) => stamps.has(c.id));
export const resolved = (stamps: ReadonlySet<Stamp>) => stamps.has('pardon') || stamps.has('expose');
export function witness(battle: Pick<Battle, 'phase' | 'rules' | 'handVersion'>) {
  if (battle.handVersion !== 2 || battle.phase !== 'won' || battle.rules?.length !== 3) return;
  return combos(battle.rules)[0];
}
