import type { Battle } from './types';

// Existing tables retain the item they were sold. Boss guards always draw the
// whole bolt. No need to reveal the Magician's position to aim around a cup.
export const stormDeal = 'Strike a rival’s row and column. At 50% chaos or in boss fights, hit every grunt.';
export const thunderAimed = (b: Battle) => !!b.spec.crossfire && b.spec.goal !== 'boss';
export const stormWide = (b: Battle) => !thunderAimed(b) || b.meter >= 50;
export function stormTargets(b: Battle) {
  return b.units.filter((u) => u.enemy && !u.boss).map((u) => u.at);
}

export function strikeZone(b: Battle, at: number) {
  const targets = stormTargets(b);
  if (!targets.includes(at)) return [];
  if (stormWide(b)) return targets;
  return targets.filter((i) => i % b.w === at % b.w || Math.floor(i / b.w) === Math.floor(at / b.w));
}
