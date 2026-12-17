// Shared fixtures for the short regression and the opt-in matched experiments.
import type { Battle, Fighter, Goal, Kind, Spec } from './types';
export const objectives: Goal[] = [
  'heist',
  'hunt',
  'hold',
  'survive',
  'escort',
  'frenzy',
  'turf',
  'clear',
  'boss',
];
const flock: Kind[] = ['king', 'pawn', 'pawn', 'knight', 'bishop', 'rook', 'knight', 'rook'];

export function encounter(district: number, goal: Goal, seed: number): Spec {
  return {
    seed,
    district,
    goal,
    level: district * 10 + 10,
    difficulty: 0,
    elite: false,
    hero: seed % 8,
    units: flock.map((kind, i) => ({
      id: 'p' + i,
      xp: 8,
      kind,
      evo: i === 1 ? 'bomb' : i === 3 ? 'berserker' : undefined,
    })),
    relics: ['armor', 'echo', 'shock', 'fang', 'clock', 'clone'],
  };
}

// This player sees only displayed target squares and takes the first highest-scoring move.
// Keep the strategy deliberately simple to catch inaccessible objectives on real layouts.
export function score(b: Battle, actor: Fighter, to: number) {
  const dist = (a: number, c: number) =>
    Math.max(Math.abs((a % b.w) - (c % b.w)), Math.abs(Math.floor(a / b.w) - Math.floor(c / b.w)));
  const goal = b.spec.goal;
  let value = b.danger.includes(to) ? -3 : 0;
  if (b.units.some((p) => p.at === to && p.enemy)) value += 6;
  if (actor.kind === 'knight' && (actor.evo === 'stampede' || b.spec.relics.includes('shock')))
    value += 5 * b.units.filter((p) => p.enemy && dist(to, p.at) === 1).length;
  if (goal === 'hold' || goal === 'turf') {
    if (b.targets.includes(to)) value += 22;
    if (b.targets.includes(actor.at)) value -= 20;
  }
  if (goal === 'escort' && actor.id === b.leader) value += 9 * (Math.floor(actor.at / b.w) - Math.floor(to / b.w));
  let targets = b.targets;
  if (goal === 'heist' && b.collected < 3) targets = b.bread;
  if (goal === 'clear') targets = b.units.filter((p) => p.enemy).map((p) => p.at);
  if (goal !== 'escort' && targets.length) {
    if (targets.includes(to)) value += 30;
    value += Math.min(...targets.map((i) => dist(actor.at, i))) - Math.min(...targets.map((i) => dist(to, i)));
  }
  return value;
}
