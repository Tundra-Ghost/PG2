import type { Battle } from './types';

// Count territory after a move, including any piece actually standing on
// the objective. The same tally is used by the resolver and the forecast.
export function territory(b: Battle) {
  return b.targets.map((at) => {
    const u = b.units.find((p) => p.at === at);
    return { at, owner: !u ? 'Open' : u.enemy ? 'Rival' : 'Yours' } as const;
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
// Count only the settled position, including a rival who just shook off a charm.
// The last reply still uses the normal majority rule.
export function flagRush(b: Battle) {
  return !!b.spec.flagRush && b.spec.goal === 'turf' && b.targets.length === 3 && flagScore(b).ours === 3;
}
export function rushWon(b: Battle) {
  return b.phase === 'won' && b.turn <= b.limit && flagRush(b);
}
export function kingRequired(b: Battle) {
  return b.spec.goal !== 'survive' && b.spec.goal !== 'frenzy';
}
