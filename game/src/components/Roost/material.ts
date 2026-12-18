import type { Battle, Fighter, Kind } from './types';

// A king fights like a minor piece. Its own hearts and marked objectives
// still follow the mission rules, so a queen cannot skip a boss phase.
export const material: Record<Kind, number> = {
  pawn: 1,
  knight: 3,
  bishop: 3,
  rook: 5,
  queen: 9,
  king: 3,
};

export function protectedTarget(b: Battle, unit: Fighter) {
  return unit.kind === 'king' || unit.boss || unit.id === b.mark;
}

export function strikeDamage(b: Battle, attacker: Fighter, victim: Fighter) {
  if (!b.spec.material || protectedTarget(b, victim)) return 1;
  return materialHit(attacker.kind, victim.kind);
}

export function materialHit(from: Kind, to: Kind) {
  return to === 'king' ? 1 : Math.max(3, Math.ceil((material[from] + material[to]) / 2));
}

export function blastHit(enemy: boolean, chained: boolean) {
  return chained && enemy ? 3 : 2;
}

export function blastDamage(b: Battle, victim: Fighter, chained: boolean) {
  if (!b.spec.material || protectedTarget(b, victim)) return 1;
  // Keep the extra point off the player's own line. The first pulse
  // already hurts neighbours and can detonate a second pawn.
  return blastHit(victim.enemy, chained);
}
