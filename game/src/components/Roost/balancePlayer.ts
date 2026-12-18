// Test harness only. Decisions use board information and fixed priorities, never future RNG.
import { act, enemyTurn, legal, moves, powerTargets, tickTimeout, usePower } from './battle';
import { thunderAimed, stormTargets, strikeZone } from './thunder';
import { score } from './balanceFixtures';
import type { Battle, Fighter } from './types';

export type Style = 'direct' | 'stay' | 'capture' | 'guard';
export type Power = 'first' | 'aim' | 'off';
const distance = (b: Battle, a: number, c: number) =>
  Math.max(Math.abs((a % b.w) - (c % b.w)), Math.abs(Math.floor(a / b.w) - Math.floor(c / b.w)));
const worth = { pawn: 1, bishop: 3, knight: 4, rook: 5, queen: 7, king: 2 };

function aim(b: Battle, options: number[]) {
  const goal = b.spec.goal;
  const enemies = b.units.filter((p) => p.enemy);
  const allies = b.units.filter((p) => !p.enemy);
  const hero = allies.find((p) => p.id === b.leader);
  const flags = goal === 'turf' || goal === 'hold';
  const dist = (a: number, c: number) => distance(b, a, c);
  if (b.spec.hero === 4 && !allies.some((p) => !p.shield)) return;
  if (
    b.spec.hero === 6 &&
    b.terrain[options[0]] !== 'wall' &&
    goal !== 'survive' &&
    !flags &&
    !enemies.some((p) => hero && dist(p.at, hero.at) <= 3)
  )
    return;
  if (
    b.spec.hero === 7 &&
    goal !== 'heist' &&
    !b.danger.some((t) => allies.some((p) => p.at === t)) &&
    !b.storm &&
    !b.rules?.some((k) => ['rain', 'lightning'].includes(k))
  )
    return;
  const target = b.targets[0] ?? Math.floor((b.w * b.h) / 2);
  function rate(at: number) {
    const p = b.units.find((u) => u.at === at);
    const onFlag = flags && b.targets.includes(at);
    const risk = b.danger.includes(at) ? 4 : 0;
    switch (b.spec.hero) {
      case 0:
        return 1;
      case 1:
        return (onFlag ? 10 : 0) + (p && !p.hidden ? worth[p.kind] : 1) + Number(!!p?.shield);
      case 2:
      case 3:
        return (onFlag ? 20 : 0) + (goal === 'heist' && b.bread.includes(at) ? 5 : 0) - dist(at, target) - risk;
      case 4:
        return allies.reduce(
          (sum, u) =>
            sum +
            (!u.shield && dist(at, u.at) <= 1
              ? (u.id === b.leader ? 3 : 1) + (b.targets.includes(u.at) ? 2 : 0)
              : 0),
          0,
        );
      case 5:
        return p && !p.hidden ? worth[p.kind] : 1;
      case 6: {
        // Close a lane beside a hostile slider, or remove a wall barring the leader.
        if (b.terrain[at] === 'wall') return hero && dist(at, hero.at) === 1 ? 8 : -2;
        return (
          enemies.filter((u) => dist(at, u.at) === 1).length * 2 -
          (hero && dist(at, hero.at) === 1 ? 2 : 0) -
          dist(at, target) * 0.1
        );
      }
      default:
        return (hero ? -dist(at, hero.at) : 0) + (onFlag ? 4 : 0) - risk;
    }
  }
  let best: number | undefined,
    high = -Infinity;
  for (const at of options) {
    const value = rate(at);
    if (value > high) {
      high = value;
      best = at;
    }
  }
  return best;
}

function choose(b: Battle, style: Style) {
  const guarded = style === 'guard';
  const risks = guarded
    ? new Set(b.units.filter((p) => p.enemy && !p.hidden).flatMap((p) => legal(b, p)))
    : new Set<number>();
  const goal = b.spec.goal;
  const mark = goal === 'turf' || goal === 'hold';
  function rank(p: Fighter, to: number) {
    const from = p.at;
    const starts = b.targets.includes(from);
    const ends = b.targets.includes(to);
    if (style === 'direct' || style === 'stay')
      return score(b, p, to) - (style === 'stay' && goal === 'turf' && starts ? 32 : 0);
    const victim = b.units.find((u) => u.enemy && u.at === to);
    const leader = p.id === b.leader;
    const urgent = b.limit - b.turn < 2;
    const cost = (at: number) => Number(b.danger.includes(at)) * 9 + Number(risks.has(at)) * (leader ? 10 : 5);
    let value = (cost(from) * 0.65 - cost(to)) * (p.shield ? 0.3 : 1);
    if (victim) value += (victim.shield ? 6 : 11) + (victim.hidden ? 0 : worth[victim.kind]);
    if (p.kind === 'knight' && (p.evo === 'stampede' || b.spec.relics.includes('shock')))
      value += 7 * b.units.filter((u) => u.enemy && distance(b, u.at, to) === 1).length;
    const targets =
      goal === 'clear'
        ? b.units.filter((q) => q.enemy).map((q) => q.at)
        : goal === 'heist' && b.collected < 3
          ? b.bread
          : b.targets;
    if (mark) {
      const flagWeight = goal === 'hold' ? 22 : urgent ? 36 : guarded ? 11 : 4;
      value += flagWeight * (Number(ends) - Number(starts));
    } else if (goal === 'escort') {
      if (leader) value += (ends ? 60 : 0) + 10 * (Math.floor(from / b.w) - Math.floor(to / b.w));
    } else if (targets.includes(to)) value += goal === 'heist' ? 24 : 29;
    if (targets.length && goal !== 'escort') {
      const nearest = (at: number) => Math.min(...targets.map((t) => distance(b, at, t)));
      value += nearest(from) - nearest(to);
    }
    return value;
  }
  let high = -Infinity,
    best: { from: number; to: number } | undefined;
  for (const p of b.units)
    if (!p.enemy)
      for (const to of moves(b, p.at)) {
        const value = rank(p, to);
        if (value > high) {
          high = value;
          best = { from: p.at, to };
        }
      }
  return mark && high < 0 && style !== 'direct' && style !== 'stay' ? undefined : best;
}

export function simulate(start: Battle, style: Style, power: Power) {
  let b = start;
  let actions = 0,
    replies = 0,
    powers = 0,
    shuffles = 0,
    ahead = 0,
    ties = 0,
    passes = 0;
  function flags() {
    return b.units.reduce((sum, p) => sum + (b.targets.includes(p.at) ? (p.enemy ? -1 : 1) : 0), 0);
  }
  for (let step = 0; step < 160; step++) {
    if (b.phase === 'won' || b.phase === 'lost') {
      return {
        b,
        win: Number(b.phase === 'won'),
        actions,
        replies,
        powers,
        shuffles,
        ahead,
        ties,
        passes,
        kingLost: !b.units.some((u) => u.id === b.leader),
        margin: flags(),
      };
    }
    if (b.phase === 'enemy') {
      if (b.turn === b.limit) {
        ahead = Number(flags() > 0);
        ties = Number(flags() === 0);
      }
      replies++;
      b = enemyTurn(b);
      continue;
    }
    const options = power === 'off' ? [] : powerTargets(b);
    const at = power === 'aim' && options.length ? aim(b, options) : options[0];
    if (at !== undefined) {
      b = usePower(b, at);
      powers++;
      continue;
    }
    const move = choose(b, style);
    actions++;
    if (move) {
      if (b.targets.includes(move.from) && b.targets.includes(move.to) && !b.units.some((p) => p.at === move.to))
        shuffles++;
      b = act(b, move.from, move.to);
    } else {
      b = tickTimeout(b);
      passes++;
    }
  }
  throw Error('Nonterminal encounter ' + b.spec.seed);
}

// Pick the largest visible cross. Prefer the marked rival on equal-size
// strikes. This decision uses no hidden state, simulation or future rolls.
export function stormPick(b: Battle) {
  if (!thunderAimed(b)) return;
  const mark = b.units.find(u => u.id === b.mark && !u.hidden);
  let top = 0, target: number | undefined;
  for (const at of stormTargets(b)) {
    const sites = strikeZone(b, at);
    const value = sites.length + (mark && sites.includes(mark.at) ? 0.5 : 0);
    if (value > top) {
      top = value;
      target = at;
    }
  }
  return target;
}
