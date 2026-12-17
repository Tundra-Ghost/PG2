import { evolutions, mutations } from './lore';
import type { Kind, Unit } from './types';
const bases: Kind[] = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];
export type Model = Pick<Unit, 'kind' | 'evo' | 'mutation'>;

// Index and generator share this order. Every portrait is rendered using the actual
// carved geometry, including the second layer of ornaments on mutated pieces.
export const models: Model[] = bases.map((kind) => ({ kind }));
for (const kind of bases)
  for (const evo of evolutions[kind] ?? []) {
    models.push({ kind, evo });
    for (const mutation of mutations[evo]) models.push({ kind, evo, mutation });
  }
const slots = new Map(models.map((u, i) => [u.mutation ?? u.evo ?? u.kind, i]));
export const columns = 6;
export const rows = Math.ceil(models.length / columns);
export function modelPosition(u: Model) {
  const index = slots.get(u.mutation ?? u.evo ?? u.kind) ?? bases.indexOf(u.kind);
  return (
    ((index % columns) * 100) / (columns - 1) + '% ' + (Math.floor(index / columns) * 100) / (rows - 1) + '%'
  );
}
