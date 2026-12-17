import { lots, stock, type Curio } from './stock';

export const hooks = [-3, -2, -1, 1, 2, 3] as const;
export type Beam = readonly (Curio | null)[];
export const empty: Beam = hooks.map(() => null);

export function place(beam: Beam, item: Curio, target: number): Beam {
  const from = beam.indexOf(item);
  if (from === target || target < 0 || target >= beam.length) return beam;
  const moved = beam.slice();
  if (from !== -1) moved[from] = beam[target];
  moved[target] = item;
  return moved;
}
export function readBeam(beam: Beam) {
  let left = 0,
    right = 0;
  beam.forEach((id, i) => {
    if (!id) return;
    const pull = stock[id].weight * hooks[i];
    if (pull < 0) left -= pull;
    else right += pull;
  });
  return { left, right, open: left === right && beam.every(Boolean) };
}

// Find the closest of eight valid arrangements. Prefer a single direct swap
// over moving two correctly hung ornaments, and always leave the player in control.
export function hint(beam: Beam) {
  let best: Curio[] = [];
  let score = -1;
  const visit = (row: Curio[]) => {
    if (row.length === hooks.length) {
      const matches = row.reduce((a, k, i) => a + Number(k === beam[i]), 0);
      if (matches > score && readBeam(row).open) {
        best = row;
        score = matches;
      }
      return;
    }
    for (const id of lots) if (!row.includes(id)) visit([...row, id]);
  };
  visit([]);
  const index = best.findIndex((id, i) => id !== beam[i]);
  return index === -1 ? undefined : { index, id: best[index] };
}
