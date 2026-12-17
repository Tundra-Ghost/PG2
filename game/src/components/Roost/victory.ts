import type { Battle } from './types';

// Count territory after a move, including any piece actually standing on
// the objective. The same tally is used by the resolver and the forecast.
export function territory(b: Battle) {
  return b.targets.map((at) => {
    const u = b.units.find((p) => p.at === at);
    return { at, owner: !u ? 'Open' : u.enemy ? 'Rival' : 'Yours' };
  });
}
export function flagScore(b: Battle) {
  let ours = 0,
    rivals = 0;
  for (const flag of territory(b)) {
    if (flag.owner === 'Rival') rivals++;
    if (flag.owner === 'Yours') ours++;
  }
  return { ours, rivals };
}
export function kingRequired(b: Battle) {
  return b.spec.goal !== 'survive' && b.spec.goal !== 'frenzy';
}
