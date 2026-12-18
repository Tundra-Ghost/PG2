import type { Battle } from './types';

// A service is selected once, before the player's turn. Neither the move
// preview nor the actual strike re-targets pieces that escape the warning.
export function trainRoutes(b: Battle) {
  const sides = new Map(b.units.map((u) => [u.at, u.enemy]));
  for (let width = Math.min(4, b.w); width > 0; width--) {
    const choices: number[][] = [];
    for (let row = 0; row < b.h; row++) {
      for (let col = 0; col <= b.w - width; col++) {
        const run = Array.from({ length: width }, (_, k) => row * b.w + col + k);
        if (run.some((at) => b.holes.includes(at))) continue;
        let allies = 0,
          rivals = 0;
        for (const at of run) {
          const enemy = sides.get(at);
          if (enemy === true) rivals++;
          if (enemy === false) allies++;
        }
        if (allies + rivals && allies <= 2 && rivals <= 2) choices.push(run);
      }
    }
    if (choices.length) return choices;
  }
  return [];
}

// Mayhem and the Underground share a timetable. Never schedule an
// express while the previous train's four clear turns are running.
export function tracksOpen(b: Battle) {
  return !b.spec.material || b.lastTrain === undefined || b.turn - b.lastTrain >= 5;
}
export function scheduled(b: Battle) {
  if (b.spec.district === 1 && b.spec.material) return b.turn % 5 === 3 && tracksOpen(b);
  return b.turn % (b.spec.district === 1 ? 4 : 3) === 2 || !!b.spec.blitz;
}
